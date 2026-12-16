/// Domain layer: a tip shown on the home screen. Plain Dart, no Flutter.
class Tip {
  const Tip({required this.id, required this.title, required this.body});

  final String id;
  final String title;
  final String body;
}
