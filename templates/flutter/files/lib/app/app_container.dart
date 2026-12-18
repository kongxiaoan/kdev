import 'package:__KDEV_APP_ID_LAST__/features/home/data/tip_local_data_source.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/data/tip_repository_impl.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/domain/get_tips_use_case.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/domain/tip_repository.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/presentation/home_view_model.dart';

/// App layer: hand-written dependency injection.
///
/// Creates the data layer once and hands out ViewModels. This is the only
/// place that knows which implementation stands behind each interface.
class AppContainer {
  AppContainer() : tipRepository = TipRepositoryImpl(TipLocalDataSource());

  final TipRepository tipRepository;

  late final GetTipsUseCase getTipsUseCase = GetTipsUseCase(tipRepository);

  HomeViewModel homeViewModel() => HomeViewModel(getTipsUseCase);
}
