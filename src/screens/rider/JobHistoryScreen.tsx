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
import {Card, EmptyState, Button} from '@/components/ui';
import {useGetAllRiderJobsQuery} from '@/features/api/apiSlice';
import {selectJobToStart} from '@/features/job/jobSlice';
import type {ServerRiderJob} from '@/utils/riderApi';
import {distanceTrackingEnabled} from '@/features/rider/riderSlice';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {useTabBarPadding} from '@/hooks/useTabBarInset';
import type {RiderStackParamList} from '@/types/navigation';
import i18n from '@/i18n';
import {brand, fontSize, radii, semantic, typography} from '@/theme';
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
  };
}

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
  const {data: serverJobs, isFetching, refetch} = useGetAllRiderJobsQuery(
    {token: token ?? '', riderCode: riderId, skip: 1, next: 100},
    {skip: !token || !riderId},
  );
  const activeJobId = useAppSelector(s => s.job.active?.serverJobId ?? '');
  const [period, setPeriod] = useState<Period>('all');
  const [refreshing, setRefreshing] = useState(false);

  const jobs = useMemo(() => {
    return (serverJobs ?? [])
      .map(cardFromServer)
      .filter(job => inPeriod(job.when, period))
      .sort((a, b) => (b.when?.getTime() ?? 0) - (a.when?.getTime() ?? 0));
  }, [serverJobs, period]);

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

  const beginJob = (jobId: string) => {
    const open = isTab ? navigation.getParent<StackNav>() ?? navigation : navigation;
    if (activeJobId === jobId) {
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
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                void onRefresh();
              }}
              tintColor={brand.orange}
            />
          }>
          {jobs.length === 0 ? (
            <EmptyState
              icon="map-pin"
              title={i18n.t('noJobsYet')}
              message={i18n.t('noJobsHint')}
            />
          ) : (
            jobs.map(job => {
              const tone = statusColor(job.status);
              const canStart =
                activeJobId !== job.id &&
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
                  <TouchableOpacity activeOpacity={0.85} onPress={() => openJob(job.id)}>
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
                  {canStart ? (
                    <Button
                      label={i18n.t('startJob')}
                      onPress={() => beginJob(job.id)}
                      style={styles.startBtn}
                    />
                  ) : null}
                </Card>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: semantic.background},
  loader: {marginTop: size(48)},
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
  time: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
});

export default JobHistoryScreen;
