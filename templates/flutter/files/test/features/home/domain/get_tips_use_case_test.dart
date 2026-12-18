import 'package:flutter_test/flutter_test.dart';

import 'package:__KDEV_APP_ID_LAST__/features/home/domain/get_tips_use_case.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip.dart';

import '../fakes/fake_tip_repository.dart';

void main() {
  group('GetTipsUseCaseTest', () {
    test('hides_tips_without_body', () async {
      final useCase = GetTipsUseCase(
        FakeTipRepository(
          tips: const [
            Tip(id: '1', title: 'Kept', body: 'Text'),
            Tip(id: '2', title: 'Hidden', body: '  '),
          ],
        ),
      );

      final tips = await useCase();

      expect(tips.map((t) => t.id), ['1']);
    });

    test('sorts_tips_by_title', () async {
      final useCase = GetTipsUseCase(
        FakeTipRepository(
          tips: const [
            Tip(id: 'b', title: 'beta', body: 'x'),
            Tip(id: 'a', title: 'Alpha', body: 'x'),
          ],
        ),
      );

      final tips = await useCase();

      expect(tips.map((t) => t.id), ['a', 'b']);
    });
  });
}
