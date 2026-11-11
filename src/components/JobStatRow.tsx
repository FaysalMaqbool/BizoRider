import React, {memo} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {Feather} from '@/components/icons';
import {Card} from '@/components/ui';
import {brand, fontSize, typography} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface JobStatRowProps {
  duration: string;
  distance?: string | null;
  durationLabel: string;
  distanceLabel: string;
}

const JobStatRow: React.FC<JobStatRowProps> = ({
  duration,
  distance,
  durationLabel,
  distanceLabel,
}) => (
  <View style={styles.row}>
    <Card style={styles.card}>
      <Feather name="clock" size={size(16)} color={brand.orange} />
      <Text style={styles.value}>{duration}</Text>
      <Text style={styles.label}>{durationLabel}</Text>
    </Card>
    {distance ? (
      <Card style={styles.card}>
        <Feather name="navigation" size={size(16)} color={brand.orange} />
        <Text style={styles.value}>{distance}</Text>
        <Text style={styles.label}>{distanceLabel}</Text>
      </Card>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: size(10),
  },
  card: {
    flex: 1,
    alignItems: 'flex-start',
    gap: size(4),
  },
  value: {
    fontSize: fontSize.xl,
    fontFamily: typography.bold,
    color: brand.text,
    marginTop: size(6),
  },
  label: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
    fontFamily: typography.regular,
  },
});

export default memo(JobStatRow);
