// Presentation: renders HomeUiState and forwards user actions to the ViewModel.
// It only talks to its ViewModel, never to repositories or data sources.
import { useEffect } from 'react';
import {
  ActivityIndicator,
  Button,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { HomeViewModel } from './HomeViewModel';

interface Props {
  title: string;
  viewModel: HomeViewModel;
}

export function HomeScreen({ title, viewModel }: Props) {
  const { uiState, refresh } = viewModel;

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      {uiState.isLoading ? (
        <ActivityIndicator style={styles.center} />
      ) : uiState.error !== null ? (
        <View style={styles.center}>
          <Text style={styles.error}>{uiState.error}</Text>
          <Button title="Retry" onPress={refresh} />
        </View>
      ) : (
        <FlatList
          data={uiState.tips}
          keyExtractor={tip => tip.id}
          renderItem={({ item }) => (
            <View style={styles.tip}>
              <Text style={styles.tipTitle}>{item.title}</Text>
              <Text>{item.body}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  title: { fontSize: 28, fontWeight: 'bold', marginBottom: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  error: { marginBottom: 8 },
  tip: { paddingVertical: 12 },
  tipTitle: { fontSize: 17, fontWeight: '600', marginBottom: 4 },
});
