import { GetTipsUseCase } from '../../../../src/features/home/domain/GetTipsUseCase';
import { FakeTipRepository } from '../fakes/FakeTipRepository';

describe('GetTipsUseCaseTest', () => {
  it('hides_tips_without_body', async () => {
    const useCase = new GetTipsUseCase(
      new FakeTipRepository([
        { id: '1', title: 'Kept', body: 'Text' },
        { id: '2', title: 'Hidden', body: '  ' },
      ]),
    );

    const tips = await useCase.execute();

    expect(tips.map(t => t.id)).toEqual(['1']);
  });

  it('sorts_tips_by_title', async () => {
    const useCase = new GetTipsUseCase(
      new FakeTipRepository([
        { id: 'b', title: 'beta', body: 'x' },
        { id: 'a', title: 'Alpha', body: 'x' },
      ]),
    );

    const tips = await useCase.execute();

    expect(tips.map(t => t.id)).toEqual(['a', 'b']);
  });
});
