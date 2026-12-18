# AGENTS.md — module __KDEV_MODULE_NAME__ (iOS)

This folder is the iOS side of the kdev module `__KDEV_MODULE_NAME__`: a local Swift Package that the app links. **Read `../../AGENTS.md` (iOS app) and `../../../../AGENTS.md` (project) first**; their rules apply here too.

## Where things are

| What | Path |
|---|---|
| Package manifest | `Package.swift` (library `__KDEV_MODULE_PASCAL__`, tests `__KDEV_MODULE_PASCAL__Tests`) |
| Marker type | `Sources/__KDEV_MODULE_PASCAL__/__KDEV_MODULE_PASCAL__Module.swift` |
| Features | `Sources/__KDEV_MODULE_PASCAL__/features/<feature>/{presentation,domain,data}/` |
| Unit tests | `Tests/__KDEV_MODULE_PASCAL__Tests/` (same folders as the source) |
| Wiring | `../../project.yml`: `packages.__KDEV_MODULE_PASCAL__`, the app target's `dependencies`, the scheme's test targets |

## Commands

```bash
swift build                     # in this folder; quick compile check on the Mac
swift test                      # in this folder; needs Xcode (XCTest is not in the Command Line Tools)
cd ../.. && xcodegen generate   # REQUIRED after changing Package.swift or project.yml
cd ../.. && xcodebuild test -scheme __KDEV_NAME_PASCAL__ -destination 'platform=iOS Simulator,name=iPhone 17'   # app + module tests
```

## Rules

- Features here follow the same layers, class names and test naming as the app (`<Class>Test`, `func test_<case_id>()`, hand-written fakes).
- Types the app uses must be `public`; everything else stays `internal`.
- Dependencies: the app depends on this module, never the other way round. Another module may use only this module's `domain` types, and vice versa.
- SwiftPM picks up new files by itself, but run `xcodegen generate` in `apps/ios` after changing `Package.swift` or the wiring in `project.yml`.
