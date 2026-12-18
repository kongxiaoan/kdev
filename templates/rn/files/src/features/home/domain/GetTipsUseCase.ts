// Domain: the business rule for the home screen. Tips without a body are hidden and the rest are
// sorted by title. It holds a rule, so it is a UseCase (tier T3); the ViewModel calls it instead
// of the repository.
import type { Tip } from './Tip';
import type { TipRepository } from './TipRepository';

export class GetTipsUseCase {
  constructor(private readonly tipRepository: TipRepository) {}

  async execute(): Promise<Tip[]> {
    const tips = await this.tipRepository.getTips();
    return tips
      .filter(tip => tip.body.trim().length > 0)
      .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
  }
}
