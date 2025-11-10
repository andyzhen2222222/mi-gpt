import http, { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { parse } from "node:url";

import { createReadStream, pathExists, stat } from "fs-extra";

import { kEnvs } from "../../utils/env";
import { Logger } from "../../utils/log";
import { sofaGenerationService } from "./customization";

const serverLogger = Logger.create({ tag: "SofaServer" });

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(body);
}

async function readJsonBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  if (!chunks.length) {
    return null;
  }
  const buffer = Buffer.concat(chunks);
  const text = buffer.toString("utf-8");
  if (!text) {
    return null;
  }
  return JSON.parse(text);
}

function handleCors(req: IncomingMessage, res: ServerResponse) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return true;
  }
  return false;
}

async function serveStatic(req: IncomingMessage, res: ServerResponse) {
  const url = parse(req.url ?? "");
  const assetRoot = path.resolve(kEnvs.SOFA_ASSET_ROOT ?? "sofa_assets");
  const relative = url.pathname?.replace(/^\/assets\//, "") ?? "";
  const filePath = path.join(assetRoot, relative);
  const normalized = path.normalize(filePath);
  if (!normalized.startsWith(assetRoot)) {
    sendJson(res, 403, { error: "Forbidden" });
    return true;
  }
  if (!(await pathExists(normalized))) {
    return false;
  }
  const stats = await stat(normalized);
  if (!stats.isFile()) {
    return false;
  }
  res.writeHead(200, {
    "Content-Type": "image/png",
    "Access-Control-Allow-Origin": "*",
  });
  createReadStream(normalized).pipe(res);
  return true;
}

function notFound(res: ServerResponse) {
  sendJson(res, 404, { error: "Not found" });
}

async function route(req: IncomingMessage, res: ServerResponse) {
  const url = parse(req.url ?? "", true);
  if (!url.pathname) {
    notFound(res);
    return;
  }
  if (url.pathname.startsWith("/assets/")) {
    const served = await serveStatic(req, res);
    if (!served) {
      notFound(res);
    }
    return;
  }

  if (url.pathname === "/api/styles" && req.method === "GET") {
    const styles = await sofaGenerationService.listStyles();
    sendJson(res, 200, { data: styles });
    return;
  }

  if (url.pathname === "/api/designs" && req.method === "POST") {
    try {
      const body = (await readJsonBody(req)) ?? {};
      const design = await sofaGenerationService.createDesign(body);
      sendJson(res, 201, { data: design });
    } catch (error) {
      serverLogger.error(error);
      sendJson(res, 400, { error: String(error) });
    }
    return;
  }

  const designMatch = url.pathname.match(/^\/api\/designs\/(.+)$/);
  if (designMatch) {
    const [, rest] = designMatch;
    const [id, action] = rest.split("/");
    if (!id) {
      notFound(res);
      return;
    }
    if (!action && req.method === "GET") {
      const design = await sofaGenerationService.getDesign(id);
      if (!design) {
        notFound(res);
        return;
      }
      sendJson(res, 200, { data: design });
      return;
    }
    if (action === "render" && req.method === "POST") {
      try {
        const result = await sofaGenerationService.generateRender(id);
        sendJson(res, 200, { data: result });
      } catch (error) {
        serverLogger.error(error);
        sendJson(res, 500, { error: String(error) });
      }
      return;
    }
    if (action === "fabric" && req.method === "POST") {
      try {
        const result = await sofaGenerationService.generateFabric(id);
        sendJson(res, 200, { data: result });
      } catch (error) {
        serverLogger.error(error);
        sendJson(res, 500, { error: String(error) });
      }
      return;
    }
  }

  notFound(res);
}

export async function createSofaServer() {
  await sofaGenerationService.bootstrap();
  const server = http.createServer(async (req, res) => {
    try {
      if (handleCors(req, res)) {
        return;
      }
      await route(req, res);
    } catch (error) {
      serverLogger.error("服务器内部错误", error);
      sendJson(res, 500, { error: "Internal Server Error" });
    }
  });
  return server;
}

const entryPath = process.argv[1] ? path.resolve(process.argv[1]) : null;
if (entryPath && fileURLToPath(import.meta.url) === entryPath) {
  const port = Number(kEnvs.SOFA_SERVER_PORT ?? 8787);
  createSofaServer()
    .then((server) => {
      server.listen(port, () => {
        serverLogger.log(`Sofa customization server listening on http://localhost:${port}`);
      });
    })
    .catch((error) => {
      serverLogger.error("无法启动沙发定制服务", error);
      process.exit(1);
    });
}
