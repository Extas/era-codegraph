# Era CodeGraph

基于 [CodeGraph](https://github.com/colbymchenry/codegraph) 的个人 Era / Emuera 代码研究 fork。维护层为 `src/era/`、`scripts/era/`、Era 测试和 `src/era/index.ts` 列出的上游接口接缝；其余解析器、语法与构建产物沿用上游。

## Era 解析

- 识别游戏根目录 `ERB/` 下的 ERB/ERH、`CSV/` 根目录的引擎词汇表，以及 `CSV/` 任意深度的 Chara 表。
- 将名称和数字下标解析到同一 `ERA::SLOT`，保留变量读写、角色初值与原始下标链。
- 插值调用产生候选集，不把静态推断当成实际运行调用。ERB 脚本上限为 16 MB。
- 默认词汇来自 Emuera 1.824 EEv55；其他引擎可通过 `CODEGRAPH_ERA_PROFILE` 指向绝对路径的 JSON profile。
- 解码由同一入口供索引、源码展示和新鲜度哈希使用：严格 UTF-8，非法字节回退到严格 CP932（Shift-JIS）；UTF-8 BOM 固定选择 UTF-8，不以解析错误触发回退。CSV/profile 更新使同实例 sync 重解析受影响 Era 文件。CSV 原文只分行一次，行数与字段解析复用同一数组，不额外创建 ERB 注释解析对象。
- CSV 数字下标取最后一行；最终槽位重名时，名称查找取最小数字下标。名称保留原始空白，冲突行、行号和重复下标警告仍留在图中，不增设 trim 别名。

已有本地构建时，在游戏目录运行 `codegraph init` 建立索引；`codegraph explore "EXEC_COM"` 查询符号与调用关系，`codegraph serve --mcp` 提供 MCP 服务。通用 CLI 与库接口见[上游文档](https://colbymchenry.github.io/codegraph/)。

## 引擎词汇与本机构建

`node scripts/era/build-engine-profile.mjs --src <反编译源码目录> --engine <Emuera.exe> --id <profile-id> --out <profile.json>` 从引擎源码提取变量、CSV 绑定、指令、内置方法和角色表键。`--engine` 仅提供引擎名称；可用 `--fileVersion`、`--productVersion` 记录版本。输出直接覆盖目标，不读取或计算引擎二进制摘要。

`pwsh scripts/era/deploy.ps1 -InstallRoot <目标目录>` 使用已有 Node、npm、Cargo/MSVC 构建 Windows x64 版本并写入 `current/lib-era`。重复运行会覆盖此目录中的对应文件和启动器，占用与权限错误直接返回。`CARGO_TARGET_DIR` 可指定 Rust 构建目录。

运行要求为 Node `>=22.13.0 <25.0.0`，最低版本依据 [Node SQLite 文档](https://nodejs.org/docs/latest-v22.x/api/sqlite.html) 的免实验开关接口。源码入口是本仓库 `src/`；编译 CLI 入口为 `dist/bin/codegraph.js`，源码改动不会自动更新它；部署入口是目标目录 `current/bin/codegraph.cmd`（或同名 shell launcher），调用 `current/node.exe` 和 `current/lib-era/dist/bin/codegraph.js`，不使用系统 Node。

当系统默认 `node` 为 25+ 时，可显式指定本机 Node 22/24 二进制部署（如复用已安装的运行时）：`pwsh scripts/era/deploy.ps1 -NodePath "$env:LOCALAPPDATA\codegraph\current\node.exe"`。`-NodePath` 直接驱动构建子进程（`npm-cli.js` 与 `tsc`）及随包分发的运行时，同路径时自动跳过 `node.exe` 自拷贝，并在退出时还原进程 PATH。

`install.ps1`、`install.sh` 面向上游发行版；由 `deploy.ps1` 构建的 `-era` 版本会自动关闭上游更新检查并拒绝 `codegraph upgrade`，避免覆盖 `lib-era`。

CSV/解码语义依据为引擎 `ConstantData.loadDataTo`（数字行覆盖，再按数字升序构建 `nameToIntDics`）和 `EncodingHandler.DetectEncoding`（验证 UTF-8 后选择 CP932，使用异常回退）。原游戏源码与二进制仅作为只读研究输入。

Era 语义测试位于 `__tests__/era.test.ts`，输入在 `__tests__/fixtures/era-game/`。


## 上游研究资料

测量原件保留在 `docs/benchmarks/`；历史方法、输入与结果见[已发布的 README](https://github.com/Extas/era-codegraph/blob/cb00c7b62353dedf97e3a965011824f715ce9d84/README.md#benchmark-results)。这些是上游特定环境的结果，不是本机性能承诺。
