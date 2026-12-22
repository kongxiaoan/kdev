# Mobile conventions

English | [简体中文](mobile.md)

This is the single source of kdev's mobile conventions. The templates, `kdev check` and the AGENTS.md generated into projects all derive from it, so changing this file changes the rules.

> `kdev check`, `kdev add`, `kdev apply` and `kdev test`, mentioned below, are planned and not implemented yet.

## 1. Principles

1. **Same concepts, native code.** Layers, roles and class names are identical on every platform. The implementation uses each platform's own idioms (SwiftUI, Compose, Flutter and React are all written differently); kdev doesn't force them into the same code.
2. **The class name tells you where it is.** The suffix alone tells you which layer and which folder a class belongs to.
3. **Layers can be left out, but never reordered or skipped over.** Simple features use fewer layers (see section 5), but the direction of dependencies never changes.
4. **Split by feature first, then by layer.** Each feature has its own folder, with the three layers inside it.

## 2. Layers and roles

```
presentation   Screen        A page or view. Only renders and passes user actions to the ViewModel
               ViewModel     Holds the screen state, handles user actions, calls a UseCase or Repository
               UiState       The screen state (immutable)
               UiAction      A user action (optional, for screens with many actions)

domain         Entity        A business entity. No platform libraries, no suffix, e.g. Order
               UseCase       One business rule or business action
               Repository    The data-access interface (declarations only, no implementation)

data           RepositoryImpl    Implements the Repository
               RemoteDataSource  Network
               LocalDataSource   Local storage
               Dto               The data structure an API returns
               Mapper            Converts between Dto and Entity
```

**Direction of dependencies:** `presentation → domain ← data`.

- domain doesn't reference any UI, network or database library.
- A ViewModel never calls a DataSource directly; it goes through a Repository.
- A Screen only talks to its own ViewModel.

## 3. Folder structure

```
<platform-root>/
  app/                     Entry point, dependency injection, navigation
  core/                    Shared by features: network, storage, design system, utilities
  features/
    order/
      presentation/
      domain/
      data/
```

Source and test roots on each platform:

| Platform | Source root | Test root |
|---|---|---|
| Android | `app/src/main/java/<package path>/` | `app/src/test/java/<package path>/` |
| iOS | `<App>/` (e.g. `Shop/`) | `<App>Tests/` (e.g. `ShopTests/`) |
| Flutter | `lib/` | `test/` |
| React Native | `src/` | `__tests__/` |

Everything under `features/` has the same structure on all four platforms.

## 4. Naming

### 4.1 Class names (identical on every platform)

For the feature `order` and the page `OrderList`:

| Role | Class name | Rule |
|---|---|---|
| Screen | `OrderListScreen` | `<Page>Screen` |
| ViewModel | `OrderListViewModel` | `<Page>ViewModel` |
| UiState | `OrderListUiState` | `<Page>UiState` |
| UiAction | `OrderListUiAction` | `<Page>UiAction` |
| Entity | `Order` | A noun, no suffix |
| UseCase | `GetOrderListUseCase` | `<Verb><Object>UseCase` |
| Repository | `OrderRepository` | `<Entity>Repository` |
| RepositoryImpl | `OrderRepositoryImpl` | `<Entity>RepositoryImpl` |
| RemoteDataSource | `OrderRemoteDataSource` | |
| LocalDataSource | `OrderLocalDataSource` | |
| Dto | `OrderDto` | |
| Mapper | `OrderMapper` | |

UseCase verbs: `Get`, `Create`, `Update`, `Delete`, `Submit`, `Validate`, `Calculate`, `Sync`. If you need a new verb, add it to this list first.

### 4.2 File names (follow each language's convention)

| Platform | File name | Example |
|---|---|---|
| iOS (Swift) | Same as the class | `OrderListViewModel.swift` |
| Android (Kotlin) | Same as the class | `OrderListViewModel.kt` |
| Flutter (Dart) | snake_case | `order_list_view_model.dart` |
| React Native (TS) | Same as the class | `OrderListViewModel.ts` |

Dart's official lints require snake_case file names, and kdev follows them. `kdev where <ClassName>` bridges the difference between platforms.

## 5. Tiers: when to leave layers out

Every decision about layers uses this one table:

| Tier | When | Contains | Example |
|---|---|---|---|
| T0 | Display only, no state | Screen | About page, static help page |
| T1 | Interaction state, no data access | Screen + ViewModel + UiState | Steps of a local form, theme switch |
| T2 | Reads or writes data, no business rules | T1 + Repository + data layer | Order list, detail page |
| T3 | Has business rules | T2 + UseCase | Placing an order (check stock, calculate the price, combine several data sources) |

**A UseCase is needed when any of these is true:**

1. it combines two or more Repositories;
2. there is a business rule: validation, calculation, a permission check, a state transition;
3. the same logic is used by two or more ViewModels.

Otherwise the ViewModel calls the Repository directly. A UseCase that only forwards a call to a Repository is over-engineering.

