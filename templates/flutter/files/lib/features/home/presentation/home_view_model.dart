import 'package:flutter/foundation.dart';

import 'package:__KDEV_APP_ID_LAST__/features/home/domain/get_tips_use_case.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/presentation/home_ui_state.dart';

/// Presentation layer: holds the home screen state and handles its actions.
///
/// Loads tips through [GetTipsUseCase], which holds the business rule.
class HomeViewModel extends ChangeNotifier {
  HomeViewModel(this._getTips);

  final GetTipsUseCase _getTips;

  HomeUiState uiState = const HomeUiState();

  Future<void> refresh() async {
    uiState = uiState.copyWith(isLoading: true, error: null);
    notifyListeners();
    try {
      final tips = await _getTips();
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
