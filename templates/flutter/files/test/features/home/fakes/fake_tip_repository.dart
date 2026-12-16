import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip_repository.dart';

/// Hand-written stand-in for [TipRepository]: returns [tips], or throws
/// [error] when one is given.
class FakeTipRepository implements TipRepository {
  FakeTipRepository({this.tips = const [], this.error});

  final List<Tip> tips;
  final Object? error;

  @override
  Future<List<Tip>> getTips() async {
    final error = this.error;
    if (error != null) throw error;
    return tips;
  }
}
