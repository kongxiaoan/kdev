# Learn the kdev mobile architecture

English | [简体中文](architecture.zh-CN.md)

This guide is for people who have never used a three-layer architecture. By the end you will know which three layers the code is split into, what each class does, how one user action travels through the layers, and why it is split this way.

Every example uses the same feature: **an order list with pull-to-refresh and a status filter**. The full code is in Kotlin. The same class in Swift, Dart and TypeScript is in the collapsible blocks, so you can see the structure is the same in every language.

## Contents

1. [The three layers in one picture](#1-the-three-layers-in-one-picture)
2. [What each role does](#2-what-each-role-does)
3. [Following one action](#3-following-one-action)
4. [What the code looks like](#4-what-the-code-looks-like)
5. [When you need a UseCase](#5-when-you-need-a-usecase)
6. [Domain models and Dtos](#6-domain-models-and-dtos)
7. [Wiring it up: dependency injection](#7-wiring-it-up-dependency-injection)
8. [Fakes and tests](#8-fakes-and-tests)
9. [The design principles behind it](#9-the-design-principles-behind-it)
10. [Common questions](#10-common-questions)

---

## 1. The three layers in one picture

<p align="center"><img src="../../assets/diagrams/layers.svg" width="560" alt="Concentric layers: Presentation and Data both point to Domain in the middle"></p>

Think of the architecture as concentric circles:

- **Domain is the center:** the business itself. What an order is, what you can do with it, which rules it follows.
- **Presentation is the left half of the outer ring:** what the user sees and does.
- **Data is the right half of the outer ring:** getting and saving data over the network, in a database or in a cache.

Remember three rules:

1. **Dependencies point to the center.** Presentation depends on Domain, Data depends on Domain, and Domain depends on nothing.
2. **The two halves of the outer ring never reference each other.** Presentation and Data are peers: no network calls in UI code, no UI in data code.
3. **The outer ring depends on interfaces defined by Domain.** Domain says "I need something that can fetch orders" (the `OrderRepository` interface). Data implements it. Presentation only knows the interface.

> **A common misunderstanding:** many articles draw the layers as three stacked boxes, "UI → Domain → Data", which makes it look as if Domain depends on Data. It is the other way round: Data implements an interface that Domain defines, so Data depends on Domain. Drawing it as circles avoids the mistake.

Why split it this way? Because each layer changes for a different reason. A UI redesign touches only Presentation, a new API endpoint touches only Data, a new business rule touches only Domain. Each change lands in one layer, and when something breaks you only have to look in one layer.

## 2. What each role does

| Layer | Role | Example class | Responsibility | Think of it as |
|---|---|---|---|---|
| Presentation | Screen | `OrderListScreen` | Draws the state; passes user actions to the ViewModel | Shop window |
| | ViewModel | `OrderListViewModel` | Holds screen state, handles user actions, calls a UseCase or Repository | Front desk |
| | UiState | `OrderListUiState` | Everything the screen shows right now | What's on display |
| Domain | Entity | `Order` | A business object; can carry business methods such as `isPaid()` | The main character |
| | UseCase | `SubmitOrderUseCase` | One complete business action | The clerk who does the job |
| | Repository | `OrderRepository` | The data-access interface: declarations only | A contract |
| Data | RepositoryImpl | `OrderRepositoryImpl` | Implements the Repository; decides which source to use and how to combine them | Dispatch center |
| | DataSource | `OrderRemoteDataSource` | Fetches raw data from one source | Courier |
| | Dto | `OrderDto` | The raw data structure the API returns | The parcel |
| | Mapper | `OrderMapper` | Converts between Dto and Entity | The person who unpacks it |

**The suffix tells you the layer:** `Screen`, `ViewModel` and `UiState` are in Presentation; `UseCase` and suffix-less entities are in Domain; `Impl`, `DataSource`, `Dto` and `Mapper` are in Data. The rule is the same on iOS, Android, Flutter and React Native.

## 3. Following one action

When the user pulls to refresh the order list:

```mermaid
sequenceDiagram
    actor U as User
    participant S as OrderListScreen
    participant VM as OrderListViewModel
    participant R as OrderRepository<br/>(interface, implemented by OrderRepositoryImpl)
    participant DS as OrderRemoteDataSource
    U->>S: Pull to refresh
    S->>VM: refresh()
    VM->>VM: uiState = loading
    VM->>R: getOrders()
    R->>DS: fetchOrders()
    DS-->>R: List<OrderDto>
    R->>R: OrderMapper → List<Order>
    R-->>VM: List<Order>
    VM->>VM: uiState = orders
    VM-->>S: state changed
    S-->>U: re-render
```

Two things to notice:

- **Requests travel inward, data travels back out.** Each layer only talks to its neighbor.
- **Dtos never leave the Data layer.** The ViewModel always gets `Order`, so API field changes never reach it.

## 4. What the code looks like

This is all the code for the feature. One class per file, and the file is named after the class.

**Domain layer:** plain Kotlin. No Android, network or database libraries.

```kotlin
// features/order/domain/Order.kt
data class Order(
    val id: String,
    val status: OrderStatus,
    val total: BigDecimal,
) {
    fun isPaid(): Boolean = status == OrderStatus.Paid
}

enum class OrderStatus { Pending, Paid, Shipped, Other }
```

```kotlin
// features/order/domain/OrderRepository.kt
interface OrderRepository {
    suspend fun getOrders(status: OrderStatus? = null): List<Order>
}
```

**Data layer:** implements the Domain interface.

```kotlin
// features/order/data/OrderDto.kt — mirrors the JSON the API returns
data class OrderDto(val id: String, val status: String, val totalCents: Long)
```

```kotlin
// features/order/data/OrderMapper.kt
object OrderMapper {
    fun toEntity(dto: OrderDto): Order = Order(
        id = dto.id,
        status = when (dto.status) {
            "pending" -> OrderStatus.Pending
            "paid" -> OrderStatus.Paid
            "shipped" -> OrderStatus.Shipped
            else -> OrderStatus.Other
        },
        total = BigDecimal.valueOf(dto.totalCents, 2),
    )
}
```

```kotlin
// features/order/data/OrderRemoteDataSource.kt — only makes the request
class OrderRemoteDataSource(private val api: OrderApi) { // OrderApi is a Retrofit interface
    suspend fun fetchOrders(status: String?): List<OrderDto> = api.getOrders(status)
}
```

```kotlin
// features/order/data/OrderRepositoryImpl.kt — decides where data comes from and converts it
class OrderRepositoryImpl(
    private val remote: OrderRemoteDataSource,
) : OrderRepository {
    override suspend fun getOrders(status: OrderStatus?): List<Order> =
        remote.fetchOrders(status?.name?.lowercase()).map(OrderMapper::toEntity)
}
```

**Presentation layer:**

```kotlin
// features/order/presentation/OrderListUiState.kt
data class OrderListUiState(
    val isLoading: Boolean = false,
    val orders: List<Order> = emptyList(),
    val error: String? = null,
)
```

```kotlin
// features/order/presentation/OrderListViewModel.kt
class OrderListViewModel(
    private val orderRepository: OrderRepository, // the interface, not OrderRepositoryImpl
) : ViewModel() {
    private val _uiState = MutableStateFlow(OrderListUiState())
    val uiState: StateFlow<OrderListUiState> = _uiState.asStateFlow()

    fun refresh(status: OrderStatus? = null) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, error = null) }
            try {
                val orders = orderRepository.getOrders(status)
                _uiState.update { it.copy(isLoading = false, orders = orders) }
            } catch (e: IOException) {
                _uiState.update { it.copy(isLoading = false, error = e.message ?: "Failed to load") }
            }
        }
    }
}
```

```kotlin
// features/order/presentation/OrderListScreen.kt
@Composable
fun OrderListScreen(viewModel: OrderListViewModel) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    LaunchedEffect(Unit) { viewModel.refresh() }

    val error = state.error
    when {
        state.isLoading -> CircularProgressIndicator()
        error != null -> Text(error)
        else -> LazyColumn {
            items(state.orders) { order -> Text("${order.id}  ${order.total}") }
        }
    }
}
```

### The same ViewModel in other languages

Same class name, same property and method names. Only the idioms change.

<details>
<summary>iOS (Swift)</summary>

```swift
// Shop/features/order/presentation/OrderListViewModel.swift
@Observable
final class OrderListViewModel {
    private(set) var uiState = OrderListUiState()
    private let orderRepository: OrderRepository

    init(orderRepository: OrderRepository) {
        self.orderRepository = orderRepository
    }

    func refresh(status: OrderStatus? = nil) async {
        uiState.isLoading = true
        uiState.error = nil
        do {
            uiState.orders = try await orderRepository.getOrders(status: status)
        } catch {
            uiState.error = error.localizedDescription
        }
        uiState.isLoading = false
    }
}
```
</details>

<details>
<summary>Flutter (Dart)</summary>

```dart
// lib/features/order/presentation/order_list_view_model.dart
class OrderListViewModel extends ChangeNotifier {
  OrderListViewModel(this._orderRepository);

  final OrderRepository _orderRepository;
  OrderListUiState uiState = const OrderListUiState();

  Future<void> refresh({OrderStatus? status}) async {
    uiState = uiState.copyWith(isLoading: true, error: null);
    notifyListeners();
    try {
      final orders = await _orderRepository.getOrders(status: status);
      uiState = uiState.copyWith(isLoading: false, orders: orders);
    } catch (e) {
      uiState = uiState.copyWith(isLoading: false, error: e.toString());
    }
    notifyListeners();
  }
}
```
</details>

<details>
<summary>React Native (TypeScript)</summary>

```ts
// src/features/order/presentation/OrderListViewModel.ts
export function useOrderListViewModel(orderRepository: OrderRepository) {
  const [uiState, setUiState] = useState<OrderListUiState>(initialOrderListUiState);

  const refresh = useCallback(async (status?: OrderStatus) => {
    setUiState(s => ({ ...s, isLoading: true, error: null }));
    try {
      const orders = await orderRepository.getOrders(status);
      setUiState(s => ({ ...s, isLoading: false, orders }));
    } catch (e) {
      setUiState(s => ({ ...s, isLoading: false, error: String(e) }));
    }
  }, [orderRepository]);

  return { uiState, refresh };
}
```

In React Native the ViewModel is a hook, so the function name must start with `use`. The file is still named `OrderListViewModel.ts`.
</details>

## 5. When you need a UseCase

The example above has no UseCase, because fetching the order list has no business rules: the ViewModel can call the Repository directly. Adding a `GetOrderListUseCase` whose only line forwards the call would be over-engineering.

kdev sorts features into four tiers by complexity:

<p align="center"><img src="../../assets/diagrams/tiers.svg" width="720" alt="Which roles each tier from T0 to T3 includes"></p>

| Tier | Use it when | Example |
|---|---|---|
| T0 | Display only, no state | About page |
| T1 | Interactive state, no data access | Local onboarding steps |
| T2 | Reads or writes data, no business rules | Order list, detail page |
| T3 | Has business rules | Placing an order |

**Add a UseCase only if at least one of these is true:**

1. It combines two or more Repositories;
2. It has business rules: validation, calculation, permission checks, state transitions;
3. The same logic is used by two or more ViewModels.

"Submit order" reads the cart, checks it isn't empty, then creates the order. It meets rules 1 and 2, so it's T3:

```kotlin
// features/order/domain/SubmitOrderUseCase.kt
class SubmitOrderUseCase(
    private val cartRepository: CartRepository,
    private val orderRepository: OrderRepository,
) {
    suspend operator fun invoke(): Order {
        val cart = cartRepository.getCart()
        require(cart.items.isNotEmpty()) { "The cart is empty" }
        return orderRepository.createOrder(cart.items)
    }
}
```

Layers can be left out, but never skipped over: a ViewModel may call a Repository without a UseCase, but it **must never bypass the Repository and call a DataSource directly**.

> Some teams require "ViewModels depend only on UseCases" and wrap every call in one. The rule is simple, but it produces many classes that only forward a call. kdev uses tiers instead: add a UseCase when it's needed, with `kdev add usecase`, and update the tier.

## 6. Domain models and Dtos

| | Domain model (Entity) | Dto |
|---|---|---|
| Lives in | Domain | Data |
| Describes | Business concepts and rules | The API or database data structure |
| Fields | What the business needs, with precise types (`OrderStatus`, `BigDecimal`) | Exactly what the API sends (`"paid"`, `totalCents`) |
| Methods | Yes, e.g. `isPaid()` | No |
| Visible to | Every layer | The Data layer only |

Even when both have the same fields, kdev requires **every remote data source to go through a Mapper**. When the backend renames `totalCents` to `amount`, you change `OrderDto` and `OrderMapper` and nothing else. Domain and Presentation are untouched.

## 7. Wiring it up: dependency injection

The ViewModel depends on the `OrderRepository` interface. So who creates the concrete `OrderRepositoryImpl` and hands it over? **The outermost wiring code (dependency injection) creates everything.** No class creates its own dependencies:

```kotlin
// app/AppContainer.kt — the only place in the app that knows which implementation is used
class AppContainer(api: OrderApi, useFake: Boolean) {
    private val orderRepository: OrderRepository =
        if (useFake) FakeOrderRepository(Result.success(sampleOrders)) // sampleOrders: hard-coded sample data
        else OrderRepositoryImpl(OrderRemoteDataSource(api))

    fun orderListViewModel() = OrderListViewModel(orderRepository)
}
```

The counter-example creates the implementation inside the ViewModel:

```kotlin
// ❌ The field type is an interface, but the implementation is hard-wired:
//    you can't swap in a Fake, and you can't test it
class OrderListViewModel : ViewModel() {
    private val orderRepository: OrderRepository =
        OrderRepositoryImpl(OrderRemoteDataSource(RetrofitClient.orderApi))
}
```

kdev's iOS, Flutter and React Native templates use a hand-written `AppContainer` like this one. The Android template lets Hilt do the creating: classes have an `@Inject` constructor, and `app/AppModule.kt` says which implementation sits behind each interface. The idea is the same: one file knows, and no class creates its own dependencies.

## 8. Fakes and tests

Because every layer depends only on interfaces, tests can replace the next layer with a hand-written Fake. No real network calls:

```kotlin
// test/.../fakes/FakeOrderRepository.kt
class FakeOrderRepository(private val result: Result<List<Order>>) : OrderRepository {
    override suspend fun getOrders(status: OrderStatus?): List<Order> = result.getOrThrow()
}
```

```kotlin
// test/.../presentation/OrderListViewModelTest.kt
class OrderListViewModelTest {
    @get:Rule val mainDispatcherRule = MainDispatcherRule() // generated by the template

    @Test
    fun shows_orders_after_refresh() = runTest {
        val orders = listOf(
            Order("1", OrderStatus.Paid, BigDecimal("12.00")),
            Order("2", OrderStatus.Pending, BigDecimal("8.50")),
        )
        val viewModel = OrderListViewModel(FakeOrderRepository(Result.success(orders)))

        viewModel.refresh()
        advanceUntilIdle()

        assertEquals(2, viewModel.uiState.value.orders.size)
    }

    @Test
    fun shows_error_when_load_fails() = runTest {
        val viewModel = OrderListViewModel(
            FakeOrderRepository(Result.failure(IOException("Network error"))),
        )

        viewModel.refresh()
        advanceUntilIdle()

        assertEquals("Network error", viewModel.uiState.value.error)
    }
}
```

Fakes aren't only for tests: while the backend isn't ready, turn on `useFake` in `AppContainer` and the UI runs anyway.

The test name `shows_orders_after_refresh` is the case id from the spec, and every platform's test uses the same name. That's why `kdev test shows_orders_after_refresh` can run just this case on all platforms. See the naming rules in [mobile conventions, section 8](../conventions/mobile.en.md#8-tests).

## 9. The design principles behind it

The three layers aren't arbitrary. They apply a few general design principles directly.

### Dependency inversion (DIP): why the interface lives in Domain

> High-level modules should not depend on low-level modules; both should depend on abstractions. Abstractions should not depend on details; details should depend on abstractions.

For "fetch orders", the business (high level) only cares that it gets orders, not whether they come over HTTP or from a database (low level). So Domain defines the `OrderRepository` interface and Data implements it. The dependency is inverted from "business → network" to "network → the interface the business defined". That's where "dependencies point to the center" in section 1 comes from.

The interface itself must not leak details either:

```kotlin
// ❌ The abstraction depends on a detail: SQL in a Domain interface
interface OrderRepository {
    fun query(sql: String): List<OrderDto>
}

// ✅ Describe what's needed in business terms only
interface OrderRepository {
    suspend fun getOrders(status: OrderStatus? = null): List<Order>
}
```

### Dependency injection (DI): who creates the implementation

DIP is the blueprint: it says *what* to depend on. DI is the construction work: it says *where dependencies come from*. Depending on an interface but creating the implementation inside the class (the counter-example in section 7) only does half the job. Passing the implementation in through the constructor makes both work together, so you can swap implementations and test.

### Interface segregation (ISP): keep Repositories small

> Clients should not be forced to depend on methods they don't use.

Put only order-related methods that someone actually uses into `OrderRepository`; don't build an all-purpose DAO. When consumers need very different things (most screens only read, one screen writes), split it into smaller interfaces. When they don't, don't split for the sake of it.

### Open/closed (OCP): swap implementations without touching upper layers

> Open for extension, closed for modification.

Switching from "network only" to "cache, then network", or adding a `FakeOrderRepository`, just adds an implementation in the Data layer or in tests. Domain and Presentation don't change. This is a payoff of dependency inversion.

### Composition over inheritance: how layers connect

The ViewModel holds a UseCase or Repository, the UseCase holds a Repository, the RepositoryImpl holds a DataSource. All of them are passed in through constructors; nothing is connected by inheritance. That's what lets you replace each layer on its own.

## 10. Common questions

**Are Presentation and Data on the same level?**
Yes. Both are in the outer ring, both depend on Domain, and neither references the other. They just face different directions: Presentation faces the user, Data faces data sources.

**"The outer layers depend on the inner layer's interfaces" — which layer owns those interfaces?**
Domain. Presentation uses Domain's entities, UseCases and Repository interfaces; Data implements Domain's Repository interfaces.

**Aren't RemoteDataSource and RepositoryImpl duplicates?**
No. The DataSource is the courier: it fetches the raw parcel (Dto) from one place. The RepositoryImpl is the dispatch center: it decides where to fetch from (network, cache, or both) and turns the result into business objects. Merge them and you can no longer replace the network layer on its own or combine several sources.

**My UseCase is a single line that forwards to the Repository. Keep it?**
No. The feature is T2; let the ViewModel call the Repository directly. Add a UseCase when business rules show up.

**The Dto and Entity have identical fields. Do I still need a Mapper?**
Yes. The Mapper insulates you from API changes; see section 6.

**I've seen `IUserRepository`, `ApiService` and `ui/` elsewhere. How do they map to kdev?**

| Common name | kdev name |
|---|---|
| `IUserRepository` (interface) | `UserRepository` |
| `UserRepository` (implementation) | `UserRepositoryImpl` |
| `ApiService`, `UserApi` | `UserRemoteDataSource` (may use Retrofit etc. inside) |
| `LocalStorageService` | `UserLocalDataSource` |
| `UserApiModel`, `UserResponse` | `UserDto` |
| `ui/`, `ui/screens/`, `ui/viewmodels/` | `features/<feature>/presentation/` |
| `domain/model/` | `features/<feature>/domain/` |

---

Read next:

- [Mobile conventions](../conventions/mobile.en.md): the full naming table, folder structure and per-platform defaults.
- [kdev design](../DESIGN.en.md): how the commands, templates, agent and checker work around this architecture.
