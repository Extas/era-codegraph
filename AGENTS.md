# era-codegraph 仓库约定

本仓是基于 `colbymchenry/codegraph` 的个人 Era / Emuera 静态分析与代码图谱 fork，使用 `git` 管理版本（`origin` 为 `Extas/era-codegraph`，只读维护上游 `upstream` 为 `colbymchenry/codegraph`，当前合并基线 `01a49312`）。功能说明见 [README.md](README.md)，上游引擎分层与测试参考见 [docs/upstream-guide.md](docs/upstream-guide.md)。

## 维护边界与架构不变量

- **本仓维护范围**：`src/era/`、`scripts/era/`、`__tests__/era.test.ts`（及夹具 `__tests__/fixtures/era-game/`），以及 [src/era/index.ts](src/era/index.ts) 列出的上游接缝。非接缝处的解析、消解、安装器与测试文件保持与 `upstream/main` 一致（LF 换行，`core.autocrlf=false`），不在本仓修改通用规则或删改上游单测；上游的发版、`CHANGELOG.md` 与付费 Agent A/B 流程不适用于本仓。
- **只读热路径惰性边界**：`src/index.ts`、`src/file-limits.ts`、`src/mcp/answer-freshness.ts` 与 `src/upgrade/` 仅导入零重依赖的 `src/era/source.ts`；默认引擎词汇 JSON（`src/era/profiles/emuera-1824-ee55.json`）仅在首次调用 `getEraProfile()` 时按需读取（由 `src/era/bundled-profile.ts` 触发 `tsc` 拷贝至 `dist/`），不得在只读 CLI/MCP 启动或非 Era 仓库索引时加载提取器或写入 `era_profile` 元数据。
- **Era 解析与解码契约**：
  - 仅识别游戏根目录 `ERB/**/*.{erb,erh}`（上限 16 MB；无 Era 标记且含 `<%` 的模板除外）、根目录 `CSV/*.csv` 引擎词汇表及任意深度 `CSV/**/Chara*.csv` 角色表。
  - `decodeEraSourceBytes` 统一供索引、源码展示与新鲜度哈希使用：严格 UTF-8 优先，非法字节回退严格 CP932（Shift-JIS），带 UTF-8 BOM 时锁定 UTF-8 不回退。
  - 默认引擎词汇来自 Emuera 1.824 EEv55，可通过环境变量 `CODEGRAPH_ERA_PROFILE` 指定绝对路径 JSON 覆盖；索引仅在存在 Era 目录时向 `metadata` 写入 64 字节 SHA-256 摘要。

## 构建、测试与本机部署

- **Node 运行时约束**：部署与运行要求 Node `>=22.13.0 <25.0.0`（免实验开关 `node:sqlite`，且 Node 25+ 存在 V8 WASM JIT Zone 崩溃并被拦截）。本机系统 `scoop` 默认 `node` 若为 25+（如 `26.x`），运行 `vitest` 或 `deploy.ps1` 时显式指定 Node 22/24 二进制（如已部署的 `$env:LOCALAPPDATA\codegraph\current\node.exe`）。
- **常用命令**：
  ```powershell
  # 使用本机已部署的 Node 24 运行 Era 契约与接缝回归测试
  & "$env:LOCALAPPDATA\codegraph\current\node.exe" ./node_modules/vitest/vitest.mjs run __tests__/era.test.ts __tests__/resolution-file-read.test.ts __tests__/lazy-engine.test.ts

  # 编译 TypeScript、拷贝 schema.sql / *.wasm 并构建 viewer 至 dist/
  npm run build

  # 从反编译的 Emuera C# 源码生成引擎词汇 profile
  node scripts/era/build-engine-profile.mjs --src <反编译源码目录> --engine <Emuera.exe> --id <profile-id> --out <profile.json>

  # 构建 Windows x64（含 Rust codegraph-kernel）并直接部署至 %LOCALAPPDATA%\codegraph\current\lib-era
  pwsh scripts/era/deploy.ps1 -NodePath "$env:LOCALAPPDATA\codegraph\current\node.exe"
  ```
- **部署与远端同步**：
  - 本机更新统一走 `scripts/era/deploy.ps1`（内部直调 `$node` 执行 `npm-cli.js` 与 `tsc`，可通过 `CARGO_TARGET_DIR` 复用 Rust 编译缓存）；带 `-era` 版本后缀的构建自动禁用上游更新检查并拒绝 `codegraph upgrade`。
  - 同步上游时先 `git fetch origin upstream`，在不改写已发布历史的前提下合并 `upstream/main`，迁移接缝调用并跑通上述回归单测；仅向 `origin/main` 推送。
