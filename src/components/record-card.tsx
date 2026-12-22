import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { average, formatDate, recordLabel } from "@/lib/archery";
import type { TrainingRecord } from "@/lib/storage";

type Props = {
  record: TrainingRecord;
  onPress: (record: TrainingRecord) => void;
};

export function RecordCard({ record, onPress }: Props) {
  const isTechnical = record.type === "technical";
  const icon =
    record.type === "indoor" ? "⌂" : record.type === "outdoor" ? "☀" : "◎";
  const xCount = record.innerTens?.length ?? 0;

  const meta = isTechnical
    ? formatDate(record.createdAt)
    : `${record.distance} m · ${record.target} · ${formatDate(record.createdAt)}`;

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.8}
      onPress={() => onPress(record)}
    >
      <View style={styles.icon}>
        <Text style={styles.iconText}>{icon}</Text>
      </View>

      <View style={styles.info}>
        <Text style={styles.title}>{recordLabel(record)}</Text>
        <Text style={styles.meta} numberOfLines={2}>
          {meta}
        </Text>
        {!!record.note && (
          <Text style={styles.note} numberOfLines={1}>
            ✎ {record.note}
          </Text>
        )}
      </View>

      <View style={styles.score}>
        {isTechnical ? (
          <>
            <Text style={styles.scoreValue}>{record.arrowCount}</Text>
            <Text style={styles.scoreLabel}>OK</Text>
          </>
        ) : (
          <>
            <Text style={styles.scoreValue}>{record.total}</Text>
            <Text style={styles.scoreLabel}>
              {record.arrowCount} OK · ORT. {average(record.total, record.arrowCount)}
            </Text>
            {xCount > 0 && <Text style={styles.xLabel}>{xCount} X</Text>}
          </>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 24,
    marginBottom: 10,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#142B47",
    alignItems: "center",
    justifyContent: "center",
  },
  iconText: { color: "#43A5FF", fontSize: 20 },
  info: { flex: 1, marginLeft: 12 },
  title: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  meta: { color: "#8492A8", fontSize: 10, marginTop: 4, lineHeight: 15 },
  note: { color: "#657991", fontSize: 10, marginTop: 4, fontStyle: "italic" },
  score: { alignItems: "flex-end", marginLeft: 8 },
  scoreValue: { color: "#FFFFFF", fontSize: 20, fontWeight: "900" },
  scoreLabel: { color: "#657991", fontSize: 9, marginTop: 2 },
  xLabel: { color: "#FFD84D", fontSize: 10, fontWeight: "800", marginTop: 4 },
});
