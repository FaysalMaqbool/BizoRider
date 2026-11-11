import React, {memo} from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import {Feather} from '@/components/icons';
import {brand, radii, typography, fontSize, shadows} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface BottomSheetOption {
  id: string;
  label: string;
  icon?: keyof typeof Feather.glyphMap;
  destructive?: boolean;
}

interface BottomSheetProps {
  visible: boolean;
  title: string;
  options: BottomSheetOption[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

const BottomSheet: React.FC<BottomSheetProps> = ({
  visible,
  title,
  options,
  selectedId,
  onSelect,
  onClose,
}) => {
  if (!visible) {
    return null;
  }

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.title}>{title}</Text>
          <ScrollView bounces={false}>
            {options.map(opt => (
              <TouchableOpacity
                key={opt.id}
                style={styles.row}
                onPress={() => {
                  onSelect(opt.id);
                  onClose();
                }}>
                {opt.icon ? (
                  <Feather
                    name={opt.icon}
                    size={20}
                    color={opt.destructive ? brand.error : brand.text}
                  />
                ) : null}
                <Text
                  style={[
                    styles.rowText,
                    opt.destructive && {color: brand.error},
                    selectedId === opt.id && styles.selected,
                  ]}>
                  {opt.label}
                </Text>
                {selectedId === opt.id ? (
                  <Feather name="check" size={18} color={brand.orange} />
                ) : null}
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.cancel} onPress={onClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15,23,42,0.45)',
  },
  sheet: {
    backgroundColor: brand.white,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: size(24),
    paddingBottom: size(32),
    maxHeight: '70%',
    ...shadows.lg,
  },
  handle: {
    width: size(48),
    height: size(5),
    borderRadius: radii.pill,
    backgroundColor: brand.border,
    alignSelf: 'center',
    marginTop: size(12),
    marginBottom: size(20),
  },
  title: {
    fontSize: fontSize.lg,
    fontFamily: typography.bold,
    color: brand.text,
    marginBottom: size(12),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(14),
    paddingVertical: size(14),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: brand.border,
  },
  rowText: {
    flex: 1,
    fontSize: fontSize.base,
    color: brand.text,
    fontFamily: typography.regular,
  },
  selected: {color: brand.orange, fontFamily: typography.semibold},
  cancel: {
    alignItems: 'center',
    paddingVertical: size(16),
    marginTop: size(8),
  },
  cancelText: {
    color: brand.textMuted,
    fontWeight: '600',
    fontSize: fontSize.base,
  },
});

export default memo(BottomSheet);
