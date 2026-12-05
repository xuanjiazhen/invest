# 6. 运行视图

## 概述

6.1 和 6.2 描述 HLE 的 C++ 生成目标。6.3 至 6.5 描述鸿蒙 PC 应用使用生成绑定进行同步调用、异步调用和事件订阅。宿主集成在已有 ArkTS 环境就绪后创建会话，业务 C++ 代码通过生成的公开头和 `hle::Session&` 调用 API。

---

## 6.1 全量生成

**Purpose:** 为本次配置的 Kit 生成一组完整、可编译的绑定产物。

**Trigger:** 开发者或 CI 为 HLE 选择 C++ 目标，提供目标 SDK、Kit 和输出配置（IF-02）。

**Participants:** Command-Line Driver、HLE Declaration Front-End、Corpus Linker、Type Mapper、Code Generator、Report Generator。

**Quality goal illustrated:** `#efficient` 单 Kit 生成耗时、`#reliable` 输出可重复。

![运行场景：全量生成](diagrams/runtime-generate-all.svg)

图源：[PlantUML](diagrams/runtime-generate-all.puml)

1. Command-Line Driver 根据配置定位目标 SDK 的 Kit 声明及相关声明文件（IF-01）。
2. HLE Declaration Front-End 通过同一 TypeScript AST 提取共享声明和 C++ 所需元数据（IF-05）。现有解析器输出含 S 表达式的逐文件 JSON，IR Adapter 将该数据和补充元数据转成带版本的规范化 JSON。
3. Corpus Linker 核对 IR 版本，解析跨文件类型和重导出，确定在所选 Kit 下可达的公开签名。
4. Type Mapper 按签名确定 C++ 类型、重载和运行适配规则。对语义不足或无安全映射的签名保留诊断。
5. Code Generator 写出 C++14 公开头、私有实现、构建描述、生成的宿主注册代码和支撑库接入产物（IF-03）。
6. Report Generator 汇总诊断、各签名处置状态及分段耗时。Command-Line Driver 根据配置返回状态（IF-02、IF-04）。

| 故障 | 处理 |
| --- | --- |
| SDK 或 Kit 配置无效 | 返回配置错误，定位缺失项。 |
| 规范化 IR 版本不兼容 | 在生成前终止 C++ 目标并报告前端、后端和格式版本。 |
| 个别声明、模块或其依赖不可映射 | 暂停受影响入口的生成，独立的可生成签名继续输出。 |

---

## 6.2 部分签名不可生成

**Purpose:** 展示声明解析、类型序列化或 C++ 映射存在缺口时的隔离范围。

**Trigger:** 目标 SDK 声明无法构造可靠的 AST，或 HLE 已取得 AST 但现有序列化规则缺少该类型节点的表示，或已完整表示的声明缺少 C++ 映射。

**Participants:** HLE Declaration Front-End、Corpus Linker、Type Mapper、Code Generator、Report Generator、Command-Line Driver。

**Quality goal illustrated:** `#reliable` 输入故障隔离与 `#usable` 诊断定位。

![运行场景：部分签名不可生成](diagrams/runtime-degrade-unsupported.svg)

图源：[PlantUML](diagrams/runtime-degrade-unsupported.puml)

