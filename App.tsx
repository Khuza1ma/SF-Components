import React, { useState, useEffect } from 'react';
import { View, Text, StatusBar, StyleSheet, TouchableOpacity, Alert, BackHandler, ToastAndroid } from 'react-native';
import DeviceInfo from 'react-native-device-info';
import { useScreenSecurity } from './src/utils/useScreenSecurity';
import CameraScreen from './src/screens/CameraScreen';
import CapturedImagesList from './src/screens/CapturedImagesList';
import ImageViewerScreen from './src/screens/ImageViewerScreen';
import SimCardsManagerModule from 'react-native-sim-cards-manager';
import { PermissionsAndroid } from 'react-native';

export default function App(): React.JSX.Element {
  const [simStatus, setSimStatus] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [error, setError] = useState('');
  useScreenSecurity();
  const [currentScreen, setCurrentScreen] = useState<'home' | 'camera' | 'list' | 'viewer'>('home');
  const [viewerUri, setViewerUri] = useState<string>('');

  const staticDeviceId = '15b63c4856e3390a';

  useEffect(() => {
    DeviceInfo.getUniqueId().then((deviceId) => {
      console.log('Device ID: ', deviceId);
      if (deviceId === staticDeviceId) {
        console.log('Device matched');
        Alert.alert('Device matched');
      } else {
        console.log('Device not matched');
        console.log(deviceId);
        Alert.alert('Device not matched do want to close app', '', [
          {
            text: 'Yes',
            onPress: () => {
              ToastAndroid.show('Closing app...', ToastAndroid.SHORT);
              BackHandler.exitApp();
            },
          },
          {
            text: 'No',
            onPress: () => {
              ToastAndroid.show('App will continue to run', ToastAndroid.SHORT);
            },
            style: 'cancel',
          },
        ]);
      }
    });
    getSimCarrierDetail();
  }, []);

  const getSimCarrierDetail = async () => {
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE
      );

      if (granted === PermissionsAndroid.RESULTS.GRANTED) {
        const simInfo = await SimCardsManagerModule.getSimCards();
        console.log('SIM Info:', simInfo);
        if (simInfo && simInfo.length > 0) {
          const sim = simInfo[0];
          setSimStatus(sim.carrierName || 'Unknown');
          setPhoneNumber(sim.phoneNumber || 'Unknown');
          setError('');
        } else {
          setSimStatus('No SIM found');
          setPhoneNumber('');
          setError('');
        }
      } else {
        setSimStatus('');
        setPhoneNumber('');
        setError('Permission denied');
      }
    } catch (error) {
      console.log('SIM Error:', error);
      // setSimStatus('');
      // setPhoneNumber('');
      // setError('SIM Error: ' + error);
    }
  };

  if (currentScreen === 'viewer') {
    return (
      <ImageViewerScreen
        uri={viewerUri}
        onBack={() => setCurrentScreen('list')}
      />
    );
  }

  if (currentScreen === 'camera') {
    return (
      <View style={{ flex: 1 }}>
        <CameraScreen onBack={() => setCurrentScreen('home')} />
      </View>
    );
  }

  if (currentScreen === 'list') {
    return (
      <View style={{ flex: 1 }}>
        <CapturedImagesList
          onBack={() => setCurrentScreen('home')}
          onViewImage={(uri) => {
            setViewerUri(uri);
            setCurrentScreen('viewer');
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <Text style={styles.title}>SF Verify</Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() => setCurrentScreen('camera')}
      >
        <Text style={styles.buttonText}>Open Camera</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { marginTop: 20, backgroundColor: '#34C759' }]}
        onPress={() => setCurrentScreen('list')}
      >
        <Text style={styles.buttonText}>View Captured Images</Text>
      </TouchableOpacity>
      <View style={{ marginTop: 40, padding: 20, backgroundColor: 'white', borderRadius: 10 }}>
        <Text style={{ fontSize: 20, color: 'black', marginBottom: 10 }}>SIM Status: {simStatus}</Text>
        <Text style={{ fontSize: 20, color: 'black', marginBottom: 10 }}>Phone Number: {phoneNumber}</Text>
        {!!error && <Text style={{ color: 'red', fontSize: 16 }}>{error}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#007AFF',
    marginBottom: 40,
  },
  button: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
    width: 250,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
  backButton: {
    position: 'absolute',
    top: 50,
    left: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 10,
    borderRadius: 8,
  },
  backButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
});
