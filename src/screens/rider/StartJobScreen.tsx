import React, {useEffect, useMemo, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import * as Location from 'expo-location';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {Feather} from '@/components/icons';
import ScreenHeader from '@/components/ScreenHeader';
import RouteMap from '@/components/RouteMap';
import {orderStatusLabel} from '@/components/JobOrderCard';
import StopReorderControls from '@/components/StopReorderControls';
import {Button, Card, EmptyState} from '@/components/ui';
import {
  useGetRiderJobsQuery,
  useGetAllRiderJobsQuery,
  useLazyGetResOrderDetailQuery,
  useLazyGetRiderJobSequenceQuery,
  useStartRiderJobMutation,
} from '@/features/api/apiSlice';
import {clearDelivery} from '@/features/delivery/deliverySlice';
import {markOrdersInProgress} from '@/features/outbox/outboxSync';
import {setOrderVerified, setPlannedOrder, startJob} from '@/features/job/jobSlice';
import {applyPlannedOrder, moveCode, type MoveDirection} from '@/features/job/jobLogic';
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
import {isCompletedStatus, isOpenStatus, toDeliveryStatus} from '@/utils/deliveryStatus';

type Props = NativeStackScreenProps<RiderStackParamList, 'StartJob'>;

interface OrderExtras {
  customerName: string;
  phone: string;
  paymentName: string;
  address: string;
  /** Order total from the detail call; the sequence row often has no amount. */
  amount: number;
}

function rupees(amount: number): string {
  return amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const START_FIX_MAX_AGE_MS = 60_000;
const START_FIX_MAX_ACCURACY_M = 100;
const START_FIX_TIMEOUT_MS = 15_000;

async function readStartCoordinates(): Promise<{latitude: number; longitude: number} | null> {
  const access = await ensureDeliveryLocationPermissions();
  if (!access.foreground) {
    return null;
  }
  // The start point becomes the shop premises the job must return to, so an
  // old cached fix from somewhere else would make the job impossible to finish.
  const last = await Location.getLastKnownPositionAsync({
    maxAge: START_FIX_MAX_AGE_MS,
    requiredAccuracy: START_FIX_MAX_ACCURACY_M,
  });
  if (last) {
    return {latitude: last.coords.latitude, longitude: last.coords.longitude};
  }
  const current = await Promise.race([
    Location.getCurrentPositionAsync({accuracy: Location.Accuracy.High}).catch(() => null),
    new Promise<null>(resolve => setTimeout(() => resolve(null), START_FIX_TIMEOUT_MS)),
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
    NetAmount: item.amount || extras?.amount || 0,
    DeliveryStatus: toDeliveryStatus(item.status),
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
  const verifiedOrders = useAppSelector(s => s.job.verifiedOrders);
  const plannedOrder = useAppSelector(s => s.job.plannedOrder);
  const [reordering, setReordering] = useState(false);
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
      if (cancelled) {
        return;
      }
      const watch = await Location.watchPositionAsync(
        {accuracy: Location.Accuracy.Balanced, distanceInterval: 20},
        location => {
          if (cancelled) {
            return;
          }
          setRiderPoint({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          });
        },
      );
      // The screen may have closed while the watch was starting: the cleanup
      // already ran, so stop it here or it keeps the GPS on forever.
      if (cancelled) {
        watch.remove();
        return;
      }
      subscription = watch;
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
              amount: detail?.aggregate?.NetAmount ?? 0,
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

  // Orders still to deliver, in the rider's chosen order (server order until changed).
  const pending = useMemo(
    () =>
      applyPlannedOrder(
        // Delivered and cancelled orders are not part of the job.
        stops.filter(item => isOpenStatus(item.status)),
        item => item.orderCode,
        assignedJobId && plannedOrder?.jobId === assignedJobId ? plannedOrder.codes : null,
      ),
    [assignedJobId, plannedOrder, stops],
  );
  const displayStops = useMemo(
    () => [...pending, ...stops.filter(item => !isOpenStatus(item.status))],
    [pending, stops],
  );

  const moveStop = (orderCode: string, direction: MoveDirection) => {
    if (!assignedJobId) {
      return;
    }
    const codes = pending.map(item => item.orderCode);
    const next = moveCode(codes, orderCode, direction);
    if (next !== codes) {
      dispatch(setPlannedOrder({jobId: assignedJobId, codes: next}));
    }
  };
  const verifiedCodes = useMemo(
    () =>
      new Set(assignedJobId && verifiedOrders?.jobId === assignedJobId ? verifiedOrders.codes : []),
    [assignedJobId, verifiedOrders],
  );
  const verifiedCount = pending.filter(item => verifiedCodes.has(item.orderCode)).length;
  const allVerified = pending.length > 0 && verifiedCount === pending.length;

  const toggleVerified = (orderCode: string) => {
    if (!assignedJobId) {
      return;
    }
    dispatch(
      setOrderVerified({
        jobId: assignedJobId,
        orderCode,
        verified: !verifiedCodes.has(orderCode),
      }),
    );
  };

  const openOrderForReview = (item: OrderSequenceItem) => {
    navigation.navigate('OrderDetail', {
      orderDetail: toOrder(item, extras[item.orderCode]),
      reviewJobId: assignedJobId ?? undefined,
    });
  };

  const amountOf = (item: OrderSequenceItem) =>
    item.amount || extras[item.orderCode]?.amount || 0;
  // Cash still to collect: unpaid orders the rider is about to deliver.
  const collect = pending.reduce((sum, item) => (item.isPaid ? sum : sum + amountOf(item)), 0);
  const delivered = stops.filter(item => isCompletedStatus(item.status)).length;
  const distanceLabel =
    calculateDistance && job?.estimatedDistanceKm
      ? formatDistanceKm(job.estimatedDistanceKm * 1000)
      : null;

  const handleStart = async () => {
    if (pending.length === 0 || !allVerified || starting) {
      return;
    }
    if (activeJob) {
      Alert.alert(i18n.t('startJob'), i18n.t('finishCurrentJobFirst'));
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
      if (calculateDistance && !coords) {
        // Without a start fix the shop would sit at 0,0 and the job could
        // never finish on arrival.
        Alert.alert(i18n.t('startJob'), i18n.t('noStartLocation'));
        return;
      }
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
      const orders = pending.map(item => toOrder(item, extras[item.orderCode]));
      const serverJobId = extractSavedJobId(saved) || assignedJobId;
      dispatch(
        startJob({
          orders,
          shop: {
            latitude: coords?.latitude ?? 0,
            longitude: coords?.longitude ?? 0,
          },
          serverJobId,
          riderCode,
        }),
      );
      // In the background: the job has started whether or not this gets through.
      void markOrdersInProgress(
        orders.map(order => ({
          orderCode: order.InvoiceNumber,
          fiscalSpanId: order.FiscalSpanID,
        })),
        serverJobId,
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

            <View style={styles.sectionRow}>
              <Text style={styles.section}>{i18n.t('deliverySequence')}</Text>
              {pending.length > 1 ? (
                <TouchableOpacity
                  style={[styles.reorderToggle, reordering && styles.reorderToggleOn]}
                  activeOpacity={0.7}
                  onPress={() => setReordering(value => !value)}>
                  <Feather
                    name={reordering ? 'check' : 'list'}
                    size={size(14)}
                    color={reordering ? brand.white : brand.navy}
                  />
                  <Text
                    style={[styles.reorderToggleText, reordering && styles.reorderToggleTextOn]}>
                    {reordering ? i18n.t('done') : i18n.t('changeOrder')}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <Text style={styles.sectionHint}>
              {reordering ? i18n.t('reorderHint') : i18n.t('sequenceFromServer')}
            </Text>
            {reordering ? null : (
              <View style={styles.reviewHint}>
                <Feather name="check-square" size={size(16)} color={brand.navy} />
                <Text style={styles.reviewHintText}>{i18n.t('reviewJobHint')}</Text>
              </View>
            )}

            {displayStops.map((item, position) => {
              const extra = extras[item.orderCode];
              const customer = extra?.customerName || item.customerName;
              const phone = extra?.phone || item.phone;
              const address = extra?.address || item.address;
              const payment =
                extra?.paymentName ||
                item.paymentName ||
                (item.isPaid ? i18n.t('paid') : i18n.t('cod'));
              const needsReview = isOpenStatus(item.status);
              const isVerified = verifiedCodes.has(item.orderCode);
              return (
                <Card
                  key={item.orderCode}
                  style={
                    needsReview && isVerified
                      ? {...styles.stopCard, ...styles.stopCardVerified}
                      : styles.stopCard
                  }>
                  <TouchableOpacity
                    style={styles.stopRow}
                    activeOpacity={0.7}
                    onPress={() => openOrderForReview(item)}>
                    <View style={styles.indexBadge}>
                      <Text style={styles.indexText}>{position + 1}</Text>
                    </View>
                    <View style={styles.stopCopy}>
                      <Text style={styles.buyer} numberOfLines={1}>
                        {item.orderCode}
                        {customer ? ` · ${customer}` : ''}
                      </Text>
                      <Text style={styles.invoice}>
                        {orderStatusLabel(item.status)} · {payment} Rs. {rupees(amountOf(item))}
                      </Text>
                      {phone ? <Text style={styles.meta}>{phone}</Text> : null}
                      {address ? (
                        <Text style={styles.meta} numberOfLines={2}>
                          {address}
                        </Text>
                      ) : null}
                    </View>
                    <Feather name="chevron-right" size={size(18)} color={brand.textMuted} />
                  </TouchableOpacity>
                  {needsReview && reordering ? (
                    <View style={styles.reviewActions}>
                      <StopReorderControls
                        isFirst={position === 0}
                        isLast={position === pending.length - 1}
                        onMove={direction => moveStop(item.orderCode, direction)}
                      />
                    </View>
                  ) : needsReview ? (
                    <View style={styles.reviewActions}>
                      <TouchableOpacity
                        style={styles.viewBtn}
                        activeOpacity={0.7}
                        onPress={() => openOrderForReview(item)}>
                        <Feather name="eye" size={size(15)} color={brand.navy} />
                        <Text style={styles.viewBtnText}>{i18n.t('viewOrder')}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.verifyBtn, isVerified && styles.verifyBtnOn]}
                        activeOpacity={0.7}
                        accessibilityRole="checkbox"
                        accessibilityState={{checked: isVerified}}
                        onPress={() => toggleVerified(item.orderCode)}>
                        <Feather
                          name={isVerified ? 'check-circle' : 'circle'}
                          size={size(15)}
                          color={isVerified ? brand.white : brand.orange}
                        />
                        <Text style={[styles.verifyBtnText, isVerified && styles.verifyBtnTextOn]}>
                          {isVerified ? i18n.t('verified') : i18n.t('verify')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}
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
            {pending.length > 0 ? (
              <Text style={[styles.verifyProgress, allVerified && styles.verifyProgressDone]}>
                {i18n.t('verifyProgress', {
                  done: verifiedCount,
                  total: pending.length,
                })}
              </Text>
            ) : null}
            <Button
              label={
                allVerified || pending.length === 0
                  ? i18n.t('startJob')
                  : i18n.t('verifyOrdersToStart', {
                      done: verifiedCount,
                      total: pending.length,
                    })
              }
              onPress={() => void handleStart()}
              loading={starting}
              disabled={pending.length === 0 || !allVerified}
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
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: size(8),
  },
  reorderToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(6),
    paddingHorizontal: size(10),
    paddingVertical: size(6),
    borderRadius: radii.pill ?? size(12),
    backgroundColor: `${brand.navy}12`,
  },
  reorderToggleOn: {backgroundColor: brand.navy},
  reorderToggleText: {
    fontSize: fontSize.xs,
    fontFamily: typography.semibold,
    color: brand.navy,
  },
  reorderToggleTextOn: {color: brand.white},
  reviewHint: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: size(8),
    padding: size(10),
    marginBottom: size(12),
    borderRadius: radii.md,
    backgroundColor: `${brand.navy}0D`,
  },
  reviewHintText: {
    flex: 1,
    fontSize: fontSize.sm,
    color: brand.text,
    lineHeight: size(18),
  },
  stopCard: {marginBottom: size(10)},
  stopCardVerified: {borderWidth: 1, borderColor: brand.navy},
  reviewActions: {
    flexDirection: 'row',
    gap: size(8),
    marginTop: size(10),
    paddingTop: size(10),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: brand.border,
  },
  viewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: size(6),
    paddingVertical: size(8),
    borderRadius: radii.md,
    backgroundColor: `${brand.navy}12`,
  },
  viewBtnText: {
    fontSize: fontSize.sm,
    fontFamily: typography.semibold,
    color: brand.navy,
  },
  verifyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: size(6),
    paddingVertical: size(8),
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: brand.orange,
  },
  verifyBtnOn: {
    backgroundColor: brand.navy,
    borderColor: brand.navy,
  },
  verifyBtnText: {
    fontSize: fontSize.sm,
    fontFamily: typography.semibold,
    color: brand.orange,
  },
  verifyBtnTextOn: {color: brand.white},
  verifyProgress: {
    marginBottom: size(8),
    textAlign: 'center',
    fontSize: fontSize.xs,
    fontFamily: typography.semibold,
    color: brand.textMuted,
  },
  verifyProgressDone: {color: brand.navy},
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
