import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { Confetti } from "@/components/confetti";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { TargetMark } from "@/components/target-art";
import { Button, PressableScale, Txt } from "@/components/ui";
import { space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Props = {
  topInset: number;
  bottomInset: number;
  count: number;
  /** Her artışında konfeti patlar */
  burst: number;
  onAdd: () => void;
  onUndo: () => void;
  onReset: () => void;
  onSave: () => void;
  onBack: () => void;
};

/** Teknik antrenman: büyük ok sayacı ve tek dokunuşla ekleme. */
export function CounterScreen({ topInset, bottomInset, count, burst, onAdd, onUndo, onReset, onSave, onBack }: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const milestone = count > 0 && count % 60 === 0;

  return (
    <View style={[s.screen, { paddingBottom: bottomInset + space.lg }]}>
      <PageHeader title="Teknik antrenman" subtitle="Her dokunuş bir ok sayılır." topInset={topInset} onBack={onBack} rule={false} />

      <View style={s.center}>
        <Txt v="label">Atılan ok</Txt>
        <Txt v="numXL" adjustsFontSizeToFit numberOfLines={1} style={s.count}>
          {count}
        </Txt>
        <Txt v="mono" color={milestone ? c.yellow : c.textMuted}>
          {milestone ? `${count} OK · SET TAMAM` : "OK"}
        </Txt>

        <PressableScale onPress={onAdd} scaleTo={0.94} style={s.add}>
          <View style={s.addArt} pointerEvents="none">
            <TargetMark size={196} rings={4} color={c.onBlue} strokeWidth={1.2} dot />
          </View>
          <Icon name="plus" size={54} color={c.onBlue} strokeWidth={2} />
        </PressableScale>
      </View>

      <View style={s.actions}>
        <Button label="Geri al" icon="undo" variant="outline" compact disabled={count === 0} onPress={onUndo} style={s.half} />
        <Button label="Sıfırla" icon="close" variant="outline" compact disabled={count === 0} onPress={onReset} style={s.half} />
      </View>
      <Button label="Antrenmanı kaydet" icon="check" disabled={count === 0} onPress={onSave} style={s.save} />

      <Confetti burst={burst} />
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: space.gutter },
    count: { fontSize: 112, lineHeight: 118, width: "100%", textAlign: "center", marginTop: space.xs },
    add: {
      width: 196,
      height: 196,
      borderRadius: 98,
      backgroundColor: c.blue,
      alignItems: "center",
      justifyContent: "center",
      marginTop: space.xl,
      overflow: "hidden",
    },
    addArt: { position: "absolute" },
    actions: { flexDirection: "row", gap: space.sm, paddingHorizontal: space.gutter },
    half: { flex: 1 },
    save: { marginHorizontal: space.gutter, marginTop: space.sm },
  });
