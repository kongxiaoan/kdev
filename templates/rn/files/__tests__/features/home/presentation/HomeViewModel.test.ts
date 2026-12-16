import { act, renderHook } from '@testing-library/react-native';
import { useHomeViewModel } from '../../../../src/features/home/presentation/HomeViewModel';
import { FakeTipRepository } from '../fakes/FakeTipRepository';

describe('HomeViewModelTest', () => {
  it('shows_tips_after_refresh', async () => {
    const repository = new FakeTipRepository([
      { id: '1', title: 'One', body: 'First' },
      { id: '2', title: 'Two', body: 'Second' },
    ]);
    const { result } = await renderHook(() => useHomeViewModel(repository));

    await act(() => result.current.refresh());

    expect(result.current.uiState.tips).toHaveLength(2);
    expect(result.current.uiState.isLoading).toBe(false);
  });

  it('shows_error_when_load_fails', async () => {
    const repository = new FakeTipRepository(new Error('Network down'));
    const { result } = await renderHook(() => useHomeViewModel(repository));

    await act(() => result.current.refresh());

    expect(result.current.uiState.error).toBe('Network down');
    expect(result.current.uiState.tips).toHaveLength(0);
  });
});
