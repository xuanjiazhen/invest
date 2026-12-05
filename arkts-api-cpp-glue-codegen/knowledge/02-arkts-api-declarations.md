# ArkTS API 声明文件：目录、文档约定与本机普查

来源 S2、S3，以及 `../evidence/dts-census.json`（普查脚本 `../evidence/census_dts.js`）与 `../evidence/export-census.json`（导出结构普查脚本 `../evidence/export_census.js`）。普查口径见 `../plan.spec.md` 第 3 节。

## 1. SDK 中的声明文件目录（S2）

SDK 根目录：`<command-line-tools>/sdk/default/`。`sdk-pkg.json`：`apiVersion` 26，`version` 26.0.0.32，`releaseType` Beta2。`openharmony/ets/oh-uni-package.json`：`apiVersion` 26，`platformVersion` 26.0.0。

| 路径（相对 `default/`） | `.d.ts` | `.d.ets` | 内容 |
|---|---|---|---|
| `openharmony/ets/api` 顶层 | — | — | 559 个条目：519 个 `@ohos.*`、20 个 `@system.*`，其余为子目录 |
| `openharmony/ets/api` 递归 | 675 | 74 | 子目录含 `@internal`、`ability`、`advertising`、`app`、`application`、`arkui`、`bundle`、`bundleManager`、`commonEvent`、`continuation`、`data`、`device-define`、`global`、`graphics3d`、`multimedia`、`notification`、`security`、`tag`、`wantAgent` |
| `openharmony/ets/arkts` | 0 | 4 | `@arkts.collections`、`@arkts.lang`、`@arkts.math.Decimal`、`@arkts.utils` |
| `openharmony/ets/component` | 121 | 0 | ArkUI 组件声明 |
| `openharmony/ets/kits` | 47 | 0 | 以 `@kit.<名称>.d.ts` 命名 |
| `hms/ets/api` | 164 | 30 | `@hms.*` |
| `hms/ets/kits` | 56 | 0 | 同 `kits` 形态 |

`@kit.AbilityKit.d.ts` 的内容形态：文件头注释带 `@file` 与 `@kit AbilityKit`，其后为若干 `import … from '@ohos.…'` / `'@system.…'` 语句。普查计数：`ohos-kits` 共 515 条 `import`，涉及 508 个模块名，54 处具名 `export`，不含声明；`hms-kits` 共 206 条 `import`，涉及 193 个模块名，61 处具名 `export`。

`docs` 的 SysCap 指南（S3 `reference/syscap.md`）说明：SDK 的 `device-define` 文件夹以 JSON 文件定义各设备类型支持的 SysCap 集合。

## 2. API 参考的文档约定（S3 `reference/development-intro-api.md`）

| 主题 | 文档陈述 |
|---|---|
| 版本标记 | 新增组件或接口在章节开头说明起始 API 版本；已有组件或接口的新增特性在特性后以上标标注 |
| 系统能力 | 系统能力（SystemCapability，简称 SysCap）指操作系统中每一个相对独立的特性；不同设备对应不同的系统能力集，每个系统能力对应多个接口 |
| 服务卡片 | 支持在 ArkTS 卡片 UI 界面中使用的接口添加“卡片能力”标记 |
| 权限 | 调用接口访问受限资源时需要申请对应权限，文档中标注“需要权限：ohos.permission.xxxx” |
| 错误码 | 同步接口的错误通过异常抛出；异步接口的错误包括异常与 rejection；callback 形式的异步接口的错误包括同步抛出的异常（一般为 401）与回调参数中的 `BusinessError` 对象 |
| 应用模型 | 先后提供 FA 模型与 Stage 模型；仅支持其中一种的模块或接口在文档中说明 |
| 系统接口 | 部分接口仅供 OEM 厂商使用，普通应用无法使用；随 DevEco 下载的 SDK 为 public-SDK，不包括系统接口，使用系统接口需替换为 full-SDK，并把 HarmonyAppProvision 中的应用类型字段设置为系统应用 |
| 废弃接口 | 以 `deprecated` 上标标注，并标注废弃起始版本；已标注替代接口的，建议查阅新接口文档 |

