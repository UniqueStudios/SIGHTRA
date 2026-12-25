import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { useTheme } from "@/theme/theme";

const COUNT = 34;

/** `burst` her arttığında konfeti patlar: yukarı fırlar, sağa sola dağılır, aşağı süzülür. */
export function Confetti({ burst }: { burst: number }) {
  const { c } = useTheme();
  const [progress] = useState(() => Array.from({ length: COUNT }, () => new Animated.Value(0)));

  useEffect(() => {
    if (burst <= 0) return;

    progress.forEach((value) => value.setValue(0));

    Animated.parallel(
      progress.map((value, index) =>
        Animated.timing(value, {
          toValue: 1,
          duration: 1300 + (index % 5) * 110,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ),
    ).start();
  }, [burst, progress]);

  const colors = [c.blue, c.yellow, c.red, c.go, c.text, c.score.blue.fill];

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {progress.map((value, index) => {
        const direction = index % 2 === 0 ? 1 : -1;
        const spread = 50 + (index % 8) * 30;
        const lift = 150 + (index % 5) * 34;

        return (
          <Animated.View
            key={index}
            style={{
              position: "absolute",
              top: "42%",
              left: "50%",
              width: index % 3 === 0 ? 7 : 9,
              height: index % 3 === 0 ? 7 : 15,
              borderRadius: index % 3 === 0 ? 4 : 2,
              backgroundColor: colors[index % colors.length],
              opacity: value.interpolate({ inputRange: [0, 0.08, 0.8, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: value.interpolate({ inputRange: [0, 1], outputRange: [0, direction * spread] }) },
                { translateY: value.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, -lift, 110] }) },
                { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${direction * (360 + (index % 4) * 120)}deg`] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}
