import Foundation

/// Data layer: converts `TipDto` into the domain `Tip`.
enum TipMapper {
    static func toEntity(_ dto: TipDto) -> Tip {
        Tip(
            id: dto.id,
            title: dto.title,
            body: dto.text.trimmingCharacters(in: .whitespacesAndNewlines)
        )
    }
}
