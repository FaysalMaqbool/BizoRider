import React, {useMemo, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Feather} from '@/components/icons';
import ScreenHeader from '@/components/ScreenHeader';
import PendingSyncBanner from '@/components/PendingSyncBanner';
import JobOrderCard from '@/components/JobOrderCard';
import {Card, EmptyState, Button} from '@/components/ui';
import {useGetRiderJobPagesInfiniteQuery} from '@/features/api/apiSlice';
import {selectJobToStart} from '@/features/job/jobSlice';
import {riderJobOrderToListItem} from '@/utils/riderApi';
import type {RiderJobOrder, ServerRiderJob} from '@/utils/riderApi';
import {distanceTrackingEnabled} from '@/features/rider/riderSlice';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {useTabBarPadding} from '@/hooks/useTabBarInset';
import type {RiderStackParamList} from '@/types/navigation';
import i18n from '@/i18n';
import {brand, fontSize, radii, semantic, typography} from '@/theme';
import {cashSummary} from '@/utils/cashToCollect';
import {formatCurrency} from '@/utils/earnings';
import {formatDistanceKm} from '@/utils/openMaps';
import {size} from '@/utils/sizeHelper';

type StackNav = NativeStackNavigationProp<RiderStackParamList>;
type Period = 'today' | 'week' | 'all';

interface HistoryCard {
  id: string;
  status: string;
  when: Date | null;
  zone: string;
  distanceKm: number;
  mileageAmount: number;
  started: Date | null;
  returned: Date | null;
  orders: RiderJobOrder[];
}

function parseJobInstant(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed || /^0{4}-|1\/1\/0001|1\/1\/1900/i.test(trimmed)) {
    return null;
  }
  const phone = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i,
  );
  if (phone) {
    let hours = Number(phone[4] ?? 0);
    const meridiem = phone[7]?.toUpperCase();
    if (meridiem === 'PM' && hours < 12) {
      hours += 12;
    }
    if (meridiem === 'AM' && hours === 12) {
      hours = 0;
    }
    const date = new Date(
      Number(phone[1]),
      Number(phone[2]) - 1,
      Number(phone[3]),
      hours,
      Number(phone[5] ?? 0),
      Number(phone[6] ?? 0),
    );
    return Number.isNaN(date.getTime()) || date.getFullYear() < 2000 ? null : date;
  }
  const direct = new Date(trimmed);
  if (!Number.isNaN(direct.getTime()) && direct.getFullYear() >= 2000) {
    return direct;
  }
  const match = trimmed.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i,
  );
  if (!match) {
    return null;
  }
  let hours = Number(match[4] ?? 0);
  const meridiem = match[7]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) {
    hours += 12;
  }
  if (meridiem === 'AM' && hours === 12) {
    hours = 0;
  }
  const date = new Date(
    Number(match[3]),
    Number(match[1]) - 1,
    Number(match[2]),
    hours,
    Number(match[5] ?? 0),
    Number(match[6] ?? 0),
  );
  return Number.isNaN(date.getTime()) || date.getFullYear() < 2000 ? null : date;
}

function inPeriod(when: Date | null, period: Period): boolean {
  if (period === 'all') {
    return true;
  }
  if (!when) {
    return false;
  }
  const now = new Date();
  if (period === 'today') {
    return when.toDateString() === now.toDateString();
  }
  const weekAgo = new Date(now);
  weekAgo.setDate(now.getDate() - 7);
  return when >= weekAgo;
}

function statusLabel(status: string): string {
  if (/complete/i.test(status)) {
    return i18n.t('jobStatusCompleted');
  }
  if (/start/i.test(status)) {
    return i18n.t('jobStatusStarted');
  }
  if (/dispatch/i.test(status)) {
    return i18n.t('jobStatusDispatched');
  }
  if (/return/i.test(status)) {
    return i18n.t('jobStatusReturned');
  }
  if (/plan/i.test(status)) {
    return i18n.t('jobStatusPlanned');
  }
  return status;
}

function statusColor(status: string): string {
  if (/complete/i.test(status)) {
    return brand.success;
  }
  if (/start/i.test(status)) {
    return brand.navy;
  }
  if (/dispatch/i.test(status)) {
    return brand.orange;
  }
  if (/return/i.test(status)) {
    return brand.success;
  }
  if (/plan/i.test(status)) {
    return brand.pending;
  }
  return brand.textMuted;
}

