import React, {useCallback, useMemo} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import {TouchableOpacity} from 'react-native-gesture-handler';
import type {OrderListItem} from '@/types/api';
import PendingSyncBanner from '@/components/PendingSyncBanner';
import PageHeader from '@/components/PageHeader';
import HeroCard from '@/components/HeroCard';
import OrderCard from '@/components/OrderCard';
import {StatTile, Card} from '@/components/ui';
import {useElapsed} from '@/hooks/useElapsed';
import {useRiderDashboard} from '@/hooks/useRiderDashboard';
import {useClearFinishedAssignment} from '@/hooks/useClearFinishedAssignment';
import {useRiderOrders} from '@/hooks/useRiderOrders';
import {useRiderLocation} from '@/hooks/useRiderLocation';
import {useRiderStackNavigation} from '@/hooks/useRiderNavigation';
import {useTabBarPadding} from '@/hooks/useTabBarInset';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {dismissAssignmentNotice} from '@/features/job/jobSlice';
import {setOnline, distanceTrackingEnabled} from '@/features/rider/riderSlice';
import {formatCurrency} from '@/utils/earnings';
import {formatElapsed} from '@/utils/formatDuration';
import {formatDistanceKm} from '@/utils/openMaps';
import i18n from '@/i18n';
import {brand, typography, fontSize, semantic} from '@/theme';
import {size} from '@/utils/sizeHelper';

