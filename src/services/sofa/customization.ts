import { randomUUID } from "node:crypto";
import { Buffer } from "node:buffer";
import path from "node:path";

import { ensureDir, writeFile } from "fs-extra";

import { kEnvs } from "../../utils/env";
import { Logger } from "../../utils/log";
import { openai } from "../openai";
import {
  createSofaDesign,
  getSofaDesign,
  getSofaStyle,
  getSofaStyleById,
  listSofaStyles,
  SofaDesignRecord,
  SofaStyleRecord,
  updateSofaDesign,
  upsertSofaStyle,
} from "../db/sofa";

const DEFAULT_ASSET_ROOT = path.resolve(process.cwd(), "sofa_assets");
const sofaLogger = Logger.create({ tag: "Sofa" });

const DEFAULT_STYLES: Array<{
  slug: string;
  name: string;
  description: string;
  metadata?: Record<string, unknown>;
}> = [
  {
    slug: "l-shape",
    name: "L 型家居组合",
    description:
      "现代风格的 L 型转角沙发，强调舒适的靠垫和利落的线条，适合客厅转角空间。",
    metadata: {
      seats: 4,
      layout: "L",
      armrest: "straight",
    },
  },
  {
    slug: "single-lounge",
    name: "单人躺椅",
    description:
      "优雅的单人沙发，带有加厚软垫和包裹式靠背，适合阅读角或卧室休闲区。",
    metadata: {
      seats: 1,
      layout: "single",
      armrest: "rounded",
    },
  },
  {
    slug: "two-seater",
    name: "双人布艺沙发",
    description:
      "紧凑的双人款式，强调布料纹理的呈现，适合小户型或工作室。",
    metadata: {
      seats: 2,
      layout: "straight",
      armrest: "slim",
    },
  },
];

export interface SofaDesignInput {
  styleSlug: string;
  prompt?: string;
  patternBase64?: string;
  patternMimeType?: string;
  metadata?: Record<string, unknown>;
}

export interface SofaGenerationResult {
  design: SofaDesignRecord;
  renderPath?: string | null;
  fabricPath?: string | null;
}

function getAssetRoot() {
  return kEnvs.SOFA_ASSET_ROOT ? path.resolve(kEnvs.SOFA_ASSET_ROOT) : DEFAULT_ASSET_ROOT;
}

async function saveBase64Image(
  base64: string,
  options: { folder: string; extension?: string }
) {
  const assetRoot = getAssetRoot();
  const folderPath = path.join(assetRoot, options.folder);
  await ensureDir(folderPath);
  const extension = options.extension ?? "png";
  const filename = `${Date.now()}-${randomUUID()}.${extension}`;
  const target = path.join(folderPath, filename);
  await writeFile(target, Buffer.from(base64, "base64"));
  return target;
}

function buildRenderPrompt(style: SofaStyleRecord, input: SofaDesignInput) {
  const promptLines = [
    `将以下布料图案贴合在 ${style.name} 上生成逼真的家居效果图。`,
    `沙发描述: ${style.description}`,
    `表现重点: 保留真实布料纹理、沙发布面褶皱、空间光影与自然阴影。`,
    `视角: 三分之二视角, 允许看到沙发正面和一侧。`,
  ];
  if (style.metadata) {
    promptLines.push(`款式参数: ${JSON.stringify(style.metadata)}`);
  }
  if (input.prompt) {
    promptLines.push(`用户偏好: ${input.prompt}`);
  }
  if (input.patternBase64) {
    promptLines.push(
      "纹理提示: 使用用户上传的图案作为布料贴图，保持平铺时的比例与色彩。"
    );
  }
  promptLines.push(
    "输出为高分辨率成品图，背景保持柔和室内环境以突出沙发本体。"
  );
  return promptLines.join("\n");
}

