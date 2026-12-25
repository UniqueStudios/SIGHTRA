import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { Icon } from "@/components/icons";
import type { IconName } from "@/components/icons";
import { PressableScale, Rule, Txt } from "@/components/ui";
import { space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Props = {
  title: string;
  subtitle?: string;
  /** Sol sütun: sıra numarası ya da büyük mono değer (ör. "70") */
  lead?: string;
  leadUnit?: string;
  icon?: IconName;
  badge?: string;
  onPress: () => void;
  last?: boolean;
};

/** Cetvel gibi satır: menüler ve kurulum adımları için. Kart değil, çizgilerle ayrılmış liste. */
export function ChoiceRow({ title, subtitle, lead, leadUnit, icon, badge, onPress, last }: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  return (
    <View>
      <PressableScale scaleTo={0.985} onPress={onPress} style={s.row}>
        {lead !== undefined && (
          <View style={s.lead}>
            <Txt v="numL" style={s.leadText}>{lead}</Txt>
            {!!leadUnit && <Txt v="mono" style={s.leadUnit}>{leadUnit}</Txt>}
          </View>
        )}

        {icon && (
          <View style={s.icon}>
            <Icon name={icon} size={24} color={c.blue} />
          </View>
        )}

        <View style={s.body}>
          <Txt v="heading" style={s.title}>{title}</Txt>
          {!!subtitle && <Txt v="caption" style={s.subtitle}>{subtitle}</Txt>}
          {!!badge && <Txt v="label" color={c.go} style={s.badge}>{badge}</Txt>}
        </View>

        <Icon name="chevron" size={18} color={c.textMuted} />
      </PressableScale>

      {!last && <Rule />}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", paddingVertical: space.lg + 2, paddingHorizontal: space.gutter },
    lead: { width: 92, flexDirection: "row", alignItems: "baseline", gap: 4 },
    leadText: { fontSize: 34, lineHeight: 38 },
    leadUnit: { fontSize: 11 },
    icon: { width: 40 },
    body: { flex: 1, paddingRight: space.md },
    title: { fontSize: 18, lineHeight: 24 },
    subtitle: { marginTop: 2 },
    badge: { marginTop: 4 },
  });
