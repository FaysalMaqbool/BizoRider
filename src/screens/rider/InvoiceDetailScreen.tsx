import React, {useCallback, useMemo, useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Linking,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {Feather} from '@/components/icons';
import {copyToClipboard} from '@/utils/clipboard';
import type {RiderStackParamList} from '@/types/navigation';
import type {OrderDetail} from '@/types/api';
import {
  useLazyGetOrderDetailQuery,
  useLazyGetResOrderDetailQuery,
  useUpdateOrderStatusMutation,
  useUpdateResOrderStatusMutation,
} from '@/features/api/apiSlice';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {clearDelivery} from '@/features/delivery/deliverySlice';
import {discardActiveTrip} from '@/features/trip/tripSlice';
import {stopTripLocationUpdates} from '@/features/trip/tripTracking';
import ScreenHeader from '@/components/ScreenHeader';
import CustomAlert from '@/components/CustomAlert';
import InvoiceLineItem from '@/components/InvoiceLineItem';
import DeliveryMapPreview from '@/components/DeliveryMapPreview';
import {Card, BottomSheet, FloatingActionBar, Badge} from '@/components/ui';
import {openDeliveryAddress} from '@/utils/openMaps';
import {paymentRequiresCollection} from '@/utils/riderApi';
import i18n from '@/i18n';
import {brand, typography, fontSize, radii, semantic} from '@/theme';
import {size} from '@/utils/sizeHelper';

type Props = NativeStackScreenProps<RiderStackParamList, 'OrderDetail'>;

const InvoiceDetailScreen: React.FC<Props> = ({navigation, route}) => {
  const dispatch = useAppDispatch();
  const token = useAppSelector(state => state.auth.token);
  const riderCode = useAppSelector(state => state.auth.user?.RiderCode ?? '');
  const cultureCode = useAppSelector(state => state.auth.cultureCode);
  const activeJob = useAppSelector(state => state.job.active);
  const assignedJobId = useAppSelector(state => state.job.assignedJobId);
  const activeDelivery = useAppSelector(state => state.delivery.active);
  const [fetchDetail, {isFetching}] = useLazyGetOrderDetailQuery();
  const [fetchResDetail, {isFetching: resFetching}] = useLazyGetResOrderDetailQuery();
  const [updateStatus] = useUpdateOrderStatusMutation();
  const [updateResStatus] = useUpdateResOrderStatusMutation();

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [statusSheet, setStatusSheet] = useState(false);
  const [collectOpen, setCollectOpen] = useState(false);
  const orderParams = route.params.orderDetail;
  const isThisDelivery =
    activeDelivery?.order.InvoiceNumber === orderParams.InvoiceNumber;
  const isPending = orderParams.DeliveryStatus === 0;

  const statusOptions = useMemo(
    () => [
      {id: '0', label: i18n.t('pending'), icon: 'clock' as const},
      {id: '1', label: i18n.t('completed'), icon: 'check-circle' as const},
    ],
    [],
  );

  const selectedStatus =
    order?.GeneralbillDetails?.DeliveryStatus === 1 ? '1' : '0';

  const loadDetail = useCallback(async () => {
    if (!token) return;
    try {
      const loadRestaurant = async () => {
        const mapped = await fetchResDetail({
          token,
          riderCode,
          orderCode: orderParams.InvoiceNumber,
          cultureCode,
          fiscalSpanId: orderParams.FiscalSpanID,
          buyerName: orderParams.BuyerName,
          invoiceDate: orderParams.InvoiceDate,
          netAmount: orderParams.NetAmount,
          deliveryStatus: orderParams.DeliveryStatus,
          billType: orderParams.BillType,
        }).unwrap();
        if (mapped) {
          setOrder(mapped);
        }
      };
      if (orderParams.orderSource === 'restaurant') {
        await loadRestaurant();
        return;
      }
      const result = await fetchDetail({
        token,
        invoiceNumber: orderParams.InvoiceNumber,
        cultureCode,
        fiscalSpanId: orderParams.FiscalSpanID,
      }).unwrap();
      if (result.Data?.GeneralbillDetails || result.Data?.products?.length) {
        setOrder(result.Data);
        return;
      }
      await loadRestaurant();
    } catch {
      // RTK handles
    }
  }, [token, riderCode, orderParams, cultureCode, fetchDetail, fetchResDetail]);

  useFocusEffect(
    useCallback(() => {
      loadDetail();
    }, [loadDetail]),
  );

  const handleStatusUpdate = async (status: string) => {
    if (
      status === '1' &&
      paymentRequiresCollection(
        order?.GeneralbillDetails?.PaymentTypeName,
        orderParams.isPaid,
      )
    ) {
      setStatusSheet(false);
      setCollectOpen(true);
      return;
    }
    await applyStatus(status);
  };

  const applyStatus = async (status: string, paidNow = false) => {
    if (!token) return;
    if (orderParams.orderSource !== 'restaurant' && !order) return;
    if (orderParams.orderSource === 'restaurant') {
      const completing = status === '1';
      const billPaid =
        completing &&
        (paidNow ||
          !paymentRequiresCollection(
            order?.GeneralbillDetails?.PaymentTypeName,
            orderParams.isPaid,
          ));
      await updateResStatus({
        token,
        orderCode: orderParams.InvoiceNumber,
        fiscalSpanId: orderParams.FiscalSpanID,
        status,
        riderJobId: activeJob?.serverJobId || assignedJobId,
        deliveredOn: completing ? new Date().toISOString() : undefined,
        isPaid: completing ? billPaid : undefined,
      });
    } else if (order) {
      await updateStatus({
        token,
        invoiceNumber: orderParams.InvoiceNumber,
        fiscalSpanId: orderParams.FiscalSpanID,
        status,
        storeCode: order.GeneralbillDetails.StoreCode,
      });
    }
    if (status === '1') {
      dispatch(clearDelivery());
      void stopTripLocationUpdates();
      dispatch(discardActiveTrip());
    }
    loadDetail();
  };

  const billingAddress = order?.GeneralbillDetails?.BillingAddress ?? '';
  const phone = order?.GeneralbillDetails?.Phone ?? '';
  const buyerName =
    order?.GeneralbillDetails?.BuyerName ?? orderParams.BuyerName;
  const paidOn =
    order?.GeneralbillDetails?.RecordTimeStampFormatted ??
    orderParams.InvoiceDate;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={i18n.t('orderDetail')}
        subtitle={`#${orderParams.InvoiceNumber}`}
        showBack
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.customerRow}>
            <View style={styles.customerText}>
              <Text style={styles.buyer} numberOfLines={1}>
                {buyerName || `${i18n.t('order')} #${orderParams.InvoiceNumber}`}
              </Text>
              <Text style={styles.paidOn} numberOfLines={1}>
                {paidOn}
              </Text>
            </View>
            <Badge status={orderParams.DeliveryStatus} size="sm" />
          </View>
          {phone ? (
            <TouchableOpacity
              style={styles.phoneRow}
              onPress={() => Linking.openURL(`tel:${phone}`)}
              activeOpacity={0.7}>
              <View style={styles.phoneIcon}>
                <Feather name="phone" size={14} color={brand.orange} />
              </View>
              <Text style={styles.phoneText}>{phone}</Text>
              <Feather name="chevron-right" size={16} color={brand.textMuted} />
            </TouchableOpacity>
          ) : null}
        </Card>

        <Section title={i18n.t('shipmentAddress')}>
          <View style={styles.addressRow}>
            <View style={styles.pinWrap}>
              <Feather name="map-pin" size={16} color={brand.orange} />
            </View>
            <Text style={styles.address}>{billingAddress || '—'}</Text>
            {billingAddress ? (
              <TouchableOpacity
                style={styles.copyBtn}
                onPress={() => copyToClipboard(billingAddress)}
                hitSlop={8}>
                <Feather name="copy" size={15} color={brand.navy} />
              </TouchableOpacity>
            ) : null}
          </View>
          {billingAddress ? (
            <DeliveryMapPreview address={billingAddress} />
          ) : null}
        </Section>

        <Section title={i18n.t('general')}>
          <Row
            label={i18n.t('paymentmethod')}
            value={order?.GeneralbillDetails?.PaymentTypeName ?? '—'}
          />
          <Row
            label={i18n.t('assignrider')}
            value={order?.GeneralbillDetails?.RiderName ?? '—'}
          />
          <Row
            label={i18n.t('storename')}
            value={order?.GeneralbillDetails?.StoreName ?? '—'}
            last
          />
        </Section>

        <Section title={i18n.t('products')}>
          {order?.products?.map((p, i) => (
            <InvoiceLineItem
              key={`${p.ProductName}-${i}`}
              item={p}
              isLast={i === (order.products?.length ?? 0) - 1}
            />
          ))}
        </Section>

        <Section title={i18n.t('aggregate')}>
          <Row
            label={i18n.t('subtotal')}
            value={`PKR ${Number(order?.aggregate.GrandAmount ?? 0).toFixed(2)}`}
          />
          <Row
            label={i18n.t('shipcharg')}
            value={`PKR ${Number(order?.aggregate.AddCharges_9NetAmount ?? 0).toFixed(2)}`}
          />
          <Row
            label={i18n.t('tax')}
            value={`PKR ${Number(order?.aggregate.GlobalTaxAmount ?? 0).toFixed(2)}`}
          />
          <Row
            label={i18n.t('discount')}
            value={`PKR ${Number(order?.aggregate.GlobalDiscountAmount ?? 0).toFixed(2)}`}
          />
          <Row
            label={i18n.t('nettotal')}
            value={`PKR ${Number(order?.aggregate.NetAmount ?? 0).toFixed(2)}`}
            highlight
            last
          />
        </Section>

        {isPending ? (
          <TouchableOpacity
            style={styles.statusBtn}
            onPress={() => setStatusSheet(true)}>
            <Text style={styles.statusBtnText}>{i18n.t('changeStatus')}</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>

      {isFetching || resFetching ? (
        <View style={styles.loading} pointerEvents="auto">
          <ActivityIndicator size="large" color={brand.orange} />
        </View>
      ) : null}

      {isPending ? (
        <FloatingActionBar
          primaryLabel={
            activeJob
              ? i18n.t('continueJob')
              : isThisDelivery
                ? i18n.t('continueDelivery')
                : i18n.t('startJob')
          }
          onPrimary={() => {
            if (activeJob) {
              navigation.navigate('ActiveJob');
              return;
            }
            if (isThisDelivery && activeDelivery) {
              navigation.navigate('ActiveDelivery', {orderDetail: activeDelivery.order});
              return;
            }
            navigation.navigate('StartJob');
          }}
          secondaryLabel={i18n.t('navigate')}
          onSecondary={() =>
            billingAddress && openDeliveryAddress(billingAddress)
          }
        />
      ) : null}

      <BottomSheet
        visible={statusSheet}
        title={i18n.t('deliverystatus')}
        options={statusOptions}
        selectedId={selectedStatus}
        onSelect={handleStatusUpdate}
        onClose={() => setStatusSheet(false)}
      />
      <CustomAlert
        displayAlert={collectOpen}
        alertTitleText={i18n.t('collectMoneyTitle')}
        alertMessageText={i18n.t('collectMoneyBody', {
          amount: Number(order?.aggregate?.NetAmount ?? orderParams.NetAmount).toLocaleString(
            undefined,
            {minimumFractionDigits: 2, maximumFractionDigits: 2},
          ),
          order: orderParams.InvoiceNumber,
        })}
        displayNegativeButton
        negativeButtonText={i18n.t('notNow')}
        positiveButtonText={i18n.t('collected')}
        onPressNegativeButton={() => setCollectOpen(false)}
        onPressPositiveButton={() => {
          setCollectOpen(false);
          void applyStatus('1', true);
        }}
      />
    </View>
  );
};

const Section = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <View style={styles.section}>
    <Text style={styles.sectionTitle}>{title}</Text>
    <Card style={styles.sectionBody} padding={size(12)}>
      {children}
    </Card>
  </View>
);

