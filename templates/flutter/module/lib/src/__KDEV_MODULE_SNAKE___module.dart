/// Marker for the __KDEV_MODULE_NAME__ module.
///
/// The app reads [name] to confirm the module is wired in.
class __KDEV_MODULE_PASCAL__Module {
  const __KDEV_MODULE_PASCAL__Module._();

  /// The module name as given to `kdev module create`.
  static const String name = '__KDEV_MODULE_NAME__';
}