1. HLE Declaration Front-End 记录解析诊断或无法序列化的节点。含缺口的 IR 保留源位置，缺失的类型结构须从原 AST 补齐。IR Adapter 标记无法确认的声明和导入导出边。
2. Corpus Linker 将不可解析项的影响传递到依赖它的公开签名，保留其余已解析的可达签名。
3. Type Mapper 标注映射缺口。Code Generator 只为已确认的签名生成可调用入口。
4. Report Generator 列出 Kit、签名、文件行列、失败阶段与原因（IF-04）。Command-Line Driver 按 [§8.4](08-crosscutting-concepts.md#84-错误处理与容错) 返回状态（IF-02）。

---

## 6.3 运行期同步调用

**Purpose:** 展示业务代码通过生成的类型化 C++ 声明直接调用 SDK。

**Trigger:** 应用的 C++ 入口收到宿主集成提供的有效会话，并在会话所属线程调用绑定（IF-08）。

**Participants:** 应用 C++ 代码、生成绑定、Runtime Support Library、宿主集成和 ArkTS SDK。

```cpp
#include <hle/arkts.h>
#include <cstdint>
#include <string>
#include <vector>

hle::Result<std::vector<std::uint8_t>> DecodeUuid(hle::Session& session, const std::string& uuid)
{
    return hle::ArkTS::util::parseUUID(session, uuid);
}
```

![运行场景：同步调用](diagrams/runtime-sync-call.svg)

图源：[PlantUML](diagrams/runtime-sync-call.puml)

1. 生成绑定按签名使用所属会话。Runtime Support Library 校验线程和会话状态，从注册表取到实际 SDK 导出。
2. 运行库在有效作用域内完成参数封送及 SDK 调用（IF-06、IF-07）。
3. C++ 调用方获得自有字节结果或 `hle::Error`。SDK 异常中的业务码和消息由运行库提取。
4. 工作线程通过显式的 C++ Dispatcher 提交受支持的请求。普通同步入口遇到线程不符时返回 `WrongThread`。

---

## 6.4 运行期异步调用

ArkTS 签名返回 `Promise<T>` 时，C++ 绑定直接返回 `hle::Promise<MappedT>`。应用通过 `then()` 处理成功值，通过 `catchError()` 处理拒绝。使用 `catchError` 是因为 `catch` 是 C++ 关键字。

![运行场景：异步调用](diagrams/runtime-async-call.svg)

图源：[PlantUML](diagrams/runtime-async-call.puml)

1. 应用在会话线程调用生成绑定（IF-08），取得 C++ Promise。会话校验、发起调用或 SDK 同步异常导致的失败也以 Promise 拒绝交付。
2. 运行时支撑库在内部关联 ArkTS Promise（IF-06、IF-07），将完成值转换为 C++ 类型，将拒绝原因转换为 `hle::Error`。
3. 运行库发布首个终态。成功和拒绝处理均在会话线程排队，包括 Promise 已结算后登记的回调。SDK 的后续通知只用于内部清理。
4. 关闭会话时，未结算的 Promise 以 `Closed` 拒绝并唤醒等待线程。会话关闭后停止执行业务回调。[Promise 契约](08-crosscutting-concepts.md#821-promise-契约)

### 6.4.1 对照调用示例

示例使用 `@kit.CoreFileKit` 的 `fileIo.readText(filePath: string, options?: ReadTextOptions): Promise<string>`。这里传入应用有权限读取的沙箱文件路径，省略 `options`。[SDK 声明](https://github.com/openharmony/interface_sdk-js/blob/master/api/%40ohos.file.fs.d.ts)

**ArkTS**

```typescript
import { BusinessError } from '@kit.BasicServicesKit';
import { fileIo } from '@kit.CoreFileKit';

function printText(filePath: string): void {
  fileIo.readText(filePath)
    .then((text: string) => { console.info(text); })
    .catch((error: BusinessError) => { console.error(error.message); });
}
```

**C++14**

生成的 `<hle/corefilekit.h>` 提供 `hle::CoreFileKit::fileIo::readText(session, filePath)`，返回 `hle::Promise<std::string>`。原 SDK 回调重载的 C++ 签名仍带类型化回调参数，可与省略选项或传入 `ReadTextOptions` 的 Promise 重载区分，因此两者沿用 `readText`。会话由宿主启动接入提供。

```cpp
#include <hle/corefilekit.h>

#include <iostream>
#include <string>

void PrintText(hle::Session& session, const std::string& filePath)
{
    hle::CoreFileKit::fileIo::readText(session, filePath)
        .then([](const std::string& text) {
            std::cout << text << '\n';
        })
        .catchError([](const hle::Error& error) {
            std::cerr << error.message << '\n';
        });
}
```

这里成功回调返回 `void`，所以 `then()` 返回 `hle::Promise<void>`。SDK 拒绝或成功回调抛出的 C++ 异常都会传到下游 `catchError()`。表达式结束后，运行库仍持有已登记的回调。

### 6.4.2 工作线程阻塞等待

需要在工作线程顺序处理结果时，可将同一个 `hle::Promise<std::string>` 按值传给工作线程，通过 `waitFor()` 直接得到 `hle::Result<std::string>`。下例由会话线程调用 `StartReadWorker`，宿主在回收线程调用 `JoinReadWorker`。

```cpp
#include <hle/corefilekit.h>

#include <chrono>
#include <iostream>
#include <string>
#include <thread>

std::thread StartReadWorker(hle::Session& session, const std::string& filePath)
{
    auto pending = hle::CoreFileKit::fileIo::readText(session, filePath);
    return std::thread([pending] {
        const auto result = pending.waitFor(std::chrono::seconds(2));
        if (!result) {
            std::cerr << result.error().message << '\n';
            return;
        }
        std::cout << result.value() << '\n';
    });
}

void JoinReadWorker(std::thread& worker)
{
    if (worker.joinable()) {
        worker.join();
    }
}
```

会话线程在等待期间继续处理 ArkTS 事件。会话线程调用 `waitFor()` 会立即收到 `WrongThread`。示例中 2 秒到期返回 `Timeout`，原 Promise 继续结算。由工作线程发起时，先通过 `hle::Dispatcher` 将 SDK 调用投递到会话线程。若选择 SDK 自有的同步版本，则直接调用 `fileIo.readTextSync` 的生成绑定。

---

## 6.5 事件订阅与注销

**Purpose:** 展示业务端使用 C++ 回调和订阅句柄管理持续事件。

**Trigger:** 应用按生成接口订阅事件。例：`@kit.BasicServicesKit` 的 `emitter.on<T>` 和 `off<T>` 接收字符串事件 ID 和 `Callback<GenericEventData<T>>`。仅在 `T` 已明确且具备映射时生成类型化订阅入口。

**Participants:** 应用 C++ 代码、生成绑定、Runtime Support Library、ArkTS SDK。

![运行场景：事件订阅与注销](diagrams/runtime-event-subscription.svg)

图源：[PlantUML](diagrams/runtime-event-subscription.puml)

1. 应用传入事件标识和 C++ 回调（IF-08）。生成绑定按 SDK 契约注册，并返回 C++ 订阅句柄。
2. 运行库保存注销所需的原始函数身份。事件到达时，运行库检查订阅与会话状态，转换载荷并交付 C++ 回调（IF-06、IF-07）。
3. 应用注销或会话关闭时，运行库先使本地订阅失效，再按 SDK 契约注销原回调。迟到事件停止向业务交付。
4. 注册或注销发生 SDK 错误时，运行库返回或记录可定位的 C++ 错误。已失效订阅的重复关闭按幂等处理。
