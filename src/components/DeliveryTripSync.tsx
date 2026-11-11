import React from 'react';
import {useDeliveryTripTracking} from '@/hooks/useDeliveryTripTracking';
import {useJobTracking} from '@/hooks/useJobTracking';
import {useSyncStaleActiveDelivery} from '@/hooks/useSyncStaleActiveDelivery';

const DeliveryTripSync: React.FC = () => {
  useSyncStaleActiveDelivery();
  useDeliveryTripTracking();
  useJobTracking();
  return null;
};

export default DeliveryTripSync;
