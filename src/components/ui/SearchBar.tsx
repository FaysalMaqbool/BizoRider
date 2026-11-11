import React, {memo} from 'react';
import {View, TextInput, TouchableOpacity, StyleSheet} from 'react-native';
import {Feather} from '@/components/icons';
import {brand, radii, typography, fontSize} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}

const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChangeText,
  placeholder = 'Search...',
}) => (
  <View style={styles.box}>
    <Feather name="search" size={18} color={brand.textMuted} />
    <TextInput
      style={styles.input}
      placeholder={placeholder}
      placeholderTextColor={brand.textMuted}
      value={value}
      onChangeText={onChangeText}
      returnKeyType="search"
    />
    {value.length > 0 ? (
      <TouchableOpacity onPress={() => onChangeText('')} hitSlop={8}>
        <Feather name="x" size={18} color={brand.textMuted} />
      </TouchableOpacity>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: brand.surfaceMuted,
    borderRadius: radii.pill,
    paddingHorizontal: size(16),
    height: size(48),
    gap: size(10),
  },
  input: {
    flex: 1,
    fontSize: fontSize.base,
    color: brand.text,
    fontFamily: typography.regular,
  },
});

export default memo(SearchBar);
