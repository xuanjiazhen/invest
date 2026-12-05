# 7. 部署视图

## 概述

系统在两类节点上运行。生成工具运行在开发机与持续集成节点上，形态是一个 npm 包：前端部分运行在 Node.js 进程中，后端部分是随包分发的预编译原生可执行文件。生成物与运行时支撑库运行在目标设备上，被编译进宿主应用的原生库，并与系统提供的 Node-API 运行时库链接。

两类节点的部署形态分别对应两类质量目标。工具一侧的全部运行依赖都在 npm 包内，支撑 `#usable`；前端并行度由节点核数决定，支撑 `#efficient`。设备一侧只增加一个库的依赖，Node-API 的版本要求集中在运行时支撑库内。

---

## 7.1 开发与持续集成节点

### 部署图

![部署视图：开发与持续集成节点](diagrams/deployment-dev.svg)

源文件：[`diagrams/deployment-dev.puml`](diagrams/deployment-dev.puml)

### 基础设施组件

| Component | Type | Purpose | Sizing / Count |
|-----------|------|---------|----------------|
| 开发机 | Windows、macOS 或 Linux 工作站 | 运行生成工具 | 1 台；耗时度量用的参考机器为 8 物理核（第 1.2 节第 3 项） |
| Node.js 运行时 | 运行环境 | 承载命令行入口、前端工作线程与报告输出 | 版本 20 及以上；每次运行 1 个进程 |
| 持续集成节点 | CI 运行器 | 在 SDK 更新后重新生成并与基线文件比对 | 与流水线中的其他任务共用 |
| HarmonyOS SDK | 本机目录 | 提供输入的声明文件；其中的 TypeScript 编译器供前端加载 | 1 份 |
| npm 仓库 | 包仓库 | 分发工具包 | — |

### 软件到基础设施的映射

| Building Block (Section 5) | Deployed On | Instances | Notes |
|--------------------|-------------|-----------|-------|
| Command-Line Driver | Node.js 进程的主线程 | 每次运行 1 个 | npm 包内的可执行入口 |
| Declaration Front-End | Node.js 进程的工作线程 | 默认为逻辑处理器数减 1，至少 1 个；可用选项指定 | 每个工作线程各加载一份 TypeScript 编译器模块；内部构件 Program Loader、Declaration Visitor、Type Serializer、JSDoc Extractor、IR Writer 都在工作线程内运行 |
| Corpus Linker | 后端原生进程 | 每次运行 1 个 | npm 包内按操作系统与 CPU 架构各附一份预编译可执行文件 |
| Type Mapper | 后端原生进程 | 每次运行 1 个 | 同上 |
| Code Generator | 后端原生进程 | 进程内按模块并行，线程数默认与逻辑处理器数相同 | 内部构件 Header Emitter、Impl Emitter、C ABI Emitter、Build Emitter、Manifest Emitter 共用 Text Sanitizer |
| Report Generator | Node.js 进程的主线程 | 每次运行 1 个 | — |
| Runtime Support Library | 目标设备上的宿主应用 | 随宿主应用 | 见 7.2 |

### 质量目标的实现

| Quality Goal (Section 1.2) | Infrastructure Mechanism |
|--------------------|--------------------------|
| `#efficient` 全量生成不超过 10 秒 | 前端按文件分配到工作线程并行解析；后端为原生进程，进程内按模块并行 |
| `#usable` 命令不超过 3 条 | 全部运行依赖随 npm 包分发；后端为预编译二进制，使用者无需编译工具链 |
| `#reliable` 输出确定 | 生成物不写入节点的主机名、用户名与绝对路径；节点差异只影响报告中的耗时字段 |

---

## 7.2 目标设备节点

### 部署图

![部署视图：目标设备节点](diagrams/deployment-target.svg)

源文件：[`diagrams/deployment-target.puml`](diagrams/deployment-target.puml)

### 基础设施组件

| Component | Type | Purpose | Sizing / Count |
|-----------|------|---------|----------------|
| 目标设备 | 运行 HarmonyOS 的设备 | 运行宿主应用 | 系统 API 版本 12 及以上（第 2.1 节） |
| 宿主应用进程 | 应用进程 | 加载包含生成物的原生库；提供 ArkTS 运行时环境与应用上下文 | 每个使用生成物的应用 1 个 |
| Node-API 运行时库 | 系统共享库 `libace_napi.z.so` | 生成物与 ArkTS 之间的唯一通道 | 由系统提供，每个进程 1 份 |
| ArkTS 运行时环境 | 进程内的 ArkTS 上下文 | 执行被调用的 API | 由宿主应用的主线程或 Worker 线程提供；或由 Standalone Runtime 在专用线程上创建，每进程上限 64 个 |
| NDK 工具链 | 编译工具链 | 编译生成物与运行时支撑库 | 开发机 SDK 自带 |

### 软件到基础设施的映射

| Building Block (Section 5) | Deployed On | Instances | Notes |
|--------------------|-------------|-----------|-------|
| Runtime Support Library | 宿主应用进程 | 每个进程 1 份 | 以静态库或共享库链接。内部构件 Env & Dispatcher、Module Loader、Value & Conversion、Object Wrapper、Async Bridge、Event Registry、Error Mapping 都在进程内；Standalone Runtime 只在宿主没有 ArkTS 运行时环境时创建专用线程 |
| 生成物（Code Generator 的输出） | 宿主应用进程 | 随被引入的模块数量 | 每个声明文件对应一个编译单元 |
| 宿主应用自身的 C++ 代码 | 宿主应用进程 | — | 调用生成接口；向运行时支撑库交出 `napi_env` 与需要的 `Context` 对象 |

### 质量目标的实现

| Quality Goal (Section 1.2) | Infrastructure Mechanism |
|--------------------|--------------------------|
| `#suitable` 生成代码可编译 | 生成物只依赖 C++17 标准库、NDK 自带头文件与运行时支撑库 |
| `#reliable` 运行期行为 | Node-API 调用限定在环境线程（ADR-008）；对象引用的创建与释放都在环境线程（第 8.3 节） |

---

## 7.3 环境差异

| Aspect | 开发机 | 持续集成节点 | 目标设备 |
|--------|---------|-------------|---------|
| 用途 | 生成、阅读报告、调试生成物 | 批量生成、与基线文件比对 | 运行宿主应用 |
| 输入 | 本机 SDK 的声明文件 | 流水线固定版本的 SDK 声明文件 | — |
| 输出位置 | 本地目录 | 构建产物目录 | — |
| Node.js | 20 及以上 | 20 及以上，版本固定 | 不适用 |
| 度量留存 | 控制台摘要 | `report.json` 存档；耗时与基线比对 | 运行期日志，经日志处理函数交给宿主 |
| 网络与传输加密 | 不适用：工具运行时不访问网络 | 不适用：只在安装 npm 包时经包仓库获取 | 不适用：生成物与运行时支撑库不发起网络连接 |
