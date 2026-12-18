import XCTest
@testable import __KDEV_NAME_PASCAL__

final class GetTipsUseCaseTest: XCTestCase {
    func test_hides_tips_without_body() async throws {
        let useCase = GetTipsUseCase(tipRepository: FakeTipRepository(tips: [
            Tip(id: "1", title: "Kept", body: "Text"),
            Tip(id: "2", title: "Hidden", body: "  "),
        ]))

        let tips = try await useCase()

        XCTAssertEqual(tips.map(\.id), ["1"])
    }

    func test_sorts_tips_by_title() async throws {
        let useCase = GetTipsUseCase(tipRepository: FakeTipRepository(tips: [
            Tip(id: "b", title: "beta", body: "x"),
            Tip(id: "a", title: "Alpha", body: "x"),
        ]))

        let tips = try await useCase()

        XCTAssertEqual(tips.map(\.id), ["a", "b"])
    }
}
