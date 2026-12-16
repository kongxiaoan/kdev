// Domain repository interface: what the home feature needs from the data layer.
// The data layer implements it (TipRepositoryImpl); presentation only sees this interface.
import type { Tip } from './Tip';

export interface TipRepository {
  getTips(): Promise<Tip[]>;
}
