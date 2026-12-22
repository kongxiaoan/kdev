# 移动端约定

[English](mobile.en.md) | 简体中文

本文件是 kdev 移动端约定的唯一来源。模板、`kdev check`、生成到项目里的 AGENTS.md 都从这里派生，改这里就是改规则。

> 下文提到的 `kdev check`、`kdev add`、`kdev apply`、`kdev test` 还在计划中，尚未实现。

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

各平台的源码根目录和测试根目录：

| 平台 | 源码根目录 | 测试根目录 |
|---|---|---|
| Android | `app/src/main/java/<包路径>/` | `app/src/test/java/<包路径>/` |
| iOS | `<App>/`（如 `Shop/`） | `<App>Tests/`（如 `ShopTests/`） |
| Flutter | `lib/` | `test/` |
| React Native | `src/` | `__tests__/` |

`features/` 下的结构在四个平台完全一样。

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
| 依赖注入 | 手写 `AppContainer` | 手写 `AppContainer` | 手写 `AppContainer` | 手写 `AppContainer` |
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
tests:
  OrderListViewModel:
    - id: shows_orders_after_refresh
      given: OrderRepository 返回 2 条订单
      when: Refresh
      then: UiState 先是 loading，然后显示 2 条订单
    - id: shows_error_when_load_fails
      given: OrderRepository 抛出网络错误
      when: Refresh
      then: UiState 显示错误信息，可以重试
  OrderMapper:
    - id: maps_unknown_status_to_other
      given: OrderDto 的 status 是未知值
      when: 转换成 Order
      then: status 为 OrderStatus.Other
```

需求分析的方案也用这个格式，还可以多写几项：

| 字段 | 内容 |
|---|---|
| `platforms` | 这个功能涉及哪些平台，默认是 `kdev.json` 里的全部 |
| `usecases[].reason` | 这个 UseCase 满足哪个条件：(a) 组合多个 Repository，(b) 有业务规则，(c) 被多个 ViewModel 共用 |
| `relatesTo.reuse` / `relatesTo.changes` | 复用或修改了哪些现有的类。只能复用其他功能的 domain 层（实体、Repository 接口、UseCase） |
| `implementations` | 某个接口现在有几个实现、以后可能加哪些、为什么 |
| `extensionPoints` | 以后可能的变化、为它留的接口，以及现在明确不做什么 |

`kdev spec check <文件>`（或 MCP 工具 `kdev_validate_plan`）检查这些规则。`kdev apply` 按 spec 在每个平台生成骨架；`kdev check` 检查各平台代码和 spec 是否一致。

## 8. 测试

### 8.1 每个角色对应的测试

| 角色 | 默认生成测试 | 测什么 | 替身 |
|---|---|---|---|
| ViewModel | 是 | 用户操作后 UiState 的变化 | `FakeOrderRepository` 或 `FakeGetOrderListUseCase` |
| UseCase | 是 | 业务规则 | `FakeOrderRepository` |
| Mapper | 是 | Dto → Entity 的转换，尤其是边界值 | 无 |
| RepositoryImpl | 可选 | 缓存、数据源之间的取舍 | `FakeOrderRemoteDataSource` |
| Screen | 可选 | 关键交互（UI 测试） | `FakeOrderListViewModel` |

### 8.2 命名和位置

- **测试类**：`<被测类>Test`，比如 `OrderListViewModelTest`（iOS 也用 `Test`，不用 Xcode 默认的 `Tests`）。文件名跟各语言习惯：Dart 是 `order_list_view_model_test.dart`，React Native 按 Jest 习惯是 `OrderListViewModel.test.ts`。
- **替身**：`Fake<被替换的类>`，放在测试目录的 `fakes/` 下。只用手写的 Fake，不默认引入 mock 框架，这样四个平台的写法一致。
- **位置**：测试目录的结构和源码目录一一对应：`features/order/presentation/OrderListViewModel` 的测试就在测试目录的 `features/order/presentation/OrderListViewModelTest`。
- **用例 id**：spec 里每条用例有一个 snake_case 的 id，在每个平台都原样出现：

| 平台 | 写法 |
|---|---|
| iOS (XCTest) | `func test_shows_orders_after_refresh()` |
| Android (JUnit) | `fun shows_orders_after_refresh()` |
| Flutter | `test('shows_orders_after_refresh', ...)` |
| React Native (Jest) | `it('shows_orders_after_refresh', ...)` |

这样 `kdev where shows_orders_after_refresh` 能找到这条用例在所有平台的位置，`kdev test shows_orders_after_refresh` 能在所有平台只跑这一条。

### 8.3 用例怎么写

- 用 given / when / then 描述行为，不写实现细节。
- 用例写在 spec 里，由开发者确认；Agent 可以起草，但不能自行增删已确认的用例。
- 生成的测试一开始是失败的。逐层实现时，以这一层的测试全部通过作为完成的标准。
