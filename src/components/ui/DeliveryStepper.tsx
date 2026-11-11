import React, {memo} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {Feather} from '@/components/icons';
import {brand, radii, typography, fontSize} from '@/theme';
import {size} from '@/utils/sizeHelper';
import i18n from '@/i18n';

export type DeliveryStep = 'assigned' | 'enRoute' | 'atCustomer' | 'delivered';

const STEPS: {key: DeliveryStep; labelKey: string; icon: keyof typeof Feather.glyphMap}[] = [
  {key: 'assigned', labelKey: 'stepAssigned', icon: 'package'},
  {key: 'enRoute', labelKey: 'stepEnRoute', icon: 'navigation'},
  {key: 'atCustomer', labelKey: 'stepAtCustomer', icon: 'map-pin'},
  {key: 'delivered', labelKey: 'stepDelivered', icon: 'check-circle'},
];

interface DeliveryStepperProps {
  currentStep: DeliveryStep;
}

const stepIndex = (step: DeliveryStep) =>
  STEPS.findIndex(s => s.key === step);

const DeliveryStepper: React.FC<DeliveryStepperProps> = ({currentStep}) => {
  const activeIdx = stepIndex(currentStep);

  return (
    <View style={styles.wrap}>
      {STEPS.map((step, idx) => {
        const isActive = idx === activeIdx;
        const isDone = idx < activeIdx;
        const color = isDone || isActive ? brand.orange : brand.border;

        return (
          <View key={step.key} style={styles.stepWrap}>
            {idx > 0 ? (
              <View
                pointerEvents="none"
                style={[
                  styles.line,
                  {backgroundColor: isDone ? brand.orange : brand.border},
                ]}
              />
            ) : null}
            <View
              style={[
                styles.circle,
                {
                  borderColor: color,
                  backgroundColor:
                    isActive || isDone ? `${brand.orange}18` : brand.white,
                },
                isActive && styles.circleActive,
              ]}>
              <Feather
                name={step.icon}
                size={size(14)}
                color={isDone || isActive ? brand.orange : brand.textMuted}
              />
            </View>
            <Text
              style={[
                styles.label,
                (isActive || isDone) && styles.labelActive,
              ]}
              numberOfLines={1}>
              {i18n.t(step.labelKey)}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: size(8),
    paddingVertical: size(12),
    overflow: 'hidden',
  },
  stepWrap: {
    flex: 1,
    alignItems: 'center',
    position: 'relative',
  },
  line: {
    position: 'absolute',
    top: size(16),
    right: '50%',
    left: '-50%',
    height: 3,
    borderRadius: radii.pill,
    zIndex: 0,
  },
  circle: {
    width: size(34),
    height: size(34),
    borderRadius: size(17),
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  circleActive: {
    borderWidth: 2.5,
    transform: [{scale: 1.08}],
  },
  label: {
    fontSize: fontSize.caption,
    color: brand.textMuted,
    marginTop: size(6),
    textAlign: 'center',
    fontFamily: typography.regular,
  },
  labelActive: {
    color: brand.text,
    fontFamily: typography.semibold,
  },
});

export default memo(DeliveryStepper);
