import React, {useEffect} from 'react';
import {
  HttpTransportType,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';
import CustomAlert from '@/components/CustomAlert';
import {API_BASE_URL} from '@/constants/api';
import {dismissAssignmentNotice, jobAssigned} from '@/features/job/jobSlice';
import {hubEventReceived, setHubStatus} from '@/features/job/hubSlice';
import {addNotification} from '@/features/notifications/notificationsSlice';
import i18n from '@/i18n';
import {navigationRef} from '@/navigation/navigationRef';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {store} from '@/store';
import {parseAssignedJob} from '@/utils/riderApi';

const HUB_URL = `${API_BASE_URL}/hubs/rider`;

/** Connection logging is off; kept as a hook point for debugging. */
function signalrLog(_message: string, _extra?: unknown): void {}

function jwtFrom(token: string): string {
  return token.replace(/^Bearer\s+/i, '').trim();
}

/**
 * The hub closes the socket right after the handshake when no Authorization
 * header is present. React Native can send that header, so keep it and also
 * copy the bearer token onto the URL.
 */
function TokenWebSocket(
  url: string,
  protocols?: string | string[],
  options?: {headers?: Record<string, string>},
): WebSocket {
  const headers = {...(options?.headers ?? {})};
  const headerToken = jwtFrom(headers.Authorization ?? headers.authorization ?? '');
  let nextUrl = url;
  if (headerToken && !/[?&]access_token=/.test(nextUrl)) {
    nextUrl += `${nextUrl.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(headerToken)}`;
  }
  if (headerToken && !headers.Authorization && !headers.authorization) {
    headers.Authorization = `Bearer ${headerToken}`;
  }
  signalrLog(
    `opening websocket ${nextUrl.replace(/access_token=[^&]+/, 'access_token=***')} authHeader=${
      headers.Authorization || headers.authorization ? 'yes' : 'no'
    }`,
  );
  const Socket = WebSocket as unknown as new (
    url: string,
    protocols?: string | string[],
    options?: {headers?: Record<string, string>},
  ) => WebSocket;
  return new Socket(nextUrl, protocols, {headers});
}
TokenWebSocket.CONNECTING = WebSocket.CONNECTING;
TokenWebSocket.OPEN = WebSocket.OPEN;
TokenWebSocket.CLOSING = WebSocket.CLOSING;
TokenWebSocket.CLOSED = WebSocket.CLOSED;

function openStartJob() {
  if (navigationRef.isReady()) {
    navigationRef.navigate('RiderHome', {screen: 'StartJob'});
  }
}

const RiderJobHub: React.FC = () => {
  const token = useAppSelector(state => state.auth.token);
  const notice = useAppSelector(state => state.job.assignmentNotice);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!token) {
      signalrLog('not connecting, no login token');
      return;
    }

    const hubOptions = {
      accessTokenFactory: () => jwtFrom(store.getState().auth.token ?? ''),
      transport: HttpTransportType.WebSockets,
      WebSocket: TokenWebSocket,
    };
    const connection = new HubConnectionBuilder()
      .withUrl(HUB_URL, hubOptions)
      .withAutomaticReconnect()
      .configureLogging({
        log(level, message) {
          if (level < LogLevel.Debug) {
            return;
          }
          signalrLog(`${LogLevel[level]} ${message}`);
        },
      })
      .build();

    const onJob = (...args: unknown[]) => {
      signalrLog('RiderJobAssigned', args);
      const assigned = parseAssignedJob(args[0]);
      store.dispatch(
        hubEventReceived(
          assigned
            ? `RiderJobAssigned ${assigned.jobId}`
            : `RiderJobAssigned ${JSON.stringify(args[0])?.slice(0, 180) ?? ''}`,
        ),
      );
      if (!assigned) {
        signalrLog('RiderJobAssigned payload had no job id');
        return;
      }
      store.dispatch(jobAssigned({jobId: assigned.jobId}));
      store.dispatch(
        addNotification({
          orderId: assigned.jobId,
          buyerName: '',
          message: i18n.t('youHaveNewJob'),
        }),
      );
    };

    connection.on('RiderJobAssigned', onJob);

    connection.onreconnecting(error => {
      signalrLog(`reconnecting ${error?.message ?? ''}`);
      store.dispatch(
        setHubStatus({status: 'reconnecting', error: error?.message ?? null}),
      );
    });
    connection.onreconnected(connectionId => {
      signalrLog(`reconnected ${connectionId ?? ''}`);
      store.dispatch(setHubStatus({status: 'connected'}));
    });
    connection.onclose(error => {
      signalrLog(`closed ${error?.message ?? 'no error'}`);
      store.dispatch(
        setHubStatus({
          status: 'disconnected',
          error: error?.message ?? null,
        }),
      );
    });

    let alive = true;
    const start = () => {
      if (!alive || connection.state !== HubConnectionState.Disconnected) {
        return;
      }
      signalrLog(`connecting ${HUB_URL} tokenLength=${jwtFrom(store.getState().auth.token ?? '').length}`);
      store.dispatch(setHubStatus({status: 'connecting'}));
      connection.start().then(
        () => {
          if (!alive) {
            return;
          }
          signalrLog(`connected id=${connection.connectionId ?? 'none'} state=${connection.state}`);
          store.dispatch(setHubStatus({status: 'connected'}));
        },
        (error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          signalrLog(`connect failed ${message}`);
          if (alive) {
            store.dispatch(setHubStatus({status: 'disconnected', error: message}));
          }
        },
      );
    };

    start();
    const retry = setInterval(start, 15_000);

    return () => {
      alive = false;
      clearInterval(retry);
      signalrLog('stopping hub');
      connection.stop().catch(error => {
        signalrLog(`stop failed ${error instanceof Error ? error.message : String(error)}`);
      });
    };
  }, [token]);

  return (
    <CustomAlert
      displayAlert={notice != null}
      alertTitleText={i18n.t('jobAssignedTitle')}
      alertMessageText={i18n.t('newJobReviewMessage')}
      positiveButtonText={i18n.t('reviewOrders')}
      onPressPositiveButton={() => {
        dispatch(dismissAssignmentNotice());
        openStartJob();
      }}
      displayNegativeButton
      negativeButtonText={i18n.t('later')}
      onPressNegativeButton={() => dispatch(dismissAssignmentNotice())}
    />
  );
};

export default RiderJobHub;
