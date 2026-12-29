# 学会 kdev 的移动端架构

[English](architecture.md) | 简体中文

这份指南写给没接触过三层架构的人。读完你会知道：代码分成哪三层、每个类是做什么的、一次用户操作怎么穿过这些层，以及为什么要这样分。

例子用的都是同一个需求：**订单列表页，支持下拉刷新和按状态筛选**。完整代码用 Kotlin，同一个类在 Swift、Dart、TypeScript 里的写法放在折叠块里，你会发现几种语言的结构是一样的。

## 目录

1. [一张图看懂三层](#1-一张图看懂三层)
2. [每个角色是做什么的](#2-每个角色是做什么的)
3. [一次操作走一遍](#3-一次操作走一遍)
4. [代码长什么样](#4-代码长什么样)
5. [什么时候需要 UseCase](#5-什么时候需要-usecase)
6. [领域模型和 Dto](#6-领域模型和-dto)
7. [组装：依赖注入](#7-组装依赖注入)
8. [Fake 与测试](#8-fake-与测试)
9. [背后的设计原则](#9-背后的设计原则)
10. [常见疑问](#10-常见疑问)

---

## 1. 一张图看懂三层

<p align="center"><img src="../../assets/diagrams/layers.svg" width="560" alt="三层架构同心圆：Presentation 和 Data 都指向中间的 Domain"></p>

把架构想象成一个同心圆：

- **圆心是 Domain 层**：业务本身。订单是什么、能做什么操作、要遵守什么规则。
- **外圈左半边是 Presentation 层**：给用户看、接收用户操作。
- **外圈右半边是 Data 层**：从网络、数据库、缓存里拿数据和存数据。

只要记住三条规则：

1. **依赖指向圆心。** Presentation 依赖 Domain，Data 也依赖 Domain，Domain 谁都不依赖。
2. **外圈的两半互不引用。** Presentation 和 Data 是同级的，界面代码里不出现网络请求，数据代码里不出现界面。
3. **外圈依赖的是 Domain 定义的接口。** Domain 声明「我需要一个能取订单的东西」（`OrderRepository` 接口），Data 负责实现它，Presentation 只认这个接口。

> **常见误解：** 很多资料把三层画成上下三格，写成「UI → Domain → Data」，看起来像 Domain 依赖 Data。实际正好相反：是 Data 去实现 Domain 定义的接口，所以 Data 依赖 Domain。画成同心圆就不会弄错。

为什么这样分？因为三层变化的原因不同：界面改版只动 Presentation，接口换地址只动 Data，业务规则变了只动 Domain。一个改动只落在一层，出了问题也只需要去一层里找。

## 2. 每个角色是做什么的

| 层 | 角色 | 类名例子 | 一句话职责 | 比喻 |
|---|---|---|---|---|
| Presentation | Screen | `OrderListScreen` | 把状态画出来，把用户操作转给 ViewModel | 橱窗 |
| | ViewModel | `OrderListViewModel` | 持有页面状态，处理用户操作，调用 UseCase 或 Repository | 前台接待 |
| | UiState | `OrderListUiState` | 页面此刻要显示的全部内容 | 橱窗里的陈列 |
| Domain | Entity | `Order` | 业务对象，可以带业务方法（如 `isPaid()`） | 业务里的主角 |
| | UseCase | `SubmitOrderUseCase` | 一个完整的业务动作 | 业务执行员 |
| | Repository | `OrderRepository` | 数据访问的接口，只有声明 | 一份合同 |
| Data | RepositoryImpl | `OrderRepositoryImpl` | 实现 Repository，决定数据从哪个来源拿、怎么组合 | 数据调度中心 |
| | DataSource | `OrderRemoteDataSource` | 只管从一个来源取原始数据 | 快递员 |
| | Dto | `OrderDto` | 接口返回的原始数据结构 | 快递包裹 |
| | Mapper | `OrderMapper` | Dto 和 Entity 之间的转换 | 拆包裹的人 |

**看后缀就知道在哪一层**：`Screen`、`ViewModel`、`UiState` 在 Presentation；`UseCase` 和不带后缀的实体在 Domain；`Impl`、`DataSource`、`Dto`、`Mapper` 在 Data。这条规则在 iOS、Android、Flutter、React Native 上都一样。

## 3. 一次操作走一遍

用户下拉刷新订单列表时：

```mermaid
sequenceDiagram
    actor U as 用户
    participant S as OrderListScreen
    participant VM as OrderListViewModel
    participant R as OrderRepository<br/>(接口，实现是 OrderRepositoryImpl)
    participant DS as OrderRemoteDataSource
    U->>S: 下拉刷新
    S->>VM: refresh()
    VM->>VM: uiState = 加载中
    VM->>R: getOrders()
    R->>DS: fetchOrders()
    DS-->>R: List<OrderDto>
    R->>R: OrderMapper 转成 List<Order>
    R-->>VM: List<Order>
    VM->>VM: uiState = 订单列表
    VM-->>S: 状态变化
    S-->>U: 重新渲染
```

注意两件事：

- **请求一路往里走，数据一路往外回。** 每一层只和相邻的层说话。
- **Dto 不会越过 Data 层。** ViewModel 拿到的永远是 `Order`，接口字段怎么改都影响不到它。

## 4. 代码长什么样

下面是这个需求的全部代码，一个文件一个类，文件名就是类名。

**Domain 层**：只有纯 Kotlin，不引用任何 Android、网络、数据库的库。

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

**Data 层**：实现 Domain 的接口。

```kotlin
// features/order/data/OrderDto.kt —— 和接口返回的 JSON 一一对应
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
// features/order/data/OrderRemoteDataSource.kt —— 只管发请求
class OrderRemoteDataSource(private val api: OrderApi) { // OrderApi 是 Retrofit 接口
    suspend fun fetchOrders(status: String?): List<OrderDto> = api.getOrders(status)
}
```

```kotlin
// features/order/data/OrderRepositoryImpl.kt —— 决定从哪拿、怎么转换
class OrderRepositoryImpl(
    private val remote: OrderRemoteDataSource,
) : OrderRepository {
    override suspend fun getOrders(status: OrderStatus?): List<Order> =
        remote.fetchOrders(status?.name?.lowercase()).map(OrderMapper::toEntity)
}
```

**Presentation 层**：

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
    private val orderRepository: OrderRepository, // 依赖接口，不依赖 OrderRepositoryImpl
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
                _uiState.update { it.copy(isLoading = false, error = e.message ?: "加载失败") }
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

### 同一个 ViewModel，换一种语言

类名、属性名、方法名都一样，只是写法换成各平台的惯用方式。

<details>
<summary>iOS（Swift）</summary>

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
<summary>Flutter（Dart）</summary>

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
<summary>React Native（TypeScript）</summary>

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

React Native 的 ViewModel 是一个 hook，函数名必须以 `use` 开头，但文件名仍然是 `OrderListViewModel.ts`。
</details>

## 5. 什么时候需要 UseCase

上面的例子没有 UseCase，因为「取订单列表」没有业务规则：ViewModel 直接调 Repository 就够了。如果硬加一个 `GetOrderListUseCase`，里面只有一行转发，那就是过度设计。

kdev 按需求的复杂程度分四级：

<p align="center"><img src="../../assets/diagrams/tiers.svg" width="720" alt="T0 到 T3 四个级别分别包含哪些角色"></p>

| 级别 | 什么时候用 | 例子 |
|---|---|---|
| T0 | 纯展示，没有状态 | 关于页 |
| T1 | 有交互状态，没有数据读写 | 本地的分步引导 |
| T2 | 读写数据，没有业务规则 | 订单列表、详情 |
| T3 | 有业务规则 | 下单 |

**满足下面任意一条，才加 UseCase：**

1. 要组合两个及以上的 Repository；
2. 有业务规则：校验、计算、权限判断、状态流转；
3. 同一段逻辑被两个及以上的 ViewModel 用到。

比如「提交订单」：要读购物车、校验不能为空、再创建订单，同时满足第 1、2 条，就是 T3：

```kotlin
// features/order/domain/SubmitOrderUseCase.kt
class SubmitOrderUseCase(
    private val cartRepository: CartRepository,
    private val orderRepository: OrderRepository,
) {
    suspend operator fun invoke(): Order {
        val cart = cartRepository.getCart()
        require(cart.items.isNotEmpty()) { "购物车是空的" }
        return orderRepository.createOrder(cart.items)
    }
}
```

层可以省，但不能跳过：ViewModel 可以不经过 UseCase 直接调 Repository，但**不能绕过 Repository 直接调 DataSource**。

> 有的团队规定「ViewModel 只能依赖 UseCase」，所有操作都包一层 UseCase。这样做的好处是规则简单，代价是大量只有一行转发的类。kdev 选择按级别来：需要的时候再加，加的时候用 `kdev add usecase` 补上并更新级别。

## 6. 领域模型和 Dto

| | 领域模型（Entity） | Dto |
|---|---|---|
| 在哪 | Domain 层 | Data 层 |
| 表达什么 | 业务里的概念和规则 | 接口或数据库的数据结构 |
| 字段 | 业务需要的，类型准确（`OrderStatus`、`BigDecimal`） | 和接口一模一样（`"paid"`、`totalCents`） |
| 能不能带方法 | 能，比如 `isPaid()` | 不带 |
| 谁能看到 | 所有层 | 只有 Data 层 |

即使两边字段完全一样，kdev 也要求接了远程接口的数据**都要经过 Mapper**。后端把 `totalCents` 改成 `amount` 时，只需要改 `OrderDto` 和 `OrderMapper` 两个文件，Domain 和 Presentation 完全不受影响。

## 7. 组装：依赖注入

ViewModel 依赖的是 `OrderRepository` 接口，那具体的 `OrderRepositoryImpl` 是谁创建、怎么传进来的？答案是**由最外面的组装代码（依赖注入）统一创建**，各个类自己不 `new` 依赖：

```kotlin
// app/AppContainer.kt —— 整个 App 只有这里知道用的是哪个实现
class AppContainer(api: OrderApi, useFake: Boolean) {
    private val orderRepository: OrderRepository =
        if (useFake) FakeOrderRepository(Result.success(sampleOrders)) // sampleOrders：写死的示例数据
        else OrderRepositoryImpl(OrderRemoteDataSource(api))

    fun orderListViewModel() = OrderListViewModel(orderRepository)
}
```

反面例子是在 ViewModel 里自己创建实现：

```kotlin
// ❌ 虽然字段类型是接口，但实现被写死了，没法换成 Fake，也没法测试
class OrderListViewModel : ViewModel() {
    private val orderRepository: OrderRepository =
        OrderRepositoryImpl(OrderRemoteDataSource(RetrofitClient.orderApi))
}
```

kdev 的 iOS、Flutter、React Native 模板就用这样手写的 `AppContainer`。Android 模板交给 Hilt 来创建：类的构造函数加 `@Inject`，`app/AppModule.kt` 写明每个接口用哪个实现。道理是一样的：只有一个文件知道用哪个实现，各个类不自己创建依赖。

## 8. Fake 与测试

因为每一层只依赖接口，测试时可以把下一层换成手写的 Fake，不用真的发网络请求：

```kotlin
// test/.../fakes/FakeOrderRepository.kt
class FakeOrderRepository(private val result: Result<List<Order>>) : OrderRepository {
    override suspend fun getOrders(status: OrderStatus?): List<Order> = result.getOrThrow()
}
```

```kotlin
// test/.../presentation/OrderListViewModelTest.kt
class OrderListViewModelTest {
    @get:Rule val mainDispatcherRule = MainDispatcherRule() // 模板里已生成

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
            FakeOrderRepository(Result.failure(IOException("网络错误"))),
        )

        viewModel.refresh()
        advanceUntilIdle()

        assertEquals("网络错误", viewModel.uiState.value.error)
    }
}
```

Fake 不只用于测试：后端接口还没好时，把 `AppContainer` 里的 `useFake` 打开，界面就能先跑起来。

测试方法名 `shows_orders_after_refresh` 是这条用例在 spec 里的 id，四个平台的测试里都用同一个名字。所以 `kdev test shows_orders_after_refresh` 能在所有平台上只跑这一条。命名规则见[移动端约定第 8 节](../conventions/mobile.md#8-测试)。

## 9. 背后的设计原则

三层架构不是凭空规定的，它是几条通用设计原则的直接应用。

### 依赖反转（DIP）：为什么接口放在 Domain

> 高层模块不依赖低层模块，两者都依赖抽象；抽象不依赖细节，细节依赖抽象。

「取订单」这件事，业务（高层）只关心「能拿到订单」，不关心是 HTTP 还是数据库（低层）。所以由 Domain 定义 `OrderRepository` 接口，Data 去实现它。依赖方向从「业务 → 网络」反转成了「网络 → 业务定义的接口」，这就是第 1 节里「依赖指向圆心」的来源。

接口本身也不能带细节：

```kotlin
// ❌ 抽象依赖了细节：Domain 的接口里出现了 SQL
interface OrderRepository {
    fun query(sql: String): List<OrderDto>
}

// ✅ 只用业务语言描述需要什么
interface OrderRepository {
    suspend fun getOrders(status: OrderStatus? = null): List<Order>
}
```

### 依赖注入（DI）：实现由谁创建

DIP 是图纸，回答「应该依赖什么」；DI 是施工，回答「依赖从哪来」。只依赖接口、却在类里自己 `new` 实现（第 7 节的反面例子），只做到了一半；用构造函数把实现传进来，两者才一起生效，才能换实现、能测试。

### 接口隔离（ISP）：Repository 要小

> 使用方不应该被迫依赖它用不到的方法。

`OrderRepository` 只放订单相关、而且确实有人用的方法，不要做成什么都能查的「万能 DAO」。使用方的需要差别很大时（比如大多数页面只读、只有一个页面会写），可以拆成更小的接口；没有这种差别时，就不用为了拆而拆。

### 开闭原则（OCP）：换实现不改上层

> 对扩展开放，对修改关闭。

数据从网络换成「先读缓存再读网络」，或者加一个 `FakeOrderRepository`，都只是在 Data 层或测试里多一个实现，Domain 和 Presentation 一行都不用改。这是依赖反转带来的好处。

### 组合优于继承：层与层怎么连

ViewModel 持有 UseCase 或 Repository，UseCase 持有 Repository，RepositoryImpl 持有 DataSource，都是通过构造参数「持有」，没有一处靠继承连接。这样每一层都能单独替换。

## 10. 常见疑问

**Presentation 和 Data 是同一级的吗？**
是。它们都在外圈，都依赖 Domain，互相不引用。区别只是方向：Presentation 面向用户，Data 面向数据来源。

**「外层依赖内层的接口」，这个接口是哪一层的？**
Domain 层的。Presentation 用的是 Domain 的实体、UseCase 和 Repository 接口；Data 实现的是 Domain 的 Repository 接口。

**RemoteDataSource 和 RepositoryImpl 是不是重复了？**
不是。DataSource 是快递员，只管把原始包裹（Dto）从一个地方取来；RepositoryImpl 是调度中心，决定从哪里取（网络还是缓存，或者两者组合），再转成业务对象。把两者合在一起，就没法单独替换网络层，也没法组合多个来源。

**UseCase 里只有一行转发 Repository，要不要留？**
不要。这说明这个需求是 T2，让 ViewModel 直接调 Repository。等出现了业务规则再加 UseCase。

**Dto 和 Entity 字段一模一样，还要写 Mapper 吗？**
要。Mapper 是接口变化的隔离带，见第 6 节。

**我之前见过 `IUserRepository`、`ApiService`、`ui/` 这种写法，和 kdev 有什么对应？**

| 常见写法 | kdev 的写法 |
|---|---|
| `IUserRepository`（接口） | `UserRepository` |
| `UserRepository`（实现） | `UserRepositoryImpl` |
| `ApiService`、`UserApi` | `UserRemoteDataSource`（内部可以再用 Retrofit 等） |
| `LocalStorageService` | `UserLocalDataSource` |
| `UserApiModel`、`UserResponse` | `UserDto` |
| `ui/`、`ui/screens/`、`ui/viewmodels/` | `features/<功能>/presentation/` |
| `domain/model/` | `features/<功能>/domain/` |

---

接下来可以读：

- [移动端约定](../conventions/mobile.md)：完整的命名表、目录结构、各平台默认选型。
- [kdev 设计](../DESIGN.md)：命令、模板、Agent 和检查器是怎么围绕这套架构工作的。
