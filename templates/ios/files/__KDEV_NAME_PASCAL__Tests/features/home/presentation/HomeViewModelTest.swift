import XCTest
@testable import __KDEV_NAME_PASCAL__

@MainActor
final class HomeViewModelTest: XCTestCase {
    func test_shows_tips_after_refresh() async {
        let tips = [
            Tip(id: "1", title: "First", body: "One"),
            Tip(id: "2", title: "Second", body: "Two"),
        ]
        let viewModel = HomeViewModel(getTips: GetTipsUseCase(tipRepository: FakeTipRepository(tips: tips)))

        await viewModel.refresh()

        XCTAssertEqual(viewModel.uiState.tips.count, 2)
        XCTAssertFalse(viewModel.uiState.isLoading)
    }

    func test_shows_error_when_load_fails() async {
        let viewModel = HomeViewModel(
            getTips: GetTipsUseCase(tipRepository: FakeTipRepository(error: TestError(message: "Network error")))
        )

        await viewModel.refresh()

        XCTAssertEqual(viewModel.uiState.error, "Network error")
        XCTAssertTrue(viewModel.uiState.tips.isEmpty)
    }
}

/// An error whose `localizedDescription` is exactly `message`.
private struct TestError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}
