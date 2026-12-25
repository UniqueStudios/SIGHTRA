import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { Icon } from "@/components/icons";
import { IconButton, Rule, Txt } from "@/components/ui";
import { space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Props = {
  title: string;
  subtitle?: string;
  topInset: number;
  onBack?: () => void;
  /** Çok adımlı akışlarda ilerleme çentikleri */
  step?: { index: number; total: number };
  rule?: boolean;
};

/** Editoryal sayfa başlığı: marka işareti, büyük başlık, ince ayırıcı çizgi. */
export function PageHeader({ title, subtitle, topInset, onBack, step, rule = true }: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  return (
    <View style={[s.wrap, { paddingTop: topInset + space.sm }]}>
      <View style={s.top}>
        {onBack ? <IconButton icon="back" onPress={onBack} /> : <View style={s.spacer} />}

        <View style={s.brand}>
          <Icon name="target" size={14} color={c.blue} strokeWidth={2} />
          <Txt v="label" color={c.text}>SIGHTRA</Txt>
        </View>

        <View style={s.spacer} />
      </View>

      {step && (
        <View style={s.steps}>
          {Array.from({ length: step.total }, (_, index) => (
            <View key={index} style={[s.stepTick, index < step.index && { backgroundColor: c.blue }]} />
          ))}
          <Txt v="mono" style={s.stepLabel}>ADIM {step.index}/{step.total}</Txt>
        </View>
      )}

      <Txt v="display" style={s.title}>{title}</Txt>
      {!!subtitle && <Txt v="caption" style={s.subtitle}>{subtitle}</Txt>}

      {rule && <Rule style={s.rule} />}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    wrap: { paddingHorizontal: space.gutter },
    top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    spacer: { width: 44 },
    brand: { flexDirection: "row", alignItems: "center", gap: 6 },
    steps: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: space.md },
    stepTick: { width: 22, height: 3, borderRadius: 2, backgroundColor: c.border },
    stepLabel: { marginLeft: space.sm, fontSize: 10 },
    title: { marginTop: space.md, fontSize: 32, lineHeight: 36 },
    subtitle: { marginTop: space.xs },
    rule: { marginTop: space.lg },
  });
