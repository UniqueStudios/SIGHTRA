import { Pressable, StyleSheet, Text, View } from "react-native";

import { chunk, optionFor, sum } from "@/lib/archery";
import type { Shot } from "@/lib/archery";

type Props = {
  shots: Shot[];
  arrowsPerEnd: number;
  groupSize: number;
  selectedIndex?: number | null;
  onSelect?: (index: number | null) => void;
};

/** Okları set ve seri satırları halinde gösterir. `onSelect` verilirse oklara dokunulabilir. */
export function SeriesList({
  shots,
  arrowsPerEnd,
  groupSize,
  selectedIndex = null,
  onSelect,
}: Props) {
  const groups = chunk(shots, groupSize);
  const endsPerGroup = Math.ceil(groupSize / arrowsPerEnd);
  const cellSize = arrowsPerEnd > 3 ? 28 : 32;

  return (
    <>
      {groups.map((group, groupIndex) => (
        <View key={groupIndex} style={styles.setCard}>
          <View style={styles.setHeader}>
            <Text style={styles.setTitle}>SET {groupIndex + 1}</Text>
            <Text style={styles.setTotal}>
              {sum(group.map((shot) => shot.value))} PUAN
            </Text>
          </View>

          {chunk(group, arrowsPerEnd).map((end, rowIndex) => {
            const base = groupIndex * groupSize + rowIndex * arrowsPerEnd;

            return (
              <View key={rowIndex} style={styles.seriesRow}>
                <Text style={styles.seriesNumber}>
                  {groupIndex * endsPerGroup + rowIndex + 1}.
                </Text>

                <View style={styles.seriesArrows}>
                  {end.map((shot, arrowIndex) => {
                    const option = optionFor(shot);
                    const index = base + arrowIndex;
                    const selected = selectedIndex === index;

                    return (
                      <Pressable
                        key={arrowIndex}
                        disabled={!onSelect}
                        onPress={() => onSelect?.(selected ? null : index)}
                        style={[
                          styles.cell,
                          {
                            width: cellSize,
                            height: cellSize,
                            backgroundColor: option.color,
                          },
                          selected && styles.cellSelected,
                        ]}
                      >
                        <Text
                          style={{ color: option.textColor, fontWeight: "800" }}
                        >
                          {shot.x ? "X" : shot.value === 0 ? "M" : shot.value}
                        </Text>
                      </Pressable>
                    );
                  })}

                  {Array.from(
                    { length: arrowsPerEnd - end.length },
                    (_, index) => (
                      <View
                        key={`empty-${index}`}
                        style={[
                          styles.emptyCell,
                          { width: cellSize, height: cellSize },
                        ]}
                      />
                    ),
                  )}
                </View>

                <Text style={styles.seriesTotal}>
                  {sum(end.map((shot) => shot.value))}
                </Text>
              </View>
            );
          })}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  setCard: {
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  setHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#26354B",
    marginBottom: 5,
  },
  setTitle: { color: "#43A5FF", fontSize: 13, fontWeight: "900" },
  setTotal: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  seriesRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#1C293B",
  },
  seriesNumber: { color: "#8492A8", width: 30, fontSize: 11, fontWeight: "700" },
  seriesArrows: { flex: 1, flexDirection: "row", gap: 6 },
  cell: {
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    // Seçim çerçevesi her zaman var, sadece rengi değişir: yerleşim kaymaz.
    borderWidth: 2,
    borderColor: "transparent",
  },
  cellSelected: { borderColor: "#FFFFFF" },
  emptyCell: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#34445A",
    borderStyle: "dashed",
  },
  seriesTotal: {
    color: "#FFFFFF",
    width: 35,
    textAlign: "right",
    fontSize: 14,
    fontWeight: "900",
  },
});
