import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { NoteEditor } from "@/components/note-editor";

type Props = {
  summary: string;
  bottomInset: number;
  onCancel: () => void;
  onConfirm: (meta: { note: string; tags: string[] }) => void;
};

/** Kaydetmeden önce not ve etiket eklenen alt panel. Her açılışta temiz başlar (key ile). */
export function SaveSheet({ summary, bottomInset, onCancel, onConfirm }: Props) {
  const [note, setNote] = useState("");
  const [tags, setTags] = useState<string[]>([]);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={styles.backdrop} onPress={onCancel} />

        <View style={[styles.sheet, { paddingBottom: bottomInset + 16 }]}>
          <Text style={styles.title}>Antrenmanı Kaydet</Text>
          <Text style={styles.summary}>{summary}</Text>

          <ScrollView
            style={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <NoteEditor
              note={note}
              tags={tags}
              onChangeNote={setNote}
              onChangeTags={setTags}
            />
          </ScrollView>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancel} onPress={onCancel}>
              <Text style={styles.cancelText}>Vazgeç</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.confirm}
              onPress={() => onConfirm({ note: note.trim(), tags })}
            >
              <Text style={styles.confirmText}>KAYDET</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: {
    backgroundColor: "#0D1523",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderColor: "#26354B",
    padding: 22,
    maxHeight: "88%",
  },
  title: { color: "#FFFFFF", fontSize: 20, fontWeight: "800" },
  summary: { color: "#43A5FF", fontSize: 13, fontWeight: "700", marginTop: 6 },
  body: { marginTop: 18, flexGrow: 0 },
  actions: { flexDirection: "row", gap: 10, marginTop: 20 },
  cancel: {
    flex: 1,
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#26354B",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { color: "#AABBD0", fontSize: 13, fontWeight: "700" },
  confirm: {
    flex: 2,
    height: 50,
    borderRadius: 12,
    backgroundColor: "#1976E8",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800", letterSpacing: 1.5 },
});
