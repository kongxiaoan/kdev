// Data layer: local data source with hard-coded tips, so the app runs without a backend.
import type { TipDto } from './TipDto';

const tips: TipDto[] = [
  {
    id: 'layers',
    title: 'Three layers',
    text: '  Presentation and Data both depend on Domain. Domain depends on nothing.  ',
  },
  {
    id: 'suffix',
    title: 'Names tell you where',
    text: '  A class suffix tells you its layer: Screen, ViewModel, UseCase, Repository, DataSource.  ',
  },
  {
    id: 'tiers',
    title: 'Only the layers you need',
    text: '  Add a UseCase only when there is a business rule to put in it.  ',
  },
];

export class TipLocalDataSource {
  async fetchTips(): Promise<TipDto[]> {
    return tips;
  }
}
