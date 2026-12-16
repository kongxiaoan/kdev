import 'package:__KDEV_APP_ID_LAST__/features/home/data/tip_dto.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip.dart';

/// Data layer: converts [TipDto] into the domain [Tip].
class TipMapper {
  const TipMapper();

  Tip toEntity(TipDto dto) {
    return Tip(id: dto.id, title: dto.title, body: dto.text.trim());
  }
}
