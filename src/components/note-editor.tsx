import { useMemo } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { Txt } from "@/components/ui";
import { TAG_OPTIONS } from "@/lib/archery";
import { fonts, radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Props = {
  note: string;
  tags: string[];
  onChangeNote: (note: string) => void;
  onChangeTags: (tags: string[]) => void;
};

export function NoteEditor({ note, tags, onChangeNote, onChangeTags }: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const toggle = (tag: string) =>
    onChangeTags(tags.includes(tag) ? tags.filter((item) => item !== tag) : [...tags, tag]);

  return (
    <View>
      <Txt v="label" style={s.label}>Not</Txt>
      <TextInput
        style={s.input}
        value={note}
        onChangeText={onChangeNote}
        placeholder="Rüzgar, his, ekipman değişikliği..."
        placeholderTextColor={c.textMuted}
        multiline
        maxLength={280}
        textAlignVertical="top"
      />

      <Txt v="label" style={[s.label, s.labelSpaced]}>Etiketler</Txt>
      <View style={s.tags}>
        {TAG_OPTIONS.map((tag) => {
          const active = tags.includes(tag);

          return (
            <Pressable key={tag} onPress={() => toggle(tag)} style={[s.tag, active && s.tagActive]}>
              <Text style={[s.tagText, active && s.tagTextActive]}>{tag}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    label: { marginBottom: space.sm },
    labelSpaced: { marginTop: space.lg },
    input: {
      minHeight: 84,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.md,
      backgroundColor: c.surface,
      padding: space.md,
      color: c.text,
      fontFamily: fonts.tech.regular,
      fontSize: 14,
      lineHeight: 20,
    },
    tags: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    tag: {
      paddingHorizontal: space.md,
      paddingVertical: 8,
      borderRadius: radius.md - 2,
      borderWidth: 1,
      borderColor: c.border,
    },
    tagActive: { borderColor: c.blue, backgroundColor: c.blueSoft },
    tagText: { fontFamily: fonts.ui.medium, fontSize: 12, color: c.textMuted },
    tagTextActive: { fontFamily: fonts.ui.bold, color: c.blue },
  });
