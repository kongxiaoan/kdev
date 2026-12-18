// App: hand-written dependency injection. The only place that decides which implementations are used.
// A hook can only run inside a component, so the container provides the ViewModel's dependencies
// and the component that shows the screen calls useHomeViewModel(container.getTipsUseCase).
import { GetTipsUseCase } from '../features/home/domain/GetTipsUseCase';
import type { TipRepository } from '../features/home/domain/TipRepository';
import { TipLocalDataSource } from '../features/home/data/TipLocalDataSource';
import { TipRepositoryImpl } from '../features/home/data/TipRepositoryImpl';

export class AppContainer {
  readonly tipRepository: TipRepository = new TipRepositoryImpl(
    new TipLocalDataSource(),
  );

  readonly getTipsUseCase = new GetTipsUseCase(this.tipRepository);
}