SysCap 指南（S3 `reference/syscap.md`）另列出：SDK 由多个功能独立的 Kit 组成；每个 Kit 包含一个或多个 SysCap，每个 SysCap 仅属于一个 Kit；每个 SysCap 标识一个或多个 API 接口。应用侧可用 `canIUse("SystemCapability.…")` 判断 SysCap 是否可用；Native 侧可用 `syscap_ndk.h` 中的 `canIUse`。

## 3. 普查：规模与声明数量

| 指标 | `ohos-api` | `hms-api` | `ohos-component` | `ohos-arkts` |
|---|---|---|---|---|
| 文件数 | 749 | 194 | 121 | 4 |
| 字节数 | 19,133,897 | 5,095,708 | 4,634,710 | 434,927 |
| 行数 | 452,897 | 131,737 | 130,668 | 9,355 |
| `property` | 10,374 | 4,821 | 2,727 | 80 |
| `function` | 3,543 | 839 | 19 | 3 |
| `interface` | 2,164 | 1,067 | 762 | 4 |
| `enum` | 1,219 | 450 | 370 | 4 |
| `class` | 708 | 222 | 267 | 21 |
| `typeAlias` | 601 | 480 | 249 | 16 |
| `variable` | 380 | 283 | 253 | 0 |
| `namespace` | 352 | 206 | 3 | 5 |
| 声明合计 | 19,041 | 8,168 | 4,650 | 133 |

`ohos-api` 中声明最多的文件：`@ohos.multimedia.image.d.ts`（598 条）、`@ohos.sensor.d.ts`（326）、`@ohos.multimedia.media.d.ts`（318）、`@ohos.contact.d.ts`（289）、`@ohos.window.d.ts`（254）。

`ohos-api` 单文件规模分布：

| 指标 | 最小值 | 中位数 | P90 | P95 | 最大值 |
|---|---|---|---|---|---|
| 字节数 | 697 | 6,921 | 57,643 | 115,251 | 561,280 |
| 声明数 | 0 | 8 | 67 | 116 | 598 |
| 函数签名数 | 0 | 3 | 33 | 84 | 387 |

## 4. 普查：结构形态

| 指标 | `ohos-api` | `hms-api` | `ohos-component` |
|---|---|---|---|
| 顶层命名空间名（去重） | 306 | 154 | 3 |
| 命名空间最大嵌套深度 | 2 | 3 | 1 |
| `declare class` | 322 | 42 | 267 |
| `abstract class` | 13 | 4 | 6 |
| 带 `extends` 的接口 | 224 | 105 | 84 |
| 继承多个接口的接口 | 4 | 0 | 3 |
| 带 heritage 的类 | 234 | 98 | 150 |
| `const` 变量声明语句 | 378 | 283 | 253 |
| `import` 声明 | 1,064 | 286 | 0 |
| 其中相对说明符：合计 / 在输入根目录内解析到文件 / 指向根目录之外 | 1,012 / 1,001 / 11 | 1 / 1 / 0 | — |
| 其中以 `@` 开头的模块名：合计 / 在输入根目录内解析到文件 | 52 / 51 | 285 / 57 | — |
| `export *` | 3 | 0 | 0 |
| 具名 `export` | 282 | 11 | 0 |
| `export default` | 410 | 146 | 0 |
| 索引签名 | 50 | 10 | 0 |

`import` 说明符的解析方式：相对说明符按导入文件所在目录解析，以 `@` 开头的模块名按输入根目录解析，目标文件取 `<路径>.d.ts`、`<路径>.d.ets` 或 `<路径>/index.d.ts`。`ohos-api` 中指向 `api` 目录之外的 11 条相对导入，目标为 `../arkts/@arkts.lang`（7 条）、`../arkts/@arkts.collections`（3 条）、`../component/navigation`（1 条）；在根目录内解析不到文件的模块名 1 个：`@ohos.arkui.StateManagement.d.ts` 导入的 `@arkts.collections`。`hms-api` 中有 285 条导入以 `@` 开头，其中 228 条在 `hms/ets/api` 目录内解析不到文件，例如 `@hms.ai.A2A.d.ts` 导入的 `@ohos.app.ability.Want`、`@hms.ai.AICaption.d.ets` 导入的 `@ohos.base`。

