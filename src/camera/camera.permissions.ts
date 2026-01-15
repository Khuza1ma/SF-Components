import { Camera, CameraPermissionStatus } from 'react-native-vision-camera';

export const checkCameraPermission = async (): Promise<CameraPermissionStatus> => {
  return await Camera.getCameraPermissionStatus();
};

export const requestCameraPermission = async (): Promise<CameraPermissionStatus> => {
  return await Camera.requestCameraPermission();
};
