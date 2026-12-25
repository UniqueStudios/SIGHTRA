import { useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { NoteEditor } from "@/components/note-editor";
import { PageHeader } from "@/components/page-header";
import { SeriesList } from "@/components/series-list";
import { Button, Rule, SectionLabel, Txt } from "@/components/ui";
import { average, formatDate, recordGroupSize, recordLabel, shotsFromRecord } from "@/lib/archery";
import type { TrainingRecord } from "@/lib/storage";
import { radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Props = {
  topInset: number;
  record: TrainingRecord;
  note: string;
  tags: string[];
  dirty: boolean;
  onBack: () => void;
  onChangeNote: (note: string) => void;
  onChangeTags: (tags: string[]) => void;
  onSaveNote: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export function DetailScreen({ topInset, record, note, tags, dirty, onBack, onChangeNote, onChangeTags, onSaveNote, onEdit, onDelete }: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const scored = record.type !== "technical";
  const xCount = record.innerTens?.length ?? 0;

  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
      <PageHeader
        title={recordLabel(record)}
        subtitle={scored ? `${record.distance} m · ${record.target} · ${formatDate(record.createdAt)}` : formatDate(record.createdAt)}
        topInset={topInset}
        onBack={onBack}
        rule={false}
      />

      <View style={s.meter}>
        <View style={s.meterMain}>
          <Txt v="label">{scored ? "Toplam puan" : "Atılan ok"}</Txt>
          <Txt v="numXL" style={s.meterValue}>{scored ? record.total : record.arrowCount}</Txt>
        </View>

        {scored && (
          <>
            <Rule vertical />
            <View style={s.meterSide}>
              <View style={s.meterCell}><Txt v="label">Ort.</Txt><Txt v="numM">{average(record.total, record.arrowCount)}</Txt></View>
              <Rule />
              <View style={s.meterCell}><Txt v="label">Ok</Txt><Txt v="numM">{record.arrowCount}</Txt></View>
              <Rule />
              <View style={s.meterCell}><Txt v="label">X</Txt><Txt v="numM" color={c.yellow}>{xCount}</Txt></View>
            </View>
          </>
        )}
      </View>

      {scored && (
        <View style={s.series}>
          <SeriesList shots={shotsFromRecord(record)} arrowsPerEnd={record.arrowsPerEnd} groupSize={recordGroupSize(record)} />
        </View>
      )}

      <SectionLabel title="Not ve etiketler" />
      <View style={s.section}>
        <NoteEditor note={note} tags={tags} onChangeNote={onChangeNote} onChangeTags={onChangeTags} />

        {dirty && <Button label="Notu kaydet" icon="check" onPress={onSaveNote} style={s.button} />}
        {scored && <Button label="Okları düzenle" icon="edit" variant="outline" onPress={onEdit} style={s.button} />}
        <Button label="Kaydı sil" icon="trash" variant="danger" onPress={onDelete} style={s.button} />
      </View>
    </ScrollView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    content: { paddingBottom: space.xxl },
    meter: {
      flexDirection: "row",
      marginHorizontal: space.gutter,
      marginTop: space.lg,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.lg,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
    meterMain: { flex: 1.25, padding: space.lg, justifyContent: "center" },
    meterValue: { fontSize: 60, lineHeight: 64 },
    meterSide: { flex: 1 },
    meterCell: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.md, paddingVertical: space.md },
    series: { paddingHorizontal: space.gutter + 8, marginTop: space.xl },
    section: { paddingHorizontal: space.gutter },
    button: { marginTop: space.md },
  });
