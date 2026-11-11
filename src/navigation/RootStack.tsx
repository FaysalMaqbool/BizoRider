import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import type {RootStackParamList} from '@/types/navigation';
import AuthStack from './AuthStack';
import RiderStack from './RiderStack';

const Stack = createNativeStackNavigator<RootStackParamList>();

const RootStack = () => (
  <Stack.Navigator screenOptions={{headerShown: false}}>
    <Stack.Screen name="Auth" component={AuthStack} />
    <Stack.Screen name="RiderHome" component={RiderStack} />
  </Stack.Navigator>
);

export default RootStack;
