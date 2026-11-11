import React, {useEffect, useMemo, useState} from 'react';
import {View, Text, StyleSheet, ScrollView, Alert, ActivityIndicator} from 'react-native';
import * as Location from 'expo-location';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {Feather} from '@/components/icons';
import ScreenHeader from '@/components/ScreenHeader';
import RouteMap from '@/components/RouteMap';
import {Button, Card, EmptyState} from '@/components/ui';
import {
  useGetRiderJobsQuery,
  useGetAllRiderJobsQuery,
  useLazyGetResOrderDetailQuery,
  useLazyGetRiderJobSequenceQuery,
  useStartRiderJobMutation,
} from '@/features/api/apiSlice';
import {clearDelivery} from '@/features/delivery/deliverySlice';
import {startJob} from '@/features/job/jobSlice';
import {ensureDeliveryLocationPermissions} from '@/features/trip/requestLocationPermissions';
import {distanceTrackingEnabled} from '@/features/rider/riderSlice';
import {discardActiveTrip} from '@/features/trip/tripSlice';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import type {OrderListItem} from '@/types/api';
import type {RiderStackParamList} from '@/types/navigation';
import i18n from '@/i18n';
import {brand, fontSize, radii, semantic, typography} from '@/theme';
import {formatDistanceKm} from '@/utils/openMaps';
import {size} from '@/utils/sizeHelper';
import {extractSavedJobId, type OrderSequenceItem} from '@/utils/riderApi';

type Props = NativeStackScreenProps<RiderStackParamList, 'StartJob'>;

interface OrderExtras {
  customerName: string;
  phone: string;
  paymentName: string;
  address: string;
}

function rupees(amount: number): string {
  return amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function isDelivered(status: string): boolean {
  return /deliver|complete|closed/i.test(status);
}

async function readStartCoordinates(): Promise<{latitude: number; longitude: number} | null> {
  const access = await ensureDeliveryLocationPermissions();
  if (!access.foreground) {
    return null;
  }
  const last = await Location.getLastKnownPositionAsync();
  if (last) {
    return {latitude: last.coords.latitude, longitude: last.coords.longitude};
  }
  const current = await Promise.race([
    Location.getCurrentPositionAsync({accuracy: Location.Accuracy.Balanced}),
    new Promise<null>(resolve => setTimeout(() => resolve(null), 8000)),
  ]);
  if (!current) {
    return null;
  }
  return {latitude: current.coords.latitude, longitude: current.coords.longitude};
}

function saveRejected(response: unknown): string | null {
  if (!response || typeof response !== 'object') {
    return null;
  }
  const root = response as Record<string, unknown>;
  if (root.IsSuccess === false || root.isSuccess === false) {
    const message = root.ReturnMessage ?? root.returnMessage ?? root.message;
    return typeof message === 'string' && message.trim()
      ? message
      : i18n.t('startJobFailed');
  }
  return null;
}

function failureMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String((error as {message: unknown}).message ?? '').trim();
    if (message) {
      return message;
    }
  }
  return i18n.t('startJobFailed');
}

function toOrder(item: OrderSequenceItem, extras?: OrderExtras): OrderListItem {
  return {
    InvoiceNumber: item.orderCode,
    InvoiceDate: item.createdOn,
    BuyerName: extras?.customerName || item.customerName || item.orderCode,
    NetAmount: item.amount,
    DeliveryStatus: isDelivered(item.status) ? 1 : 0,
    BillType: 0,
    FiscalSpanID: '0',
    orderSource: 'restaurant',
    isPaid: item.isPaid,
  };
}

