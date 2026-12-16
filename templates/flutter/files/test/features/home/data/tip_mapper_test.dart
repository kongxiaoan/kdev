import 'package:flutter_test/flutter_test.dart';

import 'package:__KDEV_APP_ID_LAST__/features/home/data/tip_dto.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/data/tip_mapper.dart';

void main() {
  group('TipMapperTest', () {
    test('maps_text_to_trimmed_body', () {
      const dto = TipDto(id: 'id', title: 'Title', text: '  hi  ');

      final tip = const TipMapper().toEntity(dto);

      expect(tip.body, 'hi');
    });
  });
}
