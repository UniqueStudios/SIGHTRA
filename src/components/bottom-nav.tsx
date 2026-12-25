import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { Icon } from "@/components/icons";
import type { IconName } from "@/components/icons";
import { PressableScale, Txt } from "@/components/ui";
import { space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

export type NavId = "home" | "menu" | "stats" | "profile";

const ITEMS: { id: NavId; icon: IconName; label: string }[] = [
  { id: "home", icon: "target", label: "Ana sayfa" },
  { id: "menu", icon: "crosshair", label: "Antrenman" },
  { id: "stats", icon: "stats", label: "İstatistik" },
  { id: "profile", icon: "profile", label: "Profil" },
];

/**
 * Alt gezinme: ince üst çizgi, aktif öğede kısa bir mavi çentik (nişangâh işareti).
 * Aktif ve pasif durum yalnızca renk ve çentikle ayrışır.
 */
export function BottomNav({ active, bottomInset, onSelect }: { active: NavId; bottomInset: number; onSelect: (id: NavId) => void }) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  return (
    <View style={[s.bar, { paddingBottom: Math.max(bottomInset, space.sm) }]}>
      {ITEMS.map((item) => {
        const isActive = item.id === active;
        const color = isActive ? c.blue : c.textMuted;

        return (
          <PressableScale key={item.id} scaleTo={0.92} onPress={() => onSelect(item.id)} style={s.item}>
            <View style={[s.tick, isActive && { backgroundColor: c.blue }]} />
            <Icon name={item.icon} size={22} color={color} strokeWidth={isActive ? 2 : 1.75} />
            <Txt v="label" color={color} style={s.label}>{item.label}</Txt>
          </PressableScale>
        );
      })}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    bar: {
      flexDirection: "row",
      backgroundColor: c.bg,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.border,
    },
    item: { flex: 1, alignItems: "center", paddingBottom: 6, gap: 4 },
    tick: { width: 26, height: 2, borderRadius: 1, backgroundColor: "transparent", marginBottom: 8 },
    label: { fontSize: 9, letterSpacing: 0.4, textTransform: "none" },
  });
