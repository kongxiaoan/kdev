<div align="center">

<img src="assets/logo.svg" width="96" alt="kdev logo">

# kdev

**让所有移动端项目用同一套架构，并有工具把它一直维持下去。**

[English](README.md) | 简体中文

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
![Status](https://img.shields.io/badge/status-design-orange.svg)

</div>

kdev 是一个命令行工具，加上一组 Agent 插件。它让一个团队的移动端项目（iOS、Android、Flutter、React Native）用同一套分层、同一套命名。不管代码是人写的还是 AI 写的，看到一个类名就知道它是做什么的、在哪一层、在哪个文件。

> **状态：设计阶段，还不能用。** 设计见 [docs/DESIGN.md](docs/DESIGN.md)。

## 它要解决的问题

1. **语言不再是门槛，但人还是很难及时接手另一端的代码。**
   有了 AI，开发者不用逐一掌握每种语言，Android 开发者也能交付 iOS 功能。可是 AI 写出问题、需要人介入时，面对的是一套陌生的结构，不知道从哪看起。
   kdev 让所有端用同样的分层和类名，看懂一端，就能看懂所有端。

2. **同一个需求，AI 在不同端用两种风格写了两遍。**
   要做一处很小的人工修改时，得在每一端分别找、分别猜，没法快速、准确地定位。
   kdev 让同一个需求在每一端都落到同名的类和同一层，`kdev where` 一条命令列出所有端的位置。

3. **节奏应该由开发者掌控，而不是被 AI 牵着走。**
   开发者先定结构、先设计好测试用例，再让 AI 一层一层实现。哪一步不满意，就直接去看那一步的代码；看到一个文件，立刻知道上下游和测试在哪里（`kdev related`），读代码的阻力降到最低。

## 设想中的用法

```bash
# 创建多端移动项目：各平台结构和命名一致
kdev create app --name Shop --package com.example.shop --platforms ios,android,flutter,rn

# 新建模块，或引入已有模块
kdev module create payment
kdev module add @acme/kdev-module-login

# 用一句话描述需求：Agent 判断要用几层，给出结构和命名，确认后生成
kdev plan "订单列表页，支持下拉刷新和按状态筛选"

# 编译并装到连着的手机上；发布一个测试包
kdev run --device
kdev publish --channel testflight

# 从任意文件或类名，找到它的上下游和测试
kdev related OrderListViewModel

# 在所有平台上只跑某一条测试用例
kdev test shows_orders_after_refresh

# 查一个类在各平台的位置；检查项目是否偏离约定
kdev where OrderListViewModel
kdev check
```

直接运行 `kdev`、不带参数，会进入引导模式，一步步提示，不用记参数。

## 核心约定（一句话版）

- **移动端**：三层（presentation / domain / data）加 MVVM，按功能分目录，所有平台的类名完全一致。
- **按需分级**：需求越简单，用的层越少（T0 到 T3）。层可以省，但顺序不能乱，也不能跳过。

详见 [移动端约定](docs/conventions/mobile.md)。

## Agent 插件

kdev 会给常用的编码 Agent（Claude Code、Codex、Cursor 等）提供插件。这些插件都基于同一个 MCP server，所以不管你用哪个 Agent，规划和生成代码的方式都一样。

## 参与贡献

见 [CONTRIBUTING.zh-CN.md](CONTRIBUTING.zh-CN.md)。提交信息遵循 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)。

## 协议

[Apache-2.0](LICENSE)。
