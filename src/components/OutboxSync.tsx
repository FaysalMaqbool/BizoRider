import {useEffect} from 'react';
import {AppState} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {flushOutbox} from '@/features/outbox/outboxSync';
import {useAppSelector} from '@/store/hooks';

const RETRY_INTERVAL_MS = 30_000;

/** Sends queued order updates on start, when the network returns, on foreground, and on a timer. */
const OutboxSync: React.FC = () => {
  const token = useAppSelector(s => s.auth.token);
  const queued = useAppSelector(s => s.outbox.items.length);

  useEffect(() => {
    if (!token) {
      return;
    }
    void flushOutbox();

    let wasConnected: boolean | null = null;
    const stopNet = NetInfo.addEventListener(state => {
      const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
      if (connected && wasConnected === false) {
        void flushOutbox();
      }
      wasConnected = connected;
    });
    const appState = AppState.addEventListener('change', next => {
      if (next === 'active') {
        void flushOutbox();
      }
    });
    return () => {
      stopNet();
      appState.remove();
    };
  }, [token]);

  useEffect(() => {
    if (!token || queued === 0) {
      return;
    }
    const timer = setInterval(() => {
      void flushOutbox();
    }, RETRY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [token, queued]);

  return null;
};

export default OutboxSync;
