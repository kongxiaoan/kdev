// Data layer: the shape the data source returns. Field names follow the (simulated) API,
// so `text` differs from the entity's `body`. Dtos never leave the data layer.
export interface TipDto {
  readonly id: string;
  readonly title: string;
  readonly text: string;
}
