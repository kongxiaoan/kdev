import 'package:__KDEV_APP_ID_LAST__/features/home/data/tip_dto.dart';

/// Data layer: local source of tips. Returns fixed data, so the app runs
/// without a network or a backend.
class TipLocalDataSource {
  Future<List<TipDto>> fetchTips() async {
    return const [
      TipDto(
        id: 'layers',
        title: 'Three layers',
        text:
            '  Presentation and Data both depend on Domain. Domain depends on nothing.  ',
      ),
      TipDto(
        id: 'suffix',
        title: 'Names tell you where',
        text:
            '  A class suffix tells you its layer: Screen, ViewModel, UseCase, Repository, DataSource.  ',
      ),
      TipDto(
        id: 'tiers',
        title: 'Only the layers you need',
        text:
            '  Add a UseCase only when there is a business rule to put in it.  ',
      ),
    ];
  }
}
