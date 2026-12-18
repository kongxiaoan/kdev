/**
 * Marker for the `__KDEV_MODULE_NAME__` module.
 *
 * The app imports it to confirm the module is wired in; its `name` is checked by
 * the `exposes_module_name` test. Put the module's code in `features/<feature>/`.
 */
export const __KDEV_MODULE_PASCAL__Module = { name: '__KDEV_MODULE_NAME__' } as const;