## 5. 普查：函数签名

| 指标 | `ohos-api` | `hms-api` | `ohos-component` | `ohos-arkts` |
|---|---|---|---|---|
| 签名总数 | 12,490 | 2,293 | 2,876 | 550 |
| `FunctionDeclaration` | 3,543 | 839 | 19 | 3 |
| `MethodSignature` | 4,797 | 477 | 168 | 2 |
| `MethodDeclaration` | 3,811 | 870 | 2,423 | 491 |
| `Constructor` | 314 | 101 | 116 | 54 |
| `CallSignature` | 23 | 0 | 142 | 0 |
| `ConstructSignature` | 2 | 6 | 8 | 0 |
| 返回 `Promise<T>` | 2,949 | 709 | 14 | 5 |
| 含 `AsyncCallback<T>` 参数 | 1,725 | 123 | 0 | 0 |
| 含函数类型或 `Callback<T>` 参数 | 1,398 | 395 | 325 | 10 |
| 含可选参数 | 1,968 | 339 | 321 | 111 |
| 含联合类型参数 | 381 | 62 | 367 | 16 |
| 含全字面量成员联合类型参数 | 21 | 0 | 0 | 0 |
| 含类型参数 | 58 | 13 | 37 | 36 |
| `static` | 480 | 14 | 69 | 83 |
| 参数个数最大值 | 8 | 7 | 9 | 3 |
| 返回类型为联合类型 | 138 | 18 | 29 | 24 |

| 重载指标 | `ohos-api` | `hms-api` | `ohos-component` |
|---|---|---|---|
| 存在重载的名字 | 1,868 | 182 | 265 |
| 重载带来的额外签名 | 3,175 | 387 | 294 |
| 单个名字的最多签名数 | 65 | 27 | 5 |
| 组内存在参数类型列表完全相同的重载组 | 6 | 2 | 8 |
| 组内同时含 Promise 版与 AsyncCallback 版的重载组 | 1,355 | 78 | 0 |
| 同时有 Promise 版与 AsyncCallback 版的名字 | 1,358 | 80 | 0 |

## 6. 普查：枚举

| 指标 | `ohos-api` | `hms-api` | `ohos-component` | `ohos-arkts` |
|---|---|---|---|---|
| 枚举总数 | 1,219 | 450 | 370 | 4 |
| 带 `declare` | 96 | 35 | 369 | 0 |
| `const enum` | 20 | 0 | 0 | 3 |
| 成员全部为数值 | 1,077 | 410 | 261 | 3 |
| 成员全部为字符串 | 76 | 37 | 12 | 1 |
| 成员无初始化式 | 42 | 0 | 92 | 0 |
| 空枚举 | 3 | 0 | 0 | 0 |
| 含其他初始化式 | 21 | 3 | 5 | 0 |

`ohos-api` 枚举成员初始化式的语法种类：数值字面量 5,552、字符串字面量 1,213、无初始化式 405、前缀一元表达式 379、二元表达式 192、标识符 6。

枚举成员的常量值（导出普查，向类型检查器逐个求值，不含解析失败的文件）：

| 指标 | `ohos-api` | `hms-api` |
|---|---|---|
| 成员总数 | 7,744 | 2,151 |
| 求得数值 / 求得字符串 | 6,134 / 1,210 | 1,973 / 178 |
| 无初始化式，检查器不给值 | 400 | 0 |
| 有初始化式但求不出常量 | 0 | 0 |
| 数值非整数 | 2 | 0 |
| 数值超出 32 位有符号整数范围 | 21 | 0 |
| 数值为负 | 379 | 31 |
| 全部成员求得的枚举 / 部分求得 / 无一求得 | 1,138 / 39 / 41 | 450 / 0 / 0 |

