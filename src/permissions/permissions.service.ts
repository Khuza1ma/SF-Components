import { Platform } from 'react-native';
import {
  check,
  request,
  PERMISSIONS,
  RESULTS,
  PermissionStatus,
  Permission,
} from 'react-native-permissions';

export { RESULTS };

export type PermissionType = 'camera' | 'location';

const PLATFORM_PERMISSIONS: Record<PermissionType, Permission | undefined> = {
  camera: Platform.select({
    ios: PERMISSIONS.IOS.CAMERA,
    android: PERMISSIONS.ANDROID.CAMERA,
  }),
  location: Platform.select({
    ios: PERMISSIONS.IOS.LOCATION_WHEN_IN_USE,
    android: PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
  }),
};

export const checkPermission = async (type: PermissionType): Promise<PermissionStatus> => {
  const permission = PLATFORM_PERMISSIONS[type];
  if (!permission) {
    return RESULTS.UNAVAILABLE;
  }
  return await check(permission);
};

export const requestPermission = async (type: PermissionType): Promise<PermissionStatus> => {
  const permission = PLATFORM_PERMISSIONS[type];
  if (!permission) {
    return RESULTS.UNAVAILABLE;
  }
  return await request(permission);
};

export const isPermissionGranted = (status: PermissionStatus): boolean => {
  return status === RESULTS.GRANTED || status === RESULTS.LIMITED;
};
