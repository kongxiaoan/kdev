// Data layer: converts TipDto into the domain entity Tip.
import type { Tip } from '../domain/Tip';
import type { TipDto } from './TipDto';

export const TipMapper = {
  toEntity(dto: TipDto): Tip {
    return { id: dto.id, title: dto.title, body: dto.text.trim() };
  },
};
