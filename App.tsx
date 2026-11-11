import 'react-native-gesture-handler';
import React, {useCallback, useEffect, useState} from 'react';
import {I18nManager} from 'react-native';
import {StatusBar} from 'expo-status-bar';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import {Provider} from 'react-redux';
import {PersistGate} from 'redux-persist/integration/react';
import * as Font from 'expo-font';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {enableScreens} from 'react-native-screens';
import {store, persistor} from '@/store';
import RootStack from '@/navigation/RootStack';
import {navigationRef} from '@/navigation/navigationRef';
import {setCultureCode} from '@/features/auth/authSlice';
import {getCultureCode} from '@/i18n';
import {CUSTOM_FONTS} from '@/theme/fonts';

enableScreens(true);

export default function App() {
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadFonts = async () => {
      await Promise.all(
        Object.entries(CUSTOM_FONTS).map(async ([name, asset]) => {
          try {
            await Font.loadAsync({[name]: asset});
          } catch {
            // A missing face is not fatal; the screen still renders.
          }
        }),
      );
      if (!cancelled) {
        setFontsReady(true);
      }
    };

    void loadFonts();
    return () => {
      cancelled = true;
    };
  }, []);

  const onBeforeLift = useCallback(() => {
    store.dispatch(setCultureCode(getCultureCode()));
    if (I18nManager.isRTL) {
      store.dispatch(setCultureCode('ar-SA'));
    }
  }, []);

  if (!fontsReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{flex: 1}}>
      <StatusBar style="light" />
      <SafeAreaProvider>
        <Provider store={store}>
          <PersistGate persistor={persistor} onBeforeLift={onBeforeLift}>
            <NavigationContainer ref={navigationRef}>
              <RootStack />
            </NavigationContainer>
          </PersistGate>
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
