import React, {memo} from 'react';
import Svg, {Circle, Line, Path, Polygon, Polyline, Rect} from 'react-native-svg';

type IconPart =
  | {type: 'path'; d: string}
  | {type: 'polyline'; points: string}
  | {type: 'polygon'; points: string}
  | {type: 'circle'; cx: number; cy: number; r: number}
  | {type: 'line'; x1: number; y1: number; x2: number; y2: number}
  | {
      type: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      rx?: number;
    };

const ICONS = {
  bell: [
    {type: 'path', d: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9'},
    {type: 'path', d: 'M13.73 21a2 2 0 0 1-3.46 0'},
  ],
  home: [
    {type: 'path', d: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'},
    {type: 'polyline', points: '9 22 9 12 15 12 15 22'},
  ],
  package: [
    {type: 'line', x1: 16.5, y1: 9.4, x2: 7.5, y2: 4.21},
    {
      type: 'path',
      d: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z',
    },
    {type: 'polyline', points: '3.27 6.96 12 12.01 20.73 6.96'},
    {type: 'line', x1: 12, y1: 22.08, x2: 12, y2: 12},
  ],
  'trending-up': [
    {type: 'polyline', points: '23 6 13.5 15.5 8.5 10.5 1 18'},
    {type: 'polyline', points: '17 6 23 6 23 12'},
  ],
  user: [
    {type: 'path', d: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2'},
    {type: 'circle', cx: 12, cy: 7, r: 4},
  ],
  clock: [
    {type: 'circle', cx: 12, cy: 12, r: 10},
    {type: 'polyline', points: '12 6 12 12 16 14'},
  ],
  'check-circle': [
    {type: 'path', d: 'M22 11.08V12a10 10 0 1 1-5.93-9.14'},
    {type: 'polyline', points: '22 4 12 14.01 9 11.01'},
  ],
  circle: [{type: 'circle', cx: 12, cy: 12, r: 10}],
  'check-square': [
    {type: 'polyline', points: '9 11 12 14 22 4'},
    {type: 'path', d: 'M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11'},
  ],
  'dollar-sign': [
    {type: 'line', x1: 12, y1: 1, x2: 12, y2: 23},
    {type: 'path', d: 'M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6'},
  ],
  'chevron-right': [{type: 'polyline', points: '9 18 15 12 9 6'}],
  'chevron-left': [{type: 'polyline', points: '15 18 9 12 15 6'}],
  'chevron-down': [{type: 'polyline', points: '6 9 12 15 18 9'}],
  'chevron-up': [{type: 'polyline', points: '18 15 12 9 6 15'}],
  'chevrons-up': [
    {type: 'polyline', points: '17 11 12 6 7 11'},
    {type: 'polyline', points: '17 18 12 13 7 18'},
  ],
  'chevrons-down': [
    {type: 'polyline', points: '7 13 12 18 17 13'},
    {type: 'polyline', points: '7 6 12 11 17 6'},
  ],
  list: [
    {type: 'line', x1: 8, y1: 6, x2: 21, y2: 6},
    {type: 'line', x1: 8, y1: 12, x2: 21, y2: 12},
    {type: 'line', x1: 8, y1: 18, x2: 21, y2: 18},
    {type: 'line', x1: 3, y1: 6, x2: 3.01, y2: 6},
    {type: 'line', x1: 3, y1: 12, x2: 3.01, y2: 12},
    {type: 'line', x1: 3, y1: 18, x2: 3.01, y2: 18},
  ],
  'map-pin': [
    {type: 'path', d: 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z'},
    {type: 'circle', cx: 12, cy: 10, r: 3},
  ],
  navigation: [{type: 'polygon', points: '3 11 22 2 13 21 11 13 3 11'}],
  check: [{type: 'polyline', points: '20 6 9 17 4 12'}],
  lock: [
    {type: 'rect', x: 3, y: 11, width: 18, height: 11, rx: 2},
    {type: 'path', d: 'M7 11V7a5 5 0 0 1 10 0v4'},
  ],
  search: [
    {type: 'circle', cx: 11, cy: 11, r: 8},
    {type: 'line', x1: 21, y1: 21, x2: 16.65, y2: 16.65},
  ],
  x: [
    {type: 'line', x1: 18, y1: 6, x2: 6, y2: 18},
    {type: 'line', x1: 6, y1: 6, x2: 18, y2: 18},
  ],
  globe: [
    {type: 'circle', cx: 12, cy: 12, r: 10},
    {type: 'line', x1: 2, y1: 12, x2: 22, y2: 12},
    {
      type: 'path',
      d: 'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z',
    },
  ],
  'arrow-left': [
    {type: 'line', x1: 19, y1: 12, x2: 5, y2: 12},
    {type: 'polyline', points: '12 19 5 12 12 5'},
  ],
  'arrow-right': [
    {type: 'line', x1: 5, y1: 12, x2: 19, y2: 12},
    {type: 'polyline', points: '12 5 19 12 12 19'},
  ],
  eye: [
    {type: 'path', d: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z'},
    {type: 'circle', cx: 12, cy: 12, r: 3},
  ],
  'eye-off': [
    {
      type: 'path',
      d: 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24',
    },
    {type: 'line', x1: 1, y1: 1, x2: 23, y2: 23},
  ],
  phone: [
    {
      type: 'path',
      d: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z',
    },
  ],
  copy: [
    {type: 'rect', x: 9, y: 9, width: 13, height: 13, rx: 2},
    {
      type: 'path',
      d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
    },
  ],
  camera: [
    {
      type: 'path',
      d: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z',
    },
    {type: 'circle', cx: 12, cy: 13, r: 4},
  ],
  image: [
    {type: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2},
    {type: 'circle', cx: 8.5, cy: 8.5, r: 1.5},
    {type: 'polyline', points: '21 15 16 10 5 21'},
  ],
  settings: [
    {type: 'circle', cx: 12, cy: 12, r: 3},
    {
      type: 'path',
      d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z',
    },
  ],
  'log-out': [
    {type: 'path', d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4'},
    {type: 'polyline', points: '16 17 21 12 16 7'},
    {type: 'line', x1: 21, y1: 12, x2: 9, y2: 12},
  ],
  inbox: [
    {type: 'polyline', points: '22 12 16 12 14 15 10 15 8 12 2 12'},
    {
      type: 'path',
      d: 'M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z',
    },
  ],
  'bicycle-outline': [
    {type: 'circle', cx: 6.5, cy: 17.5, r: 3.5},
    {type: 'circle', cx: 17.5, cy: 17.5, r: 3.5},
    {type: 'polyline', points: '6.5 17.5 10 8 14 8 17.5 17.5'},
    {type: 'line', x1: 10, y1: 8, x2: 8, y2: 8},
  ],
  'navigate-outline': [{type: 'polygon', points: '3 11 22 2 13 21 11 13 3 11'}],
  'wallet-outline': [
    {type: 'rect', x: 2, y: 6, width: 20, height: 14, rx: 2},
    {type: 'path', d: 'M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2'},
    {type: 'circle', cx: 16, cy: 13, r: 1},
  ],
  'bell-off': [
    {type: 'path', d: 'M13.73 21a2 2 0 0 1-3.46 0'},
    {type: 'path', d: 'M18.63 13A17.89 17.89 0 0 1 18 8'},
    {type: 'path', d: 'M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14'},
    {type: 'path', d: 'M18 8a6 6 0 0 0-9.33-5'},
    {type: 'line', x1: 1, y1: 1, x2: 23, y2: 23},
  ],
  'alert-circle': [
    {type: 'circle', cx: 12, cy: 12, r: 10},
    {type: 'line', x1: 12, y1: 8, x2: 12, y2: 12},
    {type: 'line', x1: 12, y1: 16, x2: 12.01, y2: 16},
  ],
  'wifi-off': [
    {type: 'line', x1: 1, y1: 1, x2: 23, y2: 23},
    {type: 'path', d: 'M16.72 11.06A10.94 10.94 0 0 1 19 12.55'},
    {type: 'path', d: 'M5 12.55a10.94 10.94 0 0 1 5.17-2.39'},
    {type: 'path', d: 'M10.71 5.05A16 16 0 0 1 22.56 9'},
    {type: 'path', d: 'M1.42 9a15.91 15.91 0 0 1 4.7-2.88'},
    {type: 'path', d: 'M8.53 16.11a6 6 0 0 1 6.95 0'},
    {type: 'line', x1: 12, y1: 20, x2: 12.01, y2: 20},
  ],
  link: [
    {type: 'path', d: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71'},
    {type: 'path', d: 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'},
  ],
  info: [
    {type: 'circle', cx: 12, cy: 12, r: 10},
    {type: 'line', x1: 12, y1: 16, x2: 12, y2: 12},
    {type: 'line', x1: 12, y1: 8, x2: 12.01, y2: 8},
  ],
  calendar: [
    {type: 'rect', x: 3, y: 4, width: 18, height: 18, rx: 2},
    {type: 'line', x1: 16, y1: 2, x2: 16, y2: 6},
    {type: 'line', x1: 8, y1: 2, x2: 8, y2: 6},
    {type: 'line', x1: 3, y1: 10, x2: 21, y2: 10},
  ],
} as const satisfies Record<string, readonly IconPart[]>;

export type IconName = keyof typeof ICONS;

type IconProps = {
  name: IconName | string;
  size?: number;
  color?: string;
  style?: object;
};

function SvgIcon({name, size = 24, color = '#1E293B', style}: IconProps) {
  const parts = ICONS[name as IconName] ?? ICONS.x;

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={style}
      accessibilityElementsHidden
      importantForAccessibility="no">
      {parts.map((part, index) => {
        const common = {
          stroke: color,
          strokeWidth: 2,
          strokeLinecap: 'round' as const,
          strokeLinejoin: 'round' as const,
        };
        switch (part.type) {
          case 'path':
            return <Path key={index} {...common} d={part.d} />;
          case 'polyline':
            return <Polyline key={index} {...common} points={part.points} />;
          case 'polygon':
            return <Polygon key={index} {...common} points={part.points} />;
          case 'circle':
            return <Circle key={index} {...common} cx={part.cx} cy={part.cy} r={part.r} />;
          case 'line':
            return (
              <Line
                key={index}
                {...common}
                x1={part.x1}
                y1={part.y1}
                x2={part.x2}
                y2={part.y2}
              />
            );
          case 'rect':
            return (
              <Rect
                key={index}
                {...common}
                x={part.x}
                y={part.y}
                width={part.width}
                height={part.height}
                rx={part.rx}
              />
            );
          default:
            return null;
        }
      })}
    </Svg>
  );
}

const Icon = memo(SvgIcon);

export const Feather = Object.assign(Icon, {
  glyphMap: ICONS,
});

export const Ionicons = Icon;
