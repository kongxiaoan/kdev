// App entry: creates the AppContainer once and shows the home screen.
import { StatusBar, StyleSheet, useColorScheme } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppContainer } from './src/app/AppContainer';
import { HomeScreen } from './src/features/home/presentation/HomeScreen';
import { useHomeViewModel } from './src/features/home/presentation/HomeViewModel';

const container = new AppContainer();

function App() {
  const isDarkMode = useColorScheme() === 'dark';
  const homeViewModel = useHomeViewModel(container.getTipsUseCase);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={styles.container}>
        <HomeScreen title="__KDEV_APP_NAME__" viewModel={homeViewModel} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});

export default App;
