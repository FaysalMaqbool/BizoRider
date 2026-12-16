import React, {memo} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {Feather} from '@/components/icons';
import {brand, radii, typography, shadows} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface StatCardProps {
  label: string;
  value: number;
  color: string;
  icon: keyof typeof Feather.glyphMap;
}

const StatCard: React.FC<StatCardProps> = ({label, value, color, icon}) => (
  <View style={styles.card}>
    <View style={[styles.iconWrap, {backgroundColor: `${color}18`}]}>
      <Feather name={icon} size={size(16)} color={color} />
    </View>
    <Text style={styles.value}>{value}</Text>
    <Text style={styles.label}>{label}</Text>
  </View>
);

interface OrderStatsBarProps {
  total: number;
  pending: number;
  completed: number;
}

const OrderStatsBar: React.FC<OrderStatsBarProps> = ({
  total,
  pending,
  completed,
}) => (
  <View style={styles.row}>
    <StatCard
      label="Total"
      value={total}
      color={brand.navy}
      icon="package"
    />
    <StatCard
      label="Pending"
      value={pending}
      color={brand.orange}
      icon="clock"
    />
    <StatCard
      label="Done"
      value={completed}
      color={brand.success}
      icon="check-circle"
    />
  </View>
);

interface SegmentFilterProps {
  options: {id: string; label: string}[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export const SegmentFilter: React.FC<SegmentFilterProps> = ({
  options,
  selectedId,
  onSelect,
}) => (
  <View style={styles.segment}>
    {options.map(option => {
      const active = option.id === selectedId;
      return (
        <TouchableOpacity
          key={option.id}
          style={[styles.segmentItem, active && styles.segmentItemActive]}
          onPress={() => onSelect(option.id)}
          activeOpacity={0.85}>
          <Text
            style={[styles.segmentText, active && styles.segmentTextActive]}
            numberOfLines={1}
            adjustsFontSizeToFit>
            {option.label}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

interface StatePanelProps {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  loading?: boolean;
}

export const StatePanel: React.FC<StatePanelProps> = ({
  icon,
  title,
  message,
  actionLabel,
  onAction,
  loading,
}) => (
  <View style={styles.state}>
    <View style={styles.stateIcon}>
      <Feather name={icon} size={size(28)} color={brand.orange} />
    </View>
    <Text style={styles.stateTitle}>{title}</Text>
    <Text style={styles.stateMessage}>{message}</Text>
    {actionLabel && onAction ? (
      <TouchableOpacity
        style={styles.stateBtn}
        onPress={onAction}
        disabled={loading}>
        {loading ? (
          <ActivityIndicator color={brand.white} />
        ) : (
          <Text style={styles.stateBtnText}>{actionLabel}</Text>
        )}
      </TouchableOpacity>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: size(10),
    paddingHorizontal: size(16),
    marginTop: size(-18),
    marginBottom: size(16),
  },
  card: {
    flex: 1,
    backgroundColor: brand.white,
    borderRadius: radii.lg,
    padding: size(12),
    ...shadows.sm,
  },
  iconWrap: {
    width: size(30),
    height: size(30),
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: size(8),
  },
  value: {
    fontSize: size(20),
    color: brand.navy,
    fontFamily: typography.semibold,
  },
  label: {
    fontSize: size(11),
    color: brand.textMuted,
    marginTop: size(2),
    fontFamily: typography.regular,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: brand.surfaceMuted,
    borderRadius: radii.pill,
    padding: size(4),
    marginHorizontal: size(16),
    marginBottom: size(14),
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: size(10),
    borderRadius: radii.pill,
  },
  segmentItemActive: {
    backgroundColor: brand.white,
    ...shadows.sm,
  },
  segmentText: {
    fontSize: size(13),
    color: brand.textMuted,
    fontFamily: typography.regular,
  },
  segmentTextActive: {
    color: brand.text,
    fontFamily: typography.semibold,
  },
  state: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: size(32),
    gap: size(10),
  },
  stateIcon: {
    width: size(64),
    height: size(64),
    borderRadius: size(32),
    backgroundColor: `${brand.orange}14`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: size(4),
  },
  stateTitle: {
    fontSize: size(18),
    color: brand.navy,
    fontFamily: typography.semibold,
    textAlign: 'center',
  },
  stateMessage: {
    fontSize: size(14),
    color: brand.textMuted,
    textAlign: 'center',
    lineHeight: size(20),
    fontFamily: typography.regular,
  },
  stateBtn: {
    marginTop: size(8),
    backgroundColor: brand.orange,
    paddingHorizontal: size(24),
    paddingVertical: size(12),
    borderRadius: radii.md,
    minWidth: size(140),
    alignItems: 'center',
  },
  stateBtnText: {
    color: brand.white,
    fontSize: size(14),
    fontFamily: typography.semibold,
  },
});

export default memo(OrderStatsBar);