举例：`@ohos.arkui.advanced.FoldSplitContainer.d.ets` 的 `PresetSplitRatio.LAYOUT_2V3 = 0.6666666666666666`（非整数）；`@ohos.bundle.d.ts` 的 `BundleFlag.GET_ALL_APPLICATION_INFO = 4294901760`、`@ohos.multimedia.audio.d.ts` 的 `AudioChannelLayout.CH_LAYOUT_AMB_ORDER1_ACN_SN3D = 17592186048513`（超出 32 位）；`@ohos.router.d.ts` 的 `RouterMode.Standard`（无初始化式）。

## 7. 普查：类型节点

`ohos-api` 全部类型节点按语法种类计数：

| 语法种类 | 出现次数 | 作为类型位置根的次数 |
|---|---|---|
| `TypeReference` | 24,220 | 18,797 |
| `VoidKeyword` | 8,212 | 5,556 |
| `NumberKeyword` | 7,183 | 5,820 |
| `StringKeyword` | 6,772 | 5,335 |
| `LiteralType` | 2,926 | 1,369 |
| `BooleanKeyword` | 2,608 | 2,086 |
| `UnionType` | 1,013 | 917 |
| `FunctionType` | 691 | 682 |
| `ArrayType` | 675 | 520 |
| `TypeLiteral` | 151 | 136 |
| `UndefinedKeyword` | 131 | 0 |
| `BigIntKeyword` | 114 | 99 |
| `TupleType` | 66 | 27 |
| `ObjectKeyword` | 58 | 45 |
| `OptionalType` | 47 | 0 |
| `AnyKeyword` | 44 | 29 |
| `ParenthesizedType` | 13 | 9 |
| `TypeOperator`（`keyof`） | 13 | 5 |
| `IndexedAccessType` | 2 | 0 |
| `IntersectionType` | 2 | 2 |
| `TypeQuery`（`typeof`） | 2 | 0 |
| `NamedTupleMember` | 1 | 0 |

该范围内未出现的类型语法：`ConditionalType`、`MappedType`、`ImportType`、`ConstructorType`、`InferType`、`TemplateLiteralType`、`ReadonlyType`、`RestType`、`TypePredicate`、`ThisType`。

类型引用的泛型实参个数：0 个 15,992 次、1 个 7,986 次、2 个 242 次。被引用最多的类型名：`Promise` 2,998、`AsyncCallback` 1,732、`Array` 1,638、`Callback` 1,313、`Want` 382、`ResourceStr` 351、`T` 348、`Object` 328、`Uint8Array` 319、`ArrayBuffer` 302、`Context` 204、`Record` 148、`ResourceColor` 133、`ValueType` 127、`LengthMetrics` 118、`DataBlob` 117、`ColorMetrics` 116、`RdbPredicates` 114、`image.PixelMap` 111、`Resource` 109。

`ohos-api` 三个类型位置的根节点种类：

| 语法种类 | 参数类型位置 | 返回类型位置 | 属性类型位置 |
|---|---|---|---|
| `TypeReference` | 9,079 | 4,779 | 3,976 |
| `StringKeyword` | 2,491 | 333 | 2,130 |
| `NumberKeyword` | 2,437 | 505 | 2,505 |
| `LiteralType` | 1,280 | 0 | 84 |
| `BooleanKeyword` | 465 | 745 | 833 |
| `UnionType` | 418 | 138 | 232 |
| `ArrayType` | 219 | 78 | 205 |
| `FunctionType` | 206 | 1 | 291 |
| `TypeLiteral` | 108 | 1 | 15 |
| `BigIntKeyword` | 15 | 20 | 64 |
| `ObjectKeyword` | 15 | 0 | 13 |
| `TupleType` | 3 | 2 | 18 |
| `VoidKeyword` | 0 | 5,553 | 0 |
| 无类型标注 | 0 | 335 | 2 |
| `AnyKeyword` | 1 | 0 | 2 |
| `IntersectionType` | 0 | 0 | 2 |
| `ParenthesizedType` | 0 | 0 | 2 |

