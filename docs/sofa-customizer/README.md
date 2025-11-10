# 沙发定制系统方案

本文档介绍了一个端到端的沙发定制方案，涵盖前端界面、后端服务、AI 图像生成以及生产导出的关键环节。系统以本仓库新增的 `SofaGenerationService` 为核心，配合轻量级的 HTTP 接口与静态前端即可完成从款式选择到布料平铺图导出的流程。

## 架构概览

```
┌──────────┐       ┌────────────────────┐       ┌───────────────────┐
│  前端 UI │ ───▶ │ Sofa HTTP 服务端点 │ ───▶ │ OpenAI 图像服务 │
└──────────┘       └────────────────────┘       └───────────────────┘
        │                         │                         │
        │                         ▼                         │
        │               Prisma / SQLite                     │
        │                         │                         │
        ▼                         ▼                         ▼
沙发款式管理           设计记录 & 文件落地             布料生产导出
```

- **前端界面**：提供沙发款式选择、图案上传（Base64）与效果预览。
- **后端服务**：`createSofaServer` 暴露 REST API 处理设计、生成效果图与布料图。
- **数据库**：通过 Prisma/SQLite 存储款式、设计及生成资产路径。
- **AI 生成**：调用 OpenAI `gpt-image-1`（或自定义模型）生成效果图与平铺图。
- **文件落地**：所有生成的图片保存至 `sofa_assets` 目录，可直接下载或交付生产。

## 关键能力映射

| 需求 | 代码入口 | 说明 |
| --- | --- | --- |
| 沙发款式选择与维护 | [`SofaGenerationService.bootstrap`](../../src/services/sofa/customization.ts) | 默认提供三种款式，可通过 `upsertSofaStyle` 扩展 |
| 图案上传与设计创建 | `/api/designs` | 接收 JSON 数据（含 Base64 图案），写入数据库 |
| 沙发效果图生成 | `/api/designs/:id/render` | 触发 `generateRender`，输出 1024² 效果图 |
| 布料平铺图生成 | `/api/designs/:id/fabric` | 触发 `generateFabric`，输出 2048² 平铺图 |
| 生产导出 | `/assets/*` | 生成的图片文件可通过静态路径访问与下载 |

## 运行步骤

1. **准备环境变量**（示例 `.env`）：

   ```bash
   OPENAI_API_KEY=sk-...
   OPENAI_MODEL=gpt-4o
   OPENAI_IMAGE_MODEL=gpt-image-1
   SOFA_ASSET_ROOT=./sofa_assets
   SOFA_SERVER_PORT=8787
   ```

2. **生成数据库结构**：

   ```bash
   npx prisma migrate dev --name sofa_customization
   ```

3. **启动沙发定制服务**：

   ```bash
   node --env-file=.env dist/services/sofa/server.js
   ```

   开发环境可直接使用 TS 源码：

   ```bash
   npx tsx src/services/sofa/server.ts
   ```

4. **访问前端界面**：打开 [`docs/sofa-customizer/index.html`](./index.html) 即可在本地浏览器体验上传、生成与导出流程。

## API 摘要

| Method | Path | Body | 描述 |
| --- | --- | --- | --- |
| GET | `/api/styles` | – | 获取所有可用沙发款式 |
| POST | `/api/designs` | `{ styleSlug, prompt?, patternBase64?, patternMimeType? }` | 创建一个新的沙发定制请求 |
| GET | `/api/designs/:id` | – | 查询设计详情 |
| POST | `/api/designs/:id/render` | – | 生成沙发效果图 |
| POST | `/api/designs/:id/fabric` | – | 生成布料平铺图 |
| GET | `/assets/...` | – | 下载生成的图片资源 |

## 数据库结构

- `SofaStyle`：存放款式元数据（名称、说明、缩略图、可选参数）。
- `SofaDesign`：记录用户输入（文字提示、图案 Base64）与生成结果路径。
- 所有生成记录均包含时间戳，便于追踪设计生命周期。

> 注：SQLite 不支持 Json/Enum，`metadata` 与 `status` 字段以字符串形式保存，并在 TypeScript 层进行 JSON 序列化/反序列化。

## 前端交互亮点

- 使用原生 Web Components 与 `fetch` 完成轻量化实现，无需额外依赖。
- 自动读取款式列表、提交 Base64 图案，并在生成后展示效果图与布料图链接。
- 通过 `download` 按钮直接调用后端静态资源，实现生产文件导出。

## 下一步扩展建议

- **权限与存储**：接入对象存储（S3/OSS）替换本地文件系统，并增加用户鉴权。
- **任务编排**：对接消息队列/任务调度，处理大规模生成任务的排队与监控。
- **平铺算法优化**：在调用 AI 之前，使用图像处理算法（如频域平滑）增强无缝拼接质量。
- **工厂对接**：增加导出格式（如 PDF、TIFF）与生产参数元数据，自动推送至 ERP/生产系统。
