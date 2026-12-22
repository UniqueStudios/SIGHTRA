import { StyleSheet, Text, View } from "react-native";

type Props = {
  data: { label: string; value: number }[];
  /** Çubuk yüksekliğinin tam doluluğuna denk gelen değer */
  max: number;
  decimals?: number;
  color?: string;
  height?: number;
};

/** Ek paket gerektirmeyen basit çubuk grafik. */
export function BarChart({
  data,
  max,
  decimals = 0,
  color = "#258BFF",
  height = 120,
}: Props) {
  return (
    <View style={styles.row}>
      {data.map((item, index) => {
        const ratio = max > 0 ? Math.min(1, item.value / max) : 0;

        return (
          <View key={index} style={styles.column}>
            <Text style={styles.value}>
              {item.value > 0 ? item.value.toFixed(decimals) : ""}
            </Text>
            <View style={[styles.track, { height }]}>
              <View
                style={[
                  styles.bar,
                  { height: Math.max(ratio * height, item.value > 0 ? 3 : 0), backgroundColor: color },
                ]}
              />
            </View>
            <Text style={styles.label}>{item.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 4, alignItems: "flex-end" },
  column: { flex: 1, alignItems: "center" },
  value: { color: "#AABBD0", fontSize: 8, fontWeight: "700", marginBottom: 4 },
  track: { width: "100%", justifyContent: "flex-end", alignItems: "center" },
  bar: { width: "70%", borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  label: { color: "#657991", fontSize: 8, marginTop: 6 },
});
