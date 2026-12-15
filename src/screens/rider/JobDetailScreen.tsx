import React from 'react';
import {View, Text, StyleSheet, ScrollView, ActivityIndicator} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {Feather} from '@/components/icons';
import JobOrderCard from '@/components/JobOrderCard';
import JobStatRow from '@/components/JobStatRow';
import RouteMap from '@/components/RouteMap';
import ScreenHeader from '@/components/ScreenHeader';
import {Button, EmptyState} from '@/components/ui';
import {
  useGetAllRiderJobsQuery,
  useGetRiderJobSequenceQuery,
  useGetRiderJobsQuery,
  useGetRiderTrackingQuery,
} from '@/features/api/apiSlice';
import {selectJobToStart} from '@/features/job/jobSlice';
import {distanceTrackingEnabled} from '@/features/rider/riderSlice';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import type {RiderStackParamList} from '@/types/navigation';
import {riderJobOrderToListItem} from '@/utils/riderApi';
import type {RiderJobOrder} from '@/utils/riderApi';
import i18n from '@/i18n';
import {brand, fontSize, radii, semantic, typography} from '@/theme';
import {formatDurationLabel} from '@/utils/formatDuration';
import {formatDistanceKm} from '@/utils/openMaps';
import {size} from '@/utils/sizeHelper';
import {isCompletedStatus} from '@/utils/deliveryStatus';

type Props = NativeStackScreenProps<RiderStackParamList, 'JobDetail'>;

const JobDetailScreen: React.FC<Props> = ({navigation, route}) => {
  const dispatch = useAppDispatch();
  const token = useAppSelector(s => s.auth.token);
  const riderId = useAppSelector(s => s.auth.user?.RiderCode ?? '');
  const trackDistance = useAppSelector(s =>
    distanceTrackingEnabled(s.rider.calculateDistance),
  );
  const activeJobId = useAppSelector(s => s.job.active?.serverJobId ?? '');
  const hasActiveJob = useAppSelector(s => s.job.active != null);
  const serverId = route.params.jobId.startsWith('job-') ? '' : route.params.jobId;
  const canQuery = Boolean(token && riderId && serverId);

  const {data: serverJobs, isFetching: jobsFetching} = useGetRiderJobsQuery(
    {token: token ?? '', riderCode: riderId, riderJobId: serverId, skip: 1, next: 5},
    {skip: !canQuery},
  );
  const {data: tracking, isFetching: trackingFetching} = useGetRiderTrackingQuery(
    {token: token ?? '', riderId, riderJobId: serverId},
    {skip: !canQuery},
  );
  const {data: sequence} = useGetRiderJobSequenceQuery(
    {token: token ?? '', riderJobId: serverId},
    {skip: !canQuery},
  );

  // SelectAllByRider carries DeliveredOrders; it is usually cached from the Jobs list.
  const {data: listedJobs} = useGetAllRiderJobsQuery(
    {token: token ?? '', riderCode: riderId, skip: 1, next: 100},
    {skip: !canQuery},
  );

  const serverJob =
    serverJobs?.find(item => item.riderJobId === serverId) ??
    (serverJobs?.length === 1 ? serverJobs[0] : undefined);
  const listedJob = listedJobs?.find(item => item.riderJobId === serverId);
  const orders: RiderJobOrder[] =
    serverJob && serverJob.orders.length > 0 ? serverJob.orders : listedJob?.orders ?? [];
  const openOrder = (order: RiderJobOrder) =>
    navigation.navigate('OrderDetail', {
      orderDetail: riderJobOrderToListItem(order),
      hideStatusChange: true,
    });
  const points = tracking ?? [];
  const durationMs = serverJob?.durationMs ?? 0;
  const billedMeters = serverJob ? serverJob.actualDistanceKm * 1000 : 0;
  const endedAt = serverJob?.completedOn || '';
  const shop =
    serverJob?.startLatitude != null && serverJob.startLongitude != null
      ? {
          latitude: serverJob.startLatitude,
          longitude: serverJob.startLongitude,
          title: i18n.t('shopPremises'),
        }
      : undefined;
  const jobFinished = Boolean(
    serverJob?.completedOn.trim() ||
      serverJob?.returnedAt.trim() ||
      /return/i.test(serverJob?.remarks ?? ''),
  );
  const orderDone = (status: string, deliveredOn: string) =>
    jobFinished || Boolean(deliveredOn.trim()) || isCompletedStatus(status);
  const stops =
    sequence && sequence.length > 0
      ? sequence.map(item => ({
          key: `${item.orderCode}-${item.sequence}`,
          label: item.customerName || item.orderCode,
          done: orderDone(item.status, item.deliveredOn),
          meta: orderDone(item.status, item.deliveredOn)
            ? i18n.t('deliveredStop')
            : i18n.t('waitingStop'),
        }))
      : (serverJob?.orderCodes ?? []).map(code => ({
          key: code,
          label: code,
          done: jobFinished,
          meta: jobFinished ? i18n.t('deliveredStop') : i18n.t('waitingStop'),
        }));
  const autoCompleted = jobFinished && /shop|return/i.test(serverJob?.remarks ?? '');
  const canStart = Boolean(
    serverJob && !hasActiveJob && !serverJob.startedOn.trim() && !jobFinished,
  );
  const loading = !serverJob && (jobsFetching || trackingFetching);

  if (loading) {
    return (
      <View style={styles.root}>
        <ScreenHeader title={i18n.t('jobDetail')} showBack onBack={() => navigation.goBack()} />
        <ActivityIndicator color={brand.orange} style={styles.loader} />
      </View>
    );
  }

  if (!serverJob) {
    return (
      <View style={styles.root}>
        <ScreenHeader
          title={i18n.t('jobDetail')}
          showBack
          onBack={() => navigation.goBack()}
        />
        <EmptyState icon="map-pin" title={i18n.t('noJobsYet')} />
      </View>
    );
  }

  const when = endedAt ? new Date(endedAt) : null;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={i18n.t('jobDetail')}
        subtitle={
          when && !Number.isNaN(when.getTime())
            ? when.toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })
            : undefined
        }
        showBack
        onBack={() => navigation.goBack()}
      />

      <View style={styles.mapWrap}>
        <RouteMap
          points={points}
          shop={shop ? {...shop, title: i18n.t('shopPremises')} : undefined}
        />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {canStart ? (
          <Button
            label={i18n.t('startJob')}
            onPress={() => {
              dispatch(selectJobToStart(serverId));
              navigation.replace('StartJob');
            }}
            style={styles.startBtn}
          />
        ) : null}
        <JobStatRow
          duration={formatDurationLabel(durationMs)}
          distance={
            trackDistance && billedMeters > 0 ? formatDistanceKm(billedMeters) : null
          }
          durationLabel={i18n.t('jobDuration')}
          distanceLabel={i18n.t('jobDistance')}
        />

        {autoCompleted ? (
          <View style={styles.badge}>
            <Feather name="home" size={size(14)} color={brand.success} />
            <Text style={styles.badgeText}>{i18n.t('autoFinished')}</Text>
          </View>
        ) : null}

        {orders.length > 0 ? (
          <>
            <Text style={styles.section}>
              {i18n.t('jobOrders')} ({orders.length})
            </Text>
            <View style={styles.orders}>
              {orders.map(order => (
                <JobOrderCard
                  key={order.orderCode}
                  order={order}
                  onPress={openOrder}
                  preferDeliveredTime
                />
              ))}
            </View>
          </>
        ) : null}

        <Text style={styles.section}>{i18n.t('deliverySequence')}</Text>
        <View style={styles.timeline}>
          <TimelineDot label={i18n.t('shopPremises')} meta={i18n.t('jobStarted')} first />
          {stops.map(stop => (
            <TimelineDot
              key={stop.key}
              label={stop.label}
              meta={stop.meta}
              done={stop.done}
            />
          ))}
          <TimelineDot
            label={i18n.t('shopPremises')}
            meta={jobFinished ? i18n.t('backAtShop') : i18n.t('waitingStop')}
            done={jobFinished}
            last
          />
        </View>
      </ScrollView>
    </View>
  );
};

