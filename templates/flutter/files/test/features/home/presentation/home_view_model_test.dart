import 'package:flutter_test/flutter_test.dart';

import 'package:__KDEV_APP_ID_LAST__/features/home/domain/get_tips_use_case.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/presentation/home_view_model.dart';

import '../fakes/fake_tip_repository.dart';

void main() {
  group('HomeViewModelTest', () {
    test('shows_tips_after_refresh', () async {
      final viewModel = HomeViewModel(
        GetTipsUseCase(
          FakeTipRepository(
            tips: const [
              Tip(id: 'a', title: 'A', body: 'First'),
              Tip(id: 'b', title: 'B', body: 'Second'),
            ],
          ),
        ),
      );

      await viewModel.refresh();

      expect(viewModel.uiState.tips, hasLength(2));
      expect(viewModel.uiState.isLoading, isFalse);
    });

    test('shows_error_when_load_fails', () async {
      final viewModel = HomeViewModel(
        GetTipsUseCase(FakeTipRepository(error: Exception('Network down'))),
      );

      await viewModel.refresh();

      expect(viewModel.uiState.error, contains('Network down'));
      expect(viewModel.uiState.tips, isEmpty);
    });
  });
}
