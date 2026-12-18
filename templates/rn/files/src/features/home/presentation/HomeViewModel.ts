// Presentation: the ViewModel of the home screen. In React Native a ViewModel is a hook,
// so it is called useHomeViewModel; the file keeps the role name (HomeViewModel.ts).
import { useCallback, useState } from 'react';
import type { GetTipsUseCase } from '../domain/GetTipsUseCase';
import { type HomeUiState, initialHomeUiState } from './HomeUiState';

export interface HomeViewModel {
  uiState: HomeUiState;
  refresh: () => Promise<void>;
}

export function useHomeViewModel(getTips: GetTipsUseCase): HomeViewModel {
  const [uiState, setUiState] = useState<HomeUiState>(initialHomeUiState);

  const refresh = useCallback(async () => {
    setUiState(s => ({ ...s, isLoading: true, error: null }));
    try {
      const tips = await getTips.execute();
      setUiState(s => ({ ...s, isLoading: false, tips }));
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      setUiState(s => ({ ...s, isLoading: false, tips: [], error }));
    }
  }, [getTips]);

  return { uiState, refresh };
}
