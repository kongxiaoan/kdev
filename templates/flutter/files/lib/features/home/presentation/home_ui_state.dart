import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip.dart';

/// Presentation layer: everything the home screen shows right now. Immutable.
class HomeUiState {
  const HomeUiState({this.isLoading = false, this.tips = const [], this.error});

  final bool isLoading;
  final List<Tip> tips;
  final String? error;

  static const Object _unset = Object();

  /// Returns a copy with the given fields replaced. Pass `error: null` to
  /// clear the error; leave it out to keep the current one.
  HomeUiState copyWith({
    bool? isLoading,
    List<Tip>? tips,
    Object? error = _unset,
  }) {
    return HomeUiState(
      isLoading: isLoading ?? this.isLoading,
      tips: tips ?? this.tips,
      error: identical(error, _unset) ? this.error : error as String?,
    );
  }
}
