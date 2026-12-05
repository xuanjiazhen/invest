# 10. 质量需求

## 概述

本章给出 10 个质量场景，覆盖第 1.2 节的 5 个质量目标，每个场景都有可度量的判据。工具尚未实现，全部数值是提案值，全部场景的当前状态都是未度量，列在 10.3。场景与第 8 章的概念、第 9 章的决策的对应关系在各场景的 References 行。

See Section 1.2 for the top-priority quality goals that drive the key architectural decisions.

---

## 10.1 质量需求概览

| Q42 Property | Scenarios | Notes |
|---|---|---|
| `#suitable` | QS-01, QS-02 | 解析覆盖；生成代码可编译 |
| `#reliable` | QS-03, QS-04, QS-05 | 输出确定；不支持语法与损坏输入；注释注入 |
| `#efficient` | QS-06, QS-07 | 全量生成耗时；增量生成耗时 |
| `#usable` | QS-08, QS-09 | 上手命令数；诊断定位精度 |
| `#flexible` | QS-10 | 新增输出形态不改前端 |

---

## 10.2 质量场景

### QS-01: 全量 SDK 解析覆盖

| Attribute | Value |
|-----------|-------|
| **Quality property** | `#suitable` — 解析覆盖 |
| **Priority** | High |
| **Source** | 开发者或持续集成以 `openharmony/ets/api` 全量目录为输入 |
| **Stimulus** | 749 个声明文件，19,041 条声明，12,490 个函数签名 |
| **Environment** | 开发机，Node.js 20 及以上，冷缓存 |
| **System response** | 每个文件产出中间表示；语法诊断只影响所在文件；进程正常结束 |
| **Measure** | 748 个文件无语法诊断；1 个文件（`@ohos.annotation.d.ets`）给出 6 条带行、列的诊断，且其中可解析的声明进入中间表示；退出码只取 0 至 3 |

**References:** 第 6.1、6.2 节；第 8.1 节；ADR-002、ADR-009

---

### QS-02: 生成代码可编译

| Attribute | Value |
|-----------|-------|
| **Quality property** | `#suitable` — 生成代码可编译 |
| **Priority** | High |
| **Source** | 持续集成在每次生成后编译生成物 |
| **Stimulus** | 对测试语料（从 SDK 中选取的不少于 30 个模块）生成的全部 C++ 文件 |
| **Environment** | NDK 自带的 clang，`-Wall -Wextra`，三种目标架构 |
| **System response** | 生成物与运行时支撑库编译、链接通过 |
| **Measure** | 测试语料上通过率 100%，警告数 0；对全量目录的通过率与警告数记录为基线 |

**References:** 第 8.2 节；ADR-006、ADR-009

---

### QS-03: 输出确定

| Attribute | Value |
|-----------|-------|
| **Quality property** | `#reliable` — 输出确定 |
| **Priority** | High |
| **Source** | 使用者在版本管理中保存生成物 |
| **Stimulus** | 同一输入、同一工具版本连续运行两次，两次之间更换工作目录 |
| **Environment** | 开发机与持续集成节点各做一组 |
| **System response** | 两次运行的生成物逐字节相同 |
| **Measure** | 除 `report.json` 外，输出目录中全部文件的 SHA-256 相同 |

**References:** 第 8.6 节；ADR-010

---

### QS-04: 不支持语法与损坏输入

| Attribute | Value |
|-----------|-------|
| **Quality property** | `#reliable` — 对异常输入的健壮性 |
| **Priority** | High |
| **Source** | 输入目录中含异常文件 |
| **Stimulus** | 解析器不接受的语法；非 UTF-8 编码的文件；被截断的文件；语法诊断数超过阈值的文件 |
| **Environment** | 正常运行 |
| **System response** | 受影响的文件被记为降级或跳过，其余文件照常生成；报告列出每个受影响的文件 |
| **Measure** | 退出码只取 0 至 3，不出现未捕获的异常或信号；文件级错误的诊断定位到文件，声明级错误的诊断定位到 `文件(行,列)` |

**References:** 第 6.2 节；第 8.4 节；ADR-009

---

### QS-05: 注释注入

| Attribute | Value |
|-----------|-------|
| **Quality property** | `#reliable` — 对注入内容的健壮性 |
| **Priority** | Medium |
| **Source** | 声明文件中的注释与字符串字面量 |
| **Stimulus** | JSDoc 与字符串字面量中含 `*/`、行尾反斜杠、`#include` 指令、控制字符、非 ASCII 字符 |
| **Environment** | 正常运行 |
| **System response** | 这些内容经转义后进入注释或字符串字面量，不改变生成代码的结构 |
| **Measure** | 生成代码在 NDK 下编译通过；被注入的行不作为代码出现；每个被转义的名称都可以在映射计划中查到原名 |

**References:** 第 8.5 节；Text Sanitizer

---

### QS-06: 全量生成耗时

