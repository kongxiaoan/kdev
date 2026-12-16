// Data layer: implements the domain TipRepository using TipLocalDataSource and TipMapper.
import type { Tip } from '../domain/Tip';
import type { TipRepository } from '../domain/TipRepository';
import { TipLocalDataSource } from './TipLocalDataSource';
import { TipMapper } from './TipMapper';

export class TipRepositoryImpl implements TipRepository {
  constructor(private readonly localDataSource: TipLocalDataSource) {}

  async getTips(): Promise<Tip[]> {
    const dtos = await this.localDataSource.fetchTips();
    return dtos.map(TipMapper.toEntity);
  }
}