const TimelineDot = ({
  label,
  meta,
  first,
  last,
  done,
}: {
  label: string;
  meta: string;
  first?: boolean;
  last?: boolean;
  done?: boolean;
}) => (
  <View style={styles.timeRow}>
    <View style={styles.rail}>
      {first ? null : <View style={styles.railLine} />}
      <View style={[styles.dot, done && styles.dotDone]} />
      {last ? null : <View style={styles.railLine} />}
    </View>
    <View style={styles.timeCopy}>
      <Text style={styles.timeLabel}>{label}</Text>
      <Text style={styles.timeMeta}>{meta}</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: semantic.background},
  loader: {marginTop: size(48)},
  mapWrap: {height: size(260), overflow: 'hidden'},
  content: {padding: size(16), paddingBottom: size(32)},
  startBtn: {marginBottom: size(12)},
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(6),
    alignSelf: 'flex-start',
    marginTop: size(12),
    backgroundColor: `${brand.success}16`,
    paddingHorizontal: size(10),
    paddingVertical: size(6),
    borderRadius: radii.pill,
  },
  badgeText: {
    color: brand.success,
    fontFamily: typography.semibold,
    fontSize: fontSize.xs,
  },
  section: {
    marginTop: size(18),
    marginBottom: size(8),
    fontSize: fontSize.lg,
    fontFamily: typography.bold,
    color: brand.text,
  },
  orders: {gap: size(8)},
  timeline: {paddingVertical: size(4)},
  timeRow: {flexDirection: 'row', minHeight: size(52)},
  rail: {width: size(24), alignItems: 'center'},
  railLine: {width: 2, flex: 1, backgroundColor: brand.border},
  dot: {
    width: size(12),
    height: size(12),
    borderRadius: size(6),
    backgroundColor: brand.orange,
  },
  dotDone: {backgroundColor: brand.success},
  timeCopy: {flex: 1, paddingBottom: size(12), paddingLeft: size(8)},
  timeLabel: {
    fontSize: fontSize.md,
    fontFamily: typography.semibold,
    color: brand.text,
  },
  timeMeta: {
    marginTop: size(2),
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
});

export default JobDetailScreen;
