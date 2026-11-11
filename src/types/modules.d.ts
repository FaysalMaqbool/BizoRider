declare module 'react-native-indicators' {
  import {ComponentType} from 'react';

  export interface IndicatorProps {
    color?: string;
    size?: number;
  }

  export const SkypeIndicator: ComponentType<IndicatorProps>;
}

declare module '*.svg' {
  import {ComponentType} from 'react';
  import {SvgProps} from 'react-native-svg';
  const content: ComponentType<SvgProps>;
  export default content;
}