const HomeScreen: React.FC = () => {
  const {navigation, openOrder, openNotifications} = useRiderStackNavigation();
  const tabBarPadding = useTabBarPadding();
  const dispatch = useAppDispatch();
  const isOnline = useAppSelector(s => s.rider.isOnline);
  const activeDelivery = useAppSelector(s => s.delivery.active);
  const tripActive = useAppSelector(s => s.trip.active);
  const activeJob = useAppSelector(s => s.job.active);
  const assignedJobId = useAppSelector(s => s.job.assignedJobId);
  const trackDistance = useAppSelector(s =>
    distanceTrackingEnabled(s.rider.calculateDistance),
  );
  const hubStatus = useAppSelector(s => s.hub.status);
  const hubError = useAppSelector(s => s.hub.error);
  const hubLastEvent = useAppSelector(s => s.hub.lastEvent);
  const jobElapsed = useElapsed(activeJob?.startedAt);
  const unreadCount = useAppSelector(
    s => s.notifications.items.filter(n => !n.read).length,
  );

  const {
    orders,
    pendingCount: listPending,
    completedCount: listCompleted,
    isFetching,
    refetch,
    user,
  } = useRiderOrders();
  const {
    dashboard,
    isFetching: dashboardFetching,
    refetch: refetchDashboard,
  } = useRiderDashboard();

  useClearFinishedAssignment();

  useRiderLocation({
    watch: isOnline && trackDistance,
    enabled: isOnline && trackDistance,
  });

  // Server figures first; the order list stands in while they are unavailable.
  // Earnings have no stand-in: a dash is better than an invented amount.
  const pendingCount = dashboard?.pending ?? listPending;
  const completedCount = dashboard?.completed ?? listCompleted;
  const todayEarning = dashboard?.todayEarning ?? null;
  const recentOrders = useMemo(
    () => dashboard?.recent ?? orders.slice(0, 5),
    [dashboard, orders],
  );

  const refreshAll = useCallback(() => {
    refetch();
    refetchDashboard();
  }, [refetch, refetchDashboard]);

  const handleOrderPress = useCallback(
    (item: OrderListItem) => {
      openOrder(item);
    },
    [openOrder],
  );

  const greetingName =
    user?.TrueName?.trim().split(/\s+/).filter(Boolean)[0] ||
    String(i18n.t('tabHome') || 'Home');
  const currentStop = activeJob?.stops.find(stop => stop.status === 'active');
  const jobKm =
    trackDistance && activeJob ? formatDistanceKm(activeJob.billedMeters) ?? '0 m' : null;
  const heroBuyer =
    activeDelivery?.order.BuyerName?.trim() || i18n.t('customer');
  const heroKm =
    trackDistance &&
    tripActive &&
    activeDelivery &&
    tripActive.invoiceNumber === activeDelivery.order.InvoiceNumber
      ? formatDistanceKm(tripActive.billedMeters)
      : null;

  return (
    <View style={styles.root}>
      <PageHeader
        title={greetingName}
        subtitle={i18n.t('hello')}
        showOnlineToggle
        isOnline={isOnline}
        onToggleOnline={v => dispatch(setOnline(v))}
        onNotifications={openNotifications}
        unreadCount={unreadCount}
      />

      <ScrollView
        contentContainerStyle={[styles.content, {paddingBottom: tabBarPadding}]}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isFetching || dashboardFetching}
            onRefresh={refreshAll}
            tintColor={brand.orange}
          />
        }>
        <PendingSyncBanner style={styles.syncBanner} />
        {activeJob ? (
          <HeroCard
            title={
              activeJob.phase === 'returning'
                ? i18n.t('returnToShop')
                : i18n.t('jobInProgress')
            }
            subtitle={[
              formatElapsed(jobElapsed),
              jobKm,
              currentStop?.buyerName,
            ]
              .filter(Boolean)
              .join(' · ')}
            ctaLabel={i18n.t('continueJob')}
            icon="navigation"
            onPress={() => navigation.navigate('ActiveJob')}
            style={styles.heroCard}
          />
        ) : activeDelivery ? (
          <HeroCard
            title={i18n.t('activeDelivery')}
            subtitle={`#${activeDelivery.order.InvoiceNumber} · ${heroBuyer}${
              heroKm ? ` · ${heroKm}` : ''
            }`}
            ctaLabel={i18n.t('continueDelivery')}
            icon="navigation"
            onPress={() =>
              navigation.navigate('ActiveDelivery', {
                orderDetail: activeDelivery.order,
              })
            }
            style={styles.heroCard}
          />
        ) : assignedJobId ? (
          <HeroCard
            title={i18n.t('youHaveNewJob')}
            subtitle={i18n.t('newJobReviewMessage')}
            ctaLabel={i18n.t('reviewOrders')}
            icon="navigation"
            onPress={() => {
              dispatch(dismissAssignmentNotice());
              navigation.navigate('StartJob');
            }}
            style={styles.heroCard}
          />
        ) : null}

        <View style={styles.hubRow}>
          <View
            style={[
              styles.hubDot,
              hubStatus === 'connected' && styles.hubDotOn,
              hubStatus === 'disconnected' && styles.hubDotOff,
            ]}
          />
          <Text style={styles.hubText}>
            {hubStatus === 'connected'
              ? i18n.t('hubConnected')
              : hubStatus === 'reconnecting'
                ? i18n.t('hubReconnecting')
                : hubStatus === 'disconnected'
                  ? i18n.t('hubDisconnected')
                  : i18n.t('hubConnecting')}
            {hubError ? ` · ${hubError}` : ''}
          </Text>
        </View>
        {hubLastEvent ? (
          <Text style={styles.hubEvent}>{i18n.t('hubLastEvent', {detail: hubLastEvent})}</Text>
        ) : null}

        <TouchableOpacity
          style={styles.historyLink}
          onPress={() => navigation.navigate('Tabs', {screen: 'JobsTab'})}>
          <Text style={styles.historyLinkText}>{i18n.t('viewRouteHistory')}</Text>
        </TouchableOpacity>

        <View style={styles.statsRow}>
          <StatTile
            label={i18n.t('pending')}
            value={pendingCount}
            icon="clock"
            accent={brand.pending}
          />
          <StatTile
            label={i18n.t('completed')}
            value={completedCount}
            icon="check-circle"
            accent={brand.success}
          />
          <StatTile
            label={i18n.t('todayEarnings')}
            value={todayEarning == null ? '—' : formatCurrency(todayEarning)}
            icon="dollar-sign"
            accent={brand.orange}
          />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{i18n.t('recentActivity')}</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Tabs', {screen: 'JobsTab'})}>
            <Text style={styles.seeAll}>{i18n.t('seeAll')}</Text>
          </TouchableOpacity>
        </View>

        {recentOrders.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>{i18n.t('noOrders')}</Text>
          </Card>
        ) : (
          recentOrders.map(item => (
            <OrderCard key={item.InvoiceNumber} item={item} onPress={handleOrderPress} />
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  syncBanner: {marginBottom: size(12)},
  root: {flex: 1, backgroundColor: semantic.background},
  content: {paddingBottom: size(8)},
  heroCard: {marginBottom: size(12)},
  hubRow: {
    marginHorizontal: size(20),
    marginBottom: size(4),
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(8),
  },
  hubDot: {
    width: size(8),
    height: size(8),
    borderRadius: size(4),
    backgroundColor: brand.pending,
  },
  hubDotOn: {backgroundColor: brand.success},
  hubDotOff: {backgroundColor: brand.error},
  hubText: {
    flex: 1,
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
  hubEvent: {
    marginHorizontal: size(20),
    marginBottom: size(12),
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
  historyLink: {
    marginHorizontal: size(20),
    marginBottom: size(16),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyLinkText: {
    fontSize: fontSize.sm,
    color: brand.orange,
    fontFamily: typography.semibold,
  },
  historyMeta: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: size(20),
    gap: size(8),
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: size(20),
    paddingTop: size(20),
    paddingBottom: size(12),
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontFamily: typography.bold,
    color: brand.text,
  },
  seeAll: {
    fontSize: fontSize.sm,
    color: brand.orange,
    fontFamily: typography.semibold,
  },
  emptyCard: {
    marginHorizontal: size(20),
    alignItems: 'center',
    paddingVertical: size(28),
  },
  emptyText: {color: brand.textMuted, fontSize: fontSize.md},
});

export default HomeScreen;
