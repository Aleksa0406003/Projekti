import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { registerRootComponent } from 'expo';
import LoadingScreen from './src/screens/LoadingScreen';
import AppNavigator from './src/navigation/AppNavigator';

function App() {
  const [isLoading, setIsLoading] = useState(true);

  if (isLoading) {
    return (
      <>
        <StatusBar style="light" />
        <LoadingScreen onFinish={() => setIsLoading(false)} />
      </>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <AppNavigator />
    </>
  );
}

registerRootComponent(App);

export default App;