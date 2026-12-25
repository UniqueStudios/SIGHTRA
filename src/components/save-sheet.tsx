import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { NoteEditor } from "@/components/note-editor";
import { Button, Txt } from "@/components/ui";
import { radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Props = {
  summary: string;
  bottomInset: number;
  onCancel: () => void;
  onConfirm: (meta: { note: string; tags: string[] }) => void;
};

/** Kaydetmeden önce not ve etiket eklenen alt panel. Her açılışta temiz başlar (key ile). */
export function SaveSheet({ summary, bottomInset, onCancel, onConfirm }: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const [note, setNote] = useState("");
  const [tags, setTags] = useState<string[]>([]);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={s.backdrop} onPress={onCancel} />

        <View style={[s.sheet, { paddingBottom: bottomInset + space.lg }]}>
          <Txt v="label">Antrenmanı kaydet</Txt>
          <Txt v="numL" style={s.summary}>{summary}</Txt>

          <ScrollView style={s.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <NoteEditor note={note} tags={tags} onChangeNote={setNote} onChangeTags={setTags} />
          </ScrollView>

          <View style={s.actions}>
            <Button label="Vazgeç" variant="outline" onPress={onCancel} style={s.cancel} />
            <Button label="Kaydet" icon="check" onPress={() => onConfirm({ note: note.trim(), tags })} style={s.confirm} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    flex: { flex: 1, justifyContent: "flex-end" },
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: c.overlay },
    sheet: {
      backgroundColor: c.bg,
      borderTopLeftRadius: radius.lg + 2,
      borderTopRightRadius: radius.lg + 2,
      borderWidth: 1,
      borderColor: c.border,
      padding: space.gutter,
      maxHeight: "90%",
    },
    summary: { marginTop: space.xs },
    body: { marginTop: space.lg, flexGrow: 0 },
    actions: { flexDirection: "row", gap: space.sm, marginTop: space.xl },
    cancel: { flex: 1 },
    confirm: { flex: 1.6 },
  });
