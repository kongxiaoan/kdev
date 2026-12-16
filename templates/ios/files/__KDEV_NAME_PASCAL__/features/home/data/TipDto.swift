/// Data layer: a tip as the data source delivers it. Field names follow the source
/// (`text`), not the domain (`body`); `TipMapper` converts between them.
struct TipDto: Decodable, Sendable {
    let id: String
    let title: String
    let text: String
}
