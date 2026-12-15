import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  ActivityIndicator,
  Alert,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {Feather} from '@/components/icons';
import JobStatRow from '@/components/JobStatRow';
import RouteMap from '@/components/RouteMap';
import StopReorderControls from '@/components/StopReorderControls';
import ScreenHeader from '@/components/ScreenHeader';
import CustomAlert from '@/components/CustomAlert';
import {Button, Card, FloatingActionBar} from '@/components/ui';
import {
  useLazyGetOrderDetailQuery,
  useLazyGetResOrderDetailQuery,
} from '@/features/api/apiSlice';
import {submitOrderUpdate} from '@/features/outbox/outboxSync';
import {distanceToShopMeters, stopLegKm, type MoveDirection} from '@/features/job/jobLogic';
import {
  completeCurrentStop,
  moveActiveStop,
  requestJobFinish,
  setStopContact,
} from '@/features/job/jobSlice';
import type {JobStop} from '@/features/job/jobTypes';
import {useElapsed} from '@/hooks/useElapsed';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import type {RiderStackParamList} from '@/types/navigation';
import i18n from '@/i18n';
import {paymentRequiresCollection} from '@/utils/riderApi';
import {brand, fontSize, radii, semantic, typography} from '@/theme';
import {formatElapsed} from '@/utils/formatDuration';
import {formatDistanceKm, openDeliveryAddress} from '@/utils/openMaps';
import {distanceTrackingEnabled} from '@/features/rider/riderSlice';
import {size} from '@/utils/sizeHelper';
import {DeliveryStatus} from '@/utils/deliveryStatus';

type Props = NativeStackScreenProps<RiderStackParamList, 'ActiveJob'>;

