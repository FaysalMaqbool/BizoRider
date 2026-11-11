import {Platform} from 'react-native';
import {apiClient, getErrorMessage} from '@/services/apiClient';

export const RIDER_API_EXTENSIONS = {
  updateOnlineStatus: '/RiderDelivery/UpdateRiderOnlineStatus',
  uploadProof: '/RiderDelivery/UploadProofOfDelivery',
  getEarnings: '/RiderDelivery/GetRiderEarnings',
  registerPushToken: '/RiderDelivery/RegisterPushToken',
  getVehicleRate: '/RiderDelivery/GetRiderVehicleRate',
  submitDeliveryTrip: '/RiderDelivery/SubmitDeliveryTrip',
} as const;

export async function registerPushToken(
  pushToken: string,
  riderCode: string,
  authToken: string,
): Promise<void> {
  await apiClient.post(
    RIDER_API_EXTENSIONS.registerPushToken,
    {
      riderCode,
      pushToken,
      platform: Platform.OS,
    },
    {
      headers: {
        Authorization: `Bearer ${authToken}`,
        'x-auth': authToken,
      },
    },
  );
}

export async function uploadProofOfDelivery(
  _invoiceNumber: string,
  _photoUri: string,
): Promise<void> {
  // TODO: replace with UploadProofOfDelivery API when available
}

export {getErrorMessage};
