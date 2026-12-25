import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { PressableScale, Rule, Txt } from "@/components/ui";
import { average, recordLabel } from "@/lib/archery";
import type { TrainingRecord } from "@/lib/storage";
import { space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Props = {
  record: TrainingRecord;
  onPress: (record: TrainingRecord) => void;
  last?: boolean;
};

const MONTHS = ["OCA", "ŞUB", "MAR", "NİS", "MAY", "HAZ", "TEM", "AĞU", "EYL", "EKİ", "KAS", "ARA"];

/** Kayıt geçmişi satırı: tarih sütunu, antrenman bilgisi, büyük skor. Kart değil, cetvel satırı. */
export function RecordRow({ record, onPress, last }: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const date = new Date(record.createdAt);
  const technical = record.type === "technical";
  const xCount = record.innerTens?.length ?? 0;

  return (
    <View>
      <PressableScale scaleTo={0.985} onPress={() => onPress(record)} style={s.row}>
        <View style={s.date}>
          <Txt v="numM">{String(date.getDate()).padStart(2, "0")}</Txt>
          <Txt v="mono" style={s.month}>{MONTHS[date.getMonth()]}</Txt>
        </View>

        <View style={s.info}>
          <Txt v="heading" numberOfLines={1}>{recordLabel(record)}</Txt>
          <Txt v="caption" numberOfLines={1}>
            {technical ? "Ok sayacı" : `${record.distance} m · ${record.target}`}
          </Txt>
          {!!record.note && (
            <Txt v="caption" numberOfLines={1} style={s.note}>
              ✎ {record.note}
            </Txt>
          )}
        </View>

        <View style={s.score}>
          {technical ? (
            <>
              <Txt v="numL" style={s.scoreValue}>{record.arrowCount}</Txt>
              <Txt v="mono">OK</Txt>
            </>
          ) : (
            <>
              <Txt v="numL" style={s.scoreValue}>{record.total}</Txt>
              <Txt v="mono">
                ORT {average(record.total, record.arrowCount)}
                {xCount > 0 ? ` · ${xCount}X` : ""}
              </Txt>
            </>
          )}
        </View>
      </PressableScale>

      {!last && <Rule />}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", paddingVertical: space.md + 2, paddingHorizontal: space.gutter },
    date: { width: 46, alignItems: "flex-start" },
    month: { fontSize: 10 },
    info: { flex: 1, gap: 1, paddingRight: space.md },
    note: { color: c.textMuted, fontStyle: "italic" },
    score: { alignItems: "flex-end" },
    scoreValue: { fontSize: 28, lineHeight: 32 },
  });
