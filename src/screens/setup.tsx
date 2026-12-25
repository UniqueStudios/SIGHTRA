import { useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { ChoiceRow } from "@/components/choice-row";
import { PageHeader } from "@/components/page-header";
import { Button, PressableScale, Rule, Txt } from "@/components/ui";
import {
  arrowGoals,
  endSizes,
  indoorDistances,
  indoorTargets,
  outdoorDistances,
  outdoorFaces,
} from "@/lib/archery";
import { fonts, radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

// ---------------------------------------------------------------------------
// İç mekan: mesafe → hedef kağıdı
// ---------------------------------------------------------------------------

type IndoorProps = {
  stage: "distance" | "target";
  topInset: number;
  onBack: () => void;
  onPickDistance: (distance: number) => void;
  onPickTarget: (name: string) => void;
};

export function IndoorSetup({ stage, topInset, onBack, onPickDistance, onPickTarget }: IndoorProps) {
  const isDistance = stage === "distance";

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <PageHeader
        title={isDistance ? "Mesafe" : "Hedef kağıdı"}
        subtitle={isDistance ? "İç mekan · atış mesafesini seç." : "Kullanacağın hedef kağıdını seç."}
        topInset={topInset}
        onBack={onBack}
        step={{ index: isDistance ? 1 : 2, total: 2 }}
        rule={false}
      />
      <Rule style={{ marginTop: 20 }} />

      {isDistance
        ? indoorDistances.map((distance, index) => (
            <ChoiceRow
              key={distance}
              lead={String(distance)}
              leadUnit="m"
              title={`${distance} metre`}
              onPress={() => onPickDistance(distance)}
              last={index === indoorDistances.length - 1}
            />
          ))
        : indoorTargets.map((target, index) => (
            <ChoiceRow
              key={target.name}
              title={target.name}
              subtitle={target.minimum === 6 ? "6–10 puan bölgeleri" : "1–10 puan bölgeleri"}
              onPress={() => onPickTarget(target.name)}
              last={index === indoorTargets.length - 1}
            />
          ))}
      <Rule />
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Dış mekan: mesafe → hedef yüzü → seri ayarları
// ---------------------------------------------------------------------------

type OutdoorProps = {
  stage: "distance" | "face" | "format";
  topInset: number;
  distance: number | null;
  faceId: string | null;
  arrowsPerEnd: number;
  goal: number | null;
  onBack: () => void;
  onPickDistance: (distance: number) => void;
  onPickFace: (id: string) => void;
  onChangeEnd: (size: number) => void;
  onChangeGoal: (goal: number | null) => void;
  onStart: () => void;
};

export function OutdoorSetup({
  stage,
  topInset,
  distance,
  faceId,
  arrowsPerEnd,
  goal,
  onBack,
  onPickDistance,
  onPickFace,
  onChangeEnd,
  onChangeGoal,
  onStart,
}: OutdoorProps) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const face = outdoorFaces.find((item) => item.id === faceId);
  const recommended = outdoorDistances.find((item) => item.value === distance)?.face;
  const index = stage === "distance" ? 1 : stage === "face" ? 2 : 3;

  const title = stage === "distance" ? "Mesafe" : stage === "face" ? "Hedef yüzü" : "Seri ayarları";
  const subtitle =
    stage === "distance"
      ? "Dış mekan · atış mesafesini seç."
      : stage === "face"
        ? `${distance} metre için hedef yüzünü seç.`
        : `${distance} m · ${face?.title ?? ""}`;

  const chip = (active: boolean, label: string, onPress: () => void) => (
    <PressableScale key={label} onPress={onPress} scaleTo={0.96} style={[s.chip, active && s.chipActive]}>
      <Txt v="numS" color={active ? c.blue : c.textMuted} style={{ fontFamily: active ? fonts.mono.bold : fonts.mono.medium }}>
        {label}
      </Txt>
    </PressableScale>
  );

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: space.xxl }}>
      <PageHeader title={title} subtitle={subtitle} topInset={topInset} onBack={onBack} step={{ index, total: 3 }} rule={false} />
      <Rule style={{ marginTop: 20 }} />

      {stage === "distance" &&
        outdoorDistances.map((item, position) => (
          <ChoiceRow
            key={item.value}
            lead={String(item.value)}
            leadUnit="m"
            title={`${item.value} metre`}
            subtitle={item.hint}
            onPress={() => onPickDistance(item.value)}
            last={position === outdoorDistances.length - 1}
          />
        ))}

      {stage === "face" &&
        outdoorFaces.map((item, position) => (
          <ChoiceRow
            key={item.id}
            title={item.title}
            subtitle={item.subtitle}
            badge={item.id === recommended ? "Önerilen" : undefined}
            onPress={() => onPickFace(item.id)}
            last={position === outdoorFaces.length - 1}
          />
        ))}

      {stage === "format" && (
        <View style={s.format}>
          <Txt v="label">Seri başına ok</Txt>
          <View style={s.chips}>{endSizes.map((size) => chip(arrowsPerEnd === size, `${size} OK`, () => onChangeEnd(size)))}</View>

          <Txt v="label" style={s.formatSpaced}>Hedef ok sayısı</Txt>
          <View style={s.chips}>
            {arrowGoals.map((item) => chip(goal === item, item === null ? "SERBEST" : `${item} OK`, () => onChangeGoal(item)))}
          </View>

          {distance === 70 && faceId === "122" && goal === 72 && (
            <Txt v="caption" style={s.note}>
              Olimpik recurve sıralama turu: 70 m, 122 cm hedef, 72 ok. En yüksek puan 720&apos;dir.
            </Txt>
          )}

          <Button label="Antrenmana başla" icon="arrow" onPress={onStart} style={s.start} />
        </View>
      )}
      {stage !== "format" && <Rule />}
    </ScrollView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    format: { paddingHorizontal: space.gutter, paddingTop: space.xl },
    formatSpaced: { marginTop: space.xl },
    chips: { flexDirection: "row", gap: space.sm, marginTop: space.md },
    chip: {
      flex: 1,
      height: 52,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    chipActive: { borderColor: c.blue, backgroundColor: c.blueSoft },
    note: { marginTop: space.xl },
    start: { marginTop: space.xl },
  });
