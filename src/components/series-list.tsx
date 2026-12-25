import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";

import { Rule, Txt } from "@/components/ui";
import { chunk, optionFor, sum } from "@/lib/archery";
import type { Shot } from "@/lib/archery";
import { fonts, radius } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Props = {
  shots: Shot[];
  arrowsPerEnd: number;
  groupSize: number;
  selectedIndex?: number | null;
  onSelect?: (index: number | null) => void;
  /** Canlı puan girişinde: yeni ok belirirken küçük bir "yerine oturma" animasyonu, güncel seri işareti */
  live?: boolean;
};

/** Yeni eklenen oku hafifçe yerine oturtur. Yerleşimi etkilemez. */
function PopIn({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [scale] = useState(() => new Animated.Value(enabled ? 0.6 : 1));

  useEffect(() => {
    if (enabled) {
      Animated.spring(scale, { toValue: 1, friction: 6, tension: 220, useNativeDriver: true }).start();
    }
  }, [enabled, scale]);

  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}

/** Okları set ve seri satırları halinde gösterir. `onSelect` verilirse oklara dokunulabilir. */
export function SeriesList({
  shots,
  arrowsPerEnd,
  groupSize,
  selectedIndex = null,
  onSelect,
  live = false,
}: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const groups = chunk(shots, groupSize);
  const endsPerGroup = Math.ceil(groupSize / arrowsPerEnd);
  const cell = arrowsPerEnd > 3 ? 32 : 38;
  const lastIndex = shots.length - 1;

  return (
    <View>
      {groups.map((group, groupIndex) => {
        const rows = chunk(group, arrowsPerEnd);

        return (
          <View key={groupIndex} style={s.set}>
            <View style={s.setHeader}>
              <Txt v="label">SET {String(groupIndex + 1).padStart(2, "0")}</Txt>
              <Txt v="numM">{sum(group.map((shot) => shot.value))}</Txt>
            </View>
            <Rule />

            {rows.map((end, rowIndex) => {
              const base = groupIndex * groupSize + rowIndex * arrowsPerEnd;
              const current = live && base + end.length - 1 === lastIndex && end.length < arrowsPerEnd;

              return (
                <View key={rowIndex}>
                  <View style={s.row}>
                    {current && <View style={s.currentTick} />}

                    <Txt v="mono" style={s.endNumber}>
                      {String(groupIndex * endsPerGroup + rowIndex + 1).padStart(2, "0")}
                    </Txt>

                    <View style={s.cells}>
                      {end.map((shot, arrowIndex) => {
                        const index = base + arrowIndex;
                        const tone = c.score[optionFor(shot).tone];
                        const selected = selectedIndex === index;

                        return (
                          <PopIn key={arrowIndex} enabled={live && index === lastIndex}>
                            <Pressable
                              disabled={!onSelect}
                              onPress={() => onSelect?.(selected ? null : index)}
                              style={[
                                s.cell,
                                { width: cell, height: cell, backgroundColor: tone.fill, borderColor: selected ? c.text : tone.edge },
                                selected && s.cellSelected,
                              ]}
                            >
                              {shot.x && <View style={[s.xRing, { borderColor: tone.text }]} />}
                              <Txt v="numS" color={tone.text} style={s.cellText}>
                                {shot.x ? "X" : shot.value === 0 ? "M" : shot.value}
                              </Txt>
                            </Pressable>
                          </PopIn>
                        );
                      })}

                      {Array.from({ length: arrowsPerEnd - end.length }, (_, index) => (
                        <View key={`empty-${index}`} style={[s.empty, { width: cell, height: cell }]} />
                      ))}
                    </View>

                    <Txt v="numM" style={s.endTotal}>
                      {sum(end.map((shot) => shot.value))}
                    </Txt>
                  </View>
                  {rowIndex < rows.length - 1 && <Rule style={s.rowRule} />}
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    set: { marginBottom: 22 },
    setHeader: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "space-between",
      paddingBottom: 8,
    },
    row: { flexDirection: "row", alignItems: "center", paddingVertical: 9 },
    rowRule: { opacity: 0.5 },
    currentTick: { position: "absolute", left: -12, top: 9, bottom: 9, width: 2, backgroundColor: c.blue },
    endNumber: { width: 30, fontSize: 11 },
    cells: { flex: 1, flexDirection: "row", gap: 6 },
    cell: {
      borderRadius: radius.md - 2,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    // Seçim çerçevesi yerleşimi kaydırmaz: dış halka ayrı çizilir.
    cellSelected: { borderWidth: 2 },
    cellText: { fontFamily: fonts.mono.bold, fontSize: 15 },
    xRing: {
      position: "absolute",
      top: 6,
      bottom: 6,
      left: 6,
      right: 6,
      borderRadius: 99,
      borderWidth: 1,
      opacity: 0.55,
    },
    empty: {
      borderRadius: radius.md - 2,
      borderWidth: 1,
      borderColor: c.border,
      borderStyle: "dashed",
    },
    endTotal: { width: 38, textAlign: "right" },
  });
