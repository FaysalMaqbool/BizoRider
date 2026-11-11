import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import type {RiderStackParamList} from '@/types/navigation';
import RiderTabs from '@/navigation/RiderTabs';
import ActiveDeliveryScreen from '@/screens/rider/ActiveDeliveryScreen';
import ActiveJobScreen from '@/screens/rider/ActiveJobScreen';
import InvoiceDetailScreen from '@/screens/rider/InvoiceDetailScreen';
import JobDetailScreen from '@/screens/rider/JobDetailScreen';
import JobHistoryScreen from '@/screens/rider/JobHistoryScreen';
import NotificationsScreen from '@/screens/rider/NotificationsScreen';
import SettingsScreen from '@/screens/rider/SettingsScreen';
import StartJobScreen from '@/screens/rider/StartJobScreen';
import DeliveryTripSync from '@/components/DeliveryTripSync';
import RiderJobHub from '@/components/RiderJobHub';

const Stack = createNativeStackNavigator<RiderStackParamList>();

const RiderStack = () => (
  <>
    <DeliveryTripSync />
    <RiderJobHub />
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}>
      <Stack.Screen name="Tabs" component={RiderTabs} />
      <Stack.Screen name="StartJob" component={StartJobScreen} />
      <Stack.Screen name="ActiveJob" component={ActiveJobScreen} />
      <Stack.Screen name="JobHistory" component={JobHistoryScreen} />
      <Stack.Screen name="JobDetail" component={JobDetailScreen} />
      <Stack.Screen name="ActiveDelivery" component={ActiveDeliveryScreen} />
      <Stack.Screen name="OrderDetail" component={InvoiceDetailScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
    </Stack.Navigator>
  </>
);

export default RiderStack;