const ActiveJobScreen: React.FC<Props> = ({navigation}) => {
  const dispatch = useAppDispatch();
  const token = useAppSelector(s => s.auth.token);
  const riderCode = useAppSelector(s => s.auth.user?.RiderCode ?? '');
  const cultureCode = useAppSelector(s => s.auth.cultureCode);
  const job = useAppSelector(s => s.job.active);
  const trackDistance = useAppSelector(s =>
    distanceTrackingEnabled(s.rider.calculateDistance),
  );
  const elapsed = useElapsed(job?.startedAt);
  const seenServerId = useRef(job?.serverJobId ?? null);
  const [completing, setCompleting] = useState(false);
  const [collectOpen, setCollectOpen] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [fetchDetail] = useLazyGetOrderDetailQuery();
  const [fetchResDetail] = useLazyGetResOrderDetailQuery();

  const current = job?.stops.find(stop => stop.status === 'active');
  const doneCount = job?.stops.filter(stop => stop.status === 'completed').length ?? 0;
  const remainingCount = (job?.stops.length ?? 0) - doneCount;
  const canReorder = job?.phase === 'delivering' && remainingCount > 1 && !completing;

  useEffect(() => {
    if (!canReorder) {
      setReordering(false);
    }
  }, [canReorder]);

  const moveStop = (invoiceNumber: string, direction: MoveDirection) => {
    dispatch(moveActiveStop({invoiceNumber, direction}));
  };

  useEffect(() => {
    if (job?.id) {
      if (job.serverJobId) {
        seenServerId.current = job.serverJobId;
      }
      return;
    }
    if (seenServerId.current) {
      navigation.replace('JobDetail', {jobId: seenServerId.current});
      return;
    }
    navigation.goBack();
  }, [job?.id, job?.serverJobId, navigation]);

  const loadContact = useCallback(async () => {
    if (!token || !current) {
      return;
    }
    try {
      let bill:
        | {BillingAddress?: string; Phone?: string; BuyerName?: string; PaymentTypeName?: string}
        | undefined;
      if (current.orderSource === 'restaurant') {
        const result = await fetchResDetail({
          token,
          riderCode,
          orderCode: current.invoiceNumber,
          cultureCode,
          fiscalSpanId: current.fiscalSpanId,
          buyerName: current.buyerName,
          invoiceDate: current.invoiceDate,
          netAmount: current.netAmount,
          billType: current.billType,
        }).unwrap();
        bill = result?.GeneralbillDetails;
      } else {
        const result = await fetchDetail({
          token,
          invoiceNumber: current.invoiceNumber,
          cultureCode,
          fiscalSpanId: current.fiscalSpanId,
        }).unwrap();
        bill = result.Data?.GeneralbillDetails;
        if (!bill?.BillingAddress && !bill?.Phone) {
          const restaurant = await fetchResDetail({
            token,
            riderCode,
            orderCode: current.invoiceNumber,
            cultureCode,
            fiscalSpanId: current.fiscalSpanId,
            buyerName: current.buyerName,
            invoiceDate: current.invoiceDate,
            netAmount: current.netAmount,
            billType: current.billType,
          }).unwrap();
          bill = restaurant?.GeneralbillDetails ?? bill;
        }
      }
      if (!bill) {
        return;
      }
      dispatch(
        setStopContact({
          invoiceNumber: current.invoiceNumber,
          address: bill.BillingAddress,
          phone: bill.Phone,
          paymentName: bill.PaymentTypeName,
          isPaid: !paymentRequiresCollection(bill.PaymentTypeName, current.isPaid),
        }),
      );
    } catch {
      // Detail API can lag; the sequence still works from the order list.
    }
  }, [token, riderCode, current, cultureCode, fetchDetail, fetchResDetail, dispatch]);

  useEffect(() => {
    void loadContact();
  }, [loadContact]);

  const handleComplete = async (paidNow = false) => {
    if (!job || !current || completing) {
      return;
    }
    setCompleting(true);
    // Measured at the tap, so GPS fixes that arrive while the requests are in
    // flight count towards the next stop, not this one.
    const billedMeters = job.billedMeters;
    const legKm = stopLegKm(job);
    // Each update is sent (or queued) on its own: a refused status must not
    // stop the distance from being recorded, and vice versa. A refusal already
    // notifies the rider, and the sequence still advances on the device.
    const submit = async (update: Parameters<typeof submitOrderUpdate>[0]) => {
      try {
        await submitOrderUpdate(update);
      } catch {
        // UpdateRejectedError: reported to the rider by submitOrderUpdate.
      }
    };
    if (current.orderSource === 'restaurant') {
      const billPaid =
        paidNow || !paymentRequiresCollection(current.paymentName, current.isPaid);
      await submit({
        kind: 'resStatus',
        orderCode: current.invoiceNumber,
        fiscalSpanId: current.fiscalSpanId,
        status: DeliveryStatus.Completed,
        riderJobId: job.serverJobId,
        deliveredOn: new Date().toISOString(),
        isPaid: billPaid,
      });
      await submit({
        kind: 'resDistance',
        orderCode: current.invoiceNumber,
        totalDistanceKm: legKm,
      });
    } else {
      // The status endpoint ignores storeCode, so no detail lookup is needed
      // (that lookup used to fail offline and drop the update).
      await submit({
        kind: 'invoiceStatus',
        invoiceNumber: current.invoiceNumber,
        fiscalSpanId: current.fiscalSpanId,
        status: DeliveryStatus.Completed,
        storeCode: '',
      });
    }
    dispatch(completeCurrentStop({billedMeters, invoiceNumber: current.invoiceNumber}));
    setCompleting(false);
  };

  const confirmFinishHere = () => {
    Alert.alert(i18n.t('finishJobHereTitle'), i18n.t('finishJobHereBody'), [
      {text: i18n.t('cancel'), style: 'cancel'},
      {text: i18n.t('finishJobHere'), onPress: () => dispatch(requestJobFinish())},
    ]);
  };

  const requestComplete = () => {
    if (!current || completing) {
      return;
    }
    if (paymentRequiresCollection(current.paymentName, current.isPaid)) {
      setCollectOpen(true);
      return;
    }
    void handleComplete();
  };

  if (!job) {
    return (
      <View style={styles.root}>
        <ActivityIndicator color={brand.orange} style={styles.loader} />
      </View>
    );
  }

  const distanceLabel = trackDistance ? formatDistanceKm(job.billedMeters) ?? '0 m' : null;
  const shopDistance =
    trackDistance && job.phase === 'returning' && job.lastAccepted
      ? formatDistanceKm(distanceToShopMeters(job.lastAccepted, job.shop))
      : null;
  const returning = job.phase === 'returning';

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={i18n.t('jobInProgress')}
        subtitle={i18n.t('stopProgress', {
          current: Math.min(doneCount + (returning ? 0 : 1), job.stops.length),
          total: job.stops.length,
        })}
        showBack
        onBack={() => navigation.goBack()}
      />

      <View style={styles.mapWrap}>
        <RouteMap
          points={job.points}
          shop={{...job.shop, title: i18n.t('shopPremises')}}
          live={trackDistance}
        />
        <View style={styles.statsFloat}>
          <JobStatRow
            duration={formatElapsed(elapsed)}
            distance={distanceLabel}
            durationLabel={i18n.t('jobDuration')}
            distanceLabel={i18n.t('jobDistance')}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {returning ? (
          <Card accent accentColor={brand.success} style={styles.returnCard}>
            <Text style={styles.returnTitle}>{i18n.t('returnToShop')}</Text>
            <Text style={styles.returnBody}>{i18n.t('returnToShopBody')}</Text>
            {trackDistance ? (
              <Text style={styles.returnDistance}>
                {shopDistance
                  ? i18n.t('distanceToShop', {distance: shopDistance})
                  : i18n.t('waitingForFix')}
              </Text>
            ) : null}
            {trackDistance ? (
              <Button
                label={job.finishRequested ? i18n.t('finishingJob') : i18n.t('finishJobHere')}
                variant="secondary"
                loading={job.finishRequested}
                onPress={confirmFinishHere}
                style={styles.finishHere}
              />
            ) : null}
          </Card>
        ) : current ? (
          <CurrentStopCard
            stop={current}
            onCall={() => current.phone && Linking.openURL(`tel:${current.phone}`)}
            onDetails={() =>
              navigation.navigate('OrderDetail', {
                orderDetail: {
                  InvoiceNumber: current.invoiceNumber,
                  InvoiceDate: current.invoiceDate,
                  BuyerName: current.buyerName,
                  NetAmount: current.netAmount,
                  DeliveryStatus: DeliveryStatus.Pending,
                  BillType: current.billType,
                  FiscalSpanID: current.fiscalSpanId,
                  orderSource: current.orderSource ?? 'restaurant',
                },
              })
            }
          />
        ) : null}

        <View style={styles.sectionRow}>
          <Text style={styles.section}>{i18n.t('deliverySequence')}</Text>
          {canReorder ? (
            <TouchableOpacity
              style={[styles.reorderToggle, reordering && styles.reorderToggleOn]}
              activeOpacity={0.7}
              onPress={() => setReordering(value => !value)}>
              <Feather
                name={reordering ? 'check' : 'list'}
                size={size(14)}
                color={reordering ? brand.white : brand.navy}
              />
              <Text style={[styles.reorderToggleText, reordering && styles.reorderToggleTextOn]}>
                {reordering ? i18n.t('done') : i18n.t('changeOrder')}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
        {reordering ? <Text style={styles.reorderHint}>{i18n.t('reorderHint')}</Text> : null}
        {job.stops.map(stop => {
          const remainingIndex = stop.sequence - 1 - doneCount;
          return (
            <SequenceRow
              key={stop.invoiceNumber}
              stop={stop}
              reorder={
                reordering && stop.status !== 'completed'
                  ? {
                      isFirst: remainingIndex === 0,
                      isLast: remainingIndex === remainingCount - 1,
                      onMove: direction => moveStop(stop.invoiceNumber, direction),
                    }
                  : undefined
              }
            />
          );
        })}
      </ScrollView>

      {returning ? null : (
        <FloatingActionBar
          primaryLabel={i18n.t('completeThisOrder')}
          onPrimary={() => requestComplete()}
          primaryLoading={completing}
          secondaryLabel={current?.address ? i18n.t('navigate') : undefined}
          onSecondary={
            current?.address
              ? () => void openDeliveryAddress(current.address ?? '')
              : undefined
          }
        />
      )}
      <CustomAlert
        displayAlert={collectOpen}
        alertTitleText={i18n.t('collectMoneyTitle')}
        alertMessageText={i18n.t('collectMoneyBody', {
          amount: (current?.netAmount ?? 0).toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }),
          order: current?.invoiceNumber ?? '',
        })}
        displayNegativeButton
        negativeButtonText={i18n.t('notNow')}
        positiveButtonText={i18n.t('collected')}
        onPressNegativeButton={() => setCollectOpen(false)}
        onPressPositiveButton={() => {
          setCollectOpen(false);
          void handleComplete(true);
        }}
      />
    </View>
  );
};

