import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { PressableScale, Txt } from "@/components/ui";
import { DAY_SHORT } from "@/lib/plan";
import type { SlotState, WeekReport } from "@/lib/plan";
import { radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Props = {
  week: WeekReport | null;
  hasPlan: boolean;
  onPress: () => void;
};

/** Ana sayfadaki "Bu hafta" şeridi: 7 gün, planlı seanslar ve durumları. */
export function WeekStrip({ week, hasPlan, onPress }: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const today = (new Date().getDay() + 6) % 7;
  const slots = week?.slots.filter((item) => item.state !== "excluded") ?? [];

  const markerStyle = (state: SlotState) => {
    switch (state) {
      case "done":
        return { backgroundColor: c.go, borderColor: c.go };
      case "missed":
        return { backgroundColor: c.red, borderColor: c.red };
      case "open":
        return { backgroundColor: "transparent", borderColor: c.yellow, borderWidth: 2 };
      default:
        return { backgroundColor: "transparent", borderColor: c.blue };
    }
  };

  const next = slots.filter((item) => item.state === "open" || item.state === "upcoming")[0];

  let footer = "Haftalık programını kur";
  let footerColor = c.blue;

  if (hasPlan && week) {
    if (week.status === "skipped") {
      footer = "Bu hafta izinli";
      footerColor = c.textMuted;
    } else if (week.status === "met") {
      footer = "Bu haftanın hedefi tamam";
      footerColor = c.go;
    } else if (week.status === "missed") {
      footer = "Bu haftanın hedefi kaçırıldı";
      footerColor = c.red;
    } else if (next) {
      footer = `Sıradaki seans: ${DAY_SHORT[next.slot.day]} ${next.slot.time}`;
      footerColor = c.text;
    } else {
      footer = "Bu hafta için seans yok";
      footerColor = c.textMuted;
    }
  }

  return (
    <PressableScale onPress={onPress} scaleTo={0.985} style={s.card}>
      <View style={s.header}>
        <Txt v="label">Bu hafta</Txt>
        <Txt v="numS" color={week && week.required > 0 ? c.text : c.textMuted}>
          {week && week.required > 0 ? `${week.done}/${week.required} seans` : "Program yok"}
        </Txt>
      </View>

      <View style={s.days}>
        {DAY_SHORT.map((label, day) => {
          const items = slots.filter((item) => item.slot.day === day);
          const isToday = day === today;

          return (
            <View key={label} style={s.day}>
              <Txt v="mono" color={isToday ? c.text : c.textMuted} style={[s.dayLabel, isToday && s.dayLabelToday]}>
                {label}
              </Txt>
              <View style={s.markers}>
                {items.length === 0 ? (
                  <View style={s.none} />
                ) : (
                  items.map((item) => <View key={item.slot.id} style={[s.marker, markerStyle(item.state)]} />)
                )}
              </View>
              <View style={[s.todayTick, isToday && { backgroundColor: c.blue }]} />
            </View>
          );
        })}
      </View>

      <Txt v="caption" color={footerColor} style={s.footer}>
        {footer}
      </Txt>
    </PressableScale>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    card: {
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.lg,
      backgroundColor: c.surface,
      padding: space.lg,
    },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    days: { flexDirection: "row", marginTop: space.md },
    day: { flex: 1, alignItems: "center" },
    dayLabel: { fontSize: 10 },
    dayLabelToday: { fontWeight: "700" },
    markers: { minHeight: 30, marginTop: space.sm, gap: 4, alignItems: "center", justifyContent: "flex-start" },
    marker: { width: 13, height: 13, borderRadius: 3, borderWidth: 1.5 },
    none: { width: 10, height: 2, marginTop: 6, borderRadius: 1, backgroundColor: c.border },
    todayTick: { width: 14, height: 2, borderRadius: 1, backgroundColor: "transparent", marginTop: 4 },
    footer: { marginTop: space.sm },
  });
