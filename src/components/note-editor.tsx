import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { TAG_OPTIONS } from "@/lib/archery";

type Props = {
  note: string;
  tags: string[];
  onChangeNote: (note: string) => void;
  onChangeTags: (tags: string[]) => void;
};

export function NoteEditor({ note, tags, onChangeNote, onChangeTags }: Props) {
  const toggle = (tag: string) =>
    onChangeTags(
      tags.includes(tag) ? tags.filter((item) => item !== tag) : [...tags, tag],
    );

  return (
    <View>
      <Text style={styles.label}>NOT</Text>
      <TextInput
        style={styles.input}
        value={note}
        onChangeText={onChangeNote}
        placeholder="Rüzgar, his, ekipman değişikliği..."
        placeholderTextColor="#657087"
        multiline
        maxLength={280}
        textAlignVertical="top"
      />

      <Text style={[styles.label, styles.labelSpaced]}>ETİKETLER</Text>
      <View style={styles.tags}>
        {TAG_OPTIONS.map((tag) => {
          const active = tags.includes(tag);

          return (
            <Pressable
              key={tag}
              onPress={() => toggle(tag)}
              style={[styles.tag, active && styles.tagActive]}
            >
              <Text style={[styles.tagText, active && styles.tagTextActive]}>
                {tag}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    color: "#8EA6C5",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  labelSpaced: { marginTop: 18 },
  input: {
    minHeight: 84,
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 12,
    backgroundColor: "#101827",
    padding: 14,
    color: "#FFFFFF",
    fontSize: 14,
  },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#26354B",
    backgroundColor: "#101827",
  },
  tagActive: { borderColor: "#258BFF", backgroundColor: "#12243B" },
  tagText: { color: "#8492A8", fontSize: 12, fontWeight: "600" },
  tagTextActive: { color: "#FFFFFF" },
});
