import {Platform} from 'react-native';
import {DeliveryStatus} from '@/utils/deliveryStatus';

export const brand = {
  navy: '#1E293B',
  navyLight: '#334155',
  navyDark: '#0F172A',
  orange: '#FF6B35',
  orangeLight: '#FF8F66',
  orangeDark: '#E55A2B',
  coral: '#FF6B35',
  coralLight: '#FFB899',
  coralDark: '#E55A2B',
  peach: '#FFE8DC',
  white: '#FFFFFF',
  offWhite: '#F4F5F7',
  surface: '#FFFFFF',
  surfaceMuted: '#EDEAE6',
  text: '#1E293B',
  textMuted: '#64748B',
  textOnDark: '#FFFFFF',
  border: '#E7E5E4',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  pending: '#F59E0B',
  completed: '#10B981',
  cancelled: '#EF4444',
};

export const semantic = {
  primary: brand.orange,
  primaryDark: brand.orangeDark,
  background: brand.offWhite,
  card: brand.white,
  text: brand.text,
  textSecondary: brand.textMuted,
  border: brand.border,
  statusPending: brand.pending,
  statusActive: brand.orange,
  statusDone: brand.completed,
  statusCancelled: brand.cancelled,
  header: brand.navyDark,
};

export type GradientPresetName =
  | 'hero'
  | 'heroAuth'
  | 'heroSoft'
  | 'chart'
  | 'online'
  | 'offline';

export type GradientPreset = {
  colors: readonly [string, string, ...string[]];
  locations?: readonly [number, number, ...number[]];
  start: {x: number; y: number};
  end: {x: number; y: number};
};

export const gradientPresets: Record<GradientPresetName, GradientPreset> = {
  hero: {
    colors: ['#C2410C', '#FF6B35', '#FF8F5A', '#FFC9A8'],
    locations: [0, 0.38, 0.72, 1],
    start: {x: 0, y: 0},
    end: {x: 1, y: 1},
  },
  heroAuth: {
    colors: ['#9A3412', '#EA580C', '#FF6B35', '#FDBA74', '#FFEDD5'],
    locations: [0, 0.28, 0.55, 0.82, 1],
    start: {x: 0.15, y: 0},
    end: {x: 0.85, y: 1},
  },
  heroSoft: {
    colors: ['#FFF7F2', '#FFE8DC', '#F5F0EB', '#F5F3F0'],
    locations: [0, 0.35, 0.7, 1],
    start: {x: 0, y: 0},
    end: {x: 1, y: 1},
  },
  chart: {
    colors: ['#FF6B35', '#FF834F', '#FFA06E'],
    locations: [0, 0.55, 1],
    start: {x: 0.5, y: 1},
    end: {x: 0.5, y: 0},
  },
  online: {
    colors: ['#059669', '#10B981', '#34D399'],
    locations: [0, 0.5, 1],
    start: {x: 0, y: 0},
    end: {x: 1, y: 1},
  },
  offline: {
    colors: ['#475569', '#64748B', '#94A3B8'],
    locations: [0, 0.5, 1],
    start: {x: 0, y: 0},
    end: {x: 1, y: 1},
  },
};

/** @deprecated Use gradientPresets instead */
export const gradients = {
  hero: gradientPresets.hero.colors,
  heroSoft: gradientPresets.heroSoft.colors,
  online: gradientPresets.online.colors,
  offline: gradientPresets.offline.colors,
};

export const white = brand.white;
export const black = brand.text;
export const backColor = brand.offWhite;
export const blue = brand.navy;
export const darkblue = brand.navyDark;
export const blue2 = brand.orange;
export const lightblue = brand.orangeLight;
export const yellow = brand.warning;
export const green = brand.success;
export const red = brand.error;
export const grey1 = '#F5F3F0';
export const grey2 = brand.border;
export const grey3 = '#CBD5E1';
export const grey4 = '#94A3B8';
export const grey5 = brand.textMuted;
export const grey6 = '#64748B';
export const orange = brand.orange;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 28,
  xl: 32,
  xxl: 48,
};

export const radii = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
};

export const typography = {
  regular: 'ProximaNova-Regular',
  semibold: 'ProximaNova-Semibold',
  bold: 'NotoSans-Bold',
};

export const fontSize = {
  caption: 11,
  xs: 12,
  sm: 13,
  md: 14,
  base: 15,
  lg: 17,
  xl: 20,
  xxl: 24,
  hero: 32,
};

export const lineHeight = {
  tight: 1.2,
  normal: 1.5,
  relaxed: 1.65,
};

export const motion = {
  fast: 150,
  normal: 250,
  slow: 400,
};

export const shadows = {
  sm: Platform.select({
    ios: {
      shadowColor: '#1E293B',
      shadowOffset: {width: 0, height: 2},
      shadowOpacity: 0.04,
      shadowRadius: 8,
    },
    android: {elevation: 2},
    default: {},
  }),
  md: Platform.select({
    ios: {
      shadowColor: '#1E293B',
      shadowOffset: {width: 0, height: 4},
      shadowOpacity: 0.06,
      shadowRadius: 16,
    },
    android: {elevation: 4},
    default: {},
  }),
  lg: Platform.select({
    ios: {
      shadowColor: '#1E293B',
      shadowOffset: {width: 0, height: 8},
      shadowOpacity: 0.08,
      shadowRadius: 24,
    },
    android: {elevation: 8},
    default: {},
  }),
};

export const layout = {
  floatingTabBarHeight: 64,
};

export const statusColors: Record<DeliveryStatus, string> = {
  [DeliveryStatus.Pending]: semantic.statusPending,
  [DeliveryStatus.InProgress]: semantic.statusActive,
  [DeliveryStatus.Completed]: semantic.statusDone,
  [DeliveryStatus.Cancelled]: semantic.statusCancelled,
};
