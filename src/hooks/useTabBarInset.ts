import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {layout} from '@/theme';
import {size} from '@/utils/sizeHelper';

export function useTabBarInset(): number {
  const insets = useSafeAreaInsets();
  return size(layout.floatingTabBarHeight) + Math.max(insets.bottom, size(8)) + size(16);
}

export function useTabBarPadding(): number {
  return useTabBarInset() + size(8);
}
