import {Dimensions} from 'react-native';

const device = Dimensions.get('window');
let scale: number;

if (device.width <= 414) {
  scale = device.width / 414;
} else if (device.width > 414 && device.width <= 768) {
  scale = 1.2;
} else if (device.width > 769 && device.width <= 834) {
  scale = 1.3;
} else if (device.width > 835 && device.width <= 1024) {
  scale = 1.4;
} else if (device.width > 1025) {
  scale = 1.5;
} else {
  scale = 1;
}

export const size = (pixel: number): number => Math.ceil(pixel * scale);

export const ScreenWidth = device.width;
