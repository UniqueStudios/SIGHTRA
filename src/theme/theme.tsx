import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useColorScheme } from "react-native";

import { darkPalette, lightPalette } from "./palette";
import type { Palette } from "./palette";

export type ThemePreference = "system" | "dark" | "light";

const THEME_KEY = "sightra:theme";

type ThemeValue = {
  c: Palette;
  preference: ThemePreference;
  setPreference: (value: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeValue>({
  c: darkPalette,
  preference: "system",
  setPreference: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("system");

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((stored) => {
        if (stored === "dark" || stored === "light" || stored === "system") {
          setPreferenceState(stored);
        }
      })
      .catch(() => {});
  }, []);

  const value = useMemo<ThemeValue>(() => {
    const mode = preference === "system" ? (system ?? "dark") : preference;

    return {
      c: mode === "light" ? lightPalette : darkPalette,
      preference,
      setPreference: (next) => {
        setPreferenceState(next);
        AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
      },
    };
  }, [preference, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
