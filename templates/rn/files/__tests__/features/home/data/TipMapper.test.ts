import { TipMapper } from '../../../../src/features/home/data/TipMapper';

describe('TipMapperTest', () => {
  it('maps_text_to_trimmed_body', () => {
    const tip = TipMapper.toEntity({ id: '1', title: 'Title', text: '  hi  ' });

    expect(tip.body).toBe('hi');
  });
});
