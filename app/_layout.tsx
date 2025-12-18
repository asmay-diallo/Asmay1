import { Stack } from "expo-router";
import { AuthProvider } from "../contexts/AuthContext";
import { Provider } from "react-redux";
import {useEffect} from "react"
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { store } from "../store/store";
import { useAuth } from "../hooks/useAuth";
import ScreenLoading from "../components/ScreenLoading";


function RootLayoutNav() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <ScreenLoading />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {isAuthenticated ? (
        <Stack.Screen name="/(main)/radar" />
      ) : (
        <Stack.Screen name="/(auth)/register" />
      )}
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <Provider store={store}>
      <AuthProvider>
        <RootLayoutNav />
      </AuthProvider>
    </Provider>
  );
}
