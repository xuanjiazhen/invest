# 3. 上下文与范围

## 3.1 业务上下文

HLE 为已有 ArkTS 宿主的鸿蒙 PC 应用生成 C++ 绑定。开发者选择 SDK 和 Kit，将生成物接入工程，在业务代码中包含 C++ 头并直接调用绑定。标准工程的启动接入交付 `hle::Session&`，业务代码使用 C++ 参数、结果和回调。

![业务上下文](diagrams/context-business.svg)

[图源](diagrams/context-business.puml)

### 外部接口

| Interface ID | Partner | What Goes In (to system) | What Goes Out (from system) |
| --- | --- | --- | --- |
| IF-01 | HarmonyOS SDK | 目标 SDK 的 `.d.ts`、`.d.ets`、Kit 声明与被引用的类型 | — |
| IF-02 | C++ 开发者、CI | HLE 命令行及工程配置，选择 C++ 目标、SDK、Kit 和输出目录 | 退出状态 |
| IF-03 | 宿主项目构建 | 生成物接入配置 | C++14 公开头、私有实现、运行时支撑库和构建描述 |
| IF-04 | C++ 开发者、CI | — | 按签名定位的诊断、支持清单和阶段耗时 |
| IF-05 | 与目标 SDK 匹配的 TypeScript 解析器 | HLE 声明前端提交的源文件与解析选项 | AST、解析诊断和语义查询结果 |
| IF-06 | 目标 SDK 的 Node-API | 私有运行时的加载、调用、转换与调度请求 | 平台状态、运行时值和异步完成 |
| IF-07 | 设备上的 ArkTS SDK 模块 | 运行时支撑库发出的实际 SDK 调用或注册请求 | SDK 返回值、业务错误和回调 |
| IF-08 | 应用 C++ 业务代码 | 通过生成声明传入会话、类型化实参及回调 | C++ 结果、Promise、类型化代理、操作或订阅句柄 |

### 应用接入

构建侧接入 IF-03。业务侧只使用 IF-08。以下调用对应 `@kit.ArkTS` 的 `util.parseUUID`，会话由工程的启动接入传入。[Kit 导出声明](https://github.com/openharmony/interface_sdk-js/blob/master/kits/%40kit.ArkTS.d.ts) · [API 声明](https://github.com/openharmony/interface_sdk-js/blob/master/api/%40ohos.util.d.ts)

```cpp
#include <hle/arkts.h>
#include <iostream>
#include <string>

bool PrintUuidSize(hle::Session& session, const std::string& uuid)
{
    const auto bytes = hle::ArkTS::util::parseUUID(session, uuid);
    if (!bytes) {
        std::cerr << bytes.error().message << '\n';
        return false;
    }
    std::cout << bytes.value().size() << '\n';
    return true;
}
```

标准工程使用生成的宿主接入。SDK 导入、注册和参数转换由生成物与运行时支撑库完成，业务开发者只编写 C++ 调用。自定义宿主在启动时提供会话所需的环境与上下文。业务签名和错误契约保持一致。[运行视图](06-runtime-view.md)

## 3.2 技术上下文

构建期由 `hle` 选择 C++ 目标并复用 HLE 声明前端。共享解析器从目标 SDK 生成逐文件 JSON，C++ 适配层整理为带版本的中间表示，再解析 Kit 公开路径与跨文件依赖。宿主工程编译生成的 C++ 实现与支撑库，并接入生成的 SDK 注册与模板入口。运行期，私有支撑库通过已有 ArkTS 环境执行 SDK 调用。

![技术上下文](diagrams/context-technical.svg)

[图源](diagrams/context-technical.puml)

### 技术接口细节

| Interface ID | Technology | Protocol | Format | Endpoint / Port | Authentication |
| --- | --- | --- | --- | --- | --- |
| IF-01 | 文件系统 | 本地读取 | SDK 声明与 Kit 导出 | 配置的 SDK 路径 | 不适用 |
| IF-02 | 进程启动 | 命令行和工程配置 | 参数、配置、退出状态 | `hle` | 不适用 |
| IF-03 | 文件系统与构建系统 | 生成与编译链接 | C++14 头和实现、运行库、宿主接入、CMake 与清单 | 输出目录 | 不适用 |
| IF-04 | 文件系统与标准输出 | 诊断与度量 | 文本、JSON | 控制台和报告文件 | 不适用 |
| IF-05 | HLE 声明前端 | Node.js 模块调用 | TypeScript 编译器 API | 与目标 SDK 匹配的解析器 | 不适用 |
| IF-06 | 私有运行实现 | 进程内调用 | SDK Node-API ABI | `libace_napi.z.so` | 不适用 |
| IF-07 | ArkTS SDK 模块 | 既有宿主环境内的调用和事件 | SDK 声明与运行契约 | 已解析的模块与接收者 | 继承宿主身份、权限和设备能力 |
| IF-08 | 应用 C++ | 进程内调用 | C++14 类型与 `hle::` 公共类型 | 生成头与链接后的绑定 | 继承宿主身份 |

## 3.3 首期范围

| 范围 | 边界 |
| --- | --- |
| SDK 签名 | 在目标鸿蒙 PC 上可用的非 UI Public API，按 Top 10 Kit 的冻结用例验收。应用能力和权限仍由 SDK 与平台约束。 |
| HLE 扩展 | 共用 ArkTS 声明分析与逐文件中间表示。仓颉出码由现有后端承担。 |
| 应用宿主 | DevEco 工程或已具备 ArkTS 入口的 Qt 集成工程。构建、签名与部署由宿主工具链承担。 |
| 特殊接入 | 自定义宿主的启动与上下文规则由其集成层处理。独立命令行程序的 ArkTS 运行时启动、反向绑定和 ArkUI 声明属于首期范围之外的场景。 |
