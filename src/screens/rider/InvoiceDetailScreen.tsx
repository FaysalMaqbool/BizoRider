import React, {useCallback, useState} from 'react';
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
} from '@/features/api/apiSlice';
import {updateOrderCode} from '@/features/outbox/outboxSlice';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {setOrderVerified} from '@/features/job/jobSlice';
import ScreenHeader from '@/components/ScreenHeader';
import PendingSyncBanner from '@/components/PendingSyncBanner';
import InvoiceLineItem from '@/components/InvoiceLineItem';
import DeliveryMapPreview from '@/components/DeliveryMapPreview';
import {Card, FloatingActionBar, Badge} from '@/components/ui';
import {openDeliveryAddress} from '@/utils/openMaps';
import i18n from '@/i18n';
import {brand, typography, fontSize, radii, semantic} from '@/theme';
import {size} from '@/utils/sizeHelper';
import {DeliveryStatus, isOpenStatus} from '@/utils/deliveryStatus';

type Props = NativeStackScreenProps<RiderStackParamList, 'OrderDetail'>;

const InvoiceDetailScreen: React.FC<Props> = ({navigation, route}) => {
  const dispatch = useAppDispatch();
  const token = useAppSelector(state => state.auth.token);
  const riderCode = useAppSelector(state => state.auth.user?.RiderCode ?? '');
  const cultureCode = useAppSelector(state => state.auth.cultureCode);
  const activeJob = useAppSelector(state => state.job.active);
  const activeDelivery = useAppSelector(state => state.delivery.active);
  const [fetchDetail, {isFetching}] = useLazyGetOrderDetailQuery();
  const [fetchResDetail, {isFetching: resFetching}] = useLazyGetResOrderDetailQuery();

  const orderParams = route.params.orderDetail;
  const signedInRider = useAppSelector(state => state.auth.user?.TrueName ?? '');
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const isThisDelivery =
    activeDelivery?.order.InvoiceNumber === orderParams.InvoiceNumber;
  // Order detail never changes delivery status; riders complete orders from the
  // active job / delivery screens. Job history opens it with no job actions;
  // Start Job opens it to check the order before the job begins.
  const reviewJobId = route.params.reviewJobId ?? null;
  const readOnly = !!route.params.hideStatusChange || !!reviewJobId;
  const isVerified = useAppSelector(
    state =>
      !!reviewJobId &&
      state.job.verifiedOrders?.jobId === reviewJobId &&
      state.job.verifiedOrders.codes.includes(orderParams.InvoiceNumber),
  );
  const completionQueued = useAppSelector(state =>
    state.outbox.items.some(
      item =>
        (item.kind === 'resStatus' || item.kind === 'invoiceStatus') &&
        updateOrderCode(item) === orderParams.InvoiceNumber &&
        item.status === DeliveryStatus.Completed,
    ),
  );
  const isPending =
    isOpenStatus(orderParams.DeliveryStatus) &&
    isOpenStatus(order?.GeneralbillDetails?.DeliveryStatus) &&
    !completionQueued;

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

  const billingAddress = order?.GeneralbillDetails?.BillingAddress ?? '';
  // The restaurant order API leaves payment method, rider and store empty;
  // fall back to the job row, then to what the app knows for certain.
  const isPaid = orderParams.isPaid ?? order?.GeneralbillDetails?.IsPaid;
  const paymentName =
    order?.GeneralbillDetails?.PaymentTypeName ||
    orderParams.paymentName ||
    (isPaid == null ? '' : i18n.t(isPaid ? 'paid' : 'unpaid'));
  const riderName =
    order?.GeneralbillDetails?.RiderName || orderParams.riderName || signedInRider;
  const storeName = order?.GeneralbillDetails?.StoreName || orderParams.storeName || '';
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
        <PendingSyncBanner
          orderCode={orderParams.InvoiceNumber}
          style={styles.syncBanner}
        />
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
            value={paymentName || '—'}
          />
          <Row
            label={i18n.t('assignrider')}
            value={riderName || '—'}
          />
          <Row
            label={i18n.t('storename')}
            value={storeName || '—'}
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

      </ScrollView>

      {isFetching || resFetching ? (
        <View style={styles.loading} pointerEvents="auto">
          <ActivityIndicator size="large" color={brand.orange} />
        </View>
      ) : null}

      {reviewJobId ? (
        <FloatingActionBar
          primaryLabel={isVerified ? i18n.t('unmarkVerified') : i18n.t('markVerified')}
          onPrimary={() => {
            dispatch(
              setOrderVerified({
                jobId: reviewJobId,
                orderCode: orderParams.InvoiceNumber,
                verified: !isVerified,
              }),
            );
            if (!isVerified) {
              navigation.goBack();
            }
          }}
          secondaryLabel={billingAddress ? i18n.t('navigate') : undefined}
          onSecondary={() => billingAddress && openDeliveryAddress(billingAddress)}
        />
      ) : null}

      {isPending && !readOnly ? (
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
  syncBanner: {marginBottom: size(12)},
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
  loading: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
});

export default InvoiceDetailScreen;