const CurrentStopCard = ({
  stop,
  onCall,
  onDetails,
}: {
  stop: JobStop;
  onCall: () => void;
  onDetails: () => void;
}) => (
  <Card style={styles.currentCard}>
    <Text style={styles.kicker}>{i18n.t('currentOrder')}</Text>
    <Text style={styles.buyer}>{stop.buyerName}</Text>
    <Text style={styles.invoice}>#{stop.invoiceNumber}</Text>
    {stop.address ? <Text style={styles.address}>{stop.address}</Text> : null}
    <View style={styles.currentActions}>
      {stop.phone ? (
        <TouchableOpacity style={styles.phoneBtn} onPress={onCall}>
          <Feather name="phone" size={size(14)} color={brand.white} />
          <Text style={styles.phoneText}>{stop.phone}</Text>
        </TouchableOpacity>
      ) : null}
      <TouchableOpacity onPress={onDetails}>
        <Text style={styles.detailsLink}>{i18n.t('viewDetails')}</Text>
      </TouchableOpacity>
    </View>
  </Card>
);

const SequenceRow = ({
  stop,
  reorder,
}: {
  stop: JobStop;
  reorder?: {
    isFirst: boolean;
    isLast: boolean;
    onMove: (direction: MoveDirection) => void;
  };
}) => {
  const done = stop.status === 'completed';
  const active = stop.status === 'active';
  return (
    <View style={[styles.seqRow, active && styles.seqRowActive]}>
      <View style={styles.seqRowInner}>
        <View
          style={[
            styles.seqBadge,
            done && styles.seqBadgeDone,
            active && styles.seqBadgeActive,
          ]}>
          {done ? (
            <Feather name="check" size={size(14)} color={brand.white} />
          ) : (
            <Text style={[styles.seqIndex, active && styles.seqIndexActive]}>
              {stop.sequence}
            </Text>
          )}
        </View>
        <View style={styles.seqCopy}>
          <Text style={styles.seqBuyer} numberOfLines={1}>
            {stop.buyerName}
          </Text>
          <Text style={styles.seqMeta}>
            {done
              ? i18n.t('deliveredStop')
              : active
                ? i18n.t('activeNow')
                : i18n.t('waitingStop')}
          </Text>
        </View>
        {!done && !active && !reorder ? (
          <Feather name="lock" size={size(14)} color={brand.textMuted} />
        ) : null}
      </View>
      {reorder ? (
        <View style={styles.seqReorder}>
          <StopReorderControls
            isFirst={reorder.isFirst}
            isLast={reorder.isLast}
            onMove={reorder.onMove}
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: semantic.background},
  loader: {marginTop: size(48)},
  mapWrap: {height: size(280), overflow: 'hidden'},
  statsFloat: {
    position: 'absolute',
    left: size(12),
    right: size(12),
    bottom: size(12),
  },
  content: {padding: size(16), paddingBottom: size(120)},
  currentCard: {marginBottom: size(16)},
  kicker: {
    fontSize: fontSize.xs,
    fontFamily: typography.bold,
    color: brand.orange,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  buyer: {
    marginTop: size(6),
    fontSize: fontSize.xl,
    fontFamily: typography.bold,
    color: brand.text,
  },
  invoice: {
    marginTop: size(2),
    fontSize: fontSize.sm,
    color: brand.textMuted,
  },
  address: {
    marginTop: size(8),
    fontSize: fontSize.md,
    color: brand.navy,
    lineHeight: size(20),
  },
  currentActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(16),
    marginTop: size(12),
  },
  phoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(6),
    backgroundColor: brand.navy,
    paddingHorizontal: size(12),
    paddingVertical: size(8),
    borderRadius: radii.md,
  },
  phoneText: {color: brand.white, fontFamily: typography.semibold, fontSize: fontSize.sm},
  detailsLink: {
    color: brand.orange,
    fontFamily: typography.semibold,
    fontSize: fontSize.sm,
  },
  returnCard: {marginBottom: size(16)},
  finishHere: {marginTop: size(14)},
  returnTitle: {
    fontSize: fontSize.lg,
    fontFamily: typography.bold,
    color: brand.text,
  },
  returnBody: {
    marginTop: size(6),
    fontSize: fontSize.sm,
    color: brand.textMuted,
    lineHeight: size(18),
  },
  returnDistance: {
    marginTop: size(10),
    fontSize: fontSize.md,
    fontFamily: typography.bold,
    color: brand.success,
  },
  section: {
    fontSize: fontSize.lg,
    fontFamily: typography.bold,
    color: brand.text,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: size(8),
    marginBottom: size(10),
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
  reorderHint: {
    marginTop: size(-4),
    marginBottom: size(10),
    fontSize: fontSize.sm,
    color: brand.textMuted,
    lineHeight: size(18),
  },
  seqRowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(10),
  },
  seqReorder: {
    marginTop: size(10),
    paddingTop: size(10),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: brand.border,
  },
  seqRow: {
    backgroundColor: brand.white,
    borderRadius: radii.md,
    padding: size(12),
    marginBottom: size(8),
  },
  seqRowActive: {
    borderWidth: 1.5,
    borderColor: brand.orange,
  },
  seqBadge: {
    width: size(28),
    height: size(28),
    borderRadius: size(14),
    backgroundColor: brand.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seqBadgeActive: {backgroundColor: brand.orange},
  seqBadgeDone: {backgroundColor: brand.success},
  seqIndex: {fontSize: fontSize.sm, fontFamily: typography.bold, color: brand.textMuted},
  seqIndexActive: {color: brand.white},
  seqCopy: {flex: 1},
  seqBuyer: {fontSize: fontSize.md, fontFamily: typography.semibold, color: brand.text},
  seqMeta: {marginTop: size(2), fontSize: fontSize.xs, color: brand.textMuted},
});

export default ActiveJobScreen;