其他范围的类型语法差异：`hms-api` 含 `ConstructorType` 1 处、`UnknownKeyword` 4 处；`ohos-component` 含 `ImportType` 82 处、`IndexedAccessType` 7 处、`TemplateLiteralType` 6 处、`NamedTupleMember` 2 处、`OptionalType` 2 处，泛型实参个数出现 7 个的引用 2 次；`ohos-arkts` 的 `TypeOperator` 全部为 `readonly`（4 处）。

## 8. 普查：JSDoc 标签

`ohos-api` 的标签出现次数（前 20 项）：

| 标签 | 次数 | 标签 | 次数 |
|---|---|---|---|
| `syscap` | 37,525 | `returns` | 6,948 |
| `since` | 37,192 | `deprecated` | 4,817 |
| `throws` | 25,656 | `useinstead` | 3,895 |
| `param` | 17,758 | `type` | 2,757 |
| `atomicservice` | 16,351 | `permission` | 2,316 |
| `crossplatform` | 12,094 | `ohos` | 700 |
| `stagemodelonly` | 10,517 | `FaAndStageModel` | 614 |
| `default` | 511 | `form` | 453 |

标签名区分大小写：`stagemodelonly` 10,517 次、`StageModelOnly` 128 次、`famodelonly` 350 次、`FAModelOnly` 101 次，分别计数。

带指定标签的声明数（`ohos-api`）：`since` 37,192、`atomicservice` 16,351、`crossplatform` 12,094、`deprecated` 4,817、`useinstead` 3,895、`permission` 2,316、`default` 511、`form` 453、`StageModelOnly` 128。其中 `permission` 标注在 1,332 个函数、874 个方法、63 个属性等声明上。

`@since` 的取值形态：`ohos-api` 为整数 API 版本号（`3` 456 次、`9` 5,314 次、`12` 5,383 次 …）或 `26.0.0`（3,032 次）；`hms-api` 为 `5.0.0(12)` 4,177 次、`4.1.0(11)` 1,788 次、`6.0.0(20)` 1,766 次等带括号版本号的形态。

`@syscap` 取值示例（`ohos-api`）：`SystemCapability.ArkUI.ArkUI.Full` 4,852 次、`SystemCapability.Communication.Bluetooth.Core` 1,472 次、`SystemCapability.Communication.NetStack` 1,278 次。

本机 SDK 六个普查范围的标签计数中均无 `systemapi`。

## 9. 普查：标识符

统计范围为命名空间、接口、类、枚举及其成员、函数、方法、访问器、属性、参数（含函数类型中的参数）、类型别名、变量的名称。

| 范围 | 标识符总数 | 与 C++ 关键字同名 | 含 `$` | 含非 ASCII 字符 |
|---|---|---|---|---|
| `ohos-api` | 53,541 | 63 | 12 | 0 |
| `hms-api` | 14,881 | 11 | 6 | 0 |
| `ohos-component` | 12,178 | 3 | 2 | 0 |
| `ohos-arkts` | 1,302 | 3 | 0 | 0 |

与 C++ 关键字同名的标识符及其出现次数：

| 名称 | `ohos-api` | `hms-api` | 出现位置 |
|---|---|---|---|
| `delete` | 30 | 4 | 方法：`@internal/full/lifecycle.d.ts` 的 `LifecycleData.delete`；`@hms.collaboration.rcp.d.ts` 的 `rcp.Session.delete` |
| `and` | 6 | 1 | 方法：`@ohos.data.dataAbility.d.ts` 的 `dataAbility.DataAbilityPredicates.and`；`@hms.core.deviceCloudGateway.cloudDatabase.d.ts` 的 `cloudDatabase.DatabaseQuery.and` |
| `or` | 6 | 1 | 方法：`@ohos.data.dataAbility.d.ts` 的 `dataAbility.DataAbilityPredicates.or`；`@hms.core.deviceCloudGateway.cloudDatabase.d.ts` 的 `cloudDatabase.DatabaseQuery.or` |
| `register` | 5 | 3 | 函数：`@ohos.continuation.continuationManager.d.ts` 的 `continuationManager.register`；`@hms.security.fido2.d.ts` 的 `fido2.register` |
| `this` | 5 | 0 | 参数：`@ohos.util.json.d.ts` 的 `json.this` |
| `template` | 4 | 0 | 属性：`@ohos.pluginComponent.d.ts` 的 `pluginComponentManager.RequestEventResult.template` |
| `default` | 3 | 0 | 属性：`@ohos.data.distributedData.d.ts` 的 `distributedData.FieldNode.default` |
| `namespace` | 2 | 0 | 参数：`@ohos.xml.d.ts` 的 `xml.XmlDynamicSerializer.namespace` |
| `switch` | 1 | 0 | 属性：`@ohos.arkui.advanced.ComposeListItem.d.ets` 的 `OperateItem.switch` |
| `union` | 1 | 0 | 方法：`@ohos.graphics.drawing.d.ts` 的 `drawing.RectUtils.union` |
| `operator` | 0 | 2 | 属性：`@hms.core.map.mapCommon.d.ts` 的 `mapCommon.Expression.operator` |

