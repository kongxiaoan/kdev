// Test double: returns the given tips, or throws the given error.
import type { Tip } from '../../../../src/features/home/domain/Tip';
import type { TipRepository } from '../../../../src/features/home/domain/TipRepository';

export class FakeTipRepository implements TipRepository {
  constructor(private readonly result: Tip[] | Error) {}

  async getTips(): Promise<Tip[]> {
    if (this.result instanceof Error) {
      throw this.result;
    }
    return this.result;
  }
}
