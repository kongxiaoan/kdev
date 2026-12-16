import 'package:__KDEV_APP_ID_LAST__/features/home/data/tip_local_data_source.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/data/tip_mapper.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip_repository.dart';

/// Data layer: [TipRepository] backed by [TipLocalDataSource].
class TipRepositoryImpl implements TipRepository {
  TipRepositoryImpl(this._localDataSource);

  final TipLocalDataSource _localDataSource;
  final TipMapper _mapper = const TipMapper();

  @override
  Future<List<Tip>> getTips() async {
    final dtos = await _localDataSource.fetchTips();
    return dtos.map(_mapper.toEntity).toList();
  }
}
