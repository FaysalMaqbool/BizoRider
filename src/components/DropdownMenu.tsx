import React, {memo, useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Pressable,
  StyleSheet,
  StyleProp,
  ViewStyle,
} from 'react-native';
import {Feather} from '@/components/icons';
import {brand} from '@/theme';
import {size} from '@/utils/sizeHelper';

export interface DropdownOption {
  id: string;
  title: string;
}

interface DropdownMenuProps {
  value: string;
  options: DropdownOption[];
  onSelect: (id: string) => void;
  textColor?: string;
  iconColor?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

const DropdownMenu: React.FC<DropdownMenuProps> = ({
  value,
  options,
  onSelect,
  textColor = brand.navy,
  iconColor = brand.orange,
  containerStyle,
}) => {
  const [visible, setVisible] = useState(false);

  const handleSelect = (id: string) => {
    setVisible(false);
    onSelect(id);
  };

  return (
    <>
      <TouchableOpacity
        style={[styles.trigger, containerStyle]}
        onPress={() => setVisible(true)}
        activeOpacity={0.7}>
        <Text style={[styles.value, {color: textColor}]} numberOfLines={1}>
          {value}
        </Text>
        <Feather name="chevron-down" size={size(18)} color={iconColor} />
      </TouchableOpacity>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}>
        <Pressable style={styles.overlay} onPress={() => setVisible(false)}>
          <View style={styles.options}>
            {options.map(option => (
              <TouchableOpacity
                key={option.id}
                style={styles.option}
                onPress={() => handleSelect(option.id)}>
                <Text style={styles.optionText}>{option.title}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: size(8),
    backgroundColor: brand.surfaceMuted,
    paddingHorizontal: size(12),
    paddingVertical: size(8),
    borderRadius: size(12),
    borderWidth: 1,
    borderColor: brand.border,
  },
  value: {
    fontSize: size(13),
    fontWeight: '600',
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 21, 38, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: size(24),
  },
  options: {
    backgroundColor: brand.white,
    borderRadius: size(16),
    minWidth: size(200),
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: brand.border,
  },
  option: {
    paddingHorizontal: size(20),
    paddingVertical: size(14),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: brand.border,
  },
  optionText: {
    color: brand.navy,
    fontSize: size(15),
    fontWeight: '500',
  },
});

export default memo(DropdownMenu);
