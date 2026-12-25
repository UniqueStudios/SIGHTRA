import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";

import { Icon } from "@/components/icons";
import { Txt } from "@/components/ui";
import { useTheme } from "@/theme/theme";

// Hedef geometrisi SIGHTRA'nın ayırt edici öğesi: dekor, ölçü göstergesi,
// yükleme ve başarı animasyonlarında hep aynı eş merkezli halka dili kullanılır.

type MarkProps = {
  size: number;
  color: string;
  rings?: number;
  strokeWidth?: number;
  /** Dört yönde nişangâh çentikleri */
  ticks?: boolean;
  dot?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function TargetMark({
  size,
  color,
  rings = 4,
  strokeWidth = 1,
  ticks = false,
  dot = false,
  style,
}: MarkProps) {
  const center = size / 2;
  const outer = center - strokeWidth;
  const tick = size * 0.09;

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={style}>
      {Array.from({ length: rings }, (_, index) => (
        <Circle
          key={index}
          cx={center}
          cy={center}
          r={(outer * (index + 1)) / rings}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
        />
      ))}
      {ticks && (
        <>
          <Line x1={center} y1={0} x2={center} y2={tick} stroke={color} strokeWidth={strokeWidth} />
          <Line x1={center} y1={size - tick} x2={center} y2={size} stroke={color} strokeWidth={strokeWidth} />
          <Line x1={0} y1={center} x2={tick} y2={center} stroke={color} strokeWidth={strokeWidth} />
          <Line x1={size - tick} y1={center} x2={size} y2={center} stroke={color} strokeWidth={strokeWidth} />
        </>
      )}
      {dot && <Circle cx={center} cy={center} r={Math.max(2, size * 0.02)} fill={color} />}
    </Svg>
  );
}

type GaugeProps = {
  value: number;
  max: number;
  size: number;
  strokeWidth?: number;
  color: string;
  track: string;
  /** Ölçek çentikleri, 0 = yok */
  marks?: number;
  children?: ReactNode;
};

/** Ölçü cihazı hissi veren halka gösterge. */
export function RingGauge({
  value,
  max,
  size,
  strokeWidth = 6,
  color,
  track,
  marks = 0,
  children,
}: GaugeProps) {
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const fraction = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const inner = radius - strokeWidth / 2 - 3;

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle cx={center} cy={center} r={radius} stroke={track} strokeWidth={strokeWidth} fill="none" />
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference * fraction} ${circumference}`}
          rotation={-90}
          origin={`${center}, ${center}`}
        />
        {Array.from({ length: marks }, (_, index) => {
          const angle = (index / marks) * 2 * Math.PI;
          const long = index % 5 === 0;
          const from = inner - (long ? 7 : 4);

          return (
            <Line
              key={index}
              x1={center + from * Math.cos(angle)}
              y1={center + from * Math.sin(angle)}
              x2={center + inner * Math.cos(angle)}
              y2={center + inner * Math.sin(angle)}
              stroke={track}
              strokeWidth={1}
            />
          );
        })}
      </Svg>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>{children}</View>
      </View>
    </View>
  );
}

/** Hedef halkalarından esinlenen sade yükleme animasyonu. */
export function TargetLoader({ size = 72 }: { size?: number }) {
  const { c } = useTheme();
  const [values] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));

  useEffect(() => {
    const loops = values.map((value, index) =>
      Animated.sequence([
        Animated.delay(index * 420),
        Animated.loop(
          Animated.timing(value, {
            toValue: 1,
            duration: 1500,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ),
      ]),
    );

    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [values]);

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      {values.map((value, index) => (
        <Animated.View
          key={index}
          style={{
            position: "absolute",
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 1.5,
            borderColor: c.blue,
            opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
            transform: [
              { scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) },
            ],
          }}
        />
      ))}
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.blue }} />
    </View>
  );
}

type BurstProps = {
  title: string;
  lines?: string[];
  onDone: () => void;
};

/** Antrenman kaydedilince: halkalar yayılır, onay işareti belirir. */
export function SuccessBurst({ title, lines = [], onDone }: BurstProps) {
  const { c } = useTheme();
  const [rings] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  const [pop] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.parallel([
      ...rings.map((value, index) =>
        Animated.sequence([
          Animated.delay(index * 140),
          Animated.timing(value, {
            toValue: 1,
            duration: 900,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ),
      Animated.spring(pop, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 260, delay: 160, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(onDone, lines.length > 0 ? 2600 : 1700);
    return () => clearTimeout(timer);
  }, [rings, pop, fade, lines.length, onDone]);

  const size = 150;

  return (
    <Pressable
      onPress={onDone}
      style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay, alignItems: "center", justifyContent: "center", zIndex: 50 }]}
    >
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        {rings.map((value, index) => (
          <Animated.View
            key={index}
            style={{
              position: "absolute",
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: 1.5,
              borderColor: index === 0 ? c.yellow : c.blue,
              opacity: value.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0] }),
              transform: [
                { scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1.25] }) },
              ],
            }}
          />
        ))}

        <Animated.View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: c.blue,
            alignItems: "center",
            justifyContent: "center",
            transform: [{ scale: pop }],
          }}
        >
          <Icon name="check" size={30} color={c.onBlue} strokeWidth={2.4} />
        </Animated.View>
      </View>

      <Animated.View style={{ opacity: fade, alignItems: "center", marginTop: 20, paddingHorizontal: 32 }}>
        <Txt v="title" color="#FFFFFF" style={{ textAlign: "center" }}>
          {title}
        </Txt>
        {lines.map((line) => (
          <Txt key={line} v="numS" color={c.yellow} style={{ marginTop: 6, textAlign: "center" }}>
            {line}
          </Txt>
        ))}
      </Animated.View>
    </Pressable>
  );
}
