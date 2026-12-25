import { useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { PageHeader } from "@/components/page-header";
import { Button, Rule, SectionLabel, Segmented, Txt } from "@/components/ui";
import { formatDate } from "@/lib/archery";
import type { Summary } from "@/lib/archery";
import { radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";
import type { ThemePreference } from "@/theme/theme";

type Props = {
  topInset: number;
  name: string;
  createdAt?: string;
  stats: Summary;
  onLogout: () => void;
};

export function ProfileScreen({ topInset, name, createdAt, stats, onLogout }: Props) {
  const { c, preference, setPreference } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
      <PageHeader title="Profil" topInset={topInset} rule={false} />

      <View style={s.identity}>
        <View style={s.monogram}>
          <Txt v="numL" color={c.blue}>{name.charAt(0).toUpperCase()}</Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Txt v="title" numberOfLines={1}>{name}</Txt>
          {!!createdAt && <Txt v="caption">Üyelik: {formatDate(createdAt)}</Txt>}
        </View>
      </View>

      <Rule />
      <View style={s.row}><Txt v="label">Antrenman</Txt><Txt v="numM">{stats.trainingCount}</Txt></View>
      <Rule />
      <View style={s.row}><Txt v="label">Toplam ok</Txt><Txt v="numM">{stats.totalArrows}</Txt></View>
      <Rule />

      <SectionLabel title="Görünüm" />
      <View style={s.pad}>
        <Segmented<ThemePreference>
          value={preference}
          onChange={setPreference}
          options={[
            { value: "system", label: "Sistem" },
            { value: "dark", label: "Koyu" },
            { value: "light", label: "Açık" },
          ]}
        />
      </View>

      <SectionLabel title="Veri" />
      <View style={s.pad}>
        <Txt v="caption">
          Hesabın ve kayıtların yalnızca bu cihazda saklanır. Uygulamayı silersen veriler de silinir.
        </Txt>
        <Button label="Çıkış yap" variant="danger" onPress={onLogout} style={s.logout} />
      </View>
    </ScrollView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    content: { paddingBottom: space.xxl },
    identity: { flexDirection: "row", alignItems: "center", gap: space.lg, paddingHorizontal: space.gutter, paddingVertical: space.xl },
    monogram: {
      width: 68,
      height: 68,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.blue,
      alignItems: "center",
      justifyContent: "center",
    },
    row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.gutter, paddingVertical: space.md + 2 },
    pad: { paddingHorizontal: space.gutter },
    logout: { marginTop: space.xl },
  });
