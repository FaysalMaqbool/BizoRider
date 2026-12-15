import React, {useCallback, useMemo, useState} from 'react';
import {
  FlatList,
  View,
  Text,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {CommonActions} from '@react-navigation/native';
import type {OrderListItem} from '@/types/api';
import ScreenHeader from '@/components/ScreenHeader';
import OrderCard from '@/components/OrderCard';
import CustomAlert from '@/components/CustomAlert';
import OrderListSkeleton from '@/components/OrderListSkeleton';
import {SearchBar, EmptyState} from '@/components/ui';
import {SegmentFilter} from '@/components/OrderStatsBar';
import {useRiderOrders} from '@/hooks/useRiderOrders';
import {useRiderLocation} from '@/hooks/useRiderLocation';
import {useRiderStackNavigation} from '@/hooks/useRiderNavigation';
import {useTabBarPadding} from '@/hooks/useTabBarInset';
import {sortOrdersByDistance} from '@/hooks/useOrderDistances';
import {getApiErrorMessage} from '@/utils/apiResponse';
import i18n from '@/i18n';
import {brand, typography, fontSize, semantic} from '@/theme';
import {size} from '@/utils/sizeHelper';
import {DeliveryStatus} from '@/utils/deliveryStatus';

type FilterId = 'all' | 'pending' | 'inProgress' | 'completed';

const FILTER_STATUS = {
  pending: DeliveryStatus.Pending,
  inProgress: DeliveryStatus.InProgress,
  completed: DeliveryStatus.Completed,
};
type SortMode = 'default' | 'nearest';

const OrdersScreen: React.FC = () => {
  const {navigation, openOrder} = useRiderStackNavigation();
  const tabBarPadding = useTabBarPadding();
  const [search, setSearch] = useState('');
  const [filterId, setFilterId] = useState<FilterId>('all');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [dialogue, setDialogue] = useState(false);

  const {
    orders,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    token,
    riderCode,
    unauthorized,
    user,
  } = useRiderOrders();

  const {location} = useRiderLocation({enabled: false});

  React.useEffect(() => {
    if (unauthorized) {
      setDialogue(true);
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{name: 'Auth', params: {screen: 'login'}}],
        }),
      );
    }
  }, [unauthorized, navigation]);

  const filterOptions = useMemo(
    () => [
      {id: 'all' as const, label: i18n.t('all')},
      {id: 'pending' as const, label: i18n.t('pending')},
      {id: 'inProgress' as const, label: i18n.t('inProgress')},
      {id: 'completed' as const, label: i18n.t('completed')},
    ],
    [],
  );

  const filteredOrders = useMemo(() => {
    let list = orders;

    if (filterId !== 'all') {
      list = list.filter(item => item.DeliveryStatus === FILTER_STATUS[filterId]);
    }

    if (search.trim()) {
      const upper = search.trim().toUpperCase();
      list = list.filter(item =>
        (item.InvoiceNumber ?? '').toUpperCase().includes(upper),
      );
    }

    if (sortMode === 'nearest' && location) {
      const distances: Record<string, string | null> = {};
      list.forEach(o => {
        distances[o.InvoiceNumber] = null;
      });
      return sortOrdersByDistance(list, distances);
    }

    return list;
  }, [orders, filterId, search, sortMode, location]);

  const handleOrderPress = useCallback(
    (item: OrderListItem) => {
      openOrder(item);
    },
    [openOrder],
  );

  const renderItem = useCallback(
    ({item}: {item: OrderListItem}) => (
      <OrderCard item={item} onPress={handleOrderPress} />
    ),
    [handleOrderPress],
  );

  const keyExtractor = useCallback(
    (item: OrderListItem, index: number) =>
      `${item.InvoiceNumber}-${item.FiscalSpanID ?? index}`,
    [],
  );

  const showLoading = (isLoading || isFetching) && orders.length === 0;
  const showMissingRider = Boolean(token) && !riderCode;
  const showError = isError && orders.length === 0;
  const showEmpty =
    !showLoading && !showError && !showMissingRider && filteredOrders.length === 0;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={i18n.t('tabOrders')}
        subtitle={user?.TrueName}
        showLogo
      />

      <View style={styles.searchWrap}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder={`${i18n.t('search')} ${i18n.t('order')} #`}
        />
      </View>

      <SegmentFilter
        options={filterOptions}
        selectedId={filterId}
        onSelect={id => setFilterId(id as FilterId)}
      />

      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>{i18n.t('riderorders')}</Text>
        <TouchableOpacity
          onPress={() =>
            setSortMode(m => (m === 'default' ? 'nearest' : 'default'))
          }>
          <Text style={styles.sortBtn}>
            {sortMode === 'nearest' ? i18n.t('sortDefault') : i18n.t('sortNearest')}
          </Text>
        </TouchableOpacity>
        <Text style={styles.count}>
          {filteredOrders.length}/{orders.length}
        </Text>
      </View>

      <CustomAlert
        displayAlert={dialogue}
        alertMessageText={i18n.t('sessionExpired')}
        onPressPositiveButton={() => setDialogue(false)}
      />

      {showMissingRider ? (
        <EmptyState
          icon="alert-circle"
          title="Rider profile incomplete"
          message="Your account is missing a rider code. Please sign out and log in again."
          actionLabel="Go to login"
          onAction={() =>
            navigation.dispatch(
              CommonActions.reset({
                index: 0,
                routes: [{name: 'Auth', params: {screen: 'login'}}],
              }),
            )
          }
        />
      ) : showLoading ? (
        <OrderListSkeleton />
      ) : showError ? (
        <EmptyState
          icon="wifi-off"
          title="Could not load orders"
          message={getApiErrorMessage(error)}
          actionLabel="Try again"
          onAction={() => refetch()}
          loading={isFetching}
        />
      ) : showEmpty ? (
        <EmptyState
          icon="inbox"
          title={i18n.t('noOrders')}
          message={i18n.t('noOrdersHint')}
          actionLabel="Refresh"
          onAction={() => refetch()}
          loading={isFetching}
        />
      ) : (
        <FlatList
          data={filteredOrders}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={[styles.listContent, {paddingBottom: tabBarPadding}]}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
          removeClippedSubviews={false}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isFetching && orders.length > 0}
              onRefresh={refetch}
              tintColor={brand.orange}
            />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: semantic.background},
  searchWrap: {paddingHorizontal: size(16), marginBottom: size(12)},
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: size(20),
    paddingBottom: size(8),
    gap: size(8),
  },
  listTitle: {
    flex: 1,
    fontSize: fontSize.lg,
    color: brand.navy,
    fontFamily: typography.semibold,
  },
  sortBtn: {
    fontSize: fontSize.xs,
    color: brand.orange,
  },
  count: {fontSize: fontSize.sm, color: brand.textMuted},
  listContent: {paddingTop: size(4)},
});

export default OrdersScreen;
