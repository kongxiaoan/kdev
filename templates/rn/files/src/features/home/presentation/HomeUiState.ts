// Presentation: immutable state of the home screen.
import type { Tip } from '../domain/Tip';

export interface HomeUiState {
  readonly isLoading: boolean;
  readonly tips: readonly Tip[];
  readonly error: string | null;
}

export const initialHomeUiState: HomeUiState = {
  isLoading: false,
  tips: [],
  error: null,
};
