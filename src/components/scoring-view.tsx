import { useMemo, useRef } from "react";
import type { ComponentRef } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { SeriesList } from "@/components/series-list";
import { TimerStrip } from "@/components/timer-panel";
import { Button, IconButton, PressableScale, Rule, Txt } from "@/components/ui";
import { average, chunk, sum } from "@/lib/archery";
import type { ScoreOption, Shot } from "@/lib/archery";
import type { TimerConfig } from "@/lib/timer";
import { fonts, radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

// Düzen üç sabit parçadan oluşur: üstte ölçüm paneli, ortada kayan seri listesi,
// altta puan tuşları. Tuşlar listenin dışında olduğu için puan girildikçe
// yerlerinden oynamaz.

type Props = {
  heading: string;
  info: string;
  options: ScoreOption[];
  shots: Shot[];
  arrowsPerEnd: number;
  groupSize: number;
  goal: number | null;
  selectedIndex: number | null;
  topInset: number;
  bottomInset: number;
  saveLabel?: string;
  onSelect: (index: number | null) => void;
  onAdd: (option: ScoreOption) => void;
  onUndo: () => void;
  onSave: () => void;
  onBack: () => void;
  /** Verilirse, ok seçiliyken dijital hakem düğmesi etkinleşir */
  onReferee?: () => void;
  /** Verilirse üstte süre şeridi düğmesi görünür (düzenleme ekranında verilmez) */
  timer?: {
    config: TimerConfig;
    onChange: (config: TimerConfig) => void;
    suggestedPresetId?: string;
  };
};

export function ScoringView({
  heading,
  info,
  options,
  shots,
  arrowsPerEnd,
  groupSize,
  goal,
  selectedIndex,
  topInset,
  bottomInset,
  saveLabel = "Kaydet",
  onSelect,
  onAdd,
  onUndo,
  onSave,
  onBack,
  onReferee,
  timer,
}: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const total = sum(shots.map((shot) => shot.value));
  const xCount = shots.filter((shot) => shot.x).length;
  const goalReached = goal !== null && shots.length >= goal;
  const hasSelection = selectedIndex !== null;
  const locked = goalReached && !hasSelection;

  // Yedi veya daha az tuş tek sırada, fazlası iki eşit sırada.
  const keysPerRow = options.length <= 7 ? options.length : Math.ceil(options.length / 2);
  const keyRows = chunk(options, keysPerRow);
  const keyHeight = keyRows.length === 1 ? 64 : 54;

  return (
    <View style={s.screen}>
      <View style={[s.top, { paddingTop: topInset + space.sm }]}>
        <View style={s.topRow}>
          <IconButton icon="back" onPress={onBack} />

          <Txt v="label" style={s.heading}>
            {heading}
          </Txt>

          {timer ? (
            <IconButton
              icon="timer"
              bordered
              color={timer.config.inTraining ? c.blue : c.textMuted}
              onPress={() => timer.onChange({ ...timer.config, inTraining: !timer.config.inTraining })}
            />
          ) : (
            <View style={s.iconSpacer} />
          )}
        </View>

        <Txt v="mono" numberOfLines={1} style={[s.info, hasSelection && { color: c.yellow }]}>
          {hasSelection ? "OK SEÇİLİ · YENİ PUANA DOKUN" : info}
        </Txt>

        <View style={s.meter}>
          <View style={s.meterMain}>
            <Txt v="label">Toplam</Txt>
            <Txt v="numXL" style={s.meterTotal}>
              {total}
            </Txt>
          </View>

          <Rule vertical />

          <View style={s.meterSide}>
            <View style={s.meterCell}>
              <Txt v="label">Ort.</Txt>
              <Txt v="numM">{average(total, shots.length)}</Txt>
            </View>
            <Rule />
            <View style={s.meterCell}>
              <Txt v="label">Ok</Txt>
              <Txt v="numM" color={goalReached ? c.go : undefined}>
                {shots.length}
                {goal !== null ? `/${goal}` : ""}
              </Txt>
            </View>
            <Rule />
            <View style={s.meterCell}>
              <Txt v="label">X</Txt>
              <Txt v="numM" color={c.yellow}>
                {xCount}
              </Txt>
            </View>
          </View>
        </View>

        {goal !== null && (
          <View style={s.progressTrack}>
            <View
              style={[
                s.progressFill,
                { width: `${Math.min(100, (shots.length / goal) * 100)}%`, backgroundColor: goalReached ? c.go : c.blue },
              ]}
            />
          </View>
        )}

        {timer && timer.config.inTraining && (
          <TimerStrip config={timer.config} onChange={timer.onChange} suggestedPresetId={timer.suggestedPresetId} />
        )}
      </View>

      <ScrollView
        ref={scrollRef}
        style={s.list}
        contentContainerStyle={s.listContent}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {shots.length === 0 && (
          <View style={s.empty}>
            <Txt v="heading">Henüz puan girilmedi</Txt>
            <Txt v="caption" style={s.emptyText}>
              İlk okun için aşağıdaki tuşlardan birine dokun. Yanlış girdiğin bir okun üzerine dokunup doğru puanı
              seçerek düzeltebilirsin.
            </Txt>
          </View>
        )}

        <SeriesList
          shots={shots}
          arrowsPerEnd={arrowsPerEnd}
          groupSize={groupSize}
          selectedIndex={selectedIndex}
          onSelect={onSelect}
          live
        />

        {goalReached && (
          <Txt v="label" color={c.go} style={s.goalDone}>
            Hedef ok sayısına ulaştın · antrenmanı kaydet
          </Txt>
        )}
      </ScrollView>

      <View style={[s.keypad, { paddingBottom: bottomInset + space.md }]}>
        {keyRows.map((row, rowIndex) => (
          <View key={rowIndex} style={s.keyRow}>
            {row.map((option) => {
              const tone = c.score[option.tone];

              return (
                <PressableScale
                  key={option.x ? "x" : option.value}
                  disabled={locked}
                  scaleTo={0.93}
                  onPress={() => onAdd(option)}
                  style={[s.key, { height: keyHeight, backgroundColor: tone.fill, borderColor: tone.edge }]}
                >
                  {option.x && <View style={[s.keyRing, { borderColor: tone.text }]} />}
                  <Txt v="numM" color={tone.text} style={s.keyText}>
                    {option.label ?? option.value}
                  </Txt>
                </PressableScale>
              );
            })}

            {Array.from({ length: keysPerRow - row.length }, (_, index) => (
              <View key={`spacer-${index}`} style={s.keySpacer} />
            ))}
          </View>
        ))}

        <View style={s.actions}>
          {onReferee && <IconButton icon="crosshair" bordered color={c.blue} disabled={!hasSelection} onPress={onReferee} />}
          <Button
            label={hasSelection ? "Seçiliyi sil" : "Geri al"}
            icon={hasSelection ? "trash" : "undo"}
            variant={hasSelection ? "danger" : "outline"}
            compact
            disabled={shots.length === 0}
            onPress={onUndo}
            style={s.actionUndo}
          />
          <Button label={saveLabel} icon="check" compact disabled={shots.length === 0} onPress={onSave} style={s.actionSave} />
        </View>
      </View>
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1 },
    top: { paddingHorizontal: space.gutter, paddingBottom: space.md },
    topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    iconSpacer: { width: 44 },
    heading: { color: c.text },
    info: { textAlign: "center", marginTop: 2, marginBottom: space.md },
    meter: {
      flexDirection: "row",
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.lg,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
    meterMain: { flex: 1.25, paddingHorizontal: space.lg, paddingVertical: space.md, justifyContent: "center" },
    meterTotal: { fontSize: 50, lineHeight: 54 },
    meterSide: { flex: 1 },
    meterCell: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: space.md,
    },
    progressTrack: { height: 3, borderRadius: 2, backgroundColor: c.surface2, marginTop: space.sm, overflow: "hidden" },
    progressFill: { height: 3, borderRadius: 2 },
    list: { flex: 1 },
    listContent: { paddingHorizontal: space.gutter + 8, paddingTop: space.lg, paddingBottom: space.xl },
    empty: {
      borderWidth: 1,
      borderColor: c.border,
      borderStyle: "dashed",
      borderRadius: radius.lg,
      padding: space.xl,
      marginBottom: space.lg,
    },
    emptyText: { marginTop: space.sm },
    goalDone: { textAlign: "center", marginTop: space.sm },
    keypad: {
      paddingHorizontal: space.gutter,
      paddingTop: space.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.border,
      backgroundColor: c.surface,
      gap: space.sm,
    },
    keyRow: { flexDirection: "row", gap: space.sm },
    key: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
      borderWidth: 1,
    },
    keyText: { fontFamily: fonts.mono.bold, fontSize: 22, lineHeight: 26 },
    keyRing: {
      position: "absolute",
      top: 9,
      bottom: 9,
      left: 9,
      right: 9,
      borderRadius: 99,
      borderWidth: 1.5,
      opacity: 0.45,
    },
    keySpacer: { flex: 1 },
    actions: { flexDirection: "row", gap: space.sm, marginTop: 2 },
    actionUndo: { flex: 1 },
    actionSave: { flex: 1.6 },
  });
