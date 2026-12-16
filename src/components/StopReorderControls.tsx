import React, { memo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@/components/icons";
import type { MoveDirection } from "@/features/job/jobLogic";
import i18n from "@/i18n";
import { brand, fontSize, radii, typography } from "@/theme";
import { size } from "@/utils/sizeHelper";

interface Props {
  isFirst: boolean;
  isLast: boolean;
  onMove: (direction: MoveDirection) => void;
}

const CONTROLS: {
  direction: MoveDirection;
  icon: "chevrons-up" | "chevron-up" | "chevron-down" | "chevrons-down";
  label: "deliverFirst" | "moveUp" | "moveDown" | "deliverLast";
  showText: boolean;
}[] = [
  {
    direction: "first",
    icon: "chevrons-up",
    label: "deliverFirst",
    showText: true,
  },
  { direction: "up", icon: "chevron-up", label: "moveUp", showText: false },
  {
    direction: "down",
    icon: "chevron-down",
    label: "moveDown",
    showText: false,
  },
  {
    direction: "last",
    icon: "chevrons-down",
    label: "deliverLast",
    showText: true,
  },
];

/** Buttons to move one delivery stop earlier or later in the sequence. */
const StopReorderControls: React.FC<Props> = ({ isFirst, isLast, onMove }) => (
  <View style={styles.row}>
    {CONTROLS.map((control) => {
      const disabled =
        control.direction === "first" || control.direction === "up"
          ? isFirst
          : isLast;
      return (
        <TouchableOpacity
          key={control.direction}
          style={[
            styles.btn,
            control.showText ? styles.btnWide : styles.btnSquare,
            disabled && styles.btnDisabled,
          ]}
          activeOpacity={0.7}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={i18n.t(control.label)}
          accessibilityState={{ disabled }}
          hitSlop={4}
          onPress={() => onMove(control.direction)}
        >
          <Feather
            name={control.icon}
            size={size(16)}
            color={disabled ? brand.textMuted : brand.navy}
          />
          {control.showText ? (
            <Text
              style={[styles.text, disabled && styles.textDisabled]}
              numberOfLines={1}
            >
              {i18n.t(control.label)}
            </Text>
          ) : null}
        </TouchableOpacity>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: size(6) },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: size(4),
    paddingVertical: size(8),
    borderRadius: radii.md,
    backgroundColor: `${brand.navy}12`,
  },
  btnWide: { flex: 1, paddingHorizontal: size(6) },
  btnSquare: { width: size(40) },
  btnDisabled: { opacity: 0.4 },
  text: {
    fontSize: fontSize.xs,
    fontFamily: typography.semibold,
    color: brand.navy,
  },
  textDisabled: { color: brand.textMuted },
});

export default memo(StopReorderControls);
