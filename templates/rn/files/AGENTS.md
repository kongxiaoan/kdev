# AGENTS.md — React Native app

This folder is the React Native app of a kdev project. **Read `../../AGENTS.md` first**: it holds the rules shared by every platform (layers, names, tiers, tests, workflow). This file only adds what is specific to React Native.

## Where things are

| What | Path |
|---|---|
| Entry | `App.tsx` |
| DI | `src/app/AppContainer.ts` |
| Features | `src/features/<feature>/{presentation,domain,data}/` |
| Unit tests | `__tests__/` (same folders as `src/`), fakes in `__tests__/features/<feature>/fakes/` |
| Jest config | `jest.config.js` (only `*.test.ts(x)` files under `__tests__/` are tests, so fakes aren't run) |
| Native shells | `android/`, `ios/` (from the React Native CLI; app code doesn't go there) |
| Versions | `package.json` and `../../kdev.json` |

## Commands

```bash
npm install
npx tsc --noEmit
npm test
npm test -- -t shows_tips_after_refresh   # one test case by id
npm run android
npm run ios
```

## Adding a feature here

1. Make sure `../../spec/features/<feature>.yaml` exists and lists the classes and test cases.
2. Create the files in `src/features/<feature>/…`; file name = class name (`HomeScreen.tsx` for components, `.ts` otherwise).
3. Write the tests first: `__tests__/…/<Class>.test.ts`, `it('<case_id>', …)`, hand-written `Fake<Class>` doubles. No mocking libraries.
4. Implement data → domain → presentation, running `npm test` after each layer.
5. Wire the new classes in `src/app/AppContainer.ts`.

## React Native specifics

- **The ViewModel is a hook:** `use<Page>ViewModel(dependencies)` exported from `<Page>ViewModel.ts`. Because hooks only run inside components, `AppContainer` exposes repositories / use cases, and the component that shows the screen calls the hook and passes the ViewModel to the Screen as a prop.
- Screens only render the ViewModel's `uiState` and call its actions; no data fetching in components.
- Domain files are plain TypeScript: no `react`, `react-native` or networking imports.
- If you add a dependency, record it in `../../kdev.json` and say why in the commit.