| Attribute | Value |
|-----------|-------|
| **Quality property** | `#efficient` — 全量生成耗时 |
| **Priority** | High |
| **Source** | 开发者或持续集成以全量目录为输入 |
| **Stimulus** | 749 个声明文件，12,490 个函数签名 |
| **Environment** | 参考机器：8 物理核、16 GB 内存、固态硬盘；冷缓存 |
| **System response** | 前端并行解析，后端并行生成 |
| **Measure** | 从进程启动到报告写完，墙钟时间不超过 10 秒；取 3 次运行的中位数 |

**References:** 第 7.1 节；第 5.1 节；ADR-001

---

### QS-07: 增量生成耗时

| Attribute | Value |
|-----------|-------|
| **Quality property** | `#efficient` — 增量生成耗时 |
| **Priority** | Medium |
| **Source** | 开发者在全量生成之后修改声明文件 |
| **Stimulus** | 全量目录中有 1 个文件的内容变化后再次运行 |
| **Environment** | 参考机器；中间表示缓存为热 |
| **System response** | 只有内容变化的文件被重新解析；只有内容变化的输出文件被重写 |
| **Measure** | 墙钟时间不超过 3 秒；未受影响的输出文件的修改时间不变 |

**References:** 第 8.9 节

---

### QS-08: 上手命令数

| Attribute | Value |
|-----------|-------|
| **Quality property** | `#usable` — 上手 |
| **Priority** | Medium |
| **Source** | 第一次使用本工具的 C++ 开发者 |
| **Stimulus** | 从取得发布包到生成第一个模块并把它编译进自己的工程 |
| **Environment** | 已安装 Node.js 20 与 NDK 的开发机 |
| **System response** | 安装、生成、编译三步完成 |
| **Measure** | 需要执行的命令不超过 3 条；生成器的每个选项在 `--help` 输出中都有说明 |

**References:** 第 7.1 节；IF-02

---

### QS-09: 诊断定位精度

| Attribute | Value |
|-----------|-------|
| **Quality property** | `#usable` — 诊断定位 |
| **Priority** | Medium |
| **Source** | 阅读报告的开发者或工具维护者 |
| **Stimulus** | 输入中含不可映射的类型、映射后相同的重载、与 C++ 关键字同名的标识符 |
| **Environment** | 正常运行 |
| **System response** | 每条诊断带位置与声明在 ArkTS 中的限定名 |
| **Measure** | 诊断中带 `文件(行,列)` 的比例为 100%；位置与 SDK 编辑器打开该声明文件时看到的行、列一致 |

**References:** 第 8.1 节；第 8.10 节

---

### QS-10: 新增输出形态不改前端

| Attribute | Value |
|-----------|-------|
| **Quality property** | `#flexible` — 后端可替换 |
| **Priority** | Medium |
| **Source** | 工具维护者增加一种输出形态 |
| **Stimulus** | 在后端增加新的输出组件（例如另一种语言的接口声明文件） |
| **Environment** | 正常开发 |
| **System response** | 新组件只读取映射计划 |
| **Measure** | 前端代码的变更行数为 0；`irVersion` 不变；中间表示与现有输出形态的基线比对全部通过 |

**References:** 第 5.3 节；ADR-001、ADR-003

---

## 10.3 Aspirational Scenarios (Not Yet Met)

全部场景的当前状态都是未度量，原因是工具尚未实现。每次架构评审时复核本表；原型完成后把实测值回填到各场景的 Measure 行。

| ID | Scenario | Current State | Target | What Needs to Change |
|----|----------|--------------|--------|----------------------|
| QS-01 | 全量 SDK 解析覆盖 | not measured | 748 / 749 个文件无语法诊断 | 实现前端；`export @interface` 语法需要解析器支持 |
| QS-02 | 生成代码可编译 | not measured | 测试语料 100%，全量 100% | 实现类型映射与生成器；全量通过率取决于降级规则在全部类型上的效果 |
| QS-03 | 输出确定 | not measured | 两次运行逐字节相同 | 实现排序与转义规则 |
| QS-04 | 不支持语法与损坏输入 | not measured | 退出码只取 0 至 3 | 实现诊断与恢复路径 |
| QS-05 | 注释注入 | not measured | 生成代码编译通过 | 实现 Text Sanitizer |
| QS-06 | 全量生成耗时 | not measured | 不超过 10 秒 | 实现并行；数值待原型校准 |
| QS-07 | 增量生成耗时 | not measured | 不超过 3 秒 | 实现中间表示缓存 |
| QS-08 | 上手命令数 | not measured | 不超过 3 条 | 打包 npm 包与预编译后端 |
| QS-09 | 诊断定位精度 | not measured | 100% | 中间表示携带源位置 |
| QS-10 | 新增输出形态不改前端 | not measured | 前端变更 0 行 | 中间表示的字段集合稳定 |