`ohos-api` 与 `hms-api` 中，以 `_` 加大写字母开头或含双下划线的标识符均为 0 个。

## 10. 普查：解析器行为

解析器为 SDK 自带的 `openharmony/ets/build-tools/ets-loader/node_modules/typescript`，版本 4.9.5，`ScriptKind.ETS` 取值为 8。

| 范围 | 存在解析错误的文件 | 错误数 |
|---|---|---|
| `ohos-api` | `@ohos.annotation.d.ets` | 6 |
| `ohos-arkts` | `@arkts.lang.d.ets` | 3 |
| `hms-api`、`ohos-component`、`ohos-kits`、`hms-kits` | 无 | 0 |

`@ohos.annotation.d.ets` 含有 `export @interface Available { … }` 形式的声明。

## 11. 普查：导出结构、命名空间与名称映射

数据来自 `../evidence/export-census.json`，范围为 `ohos-api` 与 `hms-api`。

### 11.1 文件类别与 `.d.ets`

| 类别 | `ohos-api` | `hms-api` |
|---|---|---|
| `@ohos.*` | 519（447 个 `.d.ts`、72 个 `.d.ets`） | — |
| `@system.*` | 20（全部为 `.d.ts`） | — |
| `@hms.*` | — | 194（164 个 `.d.ts`、30 个 `.d.ets`） |
| `@internal/*` | 5（全部为 `.d.ts`） | — |
| 其余路径 | 205（203 个 `.d.ts`、2 个 `.d.ets`） | — |

| 指标 | `ohos-api` | `hms-api` |
|---|---|---|
| `.d.ets` 文件数 | 74 | 30 |
| 含 `struct` 声明的 `.d.ets` 文件数 | 55 | 22 |
| `struct` 声明数 | 71 | 24 |
| 含 `struct` 的文件举例 | `@ohos.arkui.advanced.ChipGroup.d.ets`、`@ohos.file.PhotoPickerComponent.d.ets`、`@ohos.multimedia.avCastPicker.d.ets` | `@hms.ai.AICaption.d.ets`、`@hms.core.map.MapComponent.d.ets`、`@hms.hds.HdsSideBar.d.ets` |

### 11.2 导出形态

| 指标 | `ohos-api` | `hms-api` |
|---|---|---|
| 含默认导出的文件 | 466 | 166 |
| 不含默认导出的文件 | 283 | 28 |
| `export default <名称>` 语句 | 410：命名空间 329、类 74、接口 6、未对应到本文件顶层声明 1 | 146：命名空间 144、未对应到本文件顶层声明 2 |
| 文件顶层 `export { … }` 的导出元素 | 83 | 41 |
| 命名空间体内 `export { … }` 的导出元素 | 157 | 0 |
| `export { … } from` 的再导出元素 | 221 | 0 |
| `export *` 语句 | 3 | 0 |
| `export =` 语句 | 0 | 0 |
| `import` 声明 | 1,064 | 286 |
| 其中 `import type` | 338 | 172 |

第 4 节的"具名 `export`"282（`hms-api` 为 11）是 `export { … }` 形式的语句数（含命名空间体内的语句）；本节按元素计数。