function buildFabricPrompt(style: SofaStyleRecord, input: SofaDesignInput) {
  const lines = [
    `根据用户提供的图案生成适合喷绘打印的布料平铺图。`,
    `沙发款式: ${style.name}.`,
    `要求: 无缝拼接、真实织物纹理、颜色准确，并在实际打印中保持 ${
      style.metadata?.seats ?? "标准"
    } 座沙发所需的比例。`,
  ];
  if (input.prompt) {
    lines.push(`额外提示: ${input.prompt}`);
  }
  if (input.patternBase64) {
    lines.push("务必忠实于用户上传图案的细节与色彩");
  }
  lines.push("输出尺寸: 2048x2048 像素，包含适度的织物纹理噪点。");
  return lines.join("\n");
}

async function ensureDefaultStyles() {
  await Promise.all(DEFAULT_STYLES.map((style) => upsertSofaStyle(style)));
}

export class SofaGenerationService {
  async bootstrap() {
    await ensureDefaultStyles();
    return listSofaStyles();
  }

  async listStyles() {
    await ensureDefaultStyles();
    return listSofaStyles();
  }

  async createDesign(input: SofaDesignInput) {
    const style = await getSofaStyle(input.styleSlug);
    if (!style) {
      throw new Error(`未知的沙发款式: ${input.styleSlug}`);
    }
    const renderPrompt = buildRenderPrompt(style, input);
    const design = await createSofaDesign({
      styleId: style.id,
      renderPrompt,
      userPrompt: input.prompt,
      userPatternData: input.patternBase64,
      userPatternMime: input.patternMimeType,
      metadata: input.metadata,
    });
    return design;
  }

  async generateRender(designId: string): Promise<SofaGenerationResult> {
    const design = await getSofaDesign(designId);
    if (!design) {
      throw new Error(`找不到设计: ${designId}`);
    }
    const style = await getSofaStyleById(design.styleId);
    if (!style) {
      throw new Error(`找不到款式: ${design.styleId}`);
    }
    const response = await openai.generateImage({
      prompt: design.renderPrompt,
      size: "1024x1024",
      response_format: "b64_json",
    });
    const imageData = response?.data?.[0]?.b64_json;
    if (!imageData) {
      sofaLogger.error("未从图像生成服务获取到数据");
      await updateSofaDesign(design.id, { status: "FAILED" });
      throw new Error("图像生成失败");
    }
    const renderPath = await saveBase64Image(imageData, {
      folder: "renders",
    });
    const updated = await updateSofaDesign(design.id, {
      renderImagePath: renderPath,
      status: "RENDERED",
    });
    return { design: updated, renderPath };
  }

  async generateFabric(designId: string): Promise<SofaGenerationResult> {
    const design = await getSofaDesign(designId);
    if (!design) {
      throw new Error(`找不到设计: ${designId}`);
    }
    const style = await getSofaStyleById(design.styleId);
    if (!style) {
      throw new Error(`找不到款式: ${design.styleId}`);
    }
    const input: SofaDesignInput = {
      styleSlug: style.slug,
      prompt: design.userPrompt ?? undefined,
      patternBase64: design.userPatternData ?? undefined,
    };
    const fabricPrompt = buildFabricPrompt(style, input);
    const response = await openai.generateImage({
      prompt: fabricPrompt,
      size: "2048x2048" as any,
      response_format: "b64_json",
    });
    const imageData = response?.data?.[0]?.b64_json;
    if (!imageData) {
      sofaLogger.error("未能生成布料平铺图");
      await updateSofaDesign(design.id, { status: "FAILED" });
      throw new Error("布料平铺图生成失败");
    }
    const fabricPath = await saveBase64Image(imageData, {
      folder: "fabric",
    });
    const updated = await updateSofaDesign(design.id, {
      fabricImagePath: fabricPath,
      status: "FABRIC_READY",
    });
    return { design: updated, fabricPath };
  }

  async getDesign(designId: string) {
    return getSofaDesign(designId);
  }
}

export const sofaGenerationService = new SofaGenerationService();
