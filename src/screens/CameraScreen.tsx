import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  Alert,
  Image,
  Animated,
  PanResponder,
  Dimensions,
  Platform,
  ScrollView,
  Linking,
  AppState,
  AppStateStatus,
} from 'react-native';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import { Image as ImageCompressor } from 'react-native-compressor';
import { checkPermission, requestPermission, isPermissionGranted, RESULTS } from '../permissions/permissions.service';
import { getCurrentLocation, LocationData } from '../location/location.service';
import { applyWatermark } from '../utils/watermark.util';
import { addCapturedImage } from '../store/capturedImages.store';

import ImageViewerScreen from './ImageViewerScreen';

const { width, height } = Dimensions.get('window');

interface Props {
  onBack: () => void;
}

const CameraScreen = ({ onBack }: Props) => {
  const camera = useRef<Camera>(null);
  const device = useCameraDevice('back');

  const [hasPermission, setHasPermission] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<{uri: string, location?: LocationData} | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showViewer, setShowViewer] = useState(false);
  const [torch, setTorch] = useState<'off' | 'on'>('off');

  // Zoom logic for Android Preview - Keep for small preview, but use ImageViewer for full screen
  const scale = useRef(new Animated.Value(1)).current;
  const lastScale = useRef(1);
  const lastDiff = useRef(0);
  const currentScale = useRef(1);

  useEffect(() => {
    const listenerId = scale.addListener(({ value }) => {
      currentScale.current = value;
    });
    return () => scale.removeListener(listenerId);
  }, [scale]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        if (e.nativeEvent.touches.length === 2) {
          const touch1 = e.nativeEvent.touches[0];
          const touch2 = e.nativeEvent.touches[1];
          const initialDiff = Math.sqrt(
            Math.pow(touch1.pageX - touch2.pageX, 2) +
            Math.pow(touch1.pageY - touch2.pageY, 2)
          );
          lastDiff.current = initialDiff;
        }
      },
      onPanResponderMove: (e, _gestureState) => {
        if (e.nativeEvent.touches.length === 2) {
          const touch1 = e.nativeEvent.touches[0];
          const touch2 = e.nativeEvent.touches[1];
          const currentDiff = Math.sqrt(
            Math.pow(touch1.pageX - touch2.pageX, 2) +
            Math.pow(touch1.pageY - touch2.pageY, 2)
          );

          if (lastDiff.current !== 0) {
            const diff = currentDiff / lastDiff.current;
            let newScale = lastScale.current * diff;
            if (newScale < 1) {
              newScale = 1;
            }
            if (newScale > 5) {
              newScale = 5;
            }
            scale.setValue(newScale);
          }
        }
      },
      onPanResponderRelease: () => {
        lastScale.current = currentScale.current;
        lastDiff.current = 0;
      },
    })
  ).current;

  const resetZoom = useCallback(() => {
    scale.setValue(1);
    lastScale.current = 1;
    lastDiff.current = 0;
  }, [scale]);

  useEffect(() => {
    if (!previewPhoto) {
      resetZoom();
    }
  }, [previewPhoto, resetZoom]);

  const isCheckingPermissions = useRef(false);

  const showSettingsAlert = useCallback(() => {
    Alert.alert(
      'Permissions Required',
      'Camera and Location permissions are required to use this feature. Please enable them in settings.',
      [
        { text: 'Cancel', style: 'cancel', onPress: onBack },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ],
      { cancelable: false }
    );
  }, [onBack]);

  const setupPermissions = useCallback(async () => {
    if (isCheckingPermissions.current) return;
    isCheckingPermissions.current = true;

    try {
      console.log('Checking permissions...');
      const cameraStatus = await checkPermission('camera');
      const locationStatus = await checkPermission('location');
      console.log('Current Status:', { cameraStatus, locationStatus });

      if (isPermissionGranted(cameraStatus) && isPermissionGranted(locationStatus)) {
        setHasPermission(true);
        return;
      }

      // If already blocked, show settings immediately
      if (cameraStatus === RESULTS.BLOCKED || locationStatus === RESULTS.BLOCKED) {
        showSettingsAlert();
        return;
      }

      // If denied (not requested yet or denied once), try requesting
      console.log('Requesting camera permission...');
      const newCameraStatus = await requestPermission('camera');
      console.log('Camera Status after request:', newCameraStatus);

      console.log('Requesting location permission...');
      const newLocationStatus = await requestPermission('location');
      console.log('Location Status after request:', newLocationStatus);

      if (isPermissionGranted(newCameraStatus) && isPermissionGranted(newLocationStatus)) {
        console.log('Both permissions GRANTED');
        setHasPermission(true);
      } else {
        console.log('Permissions still not granted, showing alert');
        showSettingsAlert();
      }
    } catch (error) {
      console.error('Error in setupPermissions:', error);
    } finally {
      isCheckingPermissions.current = false;
    }
  }, [showSettingsAlert]);

  useEffect(() => {
    setupPermissions();
  }, [setupPermissions]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        setupPermissions();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [setupPermissions]);

  const takePhoto = async () => {
    if (camera.current == null || isCapturing) {
      return;
    }

    try {
      setIsCapturing(true);

      // 1. Get location first (or in parallel)
      let location: LocationData | undefined;
      try {
        location = await getCurrentLocation();
      } catch (err) {
        console.warn('Could not get location', err);
      }

      // 2. Take photo
      console.log('Taking photo...');
      const photo = await camera.current.takePhoto({
        flash: torch,
      });
      console.log('Photo captured:', photo.path);

      // Instead of watermarking and saving here, we show preview
      setPreviewPhoto({
        uri: `file://${photo.path}`,
        location,
      });

    } catch (e) {
      console.error('Failed to take photo', e);
      Alert.alert('Error', 'Failed to capture photo.');
    } finally {
      setIsCapturing(false);
    }
  };

  const handleSave = async () => {
    if (!previewPhoto || isSaving) {
      return;
    }

    try {
      setIsSaving(true);
      
      console.log('Compressing image...');
      const compressedUri = await ImageCompressor.compress(previewPhoto.uri, {
        compressionMethod: 'auto',
      });
      console.log('Compression complete:', compressedUri);

      console.log('Applying watermark...');
      const watermarkedUri = await applyWatermark(compressedUri.replace('file://', ''), {
        latitude: previewPhoto.location?.latitude,
        longitude: previewPhoto.location?.longitude,
        timestamp: Date.now(),
      });
      console.log('Watermark applied:', watermarkedUri);

      addCapturedImage({
        id: Date.now().toString(),
        uri: watermarkedUri,
        latitude: previewPhoto.location?.latitude,
        longitude: previewPhoto.location?.longitude,
        timestamp: Date.now(),
      });

      Alert.alert('Success', 'Photo saved with watermark!');
      setPreviewPhoto(null);
    } catch (e) {
      console.error('Failed to save photo', e);
      Alert.alert('Error', 'Failed to save photo.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRetake = () => {
    setPreviewPhoto(null);
  };

  if (!hasPermission) {
    return (
      <SafeAreaView style={styles.container}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.text}>Waiting for permissions...</Text>
      </SafeAreaView>
    );
  }

  if (device == null) {
    return (
      <SafeAreaView style={styles.container}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.text}>No camera device found</Text>
      </SafeAreaView>
    );
  }

  if (showViewer && previewPhoto) {
    return (
      <ImageViewerScreen
        uri={previewPhoto.uri}
        onBack={() => setShowViewer(false)}
      />
    );
  }

  if (previewPhoto) {
    return (
      <SafeAreaView style={styles.container}>
        <TouchableOpacity
          style={styles.previewContainer}
          onPress={() => setShowViewer(true)}
          activeOpacity={0.9}
        >
          {Platform.OS === 'ios' ? (
            <ScrollView
              maximumZoomScale={2}
              minimumZoomScale={1}
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
            >
              <Image source={{ uri: previewPhoto.uri }} style={styles.previewImage} resizeMode="contain" />
            </ScrollView>
          ) : (
            <View style={styles.androidZoomContainer} {...panResponder.panHandlers}>
              <Animated.Image
                source={{ uri: previewPhoto.uri }}
                style={[
                  styles.previewImage,
                  {
                    transform: [{ scale: scale }],
                  },
                ]}
                resizeMode="contain"
              />
            </View>
          )}
        </TouchableOpacity>
        <View style={styles.previewControls}>
          <TouchableOpacity
            style={[styles.previewButton, styles.retakeButton]}
            onPress={handleRetake}
            disabled={isSaving}
          >
            <Text style={styles.buttonText}>Retake</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.previewButton, styles.saveButton]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Save</Text>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Camera
        ref={camera}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={true}
        photo={true}
        torch={torch}
      />
      <TouchableOpacity style={styles.backButton} onPress={onBack}>
        <Text style={styles.backButtonText}>←</Text>
      </TouchableOpacity>
      <View style={styles.controls}>
        <TouchableOpacity
          style={styles.flashButton}
          onPress={() => setTorch(torch === 'on' ? 'off' : 'on')}
        >
          <Text style={styles.flashButtonText}>{torch === 'on' ? 'Flash: ON' : 'Flash: OFF'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.captureButton, isCapturing && styles.disabledButton]}
          onPress={takePhoto}
          disabled={isCapturing}
        >
          {isCapturing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <View style={styles.captureInner} />
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    color: '#fff',
    fontSize: 16,
  },
  controls: {
    position: 'absolute',
    bottom: 40,
    width: '100%',
    alignItems: 'center',
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fff',
  },
  disabledButton: {
    opacity: 0.5,
  },
  previewContainer: {
    flex: 1,
    width: '100%',
    backgroundColor: '#000',
  },
  androidZoomContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImage: {
    width: width,
    height: height,
  },
  previewControls: {
    position: 'absolute',
    bottom: 40,
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-evenly',
    paddingHorizontal: 20,
  },
  previewButton: {
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
    minWidth: 120,
    alignItems: 'center',
  },
  retakeButton: {
    backgroundColor: '#8E8E93',
  },
  saveButton: {
    backgroundColor: '#007AFF',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  backButton: {
    position: 'absolute',
    top: 20,
    left: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    zIndex: 10,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    lineHeight: 24,
  },
  flashButton: {
    marginBottom: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  flashButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
});

export default CameraScreen;
