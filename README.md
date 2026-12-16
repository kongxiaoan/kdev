# kdev

> 一套架构约定，加上维护它的工具：脚手架、检查器和给 Agent 用的接口。

kdev 是一个命令行工具，让一个团队的服务端和移动端项目用同一套分层、同一套命名。
不管代码是人写的还是 AI 写的，看到一个类名就知道它在哪一层、在哪个文件、出了问题该去哪里找。

**状态：设计阶段，还不能用。** 设计见 [docs/DESIGN.md](docs/DESIGN.md)。

## 它要解决的问题

- iOS、Android、Flutter、React Native 各写各的，换个端就得重新读懂一遍代码。
- AI 写代码很快，写多了以后，人找不到逻辑在哪，也说不清一个问题出在哪一层。
- 分层要么全没有，要么什么需求都全套照搬，简单需求也被拆成七八个类。

## 设想中的用法

```bash
# 创建多端移动项目：只填项目名、包名，几个平台用同一套结构和命名
kdev create app --name Shop --package com.example.shop --platforms ios,android,flutter,rn

# 创建服务端项目：按规模选架构
kdev create server --name shop-api --size m

# 用一句话描述需求，Agent 判断要用几层，给出结构和命名，确认后生成
kdev plan "订单列表页，支持下拉刷新和按状态筛选"

# 给一个类名，列出它在每个平台的位置
kdev where OrderListViewModel

# 检查项目是否偏离了约定
kdev check
```

## 核心约定（一句话版）

- **移动端**：三层（presentation / domain / data）加 MVVM，按功能分目录，所有平台的类名完全一致。
- **服务端**：小、中、大三种规模，用同样的三层词汇。
- **按需分级**：需求越简单，用的层越少（T0 到 T3）。层可以省，但顺序不能乱，也不能跳过。

详见 [移动端约定](docs/conventions/mobile.md) 和 [服务端约定](docs/conventions/server.md)。

## 协议

[Apache-2.0](LICENSE)。用 kdev 生成的项目代码归使用者所有，许可方式见 [docs/DESIGN.md](docs/DESIGN.md#待定事项) 里的待定事项。
