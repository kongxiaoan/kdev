<div align="center">

<img src="assets/logo.svg" width="96" alt="kdev logo">

# kdev

**让所有服务端和移动端项目用同一套架构，并有工具把它一直维持下去。**

[English](README.md) | 简体中文

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
![Status](https://img.shields.io/badge/status-design-orange.svg)

</div>

kdev 是一个命令行工具，加上一组 Agent 插件。它让一个团队的服务端和移动端项目用同一套分层、同一套命名。不管代码是人写的还是 AI 写的，看到一个类名就知道它是做什么的、在哪一层、在哪个文件。

> **状态：设计阶段，还不能用。** 设计见 [docs/DESIGN.md](docs/DESIGN.md)。

## 它要解决的问题

- iOS、Android、Flutter、React Native 各写各的，换个端就得重新读懂一遍代码。
- AI 写代码很快，写多了以后，人找不到逻辑在哪，也说不清一个问题出在哪一层。
- 分层要么全没有，要么什么需求都全套照搬，简单需求也被拆成七八个类。

## 设想中的用法

```bash
# 创建多端移动项目：各平台结构和命名一致
kdev create app --name Shop --package com.example.shop --platforms ios,android,flutter,rn

# 按规模创建服务端项目
kdev create server --name shop-api --size m

# 新建模块，或引入已有模块
kdev module create payment
kdev module add @acme/kdev-module-login

# 用一句话描述需求：Agent 判断要用几层，给出结构和命名，确认后生成
kdev plan "订单列表页，支持下拉刷新和按状态筛选"

# 编译并装到连着的手机上；发布一个测试包
kdev run --device
kdev publish --channel testflight

# 查一个类在各平台的位置；检查项目是否偏离约定
kdev where OrderListViewModel
kdev check
```

直接运行 `kdev`、不带参数，会进入引导模式，一步步提示，不用记参数。

## 核心约定（一句话版）

- **移动端**：三层（presentation / domain / data）加 MVVM，按功能分目录，所有平台的类名完全一致。
- **服务端**：小、中、大三种规模的模板，用同样的三层词汇。
- **按需分级**：需求越简单，用的层越少（T0 到 T3）。层可以省，但顺序不能乱，也不能跳过。

详见 [移动端约定](docs/conventions/mobile.md) 和 [服务端约定](docs/conventions/server.md)。

## Agent 插件

kdev 会给常用的编码 Agent（Claude Code、Codex、Cursor 等）提供插件。这些插件都基于同一个 MCP server，所以不管你用哪个 Agent，规划和生成代码的方式都一样。

## 参与贡献

见 [CONTRIBUTING.zh-CN.md](CONTRIBUTING.zh-CN.md)。提交信息遵循 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)。

## 协议

[Apache-2.0](LICENSE)。
