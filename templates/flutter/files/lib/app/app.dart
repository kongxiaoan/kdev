import 'package:flutter/material.dart';

import 'package:__KDEV_APP_ID_LAST__/app/app_container.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/presentation/home_screen.dart';

/// App layer: the root widget. Sets up the theme and the first screen.
class App extends StatelessWidget {
  const App({super.key, required this.container});

  static const String name = '__KDEV_APP_NAME__';

  final AppContainer container;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: name,
      theme: ThemeData(colorSchemeSeed: Colors.indigo),
      home: HomeScreen(title: name, viewModel: container.homeViewModel()),
    );
  }
}
