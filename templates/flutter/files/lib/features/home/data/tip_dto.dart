/// Data layer: a tip as the data source returns it.
///
/// Field names follow the (simulated) API, not the domain: `text` here
/// becomes `body` on [Tip] through `TipMapper`.
class TipDto {
  const TipDto({required this.id, required this.title, required this.text});

  final String id;
  final String title;
  final String text;
}
