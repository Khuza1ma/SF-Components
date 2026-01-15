import Marker, { Position } from 'react-native-image-marker';
import { Platform } from 'react-native';

export interface WatermarkOptions {
  latitude?: number;
  longitude?: number;
  timestamp: number;
}

export const applyWatermark = async (
  uri: string,
  options: WatermarkOptions
): Promise<string> => {
  const { latitude, longitude, timestamp } = options;

  const dateStr = new Date(timestamp).toLocaleString();
  const locationStr =
    latitude !== undefined && longitude !== undefined
      ? `Lat: ${latitude.toFixed(6)}, Lon: ${longitude.toFixed(6)}`
      : '';

  const watermarkText = locationStr ? `${dateStr}\n${locationStr}` : dateStr;
  const inputUri = Platform.OS === 'android' && !uri.startsWith('file://') ? `file://${uri}` : uri;

  console.log('Watermarking input URI:', inputUri);

  try {
    const markedUri = await Marker.markText({
      backgroundImage: {
        src: inputUri,
      },
      watermarkTexts: [
        {
          text: watermarkText,
          position: {
            position: Position.topLeft,
          },
          style: {
            color: '#FFFF00',
            fontSize: 35,
          },
        },
      ],
      quality: 80,
    });

    const resultUri = Platform.OS === 'android' && !markedUri.startsWith('file://') ? `file://${markedUri}` : markedUri;
    console.log('Watermarking successful, result:', resultUri);
    return resultUri;
  } catch (error) {
    console.error('Error applying watermark:', error);
    return uri;
  }
};
