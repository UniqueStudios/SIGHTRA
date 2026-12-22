import { useRef } from "react";
import type { ComponentRef } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { SeriesList } from "@/components/series-list";
import { TimerStrip } from "@/components/timer-panel";
import { average, chunk, sum } from "@/lib/archery";
import type { ScoreOption, Shot } from "@/lib/archery";
import type { TimerConfig } from "@/lib/timer";

// Düzen üç sabit parçadan oluşur: üstte özet, ortada kayan seri listesi,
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
  saveLabel = "ANTRENMANI KAYDET",
  onSelect,
  onAdd,
  onUndo,
  onSave,
  onBack,
  timer,
}: Props) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const values = shots.map((shot) => shot.value);
  const total = sum(values);
  const xCount = shots.filter((shot) => shot.x).length;
  const goalReached = goal !== null && shots.length >= goal;
  const hasSelection = selectedIndex !== null;

  // Yedi veya daha az tuş tek sırada, fazlası iki eşit sırada.
  const keysPerRow =
    options.length <= 7 ? options.length : Math.ceil(options.length / 2);
  const keyRows = chunk(options, keysPerRow);
  const keyHeight = keyRows.length === 1 ? 64 : 54;

  return (
    <View style={styles.screen}>
      <View style={[styles.top, { paddingTop: topInset + 8 }]}>
        <View style={styles.topRow}>
          <TouchableOpacity onPress={onBack} style={styles.back}>
            <Text style={styles.backText}>← Geri</Text>
          </TouchableOpacity>

          <Text style={styles.heading}>{heading}</Text>

          {timer ? (
            <TouchableOpacity
              style={styles.timerToggle}
              onPress={() =>
                timer.onChange({
                  ...timer.config,
                  inTraining: !timer.config.inTraining,
                })
              }
            >
              <Text
                style={[
                  styles.timerToggleText,
                  timer.config.inTraining && styles.timerToggleActive,
                ]}
              >
                ⏱ SÜRE
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.backSpacer} />
          )}
        </View>

        <Text
          style={[styles.info, hasSelection && styles.infoSelected]}
          numberOfLines={1}
        >
          {hasSelection ? "OK SEÇİLİ · YENİ PUANA DOKUN" : info}
        </Text>

        <View style={styles.summary}>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>TOPLAM</Text>
            <Text style={styles.summaryValue}>{total}</Text>
          </View>

          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>ORT.</Text>
            <Text style={styles.summaryValue}>
              {average(total, shots.length)}
            </Text>
          </View>

          <View style={[styles.summaryBox, goalReached && styles.summaryDone]}>
            <Text style={styles.summaryLabel}>OK</Text>
            <Text style={styles.summaryValue}>
              {shots.length}
              {goal !== null ? `/${goal}` : ""}
            </Text>
          </View>

          <View style={styles.summaryBoxSmall}>
            <Text style={styles.summaryLabel}>X</Text>
            <Text style={[styles.summaryValue, styles.xValue]}>{xCount}</Text>
          </View>
        </View>

        {timer && timer.config.inTraining && (
          <TimerStrip
            config={timer.config}
            onChange={timer.onChange}
            suggestedPresetId={timer.suggestedPresetId}
          />
        )}
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() =>
          scrollRef.current?.scrollToEnd({ animated: true })
        }
      >
        {shots.length === 0 && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Henüz puan girilmedi</Text>
            <Text style={styles.emptyDescription}>
              İlk okun için aşağıdaki puan tuşlarından birine dokun. Yanlış
              girdiğin bir okun üzerine dokunup doğru puanı seçerek
              düzeltebilirsin.
            </Text>
          </View>
        )}

        <SeriesList
          shots={shots}
          arrowsPerEnd={arrowsPerEnd}
          groupSize={groupSize}
          selectedIndex={selectedIndex}
          onSelect={onSelect}
        />

        {goalReached && (
          <Text style={styles.goalDone}>
            ✦ HEDEF OK SAYISINA ULAŞTIN · ANTRENMANI KAYDET ✦
          </Text>
        )}
      </ScrollView>

      <View style={[styles.keypad, { paddingBottom: bottomInset + 12 }]}>
        {keyRows.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.keyRow}>
            {row.map((option) => (
              <Pressable
                key={option.x ? "x" : option.value}
                // Hedefe ulaşıldıysa yeni ok eklenmez ama seçili oku düzeltmek serbest.
                disabled={goalReached && !hasSelection}
                onPress={() => onAdd(option)}
                style={({ pressed }) => [
                  styles.key,
                  {
                    height: keyHeight,
                    backgroundColor: option.color,
                    borderBottomColor: option.edge,
                  },
                  pressed && styles.keyPressed,
                  goalReached && !hasSelection && styles.keyDisabled,
                ]}
              >
                <Text style={[styles.keyText, { color: option.textColor }]}>
                  {option.label ?? option.value}
                </Text>
              </Pressable>
            ))}

            {Array.from({ length: keysPerRow - row.length }, (_, index) => (
              <View key={`spacer-${index}`} style={styles.keySpacer} />
            ))}
          </View>
        ))}

        <View style={styles.actions}>
          <TouchableOpacity
            style={[
              styles.undo,
              hasSelection && styles.undoDelete,
              shots.length === 0 && styles.dimmed,
            ]}
            onPress={onUndo}
            disabled={shots.length === 0}
          >
            <Text style={[styles.undoText, hasSelection && styles.undoDeleteText]}>
              {hasSelection ? "✕ Seçiliyi Sil" : "↶ Geri Al"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.save, shots.length === 0 && styles.dimmed]}
            onPress={onSave}
            disabled={shots.length === 0}
          >
            <Text style={styles.saveText}>{saveLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  dimmed: { opacity: 0.4 },
  top: {
    paddingHorizontal: 24,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1C293B",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  back: { paddingVertical: 8, paddingRight: 12, minWidth: 74 },
  backSpacer: { minWidth: 74 },
  backText: { color: "#43A5FF", fontSize: 14, fontWeight: "600" },
  heading: { color: "#8492A8", fontSize: 10, fontWeight: "700", letterSpacing: 2 },
  timerToggle: { minWidth: 74, paddingVertical: 8, alignItems: "flex-end" },
  timerToggleText: { color: "#657991", fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  timerToggleActive: { color: "#43A5FF" },
  info: {
    color: "#657991",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 2,
  },
  infoSelected: { color: "#FFD84D" },
  summary: { flexDirection: "row", gap: 8, marginTop: 12 },
  summaryBox: {
    flex: 1.2,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 14,
    padding: 12,
  },
  summaryBoxSmall: {
    flex: 0.8,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 14,
    padding: 12,
  },
  summaryDone: { borderColor: "#06D6A0" },
  summaryLabel: { color: "#8492A8", fontSize: 9, fontWeight: "700", letterSpacing: 1 },
  summaryValue: {
    color: "#FFFFFF",
    fontSize: 21,
    fontWeight: "900",
    marginTop: 6,
    fontVariant: ["tabular-nums"],
  },
  xValue: { color: "#FFD84D" },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 20 },
  emptyCard: {
    backgroundColor: "#101827",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#26354B",
    padding: 25,
    alignItems: "center",
  },
  emptyTitle: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  emptyDescription: {
    color: "#8492A8",
    fontSize: 11,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 18,
  },
  goalDone: {
    color: "#06D6A0",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    textAlign: "center",
    marginTop: 6,
  },
  keypad: {
    paddingHorizontal: 24,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#26354B",
    backgroundColor: "#0D1523",
    gap: 8,
  },
  keyRow: { flexDirection: "row", gap: 8 },
  key: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    borderBottomWidth: 4,
  },
  keyPressed: { transform: [{ scale: 0.93 }], opacity: 0.85 },
  keyDisabled: { opacity: 0.35 },
  keySpacer: { flex: 1 },
  keyText: { fontSize: 22, fontWeight: "900" },
  actions: { flexDirection: "row", gap: 8, marginTop: 4 },
  undo: {
    flex: 1,
    height: 48,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  undoDelete: { borderColor: "#5B2A3A", backgroundColor: "#1A0F18" },
  undoText: { color: "#AABBD0", fontSize: 12, fontWeight: "700" },
  undoDeleteText: { color: "#EF476F" },
  save: {
    flex: 2,
    height: 48,
    backgroundColor: "#1976E8",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800", letterSpacing: 1.5 },
});