**Moving up a tier:** when a feature grows and meets one of the conditions above, add the UseCase with `kdev add usecase` and update the tier in the feature's spec.

**Inside the data layer:** whenever there is a remote API, neither the Dto nor the Mapper may be left out, even if both sides have the same fields. When the API changes, only the Mapper has to change.

## 6. Default choices on each platform

These are defaults, and a template may replace them. Whatever you use, naming and layering stay the same.

| | iOS | Android | Flutter | React Native |
|---|---|---|---|---|
| UI | SwiftUI | Jetpack Compose | Flutter | React Native |
| ViewModel | `@Observable` class | `androidx.lifecycle.ViewModel` + `StateFlow` | `ChangeNotifier` | A hook, `useOrderListViewModel`, in `OrderListViewModel.ts` |
| Dependency injection | Hand-written `AppContainer` | Hand-written `AppContainer` | Hand-written `AppContainer` | Hand-written `AppContainer` |
| Async | async/await | Coroutines | Future/Stream | Promise |
| Project generation | XcodeGen (`project.yml`) | Gradle KTS | `flutter create` + kdev's files | Official CLI + kdev's files |

In React Native the ViewModel is a hook, so the function name needs the `use` prefix. This is the only name that differs from the other platforms. The file is still called `OrderListViewModel.ts`, so `kdev where` can find it.

## 7. Cross-platform feature specs

In a multi-platform project, each feature has one shared spec in `spec/features/<feature>.yaml`. It is the single reference for that feature on every platform:

```yaml
feature: order
tier: T2
reason: Only reads orders; filtering happens on the server, so there are no business rules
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
      given: OrderRepository returns 2 orders
      when: Refresh
      then: UiState is loading first, then shows 2 orders
    - id: shows_error_when_load_fails
      given: OrderRepository throws a network error
      when: Refresh
      then: UiState shows an error message and allows a retry
  OrderMapper:
    - id: maps_unknown_status_to_other
      given: The status in OrderDto is an unknown value
      when: Converted to Order
      then: status is OrderStatus.Other
```

Plans from requirement analysis use the same format and can include more fields:

| Field | Content |
|---|---|
| `platforms` | The platforms this feature covers. Default: all platforms in `kdev.json` |
| `usecases[].reason` | Which condition the UseCase meets: (a) combines several Repositories, (b) has a business rule, (c) shared by several ViewModels |
| `relatesTo.reuse` / `relatesTo.changes` | Existing classes that are reused or changed. Only the domain layer of another feature may be reused (entities, Repository interfaces, UseCases) |
| `implementations` | How many implementations an interface has now, which ones may come later, and why |
| `extensionPoints` | What may change later, the interface left open for it, and what is explicitly not built now |

`kdev spec check <file>` (or the MCP tool `kdev_validate_plan`) checks these rules. `kdev apply` generates the skeleton on every platform from the spec; `kdev check` checks that each platform's code matches it.

## 8. Tests

### 8.1 Tests for each role

| Role | Generated by default | What it tests | Test double |
|---|---|---|---|
| ViewModel | Yes | How UiState changes after a user action | `FakeOrderRepository` or `FakeGetOrderListUseCase` |
| UseCase | Yes | Business rules | `FakeOrderRepository` |
| Mapper | Yes | Dto → Entity conversion, especially edge cases | None |
| RepositoryImpl | Optional | Caching, choosing between data sources | `FakeOrderRemoteDataSource` |
| Screen | Optional | Key interactions (UI tests) | `FakeOrderListViewModel` |

### 8.2 Names and locations

- **Test classes:** `<ClassUnderTest>Test`, e.g. `OrderListViewModelTest` (iOS also uses `Test`, not Xcode's default `Tests`). File names follow each language's convention: `order_list_view_model_test.dart` in Dart, and `OrderListViewModel.test.ts` in React Native, as is usual with Jest.
- **Test doubles:** `Fake<ReplacedClass>`, in the `fakes/` folder of the test root. Only hand-written fakes; no mocking framework by default, so all four platforms are written the same way.
- **Location:** the test folders mirror the source folders. The test for `features/order/presentation/OrderListViewModel` is `features/order/presentation/OrderListViewModelTest` under the test root.
- **Test case ids:** every test case in the spec has a snake_case id, which appears unchanged on every platform:

| Platform | How it looks |
|---|---|
| iOS (XCTest) | `func test_shows_orders_after_refresh()` |
| Android (JUnit) | `fun shows_orders_after_refresh()` |
| Flutter | `test('shows_orders_after_refresh', ...)` |
| React Native (Jest) | `it('shows_orders_after_refresh', ...)` |

So `kdev where shows_orders_after_refresh` finds the case on every platform, and `kdev test shows_orders_after_refresh` runs only that case on every platform.

### 8.3 Writing test cases

- Describe behavior with given / when / then, not implementation details.
- Test cases live in the spec and are confirmed by the developer. An agent may draft them, but may not add or remove confirmed cases on its own.
- Generated tests fail at first. When you implement layer by layer, a layer is done when all of its tests pass.
