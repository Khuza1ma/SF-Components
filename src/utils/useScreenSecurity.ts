import { useEffect } from 'react';
import ScreenGuard from 'react-native-screenguard';

export function useScreenSecurity() {
  useEffect(() => {
    ScreenGuard.registerWithoutEffect();

    return () => {
      ScreenGuard.unregister();
    };
  }, []);
}
