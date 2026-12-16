// Domain entity: a tip shown on the home screen. Plain TypeScript, no React Native imports.
export interface Tip {
  readonly id: string;
  readonly title: string;
  readonly body: string;
}
