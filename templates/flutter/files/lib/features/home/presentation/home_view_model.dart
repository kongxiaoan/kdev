import 'package:flutter/foundation.dart';

import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip_repository.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/presentation/home_ui_state.dart';

/// Presentation layer: holds the home screen state and handles its actions.
///
/// Tier T2: no business rules, so it calls the repository directly
/// instead of going through a UseCase.
class HomeViewModel extends ChangeNotifier {
  HomeViewModel(this._tipRepository);

  final TipRepository _tipRepository;

  HomeUiState uiState = const HomeUiState();

  Future<void> refresh() async {
    uiState = uiState.copyWith(isLoading: true, error: null);
    notifyListeners();
    try {
      final tips = await _tipRepository.getTips();
      uiState = uiState.copyWith(isLoading: false, tips: tips);
    } catch (e) {
      uiState = uiState.copyWith(
        isLoading: false,
        tips: const [],
        error: e.toString(),
      );
    }
    notifyListeners();
  }
}
