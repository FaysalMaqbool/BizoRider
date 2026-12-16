import React, {useCallback, useMemo} from 'react';
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  TouchableOpacity,
  Switch,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Feather} from '@/components/icons';
import type {RiderStackParamList} from '@/types/navigation';
import type {AppNotification} from '@/features/notifications/notificationsSlice';
import ScreenHeader from '@/components/ScreenHeader';
import {EmptyState, Card} from '@/components/ui';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {
  markRead,
  markAllRead,
  setPushEnabled,
} from '@/features/notifications/notificationsSlice';
import {useRiderOrders} from '@/hooks/useRiderOrders';
import i18n from '@/i18n';
import {brand, typography, fontSize, semantic, radii} from '@/theme';
import {size} from '@/utils/sizeHelper';
import {isOpenStatus} from '@/utils/deliveryStatus';

type Nav = NativeStackNavigationProp<RiderStackParamList>;

type NotificationSection = {
  title: string;
  data: AppNotification[];
};

const getDateGroup = (iso: string): string => {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const NotificationsScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const items = useAppSelector(s => s.notifications.items);
  const pushEnabled = useAppSelector(s => s.notifications.pushEnabled);
  const {orders} = useRiderOrders();

  const sections = useMemo(() => {
    const grouped = new Map<string, AppNotification[]>();
    items.forEach(item => {
      const key = getDateGroup(item.createdAt);
      const list = grouped.get(key) ?? [];
      list.push(item);
      grouped.set(key, list);
    });
    return Array.from(grouped.entries()).map(([title, data]) => ({
      title,
      data,
    }));
  }, [items]);

  const handlePress = useCallback(
    (item: AppNotification) => {
      dispatch(markRead(item.id));
      const order = orders.find(o => o.InvoiceNumber === item.orderId);
      if (order) {
        if (isOpenStatus(order.DeliveryStatus)) {
          navigation.navigate('ActiveDelivery', {orderDetail: order});
        } else {
          navigation.navigate('OrderDetail', {orderDetail: order});
        }
      }
    },
    [dispatch, orders, navigation],
  );

  const renderItem = ({item}: {item: AppNotification}) => (
    <TouchableOpacity onPress={() => handlePress(item)}>
      <Card style={item.read ? styles.item : styles.itemUnread}>
        <View style={styles.itemRow}>
          <View style={styles.iconWrap}>
            <Feather name="bell" size={18} color={brand.orange} />
          </View>
          <View style={styles.itemContent}>
            <Text style={[styles.itemTitle, !item.read && styles.itemTitleUnread]}>
              {item.message}
            </Text>
            <Text style={styles.itemSub}>{item.buyerName}</Text>
            <Text style={styles.itemTime}>
              {new Date(item.createdAt).toLocaleTimeString(undefined, {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
          {!item.read ? <View style={styles.unreadDot} /> : null}
        </View>
      </Card>
    </TouchableOpacity>
  );

  const renderSectionHeader = ({section}: {section: NotificationSection}) => (
    <Text style={styles.sectionHeader}>{section.title}</Text>
  );

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={i18n.t('notifications')}
        showBack
        onBack={() => navigation.goBack()}
      />

      <View style={styles.prefRow}>
        <Text style={styles.prefLabel}>{i18n.t('pushNotifications')}</Text>
        <Switch
          value={pushEnabled}
          onValueChange={v => {
            dispatch(setPushEnabled(v));
          }}
          trackColor={{false: brand.border, true: `${brand.orange}80`}}
          thumbColor={pushEnabled ? brand.orange : brand.textMuted}
        />
      </View>

      {items.length > 0 ? (
        <TouchableOpacity
          style={styles.markAll}
          onPress={() => dispatch(markAllRead())}>
          <Text style={styles.markAllText}>{i18n.t('markAllRead')}</Text>
        </TouchableOpacity>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          icon="bell-off"
          title={i18n.t('noNotifications')}
          message={i18n.t('noNotificationsHint')}
        />
      ) : (
        <SectionList
          sections={sections}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          stickySectionHeadersEnabled={false}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: semantic.background},
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: size(20),
    paddingVertical: size(14),
    backgroundColor: brand.white,
    marginHorizontal: size(20),
    marginTop: size(8),
    borderRadius: radii.lg,
  },
  prefLabel: {fontSize: fontSize.base, color: brand.text, fontWeight: '600'},
  markAll: {alignItems: 'flex-end', paddingHorizontal: size(20), paddingVertical: size(8)},
  markAllText: {color: brand.orange, fontWeight: '600', fontSize: fontSize.sm},
  list: {padding: size(20), paddingBottom: size(24)},
  sectionHeader: {
    fontSize: fontSize.sm,
    fontFamily: typography.semibold,
    color: brand.textMuted,
    marginBottom: size(8),
    marginTop: size(8),
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  item: {marginBottom: size(10)},
  itemUnread: {
    marginBottom: size(10),
    backgroundColor: `${brand.orange}06`,
  },
  itemRow: {flexDirection: 'row', alignItems: 'flex-start', gap: size(12)},
  iconWrap: {
    width: size(40),
    height: size(40),
    borderRadius: radii.md,
    backgroundColor: `${brand.orange}14`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContent: {flex: 1},
  itemTitle: {
    fontSize: fontSize.base,
    fontFamily: typography.regular,
    color: brand.text,
  },
  itemTitleUnread: {
    fontFamily: typography.semibold,
  },
  itemSub: {fontSize: fontSize.sm, color: brand.textMuted, marginTop: size(2)},
  itemTime: {fontSize: fontSize.xs, color: brand.textMuted, marginTop: size(4)},
  unreadDot: {
    width: size(8),
    height: size(8),
    borderRadius: size(4),
    backgroundColor: brand.orange,
    marginTop: size(6),
  },
});

export default NotificationsScreen;
