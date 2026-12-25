import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Animated, Easing } from "react-native";

/** Ekran geçişi: kısa bir solma ve hafif yukarı kayma. Key değişince yeniden oynar. */
export function ScreenFade({ children }: { children: ReactNode }) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 190,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress]);

  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: progress,
        transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}
