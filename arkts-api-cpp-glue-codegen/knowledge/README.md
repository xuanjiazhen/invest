# 背景知识库 · 索引

本目录收录"基于 ArkTS API 的 C++ 胶水代码生成工具"设计所需的背景知识。每个条目只陈述可由所列来源直接核验的事实。来源编号与版本见 `../plan.spec.md` 第 3 节，采集日期 2026-12-04。

## 条目

| 文件 | 内容 | 来源 |
|---|---|---|
| `01-reference-hle.md` | 参考实现 HLE 的定义、命令行、处理流程、中间表示、类型映射、生成模式、运行时辅助代码、测试语料 | S1 |
| `02-arkts-api-declarations.md` | SDK 声明文件的目录与规模、API 参考的文档约定、本机普查结果、导出结构与命名空间、解析器行为 | S2、S3、`../evidence/` |
| `03-cpp-arkts-interop.md` | Node-API 的定位、SDK 头文件、扩展接口与 `@since`、模块加载、运行时、事件循环、线程安全、上下文、Promise、生命周期 | S2、S3 |
| `04-related-tools.md` | napi_generator、仓颉-ArkTS 互操作库 ark_interop、cjbind | S4、S5、S6、S8 |
| `05-arc42.md` | arc42 的 12 个章节、arc42-toolkit 的 skill、约定与一致性检查 | S7 |

## 来源

| 编号 | 来源 | 版本 |
|---|---|---|
| S1 | `Cangjie/cangjie_tools` 的 `hyperlangExtension`，<https://gitcode.com/Cangjie/cangjie_tools/tree/main/hyperlangExtension> | 提交 `967ee19f23d0` |
| S2 | 本机 HarmonyOS SDK，`D:\cangjie-toolchain\commandline\command-line-tools\sdk\default` | 26.0.0.32 Beta2，API 26 |
| S3 | `openharmony/docs`，`zh-cn/application-dev/napi/` 与 `zh-cn/application-dev/reference/`，<https://github.com/openharmony/docs> | 提交 `f41b9345badd` |
| S4 | `openharmony/napi_generator`，<https://github.com/openharmony/napi_generator> | 提交 `42e6d8b204ff` |
| S5 | `openharmony/arkcompiler_cangjie_ark_interop`，<https://github.com/openharmony/arkcompiler_cangjie_ark_interop> | 提交 `2c110ddda855` |
| S6 | `Cangjie-TPC/cjbind`，<https://gitcode.com/Cangjie-TPC/cjbind> | 提交 `0805bbe3be61` |
| S7 | arc42 官网 <https://arc42.org/overview/>；`MSiccDev/arc42-toolkit`，<https://github.com/MSiccDev/arc42-toolkit> | 提交 `97492c34cdbd`，版本 1.1.1 |
| S8 | 本机仓颉 SDK，`C:\Users\xuanj\.cangjie-sdk\26.0.0` | 26.0.0 |

## 普查证据

| 文件 | 内容 |
|---|---|
| `../evidence/census_dts.js` | 只读测量脚本：以 TypeScript 编译器 API 解析 `.d.ts` / `.d.ets`，输出聚合计数 |
| `../evidence/dts-census.json` | 上述脚本对六个范围的输出：声明、类型节点、JSDoc 标签、重载、枚举、标识符计数 |
| `../evidence/export_census.js` | 只读测量脚本：以同一解析器统计导出形态、顶层声明的到达方式、顶层命名空间与文件名的关系、名称映射的输入特征、`import` 说明符的解析形态，并向类型检查器求枚举成员的常量值 |
| `../evidence/export-census.json` | 上述脚本对 `ohos-api`、`hms-api` 两个范围的输出 |

重新运行：

```sh
node census_dts.js <typescript 模块目录> dts-census.json ohos-api=<SDK>/openharmony/ets/api ohos-arkts=<SDK>/openharmony/ets/arkts ohos-component=<SDK>/openharmony/ets/component ohos-kits=<SDK>/openharmony/ets/kits hms-api=<SDK>/hms/ets/api hms-kits=<SDK>/hms/ets/kits
node export_census.js <typescript 模块目录> export-census.json ohos-api=<SDK>/openharmony/ets/api hms-api=<SDK>/hms/ets/api
```

`<SDK>` 为 `plan.spec.md` 第 3 节所列目录；`<typescript 模块目录>` 为 `<SDK>/openharmony/ets/build-tools/ets-loader/node_modules/typescript`。

## 采集环境

| 项 | 值 |
|---|---|
| 操作系统 | Windows 10.0.26200 x64 |
| Node.js | v24.15.0 |
| 普查用解析器 | TypeScript 4.9.5（SDK `ets-loader` 自带，`ScriptKind.ETS` 取值为 8） |
| Python（arc42-lint） | 3.10.11 |
| PlantUML（架构图渲染） | 1.2026.10，C4 标准库 |
