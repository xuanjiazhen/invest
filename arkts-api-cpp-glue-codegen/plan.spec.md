# 基于 ArkTS API 的 C++ 胶水代码生成工具 · 规划

## 1. 交付件

| 阶段 | 产物 | 形式 | 内容 |
|---|---|---|---|
| 准备 | arc42-toolkit 的 14 个 skill | 安装到用户技能目录 | `arc42-section-01` … `arc42-section-12`、`arc42-review`、`arc42-lint` |
| 需求 | `req.spec.md` | 文档 | 原始需求、拆解、澄清记录 |
| 规划 | `plan.spec.md` | 文档 | 本文件：交付件、采集口径、文档约定、边界 |
| 知识库 | `knowledge/*.md` | 文档集 | 只陈述可核验事实的背景知识，每条注明来源 |
| 证据 | `evidence/census_dts.js`、`evidence/dts-census.json`、`evidence/export_census.js`、`evidence/export-census.json` | 测量脚本与其输出 | 对 SDK 声明文件的只读普查：声明普查覆盖六个范围，导出结构普查覆盖 `ohos-api` 与 `hms-api`；脚本可重新运行得到相同口径的输出 |
| 需求整理 | `requirements.md` | 文档 | 问题陈述、干系人、功能需求、质量目标、约束、待决事项；每条标注来源 |
| 架构设计 | `docs/01-…` 至 `docs/12-…`、`docs/README.md`、`docs/diagrams/*.puml` 与 `*.svg` | arc42 文档集 | 按 arc42-toolkit 模板组织 |

## 2. 阶段顺序

| 阶段 | 内容 | 完成判据 |
|---|---|---|
| 阶段一 | 需求收集与背景知识库建立 | `knowledge/` 每个条目均有来源；`requirements.md` 中每条需求均标注来源；待决事项已列出 |
| 阶段二 | 架构设计 | 12 个 arc42 章节成文，跨章节标识一致，通过 `arc42-lint` 规则 |

## 3. 背景知识采集口径

采集日期：2026-12-04。

| 编号 | 来源 | 版本 | 用途 |
|---|---|---|---|
| S1 | `Cangjie/cangjie_tools` 仓库 `hyperlangExtension` 目录 | 提交 `967ee19f23d0` | 参考实现 HLE 的定义、结构、中间表示、类型映射 |
| S2 | 本机 HarmonyOS SDK（`sdk-pkg.json`：`26.0.0.32`，Beta2，`apiVersion` 26） | API 26 | 声明文件目录结构、NDK 头文件 |
| S3 | `openharmony/docs` 仓库 `master` 分支 | 提交 `f41b9345badd` | N-API 指南、API 参考约定、SysCap 指南 |
| S4 | `openharmony/napi_generator` 仓库 `master` 分支 | 提交 `42e6d8b204ff` | 同类工具的定位与功能 |
| S5 | `openharmony/arkcompiler_cangjie_ark_interop` 仓库 `master` 分支 | 提交 `2c110ddda855` | 仓颉-ArkTS 互操作库的定义与结构 |
| S6 | `Cangjie-TPC/cjbind` 仓库 | 提交 `0805bbe3be61` | C 头文件到仓颉绑定生成器的定义 |
| S7 | arc42 官网、`MSiccDev/arc42-toolkit` 仓库 | 提交 `97492c34cdbd` | 架构文档模板与工具约定 |
| S8 | 本机仓颉 SDK `26.0.0` | 26.0.0 | `ohos.ark_interop` 包的存在形态 |

普查口径（`evidence/census_dts.js`）：

| 标签 | 根目录（相对 SDK 的 `default/`） | 文件数 |
|---|---|---|
| `ohos-api` | `openharmony/ets/api` | 749 |
| `ohos-arkts` | `openharmony/ets/arkts` | 4 |
| `ohos-component` | `openharmony/ets/component` | 121 |
| `ohos-kits` | `openharmony/ets/kits` | 47 |
| `hms-api` | `hms/ets/api` | 194 |
| `hms-kits` | `hms/ets/kits` | 56 |

- 解析器：SDK 自带 `openharmony/ets/build-tools/ets-loader/node_modules/typescript`，版本 `4.9.5`，`ScriptKind.ETS` 取值为 8。
- 脚本只读取被扫描文件；输出为聚合计数，不含声明文件正文。
- 导出结构普查（`evidence/export_census.js`）覆盖 `ohos-api` 与 `hms-api` 两个范围，统计导出形态、顶层声明的到达方式、顶层命名空间与文件名的关系、名称映射的输入特征、`import` 说明符的解析形态、枚举成员的常量值。

事实性约定：`knowledge/` 只写可由上表来源直接核验的内容；设计判断只出现在 `docs/`。

## 4. 架构文档约定

- 结构：arc42 的 12 个章节，每章一个文件 `docs/NN-<名称>.md`，`docs/README.md` 为入口。
- 图：C4 PlantUML，单独存放于 `docs/diagrams/`，正文只引用、不内联。
- 标识：接口 `IF-xx`、质量场景 `QS-xx`、架构决策 `ADR-xxx`、风险 `RISK-xx`、技术债 `DEBT-xx`。
- 质量属性标签：Q42 的 8 个属性 `#reliable` `#flexible` `#efficient` `#usable` `#safe` `#secure` `#suitable` `#operable`。
- 详细程度：ESSENTIAL，另对 3 个构建块给出 Level 2（工作假设，见 `req.spec.md` 澄清记录）。

## 5. 边界

- 本任务不包含工具实现代码。`evidence/census_dts.js` 与 `evidence/export_census.js` 是为知识库做统计的测量脚本，不是被设计工具的组成部分。
- `*-slides.html` 与 `index.html` 卡片在架构设计经人工评审后另行安排。

## 6. 验证

- [x] 14 个 skill 可被 ZCode 识别。
- [x] `knowledge/` 条目逐条带来源编号。
- [x] `evidence/census_dts.js` 可重新运行，输出与 `dts-census.json` 口径一致。
- [x] `evidence/export_census.js` 可重新运行，输出与 `export-census.json` 口径一致。
- [ ] `requirements.md` 中待确认事项得到人工答复并回填来源。
- [x] `docs/` 通过 arc42-lint 的 5 条规则。
- [x] `docs/diagrams/` 的 14 张图以 PlantUML 渲染为 SVG：文件以 `<svg xmlns=` 开头，单张小于 100KB。
- [x] 标识（IF、ADR、QS、RISK、DEBT）、章节引用、本地链接与图引用的一致性检查通过。
- [x] 按 `AGENTS.md` 的关键词清单扫描全部交付文件，无命中。
