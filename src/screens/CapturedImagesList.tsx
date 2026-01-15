import React, { memo, useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {
  useCapturedImages,
  removeCapturedImage,
  clearCapturedImages,
} from '../store/capturedImages.store';
import { CapturedImage } from '../camera/camera.types';

interface ImageListItemProps {
  item: CapturedImage;
  onView: (uri: string) => void;
  onDelete: (id: string) => void;
}

const ImageListItem = memo(({ item, onView, onDelete }: ImageListItemProps) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  return (
    <TouchableOpacity
      style={styles.imageContainer}
      onPress={() => onView(item.uri)}
    >
      <View style={styles.imageWrapper}>
        <Image
          source={{ uri: item.uri }}
          style={styles.image}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onError={() => {
            setLoading(false);
            setError(true);
          }}
        />
        {loading && (
          <View style={styles.imageOverlay}>
            <ActivityIndicator size="small" color="#007AFF" />
          </View>
        )}
        {error && (
          <View style={[styles.imageOverlay, styles.errorOverlay]}>
            <Text style={styles.errorText}>!</Text>
          </View>
        )}
      </View>
      <View style={styles.details}>
        <Text style={styles.text}>
          Date: {new Date(item.timestamp).toLocaleString()}
        </Text>
        {item.latitude && item.longitude && (
          <Text style={styles.text}>
            Loc: {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
          </Text>
        )}
      </View>
      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => onDelete(item.id)}
      >
        <Text style={styles.deleteText}>Delete</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
});

interface Props {
  onBack: () => void;
  onViewImage: (uri: string) => void;
}

const CapturedImagesList = ({ onBack, onViewImage }: Props) => {
  const images = useCapturedImages();

  const handleDelete = useCallback((id: string) => {
    Alert.alert(
      'Delete Image',
      'Are you sure you want to delete this image?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => removeCapturedImage(id),
        },
      ]
    );
  }, []);

  const handleClearAll = useCallback(() => {
    Alert.alert(
      'Clear All',
      'Are you sure you want to delete all captured images?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => clearCapturedImages(),
        },
      ]
    );
  }, []);

  /** ---------- RENDER LIST ---------- **/
  const renderItem = useCallback(
    ({ item }: { item: CapturedImage }) => (
      <ImageListItem
        item={item}
        onView={onViewImage}
        onDelete={handleDelete}
      />
    ),
    [onViewImage, handleDelete]
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
          <Text style={styles.title}>
            Captured Images ({images.length})
          </Text>
        </View>
        {images.length > 0 && (
          <TouchableOpacity onPress={handleClearAll}>
            <Text style={styles.clearText}>Clear All</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* LIST */}
      <FlatList
        data={images}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No images captured yet.</Text>
        }
      />
    </SafeAreaView>
  );
};

export default CapturedImagesList;

/** ---------- STYLES ---------- **/
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },

  header: {
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  backButton: { marginRight: 12 },
  backIcon: { fontSize: 24, color: '#007AFF' },
  title: { fontSize: 18, fontWeight: 'bold' },
  clearText: { color: '#ff3b30' },

  list: { padding: 16 },
  imageContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  imageWrapper: { width: 60, height: 60, borderRadius: 4, overflow: 'hidden' },
  image: { width: 60, height: 60 },
  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  errorOverlay: { backgroundColor: '#ffe5e5' },
  errorText: { color: '#ff3b30', fontWeight: 'bold' },
  details: { flex: 1, marginLeft: 12 },
  text: { fontSize: 12, color: '#333' },
  deleteButton: { padding: 8 },
  deleteText: { color: '#ff3b30', fontSize: 12 },
  emptyText: { textAlign: 'center', marginTop: 40, color: '#999' },
});
