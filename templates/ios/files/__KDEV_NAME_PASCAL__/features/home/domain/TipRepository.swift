/// Domain interface for reading tips. The data layer implements it;
/// the presentation layer only knows this protocol.
protocol TipRepository: Sendable {
    func getTips() async throws -> [Tip]
}
