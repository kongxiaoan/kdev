import XCTest
import __KDEV_MODULE_PASCAL__

final class __KDEV_MODULE_PASCAL__ModuleTest: XCTestCase {
    func test_exposes_module_name() {
        XCTAssertEqual(__KDEV_MODULE_PASCAL__Module.name, "__KDEV_MODULE_NAME__")
    }
}
