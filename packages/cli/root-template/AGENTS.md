# AGENTS.md

This project was created with kdev. Every platform under `apps/` follows the same architecture. Follow these rules when you add or change code, on every platform.

## Layers

```
presentation → domain ← data
```

- **presentation**: `<Page>Screen`, `<Page>ViewModel`, `<Page>UiState`, optional `<Page>UiAction`.
- **domain**: entities (no suffix, e.g. `Tip`), `<Verb><Object>UseCase`, `<Entity>Repository` (interface only).
- **data**: `<Entity>RepositoryImpl`, `<Entity>RemoteDataSource`, `<Entity>LocalDataSource`, `<Entity>Dto`, `<Entity>Mapper`.

Rules:

1. Domain imports no UI, network or database library.
2. A ViewModel never calls a DataSource directly; it goes through a Repository (or a UseCase).
3. A Screen only talks to its own ViewModel.
4. Every remote response goes through a Dto and a Mapper, even if the fields match the entity.
5. Dependencies are created in `app/AppContainer` and passed in through constructors. Classes don't create their own dependencies.

## Folders

Each platform has `app/` (entry, `AppContainer`), `core/` (shared code) and `features/<feature>/{presentation,domain,data}/`. Tests mirror the source folders; fakes live in `features/<feature>/fakes/`.

## Tiers: use only the layers a feature needs

| Tier | When | Roles |
|---|---|---|
| T0 | Display only | Screen |
| T1 | UI state, no data | + ViewModel, UiState |
| T2 | Reads/writes data, no business rules | + Repository, data layer |
| T3 | Business rules | + UseCase |

Add a UseCase only if it combines two or more Repositories, holds a business rule (validation, calculation, permission, state transition), or is shared by two or more ViewModels. A UseCase that only forwards one call is over-engineering.

## Same feature, every platform

- Class names are identical on all platforms; file names follow each language (Dart uses snake_case).
- Before adding a feature, write or update `spec/features/<feature>.yaml` (tier, classes, test cases), then implement it on every platform in `apps/`.
- Test case ids from the spec appear verbatim in test names on every platform (`test_<id>` in XCTest, `<id>` in JUnit, `test('<id>')` in Flutter, `it('<id>')` in Jest).
- Implement one layer at a time (data → domain → presentation) and make that layer's tests pass before moving on.

## Versions

`kdev.json` records the SDK, toolchain and library versions each platform was created with. Don't change them silently; if you upgrade one, update `kdev.json` too and say why in the commit.

Full guide: https://github.com/kongxiaoan/kdev/blob/main/docs/guide/architecture.md
