/// Domain entity: one architecture tip. Domain code uses no UI, network or storage frameworks.
struct Tip: Identifiable, Equatable, Sendable {
    let id: String
    let title: String
    let body: String
}
