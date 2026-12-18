// swift-tools-version: 6.0
// kdev module __KDEV_MODULE_NAME__. Tools version 6.0 turns on the Swift 6 language mode, like the app target.
import PackageDescription

let package = Package(
    name: "__KDEV_MODULE_PASCAL__",
    platforms: [
        .iOS(.v17),
        // Not shipped on macOS: listed so `swift build` / `swift test` on a Mac can use the same
        // Observation (@Observable) APIs as iOS 17.
        .macOS(.v14),
    ],
    products: [
        .library(name: "__KDEV_MODULE_PASCAL__", targets: ["__KDEV_MODULE_PASCAL__"]),
    ],
    targets: [
        .target(name: "__KDEV_MODULE_PASCAL__"),
        .testTarget(
            name: "__KDEV_MODULE_PASCAL__Tests",
            dependencies: ["__KDEV_MODULE_PASCAL__"]
        ),
    ]
)