function formatWhen(when: Date): string {
  return when.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function cardFromServer(job: ServerRiderJob): HistoryCard {
  return {
    id: job.riderJobId,
    status: job.remarks,
    when:
      parseJobInstant(job.recordTimeStamp) ??
      parseJobInstant(job.startedOn) ??
      parseJobInstant(job.completedOn) ??
      parseJobInstant(job.returnedAt),
    zone: job.zoneId,
    distanceKm: job.actualDistanceKm,
    mileageAmount: job.mileageAmount ?? 0,
    started: parseJobInstant(job.startedOn),
    returned: parseJobInstant(job.returnedAt) ?? parseJobInstant(job.completedOn),
    orders: job.orders,
  };
}

const JOB_PAGE_SIZE = 20;

const JobHistoryScreen: React.FC = () => {
  const navigation = useNavigation<StackNav>();
  const dispatch = useAppDispatch();
  const route = useRoute();
  const isTab = route.name === 'JobsTab';
  const tabBarPadding = useTabBarPadding();
  const token = useAppSelector(s => s.auth.token);
  const riderId = useAppSelector(s => s.auth.user?.RiderCode ?? '');
  const trackDistance = useAppSelector(s =>
    distanceTrackingEnabled(s.rider.calculateDistance),
  );
  const {
    data: pages,
    isFetching,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useGetRiderJobPagesInfiniteQuery(
    {token: token ?? '', riderCode: riderId, pageSize: JOB_PAGE_SIZE},
    {skip: !token || !riderId},
  );
  // Pages are merged by job id so an overlapping page never shows a job twice.
  const serverJobs = useMemo(() => {
    const byId = new Map<string, ServerRiderJob>();
    for (const page of pages?.pages ?? []) {
      for (const job of page.jobs) {
        if (!byId.has(job.riderJobId)) {
          byId.set(job.riderJobId, job);
        }
      }
    }
    return [...byId.values()];
  }, [pages]);

  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage && !isFetching) {
      void fetchNextPage();
    }
  };
  const activeJobId = useAppSelector(s => s.job.active?.serverJobId ?? '');
  const hasActiveJob = useAppSelector(s => s.job.active != null);
  const [period, setPeriod] = useState<Period>('all');
  const [refreshing, setRefreshing] = useState(false);

  const jobs = useMemo(() => {
    return (serverJobs ?? [])
      .map(cardFromServer)
      .filter(job => inPeriod(job.when, period))
      .sort((a, b) => (b.when?.getTime() ?? 0) - (a.when?.getTime() ?? 0));
  }, [serverJobs, period]);

  const cash = useMemo(() => cashSummary(jobs.flatMap(job => job.orders)), [jobs]);
  const showCash = cash.toCollect.count > 0 || cash.collected.count > 0;

  const periods: {id: Period; label: string}[] = [
    {id: 'today', label: i18n.t('periodToday')},
    {id: 'week', label: i18n.t('periodWeek')},
    {id: 'all', label: i18n.t('periodAll')},
  ];

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const openJob = (jobId: string) => {
    const open = isTab ? navigation.getParent<StackNav>() ?? navigation : navigation;
    if (activeJobId && activeJobId === jobId) {
      open.navigate('ActiveJob');
      return;
    }
    open.navigate('JobDetail', {jobId});
  };

  const openOrder = (order: RiderJobOrder) => {
    const open = isTab ? navigation.getParent<StackNav>() ?? navigation : navigation;
    open.navigate('OrderDetail', {
      orderDetail: riderJobOrderToListItem(order),
      hideStatusChange: true,
    });
  };

  const beginJob = (jobId: string) => {
    const open = isTab ? navigation.getParent<StackNav>() ?? navigation : navigation;
    // One job at a time: starting another would overwrite the running one.
    if (hasActiveJob) {
      open.navigate('ActiveJob');
      return;
    }
    dispatch(selectJobToStart(jobId));
    open.navigate('StartJob');
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={isTab ? i18n.t('tabJobs') : i18n.t('jobHistory')}
        subtitle={i18n.t('jobHistoryHint')}
        showBack={!isTab}
        onBack={() => navigation.goBack()}
      />

      <View style={styles.periodRow}>
        {periods.map(item => (
          <TouchableOpacity
            key={item.id}
            onPress={() => setPeriod(item.id)}
            style={styles.periodBtn}>
            <Text style={[styles.periodText, period === item.id && styles.periodOn]}>
              {item.label}
            </Text>
            {period === item.id ? <View style={styles.underline} /> : null}
          </TouchableOpacity>
        ))}
      </View>

      {jobs.length === 0 && isFetching && !refreshing ? (
        <ActivityIndicator color={brand.orange} style={styles.loader} />
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.content,
            isTab && {paddingBottom: tabBarPadding},
            jobs.length === 0 && styles.emptyContent,
          ]}
          scrollEventThrottle={200}
          onScroll={({nativeEvent}) => {
            const {layoutMeasurement, contentOffset, contentSize} = nativeEvent;
            if (
              layoutMeasurement.height + contentOffset.y >=
              contentSize.height - size(300)
            ) {
              loadMore();
            }
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                void onRefresh();
              }}
              tintColor={brand.orange}
            />
          }>
          <PendingSyncBanner style={styles.syncBanner} />
          {jobs.length === 0 ? (
            <EmptyState
              icon="map-pin"
              title={i18n.t('noJobsYet')}
              message={i18n.t('noJobsHint')}
            />
          ) : (
            <>
              {showCash ? (
                <Card style={styles.cashCard}>
                  <View style={styles.cashCell}>
                    <View style={styles.cashLabelRow}>
                      <Feather name="dollar-sign" size={size(14)} color={brand.orange} />
                      <Text style={styles.cashLabel}>{i18n.t('cashToCollect')}</Text>
                    </View>
                    <Text style={[styles.cashAmount, {color: brand.orange}]}>
                      PKR {formatCurrency(cash.toCollect.amount)}
                    </Text>
                    <Text style={styles.cashMeta}>
                      {i18n.t('ordersInSequence', {
                        count: cash.toCollect.count,
                      })}
                    </Text>
                  </View>
                  <View style={styles.cashDivider} />
                  <View style={styles.cashCell}>
                    <View style={styles.cashLabelRow}>
                      <Feather
                        name="wallet-outline"
                        size={size(14)}
                        color={brand.success}
                      />
                      <Text style={styles.cashLabel}>{i18n.t('cashCollected')}</Text>
                    </View>
                    <Text style={[styles.cashAmount, {color: brand.success}]}>
                      PKR {formatCurrency(cash.collected.amount)}
                    </Text>
                    <Text style={styles.cashMeta}>{i18n.t('cashHandOver')}</Text>
                  </View>
                </Card>
              ) : null}
              {jobs.map(job => {
                const tone = statusColor(job.status);
                const jobCash = cashSummary(job.orders);
                const canStart =
                  !hasActiveJob &&
                  !job.started &&
                  !job.returned &&
                  !/return/i.test(job.status);
                const distance =
                  trackDistance && job.distanceKm > 0
                    ? formatDistanceKm(job.distanceKm * 1000)
                    : null;
                const facts = [
                  job.zone ? `${i18n.t('jobZone')} ${job.zone}` : '',
                  distance ?? '',
                  job.mileageAmount > 0 ? `PKR ${formatCurrency(job.mileageAmount)}` : '',
                ].filter(Boolean);
                return (
                  <Card key={job.id} style={styles.card}>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => openJob(job.id)}>
                      <View style={styles.cardTop}>
                        <View style={[styles.icon, {backgroundColor: `${tone}16`}]}>
                          <Feather name="map-pin" size={size(16)} color={tone} />
                        </View>
                        <View style={styles.copy}>
                          <Text style={styles.title}>{job.id}</Text>
                          {job.when ? (
                            <Text style={styles.meta}>{formatWhen(job.when)}</Text>
                          ) : null}
                        </View>
                        {job.status ? (
                          <View style={[styles.badge, {backgroundColor: `${tone}18`}]}>
                            <Text style={[styles.badgeText, {color: tone}]}>
                              {statusLabel(job.status)}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      {facts.length > 0 ? (
                        <Text style={styles.facts}>{facts.join('  ·  ')}</Text>
                      ) : null}
                      {job.started || job.returned ? (
                        <View style={styles.times}>
                          {job.started ? (
                            <Text style={styles.time}>
                              {i18n.t('jobStartedAt')} {formatWhen(job.started)}
                            </Text>
                          ) : null}
                          {job.returned ? (
                            <Text style={styles.time}>
                              {i18n.t('jobReturned')} {formatWhen(job.returned)}
                            </Text>
                          ) : null}
                        </View>
                      ) : null}
                    </TouchableOpacity>
                    {jobCash.toCollect.count > 0 ? (
                      <View style={styles.collectPill}>
                        <Feather
                          name="dollar-sign"
                          size={size(13)}
                          color={brand.orange}
                        />
                        <Text style={styles.collectText}>
                          {i18n.t('collectAmount', {
                            amount: formatCurrency(jobCash.toCollect.amount),
                          })}
                        </Text>
                      </View>
                    ) : null}
                    {job.orders.length > 0 ? (
                      <View style={styles.orders}>
                        {job.orders.map(order => (
                          <JobOrderCard
                            key={`${job.id}-${order.orderCode}`}
                            order={order}
                            onPress={openOrder}
                          />
                        ))}
                      </View>
                    ) : null}
                    {canStart ? (
                      <Button
                        label={i18n.t('startJob')}
                        onPress={() => beginJob(job.id)}
                        style={styles.startBtn}
                      />
                    ) : null}
                  </Card>
                );
              })}
              {isFetchingNextPage ? (
                <ActivityIndicator color={brand.orange} style={styles.pageLoader} />
              ) : hasNextPage ? (
                <Button
                  label={i18n.t('loadMore')}
                  variant="ghost"
                  onPress={loadMore}
                  style={styles.loadMore}
                />
              ) : null}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: semantic.background},
  loader: {marginTop: size(48)},
  pageLoader: {marginVertical: size(16)},
  loadMore: {marginTop: size(4)},
  periodRow: {
    flexDirection: 'row',
    paddingHorizontal: size(20),
    gap: size(18),
    paddingBottom: size(8),
  },
  periodBtn: {alignItems: 'center', paddingVertical: size(8)},
  periodText: {
    fontSize: fontSize.sm,
    color: brand.textMuted,
    fontFamily: typography.semibold,
  },
  periodOn: {color: brand.orange},
  underline: {
    marginTop: size(6),
    width: '100%',
    height: size(3),
    borderRadius: radii.pill,
    backgroundColor: brand.orange,
  },
  content: {padding: size(16), paddingBottom: size(32)},
  emptyContent: {flexGrow: 1},
  card: {marginBottom: size(10)},
  cardTop: {flexDirection: 'row', alignItems: 'center', gap: size(10)},
  icon: {
    width: size(36),
    height: size(36),
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {flex: 1},
  title: {
    fontSize: fontSize.md,
    fontFamily: typography.bold,
    color: brand.text,
  },
  meta: {
    marginTop: size(2),
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
  badge: {
    borderRadius: radii.pill,
    paddingHorizontal: size(10),
    paddingVertical: size(4),
  },
  badgeText: {
    fontSize: fontSize.xs,
    fontFamily: typography.semibold,
  },
  facts: {
    marginTop: size(12),
    fontSize: fontSize.sm,
    fontFamily: typography.semibold,
    color: brand.navy,
  },
  times: {
    marginTop: size(8),
    gap: size(2),
  },
  startBtn: {marginTop: size(12)},
  syncBanner: {marginBottom: size(12)},
  cashCard: {flexDirection: 'row', marginBottom: size(12)},
  cashCell: {flex: 1},
  cashDivider: {
    width: 1,
    backgroundColor: brand.border,
    marginHorizontal: size(12),
  },
  cashLabelRow: {flexDirection: 'row', alignItems: 'center', gap: size(6)},
  cashLabel: {
    fontSize: fontSize.xs,
    fontFamily: typography.semibold,
    color: brand.textMuted,
  },
  cashAmount: {
    marginTop: size(6),
    fontSize: fontSize.lg,
    fontFamily: typography.bold,
  },
  cashMeta: {
    marginTop: size(2),
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
  collectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: size(6),
    marginTop: size(12),
    paddingHorizontal: size(10),
    paddingVertical: size(6),
    borderRadius: radii.pill,
    backgroundColor: `${brand.orange}14`,
  },
  collectText: {
    fontSize: fontSize.sm,
    fontFamily: typography.bold,
    color: brand.orange,
  },
  orders: {marginTop: size(12), gap: size(8)},
  time: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
});

export default JobHistoryScreen;
