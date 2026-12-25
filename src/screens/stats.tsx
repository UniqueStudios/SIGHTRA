import { useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { BarChart, DistributionBar, TrendChart } from "@/components/charts";
import { PageHeader } from "@/components/page-header";
import { RecordRow } from "@/components/record-row";
import { RingGauge } from "@/components/target-art";
import { PressableScale, Rule, SectionLabel, Txt } from "@/components/ui";
import { RECORD_LABELS, formatDate, recordLabel } from "@/lib/archery";
import type { PersonalRecords, Summary } from "@/lib/archery";
import type { WeeklyStreaks } from "@/lib/plan";
import type { TrainingRecord } from "@/lib/storage";
import type { ScoreTone } from "@/theme/palette";
import { radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Props = {
  topInset: number;
  stats: Summary;
  pr: PersonalRecords;
  planStats: WeeklyStreaks;
  onPlan: () => void;
  averages: { label: string; value: number }[];
  weekly: { label: string; value: number }[];
  distribution: { tone: ScoreTone; count: number }[];
  records: TrainingRecord[];
  onOpenRecord: (record: TrainingRecord) => void;
};

export function StatsScreen({ topInset, stats, pr, planStats, onPlan, averages, weekly, distribution, records, onOpenRecord }: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const best = pr.bestAverage?.value ?? 0;
  const weeklyMax = Math.max(...weekly.map((item) => item.value), 1);
  const hasWeekly = weekly.some((item) => item.value > 0);
  const hasShots = distribution.some((item) => item.count > 0);

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
      <PageHeader title="Performans" subtitle="Kayıtların bu cihazda saklanır." topInset={topInset} rule={false} />

      <View style={s.hero}>
        <RingGauge value={best} max={10} size={156} strokeWidth={7} color={c.blue} track={c.border} marks={40}>
          <Txt v="label">En iyi ort.</Txt>
          <Txt v="numL" style={s.gaugeValue}>{pr.bestAverage ? best.toFixed(2) : "–"}</Txt>
          <Txt v="mono" style={{ fontSize: 10 }}>/ 10</Txt>
        </RingGauge>

        <View style={s.heroSide}>
          <View style={s.heroCell}>
            <Txt v="label">Antrenman</Txt>
            <Txt v="numM">{stats.trainingCount}</Txt>
          </View>
          <Rule />
          <View style={s.heroCell}>
            <Txt v="label">Toplam ok</Txt>
            <Txt v="numM">{stats.totalArrows}</Txt>
          </View>
          <Rule />
          <View style={s.heroCell}>
            <Txt v="label">X · 10</Txt>
            <Txt v="numM" color={c.yellow}>{stats.totalX} · {stats.totalTens}</Txt>
          </View>
        </View>
      </View>

      <View style={s.mix}>
        <View style={s.mixCell}><Txt v="numM">{stats.indoorCount}</Txt><Txt v="label">İç mekan</Txt></View>
        <Rule vertical />
        <View style={s.mixCell}><Txt v="numM">{stats.outdoorCount}</Txt><Txt v="label">Dış mekan</Txt></View>
        <Rule vertical />
        <View style={s.mixCell}><Txt v="numM">{stats.technicalCount}</Txt><Txt v="label">Teknik</Txt></View>
      </View>

      <SectionLabel title="Gelişim" />

      <View style={s.panel}>
        <Txt v="label" style={s.panelTitle}>Ok başına ortalama · son 12 antrenman</Txt>
        {averages.length === 0 ? (
          <Txt v="caption">Puan girdiğin antrenmanlar burada çizgi grafik olarak görünür.</Txt>
        ) : (
          <TrendChart data={averages} />
        )}
      </View>

      <View style={s.panel}>
        <Txt v="label" style={s.panelTitle}>Haftalık atış · son 8 hafta</Txt>
        {hasWeekly ? <BarChart data={weekly} max={weeklyMax} /> : <Txt v="caption">Haftalık atış sayın burada görünür.</Txt>}
      </View>

      <View style={s.panel}>
        <Txt v="label" style={s.panelTitle}>Puan dağılımı · hedef bölgeleri</Txt>
        {hasShots ? <DistributionBar data={distribution} /> : <Txt v="caption">Puanlı antrenmanların dağılımı burada görünür.</Txt>}
      </View>

      <SectionLabel title="Kişisel rekorlar" />
      <Rule />

      {RECORD_LABELS.map(({ key, text, decimals }) => {
        const entry = pr[key];

        return (
          <View key={key}>
            <View style={s.prRow}>
              <View style={{ flex: 1 }}>
                <Txt v="heading" style={{ fontSize: 14 }}>{text}</Txt>
                <Txt v="caption">
                  {entry ? `${recordLabel(entry.record)} · ${formatDate(entry.record.createdAt)}` : "Henüz yok"}
                </Txt>
              </View>
              <Txt v="numM" color={entry ? c.blue : c.textMuted}>{entry ? entry.value.toFixed(decimals) : "–"}</Txt>
            </View>
            <Rule />
          </View>
        );
      })}

      <PressableScale scaleTo={0.985} onPress={onPlan} style={s.prRow}>
        <View style={{ flex: 1 }}>
          <Txt v="heading" style={{ fontSize: 14 }}>Haftalık program serisi</Txt>
          <Txt v="caption">
            {planStats.totalWeeks === 0
              ? "Program kurmak için dokun"
              : `En uzun ${planStats.longest} hafta · ${planStats.totalMet}/${planStats.totalWeeks} hafta tamamlandı`}
          </Txt>
        </View>
        <Txt v="numM" color={c.blue}>{planStats.current}</Txt>
      </PressableScale>
      <Rule />

      <SectionLabel title="Tüm kayıtlar" />
      {records.length === 0 ? (
        <View style={s.empty}>
          <Txt v="caption">Kaydettiğin antrenmanlar burada listelenir.</Txt>
        </View>
      ) : (
        <>
          <Rule />
          {records.map((record, index) => (
            <RecordRow key={record.id} record={record} onPress={onOpenRecord} last={index === records.length - 1} />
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
    hero: { flexDirection: "row", alignItems: "center", gap: space.lg, paddingHorizontal: space.gutter, paddingVertical: space.xl },
    gaugeValue: { fontSize: 30, lineHeight: 34, marginVertical: 2 },
    heroSide: { flex: 1 },
    heroCell: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: space.md },
    mix: {
      flexDirection: "row",
      marginHorizontal: space.gutter,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.lg,
      backgroundColor: c.surface,
    },
    mixCell: { flex: 1, alignItems: "center", paddingVertical: space.md, gap: 2 },
    panel: {
      marginHorizontal: space.gutter,
      marginBottom: space.md,
      padding: space.lg,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.lg,
      backgroundColor: c.surface,
    },
    panelTitle: { marginBottom: space.lg },
    prRow: { flexDirection: "row", alignItems: "center", paddingVertical: space.md + 2, paddingHorizontal: space.gutter },
    empty: {
      marginHorizontal: space.gutter,
      padding: space.xl,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.border,
      borderRadius: radius.lg,
    },
  });
