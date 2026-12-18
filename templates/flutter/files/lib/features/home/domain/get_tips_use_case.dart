import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip_repository.dart';

/// Domain business rule for the home screen: tips without a body are hidden
/// and the rest are sorted by title.
///
/// It holds a rule, so it is a UseCase (tier T3); the ViewModel calls it
/// instead of the repository.
class GetTipsUseCase {
  const GetTipsUseCase(this._tipRepository);

  final TipRepository _tipRepository;

  Future<List<Tip>> call() async {
    final tips = await _tipRepository.getTips();
    return tips.where((tip) => tip.body.trim().isNotEmpty).toList()
      ..sort((a, b) => a.title.toLowerCase().compareTo(b.title.toLowerCase()));
  }
}
