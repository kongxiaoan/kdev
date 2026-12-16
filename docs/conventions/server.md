# 服务端约定

服务端和移动端用同一套分层词汇：表现层、domain 层、data 层，UseCase 和 Repository 的意思也一样。这样移动端的人看服务端代码，也知道该去哪里找。

## 1. 分层对照

| 移动端 | 服务端 | 职责 |
|---|---|---|
| Screen | Route / Controller | 接收请求、校验参数、返回响应 |
| ViewModel | （无） | 服务端没有页面状态 |
| UseCase | UseCase | 业务规则、事务边界 |
| Repository | Repository | 数据访问接口 |
| RepositoryImpl + DataSource | RepositoryImpl | 数据库、缓存、外部服务 |
| Dto | Request / Response / Record | 接口和数据库的数据结构 |

分级规则和移动端一样：没有业务规则时，Controller 可以直接调 Repository。

## 2. 三种规模

| | S 小 | M 中 | L 大 |
|---|---|---|---|
| 适用 | 原型、内部工具、单一业务 | 一个产品的主后端，多人协作 | 多团队、各模块要独立部署和扩容 |
| 形态 | 单体，按层分目录 | 模块化单体：按模块分，模块内部分层，模块之间只走公开接口 | 多服务 monorepo，服务之间用契约（OpenAPI / proto）通信 |
| 存储 | SQLite / Postgres | Postgres + Redis | 每个服务自己的存储 |
| 部署 | 单容器 | docker compose | Kubernetes（Helm） |
| 升级 | S → M：把目录拆成模块 | M → L：把一个模块拆成独立服务 | |

M 是推荐的默认规模。M 的模块边界，就是将来拆成 L 时的服务边界，所以从 M 升级到 L 时不用重写。

## 3. 目录（M 为例）

```
src/
  app/                 启动、配置、依赖注入
  core/                日志、错误、数据库连接、鉴权
  modules/
    order/
      api/             Controller、Request / Response
      domain/          Entity、UseCase、Repository 接口
      data/            RepositoryImpl、Record、Mapper
      index.ts         模块的公开接口，其他模块只能引用这里
```

## 4. 语言与框架

待定，见 [DESIGN.md 待定事项](../DESIGN.md#待定事项)。第一版建议只做 TypeScript（Node），和 CLI 用同一套工具链，后面再加 Kotlin（Spring Boot）或 Go。
