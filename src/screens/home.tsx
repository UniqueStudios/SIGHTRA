import { useMemo } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/icons";
import { RecordRow } from "@/components/record-row";
import { TargetMark } from "@/components/target-art";
import { WeekStrip } from "@/components/week-strip";
import { PressableScale, Rule, SectionLabel, Txt } from "@/components/ui";
import type { Summary } from "@/lib/archery";
import type { WeeklyStreaks } from "@/lib/plan";
import type { TrainingRecord } from "@/lib/storage";
import { fonts, radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Props = {
  topInset: number;
  name: string;
  stats: Summary;
  planStats: WeeklyStreaks;
  hasPlan: boolean;
  onPlan: () => void;
  records: TrainingRecord[];
  onNewTraining: () => void;
  onTimer: () => void;
  onStats: () => void;
  onProfile: () => void;
  onOpenRecord: (record: TrainingRecord) => void;
};

export function HomeScreen({
  topInset,
  name,
  stats,
  planStats,
  hasPlan,
  onPlan,
  records,
  onNewTraining,
  onTimer,
  onStats,
  onProfile,
  onOpenRecord,
}: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const recent = records.slice(0, 5);

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
      <View>
        <View style={s.art} pointerEvents="none">
          <TargetMark size={360} rings={6} color={c.ring} strokeWidth={1} ticks dot />
        </View>

        <View style={[s.header, { paddingTop: topInset + space.md }]}>
          <View style={s.brand}>
            <Image source={require("@/assets/images/logo.png")} style={s.logo} />
            <Txt v="heading" style={s.wordmark}>SIGHTRA</Txt>
          </View>

          <PressableScale onPress={onProfile} scaleTo={0.92} style={s.monogram}>
            <Txt v="numM" color={c.blue}>{name.charAt(0).toUpperCase()}</Txt>
          </PressableScale>
        </View>

        <View style={s.welcome}>
          <Txt v="label">Hoş geldin</Txt>
          <Txt v="display" numberOfLines={1} style={s.name}>{name}</Txt>
        </View>

        <View style={s.total}>
          <Txt v="label">Toplam atış</Txt>
          <Txt v="numXL" style={s.totalValue}>{stats.totalArrows}</Txt>
        </View>

        <View style={s.strip}>
          <View style={s.stripCell}>
            <Txt v="label">Antrenman</Txt>
            <Txt v="numM">{stats.trainingCount}</Txt>
          </View>
          <Rule vertical />
          <View style={s.stripCell}>
            <Txt v="label">En iyi ort.</Txt>
            <Txt v="numM">{stats.bestAverage}</Txt>
          </View>
          <Rule vertical />
          <View style={s.stripCell}>
            <Txt v="label">Hafta serisi</Txt>
            <Txt v="numM" color={planStats.current > 0 ? c.yellow : c.text}>{planStats.current}</Txt>
          </View>
        </View>
        <Rule />
      </View>

      <View style={s.week}>
        <WeekStrip week={planStats.thisWeek} hasPlan={hasPlan} onPress={onPlan} />
      </View>

      <View style={s.actions}>
        <PressableScale onPress={onNewTraining} scaleTo={0.98} style={s.primary}>
          <View style={s.primaryArt} pointerEvents="none">
            <TargetMark size={170} rings={4} color={c.onBlue} strokeWidth={1.2} dot />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.primaryTitle}>Yeni antrenman</Text>
            <Text style={s.primarySub}>İç mekan · dış mekan · teknik</Text>
          </View>
          <Icon name="arrow" size={26} color={c.onBlue} strokeWidth={2} />
        </PressableScale>

        <View style={s.secondaryRow}>
          <PressableScale onPress={onTimer} scaleTo={0.97} style={s.secondary}>
            <Icon name="timer" size={22} color={c.blue} />
            <View>
              <Txt v="heading" style={s.secondaryTitle}>Süre sayacı</Txt>
              <Txt v="caption">Kornalı atış süresi</Txt>
            </View>
          </PressableScale>

          <PressableScale onPress={onStats} scaleTo={0.97} style={s.secondary}>
            <Icon name="stats" size={22} color={c.blue} />
            <View>
              <Txt v="heading" style={s.secondaryTitle}>İstatistik</Txt>
              <Txt v="caption">Gelişim ve rekorlar</Txt>
            </View>
          </PressableScale>
        </View>
      </View>

      <SectionLabel title="Son antrenmanlar" right={records.length > 5 ? "Tümü" : undefined} onRightPress={onStats} />

      {recent.length === 0 ? (
        <View style={s.empty}>
          <Txt v="heading">Henüz kayıt yok</Txt>
          <Txt v="caption" style={{ marginTop: 4 }}>
            İlk antrenmanını kaydettiğinde burada görünür.
          </Txt>
        </View>
      ) : (
        <>
          <Rule />
          {recent.map((record, index) => (
            <RecordRow key={record.id} record={record} onPress={onOpenRecord} last={index === recent.length - 1} />
          ))}
          <Rule />
        </>
      )}
    </ScrollView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    content: { paddingBottom: space.xxl },
    art: { position: "absolute", top: 20, right: -130 },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.gutter },
    brand: { flexDirection: "row", alignItems: "center", gap: space.sm },
    logo: { width: 30, height: 30, borderRadius: 7 },
    wordmark: { fontFamily: fonts.ui.extra, letterSpacing: 1.2, fontSize: 15 },
    monogram: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: c.blue,
      alignItems: "center",
      justifyContent: "center",
    },
    welcome: { paddingHorizontal: space.gutter, marginTop: space.xxl + 8 },
    name: { marginTop: 4 },
    total: { paddingHorizontal: space.gutter, marginTop: space.xl + 4 },
    totalValue: { fontSize: 72, lineHeight: 76, marginTop: 2 },
    strip: { flexDirection: "row", marginTop: space.xl, paddingHorizontal: space.gutter },
    stripCell: { flex: 1, paddingVertical: space.md, paddingRight: space.md, paddingLeft: space.md, gap: 4 },
    week: { paddingHorizontal: space.gutter, marginTop: space.xl },
    actions: { paddingHorizontal: space.gutter, marginTop: space.md, gap: space.md },
    primary: {
      height: 104,
      borderRadius: radius.lg,
      backgroundColor: c.blue,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: space.xl,
      overflow: "hidden",
    },
    primaryArt: { position: "absolute", right: -40, top: -34, opacity: 0.28 },
    primaryTitle: { fontFamily: fonts.ui.extra, fontSize: 22, lineHeight: 28, color: c.onBlue, letterSpacing: -0.3 },
    primarySub: { fontFamily: fonts.tech.regular, fontSize: 12, color: c.onBlue, opacity: 0.75, marginTop: 2 },
    secondaryRow: { flexDirection: "row", gap: space.md },
    secondary: {
      flex: 1,
      height: 92,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      padding: space.md + 2,
      justifyContent: "space-between",
    },
    secondaryTitle: { fontSize: 14, lineHeight: 18 },
    empty: {
      marginHorizontal: space.gutter,
      padding: space.xl,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.border,
      borderRadius: radius.lg,
    },
  });