未对应到本文件顶层声明的默认导出：`@ohos.multimedia.avCastPicker.d.ets` 的 `AVCastPicker`，`@hms.ai.appController.d.ts` 的 `AppController`，`@hms.hiviewdfx.feedbackService.d.ts` 的 `FeedbackService`。

### 11.3 顶层声明的到达方式

四类到达方式：**默认导出**（内联的 `export default` 声明，或被 `export default <名称>` 引用）；**模块具名导出**（带 `export` 修饰符，或被文件顶层的 `export { … }` 引用）；**进入命名空间**（仅被某个命名空间体内的 `export { … }` 引用，成为该命名空间的成员）；**未被导出引用**。

| 顶层声明形态 | 默认导出 | 模块具名导出 | 进入命名空间 | 未被导出引用 |
|---|---|---|---|---|
| `interface` | 14 | 544 | 14 | 44 |
| `class` | 122 | 299 | 2 | 16 |
| `namespace` | 329 | 1 | 0 | 0 |
| `enum` | 0 | 134 | 4 | 3 |
| `typeAlias` | 0 | 101 | 1 | 46 |
| `variable` | 0 | 37 | 0 | 6 |
| `function` | 0 | 22 | 219 | 0 |

上表为 `ohos-api`。`hms-api` 对应如下：

| 顶层声明形态 | 默认导出 | 模块具名导出 | 进入命名空间 | 未被导出引用 |
|---|---|---|---|---|
| `interface` | 0 | 99 | 0 | 2 |
| `class` | 20 | 51 | 0 | 0 |
| `namespace` | 144 | 10 | 0 | 0 |
| `enum` | 0 | 43 | 0 | 0 |
| `typeAlias` | 0 | 31 | 0 | 10 |
| `variable` | 0 | 11 | 0 | 1 |
| `function` | 0 | 6 | 0 | 0 |

未被导出引用的顶层声明：`ohos-api` 115 个，分布在 39 个文件，例如 `@ohos.app.ability.InsightIntentDecorator.d.ts` 的 `IntentDecoratorInfo`（接口）、`@ohos.arkui.UIContext.d.ts` 的 `ClickEventListenerCallback`（类型别名）、`@ohos.arkui.ArcSwiper.d.ts` 的 `ArcSwiperAttribute`（类）；`hms-api` 13 个，分布在 4 个文件。

经命名空间体内 `export { … }` 进入命名空间的 219 个函数位于 3 个文件：`@ohos.file.fs.d.ts` 118 个、`@ohos.fileio.d.ts` 96 个、`@ohos.document.d.ts` 5 个。`@ohos.document.d.ts` 的形态：顶层 `declare function choose(…)` 与 `declare function show(…)`；命名空间体 `declare namespace document { export { choose }; export { show }; }`；文件末尾 `export default document;`。

模块具名导出的运行期值（类、函数、变量）：

| 文件类别 | `ohos-api` | `hms-api` |
|---|---|---|
| 不含默认导出的文件 | 类 295、函数 22、变量 37 | 函数 6、类 50、变量 11 |
| 含默认导出的文件 | 类 4：`@ohos.animator.d.ts` 的 `SimpleAnimatorOptions`，`@ohos.file.fs.d.ts` 的 `TaskSignal` 与 `AtomicFile`，`@ohos.promptAction.d.ts` 的 `LevelOrder` | 类 1：`@hms.ai.textReader.d.ets` 的 `WindowManager` |

### 11.4 顶层命名空间与文件名

| 指标 | `ohos-api` | `hms-api` |
|---|---|---|
| 无顶层命名空间的文件 | 419 | 40 |
| 恰有 1 个顶层命名空间的文件 | 330 | 154 |
| 有 2 个及以上顶层命名空间的文件 | 0 | 0 |
| 该命名空间可经导出到达的文件 | 330 | 154 |
| 其中命名空间名与文件名末段相同的文件 | 308 | 129 |
| 其中命名空间之外另有默认导出或模块具名导出的顶层声明的文件 | 8 | 3 |
| 上一行文件中，这些顶层声明与命名空间直接成员重名的个数 | 0 | 0 |

