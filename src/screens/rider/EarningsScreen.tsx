import React, {useMemo, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';
import {TouchableOpacity} from 'react-native-gesture-handler';
import {LinearGradient} from 'expo-linear-gradient';
import PageHeader from '@/components/PageHeader';
import OrderCard from '@/components/OrderCard';
import HeroCard from '@/components/HeroCard';
import {Card} from '@/components/ui';
import {useGetAllRiderJobsQuery} from '@/features/api/apiSlice';
import {useRiderStackNavigation} from '@/hooks/useRiderNavigation';
import {useTabBarPadding} from '@/hooks/useTabBarInset';
import {useAppSelector} from '@/store/hooks';
import {distanceTrackingEnabled} from '@/features/rider/riderSlice';
import {
  deliveredJobOrders,
  filterOrdersByPeriod,
  computeEarningsSummary,
  formatCurrency,
  getDailyTotals,
  type EarningsPeriod,
} from '@/utils/earnings';
import {formatDistanceKm} from '@/utils/openMaps';
import {computeTripFuelSummary, filterTripsByPeriod} from '@/utils/tripHistory';
import i18n from '@/i18n';
import {brand, typography, fontSize, semantic, radii, gradientPresets} from '@/theme';
import {size} from '@/utils/sizeHelper';

const PERIODS: {id: EarningsPeriod; labelKey: string}[] = [
  {id: 'today', labelKey: 'periodToday'},
  {id: 'week', labelKey: 'periodWeek'},
  {id: 'month', labelKey: 'periodMonth'},
];

const EarningsScreen: React.FC = () => {
  const {navigation, openOrder} = useRiderStackNavigation();
  const tabBarPadding = useTabBarPadding();
  const [period, setPeriod] = useState<EarningsPeriod>('today');
  const token = useAppSelector(s => s.auth.token);
  const user = useAppSelector(s => s.auth.user);
  const riderCode = user?.RiderCode ?? '';
  // Same request as the Jobs tab, so it is usually already cached.
  const {data: jobs} = useGetAllRiderJobsQuery(
    {token: token ?? '', riderCode, skip: 1, next: 100},
    {skip: !token || !riderCode, refetchOnMountOrArgChange: 60},
  );
  const orders = useMemo(() => deliveredJobOrders(jobs ?? []), [jobs]);
  const tripHistory = useAppSelector(s => s.trip.history);
  const trackDistance = useAppSelector(s =>
    distanceTrackingEnabled(s.rider.calculateDistance),
  );

  const periodOrders = useMemo(
    () => filterOrdersByPeriod(orders, period),
    [orders, period],
  );

  const summary = useMemo(
    () => computeEarningsSummary(periodOrders),
    [periodOrders],
  );

  const dailyTotals = useMemo(() => getDailyTotals(orders, 7), [orders]);
  const maxCount = Math.max(...dailyTotals.map(d => d.count), 1);

  const tripSummary = useMemo(() => {
    const periodTrips = filterTripsByPeriod(tripHistory, period);
    return computeTripFuelSummary(periodTrips);
  }, [tripHistory, period]);

  return (
    <View style={styles.root}>
      <PageHeader
        title={i18n.t('tabEarnings')}
        subtitle={user?.TrueName}
      />

      <View style={styles.periodRow}>
        {PERIODS.map(p => (
          <TouchableOpacity
            key={p.id}
            style={styles.periodBtnWrap}
            onPress={() => setPeriod(p.id)}>
            <Text
              style={[
                styles.periodText,
                period === p.id && styles.periodTextActive,
              ]}>
              {i18n.t(p.labelKey)}
            </Text>
            {period === p.id ? <View style={styles.periodUnderline} /> : null}
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, {paddingBottom: tabBarPadding}]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <HeroCard
          title={`PKR ${formatCurrency(summary.estimatedEarnings)}`}
          subtitle={i18n.t('estimatedEarnings')}
          icon="trending-up"
          variant="coral"
          style={styles.heroCard}
        />

        <View style={styles.summaryRow}>
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{summary.deliveryCount}</Text>
            <Text style={styles.summaryLabel}>{i18n.t('deliveries')}</Text>
          </Card>
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryValue}>
              {formatCurrency(summary.totalValue)}
            </Text>
            <Text style={styles.summaryLabel}>{i18n.t('orderValue')}</Text>
          </Card>
        </View>

        {trackDistance ? (
          <>
            <View style={styles.summaryRow}>
              <Card style={styles.summaryCard}>
                <Text style={styles.summaryValue}>
                  {formatDistanceKm(tripSummary.billedKm * 1000) ?? '0 m'}
                </Text>
                <Text style={styles.summaryLabel}>{i18n.t('tripDistance')}</Text>
              </Card>
              <Card style={styles.summaryCard}>
                <Text style={styles.summaryValue}>
                  {tripSummary.fuelAmount != null
                    ? formatCurrency(tripSummary.fuelAmount)
                    : '—'}
                </Text>
                <Text style={styles.summaryLabel}>
                  {tripSummary.pendingFuel
                    ? i18n.t('fuelPending')
                    : i18n.t('fuelReimbursement')}
                </Text>
              </Card>
            </View>
            <Text style={styles.fuelNote}>{i18n.t('fuelNote')}</Text>
          </>
        ) : null}

        <TouchableOpacity
          style={styles.historyLink}
          onPress={() => navigation.navigate('Tabs', {screen: 'JobsTab'})}>
          <Text style={styles.historyLinkText}>{i18n.t('viewRouteHistory')}</Text>
          <Text style={styles.historyMeta}>{i18n.t('jobHistoryHint')}</Text>
        </TouchableOpacity>

        <Text style={styles.chartTitle}>{i18n.t('weeklyOverview')}</Text>
        <Card style={styles.chart}>
          <View style={styles.bars}>
            {dailyTotals.map(day => (
              <View key={day.label} style={styles.barWrap}>
                <LinearGradient
                  colors={[...gradientPresets.chart.colors]}
                  locations={
                    gradientPresets.chart.locations
                      ? [...gradientPresets.chart.locations]
                      : undefined
                  }
                  start={gradientPresets.chart.start}
                  end={gradientPresets.chart.end}
                  style={[
                    styles.bar,
                    {height: `${Math.max((day.count / maxCount) * 100, 4)}%`},
                  ]}
                />
                <Text style={styles.barLabel}>{day.label}</Text>
                <Text style={styles.barCount}>{day.count}</Text>
              </View>
            ))}
          </View>
        </Card>

        <Text style={styles.listTitle}>{i18n.t('completedOrders')}</Text>
        {periodOrders.length === 0 ? (
          <Card style={styles.empty}>
            <Text style={styles.emptyText}>{i18n.t('noCompletedInPeriod')}</Text>
          </Card>
        ) : (
          periodOrders.map(item => (
            <OrderCard
              key={item.InvoiceNumber}
              item={item}
              onPress={openOrder}
              compact
            />
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: semantic.background},
  periodRow: {
    flexDirection: 'row',
    paddingHorizontal: size(20),
    paddingBottom: size(8),
    gap: size(20),
  },
  periodBtnWrap: {
    alignItems: 'center',
    paddingVertical: size(8),
  },
  periodText: {
    fontSize: fontSize.sm,
    color: brand.textMuted,
    fontWeight: '600',
  },
  periodTextActive: {
    color: brand.orange,
  },
  periodUnderline: {
    marginTop: size(6),
    width: '100%',
    height: size(3),
    borderRadius: radii.pill,
    backgroundColor: brand.orange,
  },
  content: {paddingBottom: size(8)},
  heroCard: {marginBottom: size(16)},
  summaryRow: {
    flexDirection: 'row',
    paddingHorizontal: size(20),
    gap: size(10),
    marginBottom: size(8),
  },
  summaryCard: {flex: 1, alignItems: 'center', paddingVertical: size(20)},
  summaryValue: {
    fontSize: fontSize.xxl,
    fontFamily: typography.bold,
    color: brand.text,
  },
  summaryLabel: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
    marginTop: size(4),
    textAlign: 'center',
  },
  fuelNote: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
    paddingHorizontal: size(20),
    marginBottom: size(8),
    lineHeight: size(16),
  },
  historyLink: {
    marginHorizontal: size(20),
    marginBottom: size(8),
    backgroundColor: brand.white,
    borderRadius: radii.lg,
    padding: size(14),
  },
  historyLinkText: {
    fontSize: fontSize.md,
    color: brand.orange,
    fontFamily: typography.semibold,
  },
  historyMeta: {
    marginTop: size(4),
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
  chartTitle: {
    fontSize: fontSize.lg,
    fontFamily: typography.bold,
    color: brand.text,
    paddingHorizontal: size(20),
    marginTop: size(16),
    marginBottom: size(8),
  },
  chart: {marginHorizontal: size(20), paddingVertical: size(20)},
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: size(120),
    gap: size(6),
  },
  barWrap: {flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end'},
  bar: {
    width: '70%',
    borderRadius: radii.md,
    minHeight: size(4),
  },
  barLabel: {fontSize: fontSize.caption, color: brand.textMuted, marginTop: size(6)},
  barCount: {fontSize: fontSize.caption, color: brand.text, fontWeight: '600'},
  listTitle: {
    fontSize: fontSize.lg,
    fontFamily: typography.bold,
    color: brand.text,
    paddingHorizontal: size(20),
    marginTop: size(20),
    marginBottom: size(8),
  },
  empty: {
    marginHorizontal: size(20),
    alignItems: 'center',
    paddingVertical: size(24),
  },
  emptyText: {color: brand.textMuted},
});

export default EarningsScreen;
