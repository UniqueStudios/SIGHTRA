import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import type { StyleProp, TextProps, TextStyle, ViewStyle } from "react-native";

import { Icon } from "@/components/icons";
import type { IconName } from "@/components/icons";
import { fonts, radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

// ---------------------------------------------------------------------------
// Tipografi
// ---------------------------------------------------------------------------

export type TxtVariant =
  | "display"
  | "numXL"
  | "numL"
  | "numM"
  | "numS"
  | "title"
  | "heading"
  | "body"
  | "caption"
  | "label"
  | "mono";

const mono = { fontVariant: ["tabular-nums"] as TextStyle["fontVariant"] };

const variants = (c: Palette): Record<TxtVariant, TextStyle> => ({
  display: { fontFamily: fonts.ui.extra, fontSize: 34, lineHeight: 38, letterSpacing: -0.6, color: c.text },
  numXL: { fontFamily: fonts.mono.semibold, fontSize: 56, lineHeight: 60, letterSpacing: -1.5, color: c.text, ...mono },
  numL: { fontFamily: fonts.mono.semibold, fontSize: 36, lineHeight: 40, letterSpacing: -1, color: c.text, ...mono },
  numM: { fontFamily: fonts.mono.medium, fontSize: 22, lineHeight: 26, color: c.text, ...mono },
  numS: { fontFamily: fonts.mono.medium, fontSize: 14, lineHeight: 18, color: c.text, ...mono },
  title: { fontFamily: fonts.ui.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3, color: c.text },
  heading: { fontFamily: fonts.ui.bold, fontSize: 16, lineHeight: 22, color: c.text },
  body: { fontFamily: fonts.tech.regular, fontSize: 14, lineHeight: 21, color: c.text },
  caption: { fontFamily: fonts.tech.regular, fontSize: 12, lineHeight: 17, color: c.textMuted },
  label: {
    fontFamily: fonts.tech.medium,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: c.textMuted,
  },
  mono: { fontFamily: fonts.mono.regular, fontSize: 12, lineHeight: 16, color: c.textMuted, ...mono },
});

type TxtProps = TextProps & {
  v?: TxtVariant;
  color?: string;
  children?: ReactNode;
};

export function Txt({ v = "body", color, style, children, ...rest }: TxtProps) {
  const { c } = useTheme();
  const base = useMemo(() => variants(c)[v], [c, v]);

  return (
    <Text {...rest} style={[base, color ? { color } : null, style]}>
      {children}
    </Text>
  );
}

// ---------------------------------------------------------------------------
// Çizgiler ve bölüm başlıkları
// ---------------------------------------------------------------------------

export function Rule({ vertical = false, style }: { vertical?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();

  return (
    <View
      style={[
        vertical
          ? { width: StyleSheet.hairlineWidth, alignSelf: "stretch" }
          : { height: StyleSheet.hairlineWidth, alignSelf: "stretch" },
        { backgroundColor: c.border },
        style,
      ]}
    />
  );
}

export function SectionLabel({
  title,
  right,
  onRightPress,
}: {
  title: string;
  right?: string;
  onRightPress?: () => void;
}) {
  const { c } = useTheme();

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.gutter, marginTop: space.xl, marginBottom: space.md }}>
      <Txt v="label">{title}</Txt>
      <Rule style={{ flex: 1 }} />
      {!!right && (
        <Pressable onPress={onRightPress} disabled={!onRightPress} hitSlop={10}>
          <Txt v="label" color={onRightPress ? c.blue : c.textMuted}>
            {right}
          </Txt>
        </Pressable>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Basma geri bildirimi
// ---------------------------------------------------------------------------

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressableScaleProps = {
  onPress?: () => void;
  disabled?: boolean;
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
  hitSlop?: number;
  children?: ReactNode;
};

/** Basınca hafifçe küçülür. Yerleşimi değiştirmez (sadece transform). */
export function PressableScale({ onPress, disabled, scaleTo = 0.96, style, hitSlop, children }: PressableScaleProps) {
  const [scale] = useState(() => new Animated.Value(1));
  const [opacity] = useState(() => new Animated.Value(1));

  const animate = (pressed: boolean) =>
    Animated.parallel([
      Animated.spring(scale, { toValue: pressed ? scaleTo : 1, speed: 60, bounciness: 0, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: pressed ? 0.85 : 1, duration: 70, useNativeDriver: true }),
    ]).start();

  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={hitSlop}
      onPressIn={() => animate(true)}
      onPressOut={() => animate(false)}
      style={[style, { transform: [{ scale }], opacity: disabled ? 0.4 : opacity }]}
    >
      {children}
    </AnimatedPressable>
  );
}

// ---------------------------------------------------------------------------
// Düğmeler
// ---------------------------------------------------------------------------

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "outline" | "ghost" | "danger";
  icon?: IconName;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = "primary", icon, disabled, compact, style }: ButtonProps) {
  const { c } = useTheme();

  const look = {
    primary: { bg: c.blue, border: c.blue, fg: c.onBlue },
    outline: { bg: "transparent", border: c.border, fg: c.text },
    ghost: { bg: "transparent", border: "transparent", fg: c.blue },
    danger: { bg: "transparent", border: c.red, fg: c.red },
  }[variant];

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      style={[
        {
          height: compact ? 44 : 52,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: look.border,
          backgroundColor: look.bg,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: space.sm,
          paddingHorizontal: space.lg,
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={18} color={look.fg} />}
      <Text
        style={{
          fontFamily: fonts.ui.bold,
          fontSize: 13,
          letterSpacing: 0.8,
          textTransform: "uppercase",
          color: look.fg,
        }}
      >
        {label}
      </Text>
    </PressableScale>
  );
}

export function IconButton({
  icon,
  onPress,
  color,
  disabled,
  bordered,
  label,
}: {
  icon: IconName;
  onPress: () => void;
  color?: string;
  disabled?: boolean;
  bordered?: boolean;
  label?: string;
}) {
  const { c } = useTheme();

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      scaleTo={0.9}
      style={{
        minWidth: 44,
        height: 44,
        borderRadius: radius.md,
        borderWidth: bordered ? 1 : 0,
        borderColor: c.border,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: space.xs,
        paddingHorizontal: label ? space.md : 0,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Icon name={icon} size={22} color={color ?? c.text} />
      {!!label && <Txt v="label" color={color ?? c.text}>{label}</Txt>}
    </PressableScale>
  );
}

// ---------------------------------------------------------------------------
// Segmentli seçici
// ---------------------------------------------------------------------------

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { c } = useTheme();

  return (
    <View style={{ flexDirection: "row", borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: 3, backgroundColor: c.surface }}>
      {options.map((option) => {
        const active = option.value === value;

        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1,
              height: 38,
              borderRadius: radius.sm + 1,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: active ? c.blueSoft : "transparent",
            }}
          >
            <Text style={{ fontFamily: active ? fonts.ui.bold : fonts.ui.medium, fontSize: 13, color: active ? c.blue : c.textMuted }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Artı / eksi sayı seçici
// ---------------------------------------------------------------------------

export function Stepper({
  label,
  hint,
  value,
  min,
  max,
  step = 1,
  display,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display?: (value: number) => string;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const { c } = useTheme();
  const apply = (next: number) => onChange(Math.min(max, Math.max(min, next)));

  const button = {
    width: 38,
    height: 38,
    borderRadius: radius.md - 2,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };

  const sign = { color: c.blue, fontFamily: fonts.mono.medium, fontSize: 20, lineHeight: 22 };

  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: space.md, opacity: disabled ? 0.4 : 1 }} pointerEvents={disabled ? "none" : "auto"}>
      <View style={{ flex: 1, paddingRight: space.md }}>
        <Txt v="heading" style={{ fontSize: 14 }}>{label}</Txt>
        {!!hint && <Txt v="caption" style={{ marginTop: 2 }}>{hint}</Txt>}
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <PressableScale style={button} scaleTo={0.9} onPress={() => apply(value - step)}>
          <Text style={sign}>−</Text>
        </PressableScale>
        <Txt v="numM" style={{ minWidth: 64, textAlign: "center" }}>
          {display ? display(value) : String(value)}
        </Txt>
        <PressableScale style={button} scaleTo={0.9} onPress={() => apply(value + step)}>
          <Text style={sign}>+</Text>
        </PressableScale>
      </View>
    </View>
  );
}
