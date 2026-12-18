# AGENTS.md — module `__KDEV_MODULE_NAME__` (React Native)

This folder is a local package of the React Native app, created by `kdev module create __KDEV_MODULE_NAME__`. **Read `../../AGENTS.md` first** (and through it `../../../../AGENTS.md`): the layers, names, tiers and test rules there apply here unchanged.

## Where things are

| What | Path |
|---|---|
| Package | `package.json`, name `@__KDEV_NAME_KEBAB__/__KDEV_MODULE_KEBAB__`; the app depends on it with `"file:modules/__KDEV_MODULE_KEBAB__"` |
| Public API | `src/index.ts`; the app imports only from `@__KDEV_NAME_KEBAB__/__KDEV_MODULE_KEBAB__`, never from files inside `src/` |
| Marker | `src/__KDEV_MODULE_PASCAL__Module.ts` (`name` constant; tested by `exposes_module_name`) |
| Features | `src/features/<feature>/{presentation,domain,data}/`, same layers and file names as in the app |
| Unit tests | `__tests__/` (same folders as `src/`), fakes in `__tests__/features/<feature>/fakes/` |

There is no build step: the package points at its TypeScript sources, and the app's Metro, Jest, Babel and `tsconfig.json` handle them.

## Commands

Run in `apps/rn/`:

```bash
npm install                                  # links the module into node_modules after it is added
npx tsc --noEmit
npm test -- modules/__KDEV_MODULE_KEBAB__    # this module's tests
npm test -- -t exposes_module_name           # one test case by id
```

## Wiring and dependency rules

- Export what the app needs from `src/index.ts` and wire it in the app's `src/app/AppContainer.ts`, like the app's own features.
- **app → module only.** This module must never import from the app (`../../src/…`, `../../App`).
- **Between modules, only the domain layer.** Another module may use this module's `features/*/domain` types (entities, repository interfaces, use cases), exported from `src/index.ts`, never its `data` or `presentation` code, and the reverse. Declare such a dependency in this `package.json` with `"file:../<other-module>"`.
- `react` and `react-native` are peer dependencies: the app provides them. Add other libraries to the app's `package.json` (and `../../../../kdev.json`), not here, so there is only one copy of each.
