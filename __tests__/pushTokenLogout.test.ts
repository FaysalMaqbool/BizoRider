import reducer, {
  setPushEnabled,
  setRegisteredPushToken,
} from '../src/features/notifications/notificationsSlice';
import {logout} from '../src/features/auth/authSlice';

describe('push token on logout', () => {
  it('forgets the registered token so the next rider registers it again', () => {
    let state = reducer(undefined, setRegisteredPushToken('fcm-token-1'));
    state = reducer(state, setPushEnabled(false));
    state = reducer(state, logout());
    expect(state.registeredPushToken).toBeNull();
    expect(state.pushEnabled).toBe(false);
  });
});
