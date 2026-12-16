import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip.dart';

/// Domain layer: how the app reads tips. The data layer implements it.
abstract class TipRepository {
  Future<List<Tip>> getTips();
}
