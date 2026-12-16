import XCTest
@testable import __KDEV_NAME_PASCAL__

final class TipMapperTest: XCTestCase {
    func test_maps_text_to_trimmed_body() {
        let dto = TipDto(id: "1", title: "Title", text: "  hi  ")

        let tip = TipMapper.toEntity(dto)

        XCTAssertEqual(tip.body, "hi")
    }
}
