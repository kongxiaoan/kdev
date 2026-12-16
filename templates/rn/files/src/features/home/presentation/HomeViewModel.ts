// Presentation: the ViewModel of the home screen. In React Native a ViewModel is a hook,
// so it is called useHomeViewModel; the file keeps the role name (HomeViewModel.ts).
import { useCallback, useState } from 'react';
import type { TipRepository } from '../domain/TipRepository';
import { type HomeUiState, initialHomeUiState } from './HomeUiState';

export interface HomeViewModel {
  uiState: HomeUiState;
  refresh: () => Promise<void>;
}

export function useHomeViewModel(tipRepository: TipRepository): HomeViewModel {
  const [uiState, setUiState] = useState<HomeUiState>(initialHomeUiState);

  const refresh = useCallback(async () => {
    setUiState(s => ({ ...s, isLoading: true, error: null }));
    try {
      const tips = await tipRepository.getTips();
      setUiState(s => ({ ...s, isLoading: false, tips }));
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      setUiState(s => ({ ...s, isLoading: false, tips: [], error }));
    }
  }, [tipRepository]);

  return { uiState, refresh };
}
