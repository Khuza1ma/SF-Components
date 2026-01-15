import { useState, useEffect } from 'react';
import { CapturedImage } from '../camera/camera.types';

let images: CapturedImage[] = [];
const listeners = new Set<(images: CapturedImage[]) => void>();

const notify = () => {
  listeners.forEach((listener) => listener([...images]));
};

export const addCapturedImage = (image: CapturedImage): void => {
  images = [...images, image];
  notify();
};

export const removeCapturedImage = (id: string): void => {
  images = images.filter((img) => img.id !== id);
  notify();
};

export const clearCapturedImages = (): void => {
  images = [];
  notify();
};

export const useCapturedImages = (): CapturedImage[] => {
  const [currentImages, setCurrentImages] = useState(images);

  useEffect(() => {
    listeners.add(setCurrentImages);
    return () => {
      listeners.delete(setCurrentImages);
    };
  }, []);

  return currentImages;
};
