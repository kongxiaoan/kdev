# 移动端约定

本文件是 kdev 移动端约定的唯一来源。模板、`kdev check`、生成到项目里的 AGENTS.md 都从这里派生，改这里就是改规则。

## 1. 原则

1. **概念统一，写法地道。** 每个平台的层、角色、类名完全一致；但每个平台的实现用它自己的惯用写法（SwiftUI、Compose、Flutter、React 的写法各不相同），不硬套成同一种代码。
2. **看到类名就知道位置。** 只看类名的后缀，就能判断它在哪一层、在哪个目录。
3. **层可以省，但顺序不能乱，也不能跳过。** 简单需求可以少用几层（见第 5 节），但依赖方向永远不变。
4. **按功能分目录，功能内部再分层。** 先按功能（feature）分，每个功能里面分三层。

## 2. 分层与角色

```
presentation   Screen        页面 / 视图，只负责渲染和把用户操作转给 ViewModel
               ViewModel     持有页面状态，处理用户操作，调用 UseCase 或 Repository
               UiState       页面状态（不可变）
               UiAction      用户操作（可选，操作多时用）

domain         Entity        业务实体，不依赖任何平台库，类名不带后缀，如 Order
               UseCase       一条业务规则或一个业务动作
               Repository    数据访问接口（只有声明，没有实现）

data           RepositoryImpl    Repository 的实现
               RemoteDataSource  网络
               LocalDataSource   本地存储
               Dto               接口返回的数据结构
               Mapper            Dto 和 Entity 之间的转换
```

**依赖方向**：`presentation → domain ← data`。

- domain 不引用任何 UI、网络、数据库库。
- ViewModel 不能直接调 DataSource，必须经过 Repository。
- Screen 只和自己的 ViewModel 打交道。

## 3. 目录结构

```
<platform-root>/
  app/                     入口、依赖注入、导航
  core/                    跨功能共用：网络、存储、设计系统、工具
  features/
    order/
      presentation/
      domain/
      data/
```

## 4. 命名

### 4.1 类名（所有平台完全一致）

以功能 `order`、页面 `OrderList` 为例：

| 角色 | 类名 | 规则 |
|---|---|---|
| Screen | `OrderListScreen` | `<页面>Screen` |
| ViewModel | `OrderListViewModel` | `<页面>ViewModel` |
| UiState | `OrderListUiState` | `<页面>UiState` |
| UiAction | `OrderListUiAction` | `<页面>UiAction` |
| Entity | `Order` | 名词，无后缀 |
| UseCase | `GetOrderListUseCase` | `<动词><对象>UseCase` |
| Repository | `OrderRepository` | `<实体>Repository` |
| RepositoryImpl | `OrderRepositoryImpl` | `<实体>RepositoryImpl` |
| RemoteDataSource | `OrderRemoteDataSource` | |
| LocalDataSource | `OrderLocalDataSource` | |
| Dto | `OrderDto` | |
| Mapper | `OrderMapper` | |

UseCase 动词表：`Get`、`Create`、`Update`、`Delete`、`Submit`、`Validate`、`Calculate`、`Sync`。需要新动词时先加进这张表。

### 4.2 文件名（遵守各语言习惯）

| 平台 | 文件名 | 例子 |
|---|---|---|
| iOS (Swift) | 和类名相同 | `OrderListViewModel.swift` |
| Android (Kotlin) | 和类名相同 | `OrderListViewModel.kt` |
| Flutter (Dart) | snake_case | `order_list_view_model.dart` |
| React Native (TS) | 和类名相同 | `OrderListViewModel.ts` |

Dart 用 snake_case 文件名是官方 lint 的要求，kdev 不违背它。不同平台文件名不同的问题，用 `kdev where <类名>` 解决。

## 5. 分级：什么时候省略哪些层

所有分级判断都按同一张表：

| 级别 | 适用 | 包含 | 例子 |
|---|---|---|---|
| T0 | 纯展示，没有状态 | Screen | 关于页、静态说明页 |
| T1 | 有交互状态，没有数据读写 | Screen + ViewModel + UiState | 本地表单的分步引导、主题切换 |
| T2 | 读写数据，没有业务规则 | T1 + Repository + data 层 | 订单列表、详情页 |
| T3 | 有业务规则 | T2 + UseCase | 下单（校验库存、算价、组合多个数据源） |

**需要 UseCase 的条件**（满足任一条）：

1. 要组合两个及以上的 Repository；
2. 有业务规则：校验、计算、权限判断、状态流转；
3. 同一段逻辑被两个及以上 ViewModel 用到。

都不满足的话，ViewModel 直接调 Repository。一个只是原样转发 Repository 的 UseCase，就属于过度设计。

**升级**：需求变复杂、满足了上面的条件时，用 `kdev add usecase` 补上 UseCase，同时更新功能说明里的级别。

**data 层内部**：凡是接了远程接口，Dto 和 Mapper 都不能省，哪怕两边字段一样。这样接口改了，只需要改 Mapper。

## 6. 平台实现默认选型

以下是默认值，模板可以替换。不管换成什么，命名和分层都不变。

| | iOS | Android | Flutter | React Native |
|---|---|---|---|---|
| UI | SwiftUI | Jetpack Compose | Flutter | React Native |
| ViewModel | `@Observable` class | `androidx.lifecycle.ViewModel` + `StateFlow` | `ChangeNotifier` | hook：`useOrderListViewModel`，放在 `OrderListViewModel.ts` |
| 依赖注入 | 手写容器 | Hilt | get_it | 手写容器 |
| 异步 | async/await | Coroutines | Future/Stream | Promise |
| 工程生成 | XcodeGen（`project.yml`） | Gradle KTS | `flutter create` + 覆盖 | 官方 CLI + 覆盖 |

React Native 的 ViewModel 用 hook 实现，函数名要带 `use` 前缀，这是唯一和其他平台类名不同的地方。为了用 `kdev where` 能找到，文件名仍然是 `OrderListViewModel.ts`。

## 7. 跨平台功能说明（spec）

多端项目里，每个功能有一份共用的说明，放在 `spec/features/<feature>.yaml`。它是这个功能在各平台的唯一依据：

```yaml
feature: order
tier: T2
reason: 只读取订单，筛选在服务端完成，没有业务规则
screens:
  - name: OrderList
    actions: [Refresh, FilterByStatus]
entities:
  - name: Order
    fields: { id: String, status: OrderStatus, total: Decimal, createdAt: DateTime }
repositories:
  - name: OrderRepository
    methods: [getOrders(status?), getOrder(id)]
usecases: []
```

`kdev apply` 按 spec 在每个平台生成骨架；`kdev check` 检查各平台代码和 spec 是否一致。
