jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn(async () => false),
  unregisterTaskAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-location', () => ({
  Accuracy: {Balanced: 3, High: 4},
  requestForegroundPermissionsAsync: jest.fn(async () => ({status: 'granted'})),
  requestBackgroundPermissionsAsync: jest.fn(async () => ({status: 'granted'})),
  hasStartedLocationUpdatesAsync: jest.fn(async () => false),
  startLocationUpdatesAsync: jest.fn(async () => undefined),
  stopLocationUpdatesAsync: jest.fn(async () => undefined),
  getCurrentPositionAsync: jest.fn(),
  watchPositionAsync: jest.fn(async () => ({remove: jest.fn()})),
}));


jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);
