import 'package:flutter/material.dart';

import 'package:__KDEV_APP_ID_LAST__/features/home/presentation/home_ui_state.dart';
import 'package:__KDEV_APP_ID_LAST__/features/home/presentation/home_view_model.dart';

/// Presentation layer: draws [HomeUiState] and passes user actions to
/// [HomeViewModel]. Talks to nothing else.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.title, required this.viewModel});

  final String title;
  final HomeViewModel viewModel;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  @override
  void initState() {
    super.initState();
    widget.viewModel.refresh();
  }

  @override
  void dispose() {
    // The screen owns the view model it was given.
    widget.viewModel.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: ListenableBuilder(
        listenable: widget.viewModel,
        builder: (context, _) => _buildBody(widget.viewModel.uiState),
      ),
    );
  }

  Widget _buildBody(HomeUiState state) {
    if (state.isLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    final error = state.error;
    if (error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(error, textAlign: TextAlign.center),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: widget.viewModel.refresh,
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      );
    }
    return RefreshIndicator(
      onRefresh: widget.viewModel.refresh,
      child: ListView.separated(
        itemCount: state.tips.length,
        separatorBuilder: (_, _) => const Divider(height: 1),
        itemBuilder: (context, index) {
          final tip = state.tips[index];
          return ListTile(title: Text(tip.title), subtitle: Text(tip.body));
        },
      ),
    );
  }
}
