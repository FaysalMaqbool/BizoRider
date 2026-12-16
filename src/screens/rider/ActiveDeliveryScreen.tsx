import React, {useCallback, useMemo, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Linking,
  Image,
  TouchableOpacity,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {Feather} from '@/components/icons';
import {pickFromCamera, pickFromGallery} from '@/utils/imagePicker';
import type {RiderStackParamList} from '@/types/navigation';
import type {OrderDetail} from '@/types/api';
import {
  useLazyGetOrderDetailQuery,
  useLazyGetResOrderDetailQuery,
  useGetRiderVehicleRateQuery,
  useSubmitDeliveryTripMutation,
} from '@/features/api/apiSlice';
import {submitOrderUpdate} from '@/features/outbox/outboxSync';
import {distanceTrackingEnabled} from '@/features/rider/riderSlice';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {
  startDelivery,
  setDeliveryStep,
  setProofPhoto,
  clearDelivery,
} from '@/features/delivery/deliverySlice';
import {completeTrip} from '@/features/trip/tripSlice';
import {stopTripLocationUpdates} from '@/features/trip/tripTracking';
import {uploadProofOfDelivery} from '@/features/api/riderApiExtensions';
import ScreenHeader from '@/components/ScreenHeader';
import CustomAlert from '@/components/CustomAlert';
import DeliveryMapPreview from '@/components/DeliveryMapPreview';
import {
  Card,
  DeliveryStepper,
  FloatingActionBar,
  Button,
  BottomSheet,
} from '@/components/ui';
import type {DeliveryStep} from '@/components/ui';
import {formatDistanceKm, openDeliveryAddress} from '@/utils/openMaps';
import {paymentRequiresCollection} from '@/utils/riderApi';
import {computeFuelAmount} from '@/utils/tripDistance';
import i18n from '@/i18n';
import {brand, typography, fontSize, semantic} from '@/theme';
import {size} from '@/utils/sizeHelper';
import {DeliveryStatus} from '@/utils/deliveryStatus';

type Props = NativeStackScreenProps<RiderStackParamList, 'ActiveDelivery'>;

const STEP_ORDER: DeliveryStep[] = [
  'assigned',
  'enRoute',
  'atCustomer',
  'delivered',
];

const ActiveDeliveryScreen: React.FC<Props> = ({navigation, route}) => {
  const dispatch = useAppDispatch();
  const token = useAppSelector(state => state.auth.token);
  const cultureCode = useAppSelector(state => state.auth.cultureCode);
  const active = useAppSelector(state => state.delivery.active);
  const tripActive = useAppSelector(state => state.trip.active);
  const riderCode = useAppSelector(state => state.auth.user?.RiderCode ?? '');
  const [fetchDetail, {isFetching}] = useLazyGetOrderDetailQuery();
  const [fetchResDetail, {isFetching: resFetching}] = useLazyGetResOrderDetailQuery();
  const [updating, setUpdating] = useState(false);
  const riderJobId = useAppSelector(
    state => state.job.active?.serverJobId || state.job.assignedJobId,
  );
  const trackDistance = useAppSelector(state =>
    distanceTrackingEnabled(state.rider.calculateDistance),
  );
  const [submitTrip] = useSubmitDeliveryTripMutation();
  const {data: vehicleRate} = useGetRiderVehicleRateQuery(
    {token: token ?? '', riderCode},
    {skip: !token || !riderCode},
  );

  const orderParams = route.params.orderDetail;
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [photoSheet, setPhotoSheet] = useState(false);
  const [collectOpen, setCollectOpen] = useState(false);

  const currentStep: DeliveryStep = active?.order.InvoiceNumber === orderParams.InvoiceNumber
    ? active.step
    : 'assigned';

  const loadDetail = useCallback(async () => {
    if (!token) return;
    try {
      if (orderParams.orderSource === 'restaurant') {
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
        if (mapped) setOrder(mapped);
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
      if (mapped) setOrder(mapped);
    } catch {
      // RTK handles
    }
  }, [token, riderCode, orderParams, cultureCode, fetchDetail, fetchResDetail]);

  useFocusEffect(useCallback(() => { loadDetail(); }, [loadDetail]));

  useFocusEffect(
    useCallback(() => {
      if (active?.order.InvoiceNumber !== orderParams.InvoiceNumber) {
        dispatch(startDelivery({order: orderParams, step: 'enRoute'}));
      }
    }, [dispatch, orderParams, active?.order.InvoiceNumber]),
  );

  const billingAddress = order?.GeneralbillDetails?.BillingAddress ?? '';
  const phone = order?.GeneralbillDetails?.Phone ?? '';
  const itemCount = order?.products?.length ?? 0;
  const netAmount = order?.aggregate?.NetAmount ?? orderParams.NetAmount;

  const advanceStep = useCallback(() => {
    const idx = STEP_ORDER.indexOf(currentStep);
    if (idx < STEP_ORDER.length - 1) {
      dispatch(setDeliveryStep(STEP_ORDER[idx + 1]));
    }
  }, [currentStep, dispatch]);

  const handleComplete = useCallback(async (paidNow = false) => {
    if (!token) return;

    setUpdating(true);
    try {
      // Sent now, or queued and retried when the phone is back online.
      if (orderParams.orderSource === 'restaurant') {
        const billPaid =
          paidNow ||
          !paymentRequiresCollection(
            order?.GeneralbillDetails?.PaymentTypeName,
            orderParams.isPaid,
          );
        await submitOrderUpdate({
          kind: 'resStatus',
          orderCode: orderParams.InvoiceNumber,
          fiscalSpanId: orderParams.FiscalSpanID,
          status: DeliveryStatus.Completed,
          riderJobId,
          deliveredOn: new Date().toISOString(),
          isPaid: billPaid,
        });
      } else {
        await submitOrderUpdate({
          kind: 'invoiceStatus',
          invoiceNumber: orderParams.InvoiceNumber,
          fiscalSpanId: orderParams.FiscalSpanID,
          status: DeliveryStatus.Completed,
          storeCode: order?.GeneralbillDetails?.StoreCode ?? '',
        });
      }
    } catch {
      // Rejected by the server (the rider is notified). Still clear the local
      // active delivery so Home does not keep a stuck hero.
    } finally {
      setUpdating(false);
    }

    if (active?.proofPhotoUri) {
      await uploadProofOfDelivery(orderParams.InvoiceNumber, active.proofPhotoUri);
    }

    const billedMeters = tripActive?.billedMeters ?? 0;
    const billedKm = billedMeters / 1000;
    const rate = vehicleRate?.ratePerKm ?? null;
    const fuelAmount = computeFuelAmount(billedKm, rate);

    await stopTripLocationUpdates();
    if (tripActive) {
      dispatch(
        completeTrip({
          fuelAmount,
          ratePerKm: rate,
          truckCode: vehicleRate?.truckCode ?? null,
          currency: vehicleRate?.currency ?? null,
        }),
      );
      try {
        await submitTrip({
          token,
          body: {
            invoiceNumber: orderParams.InvoiceNumber,
            riderCode,
            startedAt: tripActive.startedAt,
            endedAt: new Date().toISOString(),
            billedDistanceKm: billedKm,
            rawDistanceKm: tripActive.rawMeters / 1000,
            fuelAmount,
            sampleCount: tripActive.sampleCount,
          },
        }).unwrap();
      } catch {
        // Rate/trip APIs may not exist yet; local history still holds the job.
      }
    }

    dispatch(clearDelivery());
    navigation.goBack();
  }, [
    token,
    order,
    orderParams,
    riderJobId,
    active?.proofPhotoUri,
    tripActive,
    vehicleRate,
    riderCode,
    submitTrip,
    dispatch,
    navigation,
  ]);

  const requestComplete = useCallback(() => {
    if (
      paymentRequiresCollection(
        order?.GeneralbillDetails?.PaymentTypeName,
        orderParams.isPaid,
      )
    ) {
      setCollectOpen(true);
      return;
    }
    void handleComplete();
  }, [handleComplete, order?.GeneralbillDetails?.PaymentTypeName, orderParams.isPaid]);

  const pickProofPhoto = async (source: 'camera' | 'gallery') => {
    const uri =
      source === 'camera' ? await pickFromCamera() : await pickFromGallery();
    if (uri) {
      dispatch(setProofPhoto(uri));
    }
    setPhotoSheet(false);
  };

  const billedKmLabel = trackDistance
    ? formatDistanceKm(
        tripActive &&
          (active?.order.InvoiceNumber ?? orderParams.InvoiceNumber) ===
            tripActive.invoiceNumber
          ? tripActive.billedMeters
          : 0,
      )
    : null;

  const primaryAction = useMemo(() => {
    switch (currentStep) {
      case 'assigned':
        return {label: i18n.t('startDelivery'), onPress: advanceStep};
      case 'enRoute':
        return {
          label: i18n.t('navigate'),
          onPress: () => openDeliveryAddress(billingAddress),
        };
      case 'atCustomer':
        return {label: i18n.t('markDelivered'), onPress: requestComplete};
      case 'delivered':
        return {label: i18n.t('done'), onPress: () => navigation.goBack()};
      default:
        return {label: i18n.t('go'), onPress: advanceStep};
    }
  }, [currentStep, advanceStep, billingAddress, requestComplete, navigation]);

  const secondaryAction =
    currentStep === 'enRoute'
      ? {label: i18n.t('arrived'), onPress: () => dispatch(setDeliveryStep('atCustomer'))}
      : currentStep === 'assigned'
        ? {label: i18n.t('viewDetails'), onPress: () => navigation.navigate('OrderDetail', {orderDetail: orderParams})}
        : undefined;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={i18n.t('activeDelivery')}
        subtitle={`#${orderParams.InvoiceNumber}`}
        showBack
        onBack={() => navigation.goBack()}
      />

      <DeliveryStepper currentStep={currentStep} />

      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <Text style={styles.customer}>
            {order?.GeneralbillDetails?.BuyerName ?? orderParams.BuyerName}
          </Text>
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Feather name="package" size={14} color={brand.orange} />
              <Text style={styles.metaText}>
                {itemCount} {i18n.t('items')}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Feather name="dollar-sign" size={14} color={brand.orange} />
              <Text style={styles.metaText}>PKR {Number(netAmount).toFixed(2)}</Text>
            </View>
          </View>
          {phone ? (
            <TouchableOpacity
              style={styles.phoneBtn}
              onPress={() => Linking.openURL(`tel:${phone}`)}>
              <Feather name="phone" size={16} color={brand.white} />
              <Text style={styles.phoneText}>{phone}</Text>
            </TouchableOpacity>
          ) : null}
        </Card>

        {billingAddress ? (
          <Card style={styles.card}>
            <Text style={styles.sectionLabel}>{i18n.t('shipmentAddress')}</Text>
            <Text style={styles.address}>{billingAddress}</Text>
            {billedKmLabel ? (
              <Text style={styles.tripKm}>
                {i18n.t('kmThisJob', {km: billedKmLabel})}
              </Text>
            ) : null}
            <DeliveryMapPreview address={billingAddress} />
          </Card>
        ) : billedKmLabel ? (
          <Card style={styles.card}>
            <Text style={styles.sectionLabel}>{i18n.t('tripDistance')}</Text>
            <Text style={styles.tripKm}>
              {i18n.t('kmThisJob', {km: billedKmLabel})}
            </Text>
          </Card>
        ) : null}

        {currentStep === 'atCustomer' ? (
          <Card style={styles.card}>
            <Text style={styles.sectionLabel}>{i18n.t('proofOfDelivery')}</Text>
            <Text style={styles.proofHint}>{i18n.t('proofHint')}</Text>
            {active?.proofPhotoUri ? (
              <Image source={{uri: active.proofPhotoUri}} style={styles.proofImage} />
            ) : null}
            <Button
              label={i18n.t('addPhoto')}
              variant="ghost"
              onPress={() => setPhotoSheet(true)}
              fullWidth
            />
          </Card>
        ) : null}
      </ScrollView>

      {isFetching || resFetching ? (
        <View style={styles.loading} pointerEvents="auto">
          <ActivityIndicator color={brand.orange} />
        </View>
      ) : null}

      <FloatingActionBar
        primaryLabel={primaryAction.label}
        onPrimary={primaryAction.onPress}
        primaryLoading={updating}
        secondaryLabel={secondaryAction?.label}
        onSecondary={secondaryAction?.onPress}
      />

      <BottomSheet
        visible={photoSheet}
        title={i18n.t('addPhoto')}
        options={[
          {id: 'camera', label: i18n.t('cam'), icon: 'camera'},
          {id: 'gallery', label: i18n.t('gal'), icon: 'image'},
        ]}
        onSelect={id =>
          void pickProofPhoto(id === 'camera' ? 'camera' : 'gallery')
        }
        onClose={() => setPhotoSheet(false)}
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
          void handleComplete(true);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: semantic.background},
  content: {padding: size(16), paddingBottom: size(120)},
  card: {marginBottom: size(12)},
  customer: {
    fontSize: fontSize.xl,
    fontFamily: typography.bold,
    color: brand.navy,
  },
  metaRow: {flexDirection: 'row', gap: size(16), marginTop: size(12)},
  metaItem: {flexDirection: 'row', alignItems: 'center', gap: size(6)},
  metaText: {fontSize: fontSize.sm, color: brand.textMuted},
  phoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(8),
    backgroundColor: brand.navy,
    alignSelf: 'flex-start',
    paddingHorizontal: size(14),
    paddingVertical: size(10),
    borderRadius: size(10),
    marginTop: size(14),
  },
  phoneText: {color: brand.white, fontWeight: '600'},
  sectionLabel: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: brand.orange,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: size(8),
  },
  address: {
    fontSize: fontSize.md,
    color: brand.navy,
    lineHeight: size(20),
    marginBottom: size(8),
  },
  tripKm: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: brand.orange,
    marginBottom: size(8),
  },
  proofHint: {
    fontSize: fontSize.sm,
    color: brand.textMuted,
    marginBottom: size(12),
  },
  proofImage: {
    width: '100%',
    height: size(160),
    borderRadius: size(12),
    marginBottom: size(12),
  },
  loading: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ActiveDeliveryScreen;
