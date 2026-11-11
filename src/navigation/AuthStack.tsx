import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import type {AuthStackParamList} from '@/types/navigation';
import SplashScreen from '@/screens/auth/SplashScreen';
import LoginScreen from '@/screens/auth/LoginScreen';

const Stack = createNativeStackNavigator<AuthStackParamList>();

const AuthStack = () => (
  <Stack.Navigator
    initialRouteName="splash"
    screenOptions={{gestureEnabled: false, headerShown: false}}>
    <Stack.Screen name="splash" component={SplashScreen} />
    <Stack.Screen name="login" component={LoginScreen} />
  </Stack.Navigator>
);

export default AuthStack;
