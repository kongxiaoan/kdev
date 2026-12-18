import { __KDEV_MODULE_PASCAL__Module } from '../src';

describe('__KDEV_MODULE_PASCAL__Module', () => {
  it('exposes_module_name', () => {
    expect(__KDEV_MODULE_PASCAL__Module.name).toBe('__KDEV_MODULE_NAME__');
  });
});