const Row = ({
  label,
  value,
  highlight,
  last,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  last?: boolean;
}) => (
  <View style={[styles.row, last && styles.rowLast]}>
    <Text style={[styles.rowLabel, highlight && styles.highlight]}>{label}</Text>
    <Text style={[styles.rowValue, highlight && styles.highlight]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: semantic.background},
  scroll: {flex: 1},
  scrollContent: {padding: size(16), paddingBottom: size(108)},
  card: {marginBottom: size(12)},
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(10),
  },
  customerText: {flex: 1, minWidth: 0},
  buyer: {
    fontSize: fontSize.base,
    fontFamily: typography.bold,
    color: brand.navy,
  },
  paidOn: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
    marginTop: size(2),
    fontFamily: typography.regular,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(8),
    marginTop: size(12),
    paddingTop: size(10),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: brand.border,
  },
  phoneIcon: {
    width: size(28),
    height: size(28),
    borderRadius: radii.sm,
    backgroundColor: `${brand.orange}12`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneText: {
    flex: 1,
    color: brand.navy,
    fontSize: fontSize.md,
    fontFamily: typography.semibold,
  },
  section: {marginBottom: size(12)},
  sectionTitle: {
    fontSize: fontSize.caption,
    fontFamily: typography.semibold,
    color: brand.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: size(6),
    marginLeft: size(2),
  },
  sectionBody: {},
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: size(10),
  },
  pinWrap: {
    width: size(28),
    height: size(28),
    borderRadius: radii.sm,
    backgroundColor: `${brand.orange}12`,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: size(1),
  },
  address: {
    flex: 1,
    fontSize: fontSize.md,
    color: brand.navy,
    lineHeight: size(20),
    fontFamily: typography.semibold,
  },
  copyBtn: {
    width: size(32),
    height: size(32),
    borderRadius: radii.sm,
    backgroundColor: brand.offWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: size(8),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: brand.border,
  },
  rowLast: {borderBottomWidth: 0, paddingBottom: 0},
  rowLabel: {fontSize: fontSize.sm, color: brand.textMuted, flex: 1},
  rowValue: {
    fontSize: fontSize.sm,
    color: brand.navy,
    fontFamily: typography.semibold,
    flex: 1,
    textAlign: 'right',
  },
  highlight: {color: brand.orange, fontFamily: typography.bold},
  statusBtn: {
    alignItems: 'center',
    paddingVertical: size(10),
  },
  statusBtnText: {
    color: brand.orange,
    fontFamily: typography.semibold,
    fontSize: fontSize.sm,
  },
  loading: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
});

export default InvoiceDetailScreen;