const StartJobScreen: React.FC<Props> = ({navigation}) => {
  const dispatch = useAppDispatch();
  const activeJob = useAppSelector(s => s.job.active);
  const assignedJobId = useAppSelector(s => s.job.assignedJobId);
  const token = useAppSelector(s => s.auth.token);
  const riderCode = useAppSelector(s => s.auth.user?.RiderCode ?? '');
  const riderName = useAppSelector(s => s.auth.user?.TrueName ?? '');
  const riderPhone = useAppSelector(s => s.auth.user?.PrimaryPhone ?? '');
  const cultureCode = useAppSelector(s => s.auth.cultureCode);
  const calculateDistance = useAppSelector(s =>
    distanceTrackingEnabled(s.rider.calculateDistance),
  );
  const [loadSequence, sequenceResult] = useLazyGetRiderJobSequenceQuery();
  const [loadDetail] = useLazyGetResOrderDetailQuery();
  const [startServerJob] = useStartRiderJobMutation();
  const [extras, setExtras] = useState<Record<string, OrderExtras>>({});
  const [starting, setStarting] = useState(false);
  const [riderPoint, setRiderPoint] = useState<{latitude: number; longitude: number} | null>(
    null,
  );

  const {data: jobs} = useGetRiderJobsQuery(
    {token: token ?? '', riderCode, riderJobId: assignedJobId ?? '', skip: 1, next: 1},
    {skip: !token || !riderCode || !assignedJobId},
  );
  const {data: listedJobs} = useGetAllRiderJobsQuery(
    {token: token ?? '', riderCode, skip: 1, next: 100},
    {skip: !token || !riderCode},
  );
  const job =
    jobs?.find(item => item.riderJobId === assignedJobId) ??
    listedJobs?.find(item => item.riderJobId === assignedJobId) ??
    jobs?.[0];

  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;
    void (async () => {
      if (!calculateDistance) {
        return;
      }
      const access = await ensureDeliveryLocationPermissions();
      if (!access.foreground || cancelled) {
        return;
      }
      const last = await Location.getLastKnownPositionAsync();
      const current =
        last ??
        (await Promise.race([
          Location.getCurrentPositionAsync({accuracy: Location.Accuracy.Balanced}),
          new Promise<null>(resolve => setTimeout(() => resolve(null), 8000)),
        ]));
      if (current && !cancelled) {
        setRiderPoint({
          latitude: current.coords.latitude,
          longitude: current.coords.longitude,
        });
      }
      subscription = await Location.watchPositionAsync(
        {accuracy: Location.Accuracy.Balanced, distanceInterval: 20},
        location => {
          setRiderPoint({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          });
        },
      );
    })();
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [calculateDistance]);

  useEffect(() => {
    if (!token || !assignedJobId) {
      return;
    }
    void loadSequence({token, riderJobId: assignedJobId});
  }, [assignedJobId, loadSequence, token]);

  const stops = useMemo(() => {
    const sequenceStops = sequenceResult.data ?? [];
    if (sequenceStops.length > 0) {
      return sequenceStops;
    }
    return (job?.orderCodes ?? []).map((orderCode, index) => ({
      orderCode,
      sequence: index + 1,
      amount: 0,
      status: '',
      isPaid: false,
      customerName: '',
      phone: '',
      paymentName: '',
      address: '',
      deliveredOn: '',
      createdOn: '',
    }));
  }, [job?.orderCodes, sequenceResult.data]);
  const stopKey = stops.map(item => item.orderCode).join('|');

  useEffect(() => {
    if (!token || stops.length === 0) {
      return;
    }
    let cancelled = false;
    void (async () => {
      const next: Record<string, OrderExtras> = {};
      for (const item of stops) {
        try {
          const detail = await loadDetail({
            token,
            riderCode,
            orderCode: item.orderCode,
            cultureCode,
            buyerName: item.customerName,
            invoiceDate: item.createdOn,
            netAmount: item.amount,
          }).unwrap();
          const bill = detail?.GeneralbillDetails;
          if (bill) {
            next[item.orderCode] = {
              customerName: bill.BuyerName === item.orderCode ? '' : bill.BuyerName,
              phone: bill.Phone,
              paymentName: bill.PaymentTypeName,
              address: bill.BillingAddress,
            };
          }
        } catch {
          // The sequence row still shows order code, amount, and status.
        }
      }
      if (!cancelled) {
        setExtras(next);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cultureCode, loadDetail, riderCode, stopKey, token]);

  useEffect(() => {
    if (activeJob?.serverJobId && activeJob.serverJobId === assignedJobId) {
      navigation.replace('ActiveJob');
    }
  }, [activeJob?.serverJobId, assignedJobId, navigation]);

  const pending = useMemo(
    () => stops.filter(item => !isDelivered(item.status)),
    [stops],
  );
  const collect = stops.reduce((sum, item) => (item.isPaid ? sum : sum + item.amount), 0);
  const delivered = stops.length - pending.length;
  const distanceLabel =
    calculateDistance && job?.estimatedDistanceKm
      ? formatDistanceKm(job.estimatedDistanceKm * 1000)
      : null;

  const handleStart = async () => {
    if (pending.length === 0 || starting) {
      return;
    }
    setStarting(true);
    try {
      if (!token || !riderCode) {
        Alert.alert(i18n.t('startJob'), i18n.t('startJobFailed'));
        return;
      }
      if (calculateDistance) {
        const access = await ensureDeliveryLocationPermissions();
        if (!access.foreground) {
          Alert.alert(i18n.t('locationDeniedTitle'), i18n.t('needLocationToStart'));
          return;
        }
      }
      const coords = calculateDistance ? await readStartCoordinates() : null;
      const startedOn = new Date().toISOString();
      const saved = await startServerJob({
        token,
        body: {
          RiderJobId: assignedJobId ?? '',
          RiderCode: riderCode,
          StartedOn: startedOn,
          StartLatitude: coords ? String(coords.latitude) : '0',
          StartLongitude: coords ? String(coords.longitude) : '0',
          TerminalGuid: job?.terminalGuid ?? '',
        },
      }).unwrap();
      const rejected = saveRejected(saved);
      if (rejected) {
        Alert.alert(i18n.t('startJob'), rejected);
        return;
      }
      dispatch(
        startJob({
          orders: pending.map(item => toOrder(item, extras[item.orderCode])),
          shop: {
            latitude: coords?.latitude ?? 0,
            longitude: coords?.longitude ?? 0,
          },
          serverJobId: extractSavedJobId(saved) || assignedJobId,
        }),
      );
      dispatch(clearDelivery());
      dispatch(discardActiveTrip());
      navigation.replace('ActiveJob');
    } catch (error) {
      Alert.alert(i18n.t('startJob'), failureMessage(error));
    } finally {
      setStarting(false);
    }
  };

  const showLoader =
    Boolean(assignedJobId) &&
    (sequenceResult.isUninitialized ||
      sequenceResult.isLoading ||
      sequenceResult.isFetching) &&
    stops.length === 0;
  const showEmpty = !showLoader && stops.length === 0;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={i18n.t('startJob')}
        showBack
        onBack={() => navigation.goBack()}
      />

      {showLoader ? (
        <ActivityIndicator color={brand.orange} style={styles.loader} />
      ) : showEmpty ? (
        <EmptyState
          icon="inbox"
          title={i18n.t('noPendingForJob')}
          message={i18n.t('noPendingForJobHint')}
        />
      ) : (
        <>
          <View style={styles.mapWrap}>
            <RouteMap
              points={riderPoint ? [riderPoint] : []}
              shop={
                job?.startLatitude != null &&
                job?.startLongitude != null &&
                (job.startLatitude !== 0 || job.startLongitude !== 0)
                  ? {
                      latitude: job.startLatitude,
                      longitude: job.startLongitude,
                      title: i18n.t('shopPremises'),
                    }
                  : undefined
              }
              live={calculateDistance}
            />
          </View>
          <ScrollView contentContainerStyle={styles.content}>
            <Card accent style={styles.jobCard}>
              <View style={styles.jobTitleRow}>
                <Text style={styles.jobId}>{assignedJobId}</Text>
                <Text style={styles.stopCount}>
                  {stops.length === 1
                    ? i18n.t('oneStop')
                    : i18n.t('stopCount', {count: stops.length})}
                </Text>
              </View>
              <Text style={styles.collect}>
                {i18n.t('collectAmount', {amount: rupees(collect)})}
                {job && job.durationMinutes > 0
                  ? ` · ${i18n.t('aboutMinutes', {minutes: job.durationMinutes})}`
                  : ''}
                {distanceLabel ? ` · ${distanceLabel}` : ''}
              </Text>
              <Text style={styles.progress}>
                {i18n.t('deliveredCount', {done: delivered, total: stops.length})}
              </Text>
              {riderName || riderPhone ? (
                <View style={styles.riderRow}>
                  <Feather name="user" size={size(14)} color={brand.navy} />
                  <Text style={styles.riderText}>
                    {riderName}
                    {riderPhone ? ` · ${riderPhone}` : ''}
                  </Text>
                </View>
              ) : null}
              {job?.remarks ? (
                <Text style={styles.notes}>{job.remarks}</Text>
              ) : null}
              {job?.notes ? <Text style={styles.notes}>{job.notes}</Text> : null}
            </Card>

            <Text style={styles.section}>{i18n.t('deliverySequence')}</Text>
            <Text style={styles.sectionHint}>{i18n.t('sequenceFromServer')}</Text>

            {stops.map(item => {
              const extra = extras[item.orderCode];
              const customer = extra?.customerName || item.customerName;
              const phone = extra?.phone || item.phone;
              const address = extra?.address || item.address;
              const payment =
                extra?.paymentName ||
                item.paymentName ||
                (item.isPaid ? i18n.t('paid') : i18n.t('cod'));
              return (
                <Card key={`${item.sequence}-${item.orderCode}`} style={styles.stopCard}>
                  <View style={styles.stopRow}>
                    <View style={styles.indexBadge}>
                      <Text style={styles.indexText}>{item.sequence}</Text>
                    </View>
                    <View style={styles.stopCopy}>
                      <Text style={styles.buyer} numberOfLines={1}>
                        {item.orderCode}
                        {customer ? ` · ${customer}` : ''}
                      </Text>
                      <Text style={styles.invoice}>
                        {item.status || 'pending'} · {payment} Rs. {rupees(item.amount)}
                      </Text>
                      {phone ? <Text style={styles.meta}>{phone}</Text> : null}
                      {address ? (
                        <Text style={styles.meta} numberOfLines={2}>
                          {address}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </Card>
              );
            })}

            <Card style={styles.shopCard}>
              <View style={styles.shopIcon}>
                <Feather name="home" size={size(18)} color={brand.orange} />
              </View>
              <View style={styles.shopCopy}>
                <Text style={styles.shopTitle}>{i18n.t('shopPremises')}</Text>
                <Text style={styles.shopHint}>{i18n.t('shopPremisesHint')}</Text>
              </View>
            </Card>
          </ScrollView>

          <View style={styles.footer}>
            <Button
              label={i18n.t('startJob')}
              onPress={() => void handleStart()}
              loading={starting}
              disabled={pending.length === 0}
            />
          </View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: semantic.background},
  loader: {marginTop: size(40)},
  content: {padding: size(16), paddingBottom: size(24)},
  mapWrap: {
    height: size(220),
    marginHorizontal: size(16),
    marginTop: size(8),
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: brand.surfaceMuted,
  },
  jobCard: {marginBottom: size(18)},
  jobTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: size(8),
  },
  jobId: {
    flex: 1,
    fontSize: fontSize.lg,
    fontFamily: typography.bold,
    color: brand.text,
  },
  stopCount: {
    fontSize: fontSize.xs,
    fontFamily: typography.semibold,
    color: brand.navy,
    backgroundColor: `${brand.navy}12`,
    paddingHorizontal: size(8),
    paddingVertical: size(4),
    borderRadius: radii.pill ?? size(12),
  },
  collect: {
    marginTop: size(8),
    fontSize: fontSize.sm,
    fontFamily: typography.semibold,
    color: brand.orange,
  },
  progress: {
    marginTop: size(4),
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
  riderRow: {
    marginTop: size(10),
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(6),
  },
  riderText: {
    flex: 1,
    fontSize: fontSize.sm,
    color: brand.text,
    fontFamily: typography.semibold,
  },
  notes: {
    marginTop: size(8),
    fontSize: fontSize.sm,
    color: brand.textMuted,
    lineHeight: size(18),
  },
  section: {
    fontSize: fontSize.lg,
    fontFamily: typography.bold,
    color: brand.text,
  },
  sectionHint: {
    fontSize: fontSize.sm,
    color: brand.textMuted,
    marginTop: size(4),
    marginBottom: size(12),
    lineHeight: size(18),
  },
  stopCard: {marginBottom: size(10)},
  stopRow: {flexDirection: 'row', alignItems: 'flex-start', gap: size(10)},
  indexBadge: {
    width: size(28),
    height: size(28),
    borderRadius: size(14),
    backgroundColor: brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: {
    color: brand.white,
    fontFamily: typography.bold,
    fontSize: fontSize.sm,
  },
  stopCopy: {flex: 1},
  buyer: {
    fontSize: fontSize.md,
    fontFamily: typography.semibold,
    color: brand.text,
  },
  invoice: {
    marginTop: size(2),
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
  meta: {
    marginTop: size(2),
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
  shopCard: {
    flexDirection: 'row',
    gap: size(12),
    marginTop: size(8),
  },
  shopIcon: {
    width: size(40),
    height: size(40),
    borderRadius: radii.md,
    backgroundColor: `${brand.orange}18`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopCopy: {flex: 1},
  shopTitle: {
    fontSize: fontSize.md,
    fontFamily: typography.bold,
    color: brand.text,
  },
  shopHint: {
    marginTop: size(4),
    fontSize: fontSize.sm,
    color: brand.textMuted,
    lineHeight: size(18),
  },
  footer: {
    padding: size(16),
    backgroundColor: brand.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: brand.border,
  },
});

export default StartJobScreen;
