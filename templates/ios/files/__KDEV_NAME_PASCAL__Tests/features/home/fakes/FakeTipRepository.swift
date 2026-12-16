@testable import __KDEV_NAME_PASCAL__

/// Hand-written stand-in for `TipRepository`: returns the given tips, or throws the given error.
struct FakeTipRepository: TipRepository {
    private let result: Result<[Tip], any Error>

    init(tips: [Tip]) {
        result = .success(tips)
    }

    init(error: any Error) {
        result = .failure(error)
    }

    func getTips() async throws -> [Tip] {
        try result.get()
    }
}