命名空间名与文件名末段不同的文件，`ohos-api` 22 个：`@ohos.arkui.observer.d.ts`（`uiObserver`）、`@ohos.convertxml.d.ts`（`xml`）、`@ohos.faultLogger.d.ts`（`FaultLogger`）、`@ohos.file.environment.d.ts`（`Environment`）、`@ohos.file.fileuri.d.ts`（`fileUri`）、`@ohos.file.fs.d.ts`（`fileIo`）、`@ohos.file.statvfs.d.ts`（`statfs`）、`@ohos.fileio.d.ts`（`fileIO`）、`@ohos.fileshare.d.ts`（`fileShare`）、`@ohos.identifier.oaid.d.ts`（`identifier`）、`@ohos.multimedia.avsession.d.ts`（`avSession`）、`@ohos.nearlink.constant.d.ts`（`nearlinkConstant`）、`@ohos.nfc.controller.d.ts`（`nfcController`）、`@ohos.pluginComponent.d.ts`（`pluginComponentManager`）、`@ohos.resourceschedule.systemload.d.ts`（`systemLoad`）、`@ohos.secureElement.d.ts`（`omapi`）、`@ohos.security.certManager.d.ts`（`certificateManager`）、`@ohos.security.certManagerDialog.d.ts`（`certificateManagerDialog`）、`@ohos.statfs.d.ts`（`Statfs`）、`@ohos.telephony.esim.d.ts`（`eSIM`）、`@ohos.usbManager.serial.d.ts`（`serialManager`）、`arkui/FrameNode.d.ts`（`typeNode`）；`hms-api` 25 个，例如 `@hms.core.weather.d.ts`（`weatherService`）、`@hms.health.store.d.ts`（`healthStore`）、`@hms.officeservice.PdfView.d.ets`（`pdfViewManager`）。

命名空间之外另有默认导出或模块具名导出的顶层声明的 8 个文件，`ohos-api` 中为 `@ohos.abilityAccessCtrl.d.ts`、`@ohos.app.ability.wantAgent.d.ts`、`@ohos.file.fs.d.ts`、`@ohos.pluginComponent.d.ts`、`@ohos.promptAction.d.ts`、`@ohos.wantAgent.d.ts`、`@ohos.worker.d.ts`、`arkui/FrameNode.d.ts`；`hms-api` 中为 `@hms.ai.nlp.textProcessing.d.ts`、`@hms.ai.textReader.d.ets`、`@hms.hds.hdsBaseComponent.d.ets`。

### 11.5 接口、类与类型参数

| 指标 | `ohos-api` | `hms-api` |
|---|---|---|
| 接口总数 | 2,164 | 1,067 |
| 只含属性签名的接口 | 1,770 | 989 |
| 含方法签名的接口 | 361 | 73 |
| 含调用签名、构造签名或索引签名的接口 | 33 | 5 |
| 类总数 | 708 | 222 |
| 含构造函数声明的类 | 206 | 76 |
| 带类型参数的接口 / 类 / 类型别名 | 23 / 32 / 12 | 14 / 1 / 1 |
| 类型字面量节点 | 151 | 121 |

### 11.6 名称映射的输入特征

| 指标 | `ohos-api` | `hms-api` |
|---|---|---|
| 含 `$` 的标识符 | 12 | 6 |
| 含 `#` 等其他非标识符字符的标识符 | 71 | 24 |
| 上面两类中位于不含 `struct` 的文件的标识符 | 0 | 0 |
| 含 `$` 或其他非标识符字符的标识符举例 | `@ohos.arkui.advanced.ChipGroupV2.d.ets` 的 `$items`、`##storage` | `@hms.hds.HdsSideBar.d.ets` 的 `$isShowSideBar`、`##storage` |
| 由文件路径推导输出路径时的完全重名 | 0 | 0 |
| 由文件路径推导输出路径时仅大小写不同的重名 | 0 | 0 |
| 输出路径分段中不符合标识符字符集的段数 | 0 | 0 |

输出路径的推导方式：`@a.b.c.d.ts` 取 `a`、`b`、`c` 三段；其余文件取相对目录与文件名；各段去掉前导 `@`。
