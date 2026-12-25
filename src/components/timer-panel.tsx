import { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RingGauge, TargetMark } from "@/components/target-art";
import { Button, IconButton, PressableScale, Rule, Txt } from "@/components/ui";
import { useShootingTimer } from "@/hooks/use-shooting-timer";
import {
  PHASE_LABELS,
  TIMER_LIMITS,
  TIMER_PRESETS,
  applyPreset,
  formatClock,
  normalizeTimerConfig,
} from "@/lib/timer";
import type { TimerConfig, TimerPhase } from "@/lib/timer";
import { fonts, radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

// Atış alanındaki ışık düzeni: kırmızı bekle, yeşil atış, sarı son saniyeler.
// Renk tek başına işaret olmasın diye her fazın yazısı da gösterilir.
const phaseColor = (c: Palette, phase: TimerPhase) =>
  ({ idle: c.textMuted, prep: c.red, shoot: c.go, warn: c.yellow, done: c.red })[phase];

// ---------------------------------------------------------------------------
// Korna sırası göstergesi: 2 korna · hazırlık · 1 korna · atış · 3 korna
// ---------------------------------------------------------------------------

function HornTicks({ count, color }: { count: number; color: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 3, alignItems: "center" }}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={{ width: 3, height: 16, borderRadius: 1, backgroundColor: color }} />
      ))}
    </View>
  );
}

function Sequence({ prep }: { prep: boolean }) {
  const { c } = useTheme();

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
      {prep && (
        <>
          <HornTicks count={2} color={c.yellow} />
          <Txt v="mono" style={{ fontSize: 10 }}>HAZIRLIK</Txt>
        </>
      )}
      <HornTicks count={1} color={c.yellow} />
      <Txt v="mono" style={{ fontSize: 10 }}>ATIŞ</Txt>
      <HornTicks count={3} color={c.yellow} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Sayı alanı: eksi / artı düğmeleri ve elle yazma
// ---------------------------------------------------------------------------

type NumberFieldProps = {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  decimals?: number;
  unit?: string;
  onChange: (value: number) => void;
};

function NumberField({ label, hint, value, min, max, step, decimals = 0, unit = "sn", onChange }: NumberFieldProps) {
  const { c } = useTheme();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");

  const format = (number: number) => number.toFixed(decimals);
  const apply = (number: number) => {
    const clamped = Math.min(max, Math.max(min, number));
    onChange(decimals === 0 ? Math.round(clamped) : Math.round(clamped * 10) / 10);
  };

  const commit = () => {
    setEditing(false);
    const parsed = parseFloat(text.replace(",", "."));
    if (!Number.isNaN(parsed)) apply(parsed);
  };

  const stepButton = {
    width: 38,
    height: 38,
    borderRadius: radius.md - 2,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: space.md }}>
        <View style={{ flex: 1, paddingRight: space.md }}>
          <Txt v="heading" style={{ fontSize: 14 }}>{label}</Txt>
          {!!hint && <Txt v="caption" style={{ marginTop: 2 }}>{hint}</Txt>}
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <PressableScale style={stepButton} scaleTo={0.9} onPress={() => apply(value - step)}>
            <Text style={{ color: c.blue, fontFamily: fonts.mono.medium, fontSize: 20, lineHeight: 22 }}>−</Text>
          </PressableScale>

          <View style={{ width: 76, height: 38, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3 }}>
            <TextInput
              style={{ color: c.text, fontFamily: fonts.mono.semibold, fontSize: 18, minWidth: 34, textAlign: "right", padding: 0 }}
              value={editing ? text : format(value)}
              onFocus={() => {
                setText(format(value));
                setEditing(true);
              }}
              onChangeText={setText}
              onBlur={commit}
              onSubmitEditing={commit}
              keyboardType={decimals > 0 ? "decimal-pad" : "number-pad"}
              selectTextOnFocus
              maxLength={5}
            />
            <Txt v="mono" style={{ fontSize: 10 }}>{unit}</Txt>
          </View>

          <PressableScale style={stepButton} scaleTo={0.9} onPress={() => apply(value + step)}>
            <Text style={{ color: c.blue, fontFamily: fonts.mono.medium, fontSize: 20, lineHeight: 22 }}>+</Text>
          </PressableScale>
        </View>
      </View>
      <Rule />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Ayarlar: hazır ayarlar + tamamen özel süreler
// ---------------------------------------------------------------------------

type SettingsProps = {
  config: TimerConfig;
  onChange: (config: TimerConfig) => void;
  onTestHorn: () => void;
  suggestedPresetId?: string;
};

export function TimerSettings({ config, onChange, onTestHorn, suggestedPresetId }: SettingsProps) {
  const { c } = useTheme();

  const update = (patch: Partial<TimerConfig>) =>
    onChange(normalizeTimerConfig({ ...config, ...patch, presetId: "custom" }));

  // Hazırlık ya 0 (kapalı) ya da en az 3 sn olabilir.
  const setPrep = (value: number) =>
    update({ prepSeconds: value > 0 && value < 3 ? (value < config.prepSeconds ? 0 : 3) : value });

  const preset = TIMER_PRESETS.find((item) => item.id === config.presetId);
  const suggested = TIMER_PRESETS.find((item) => item.id === suggestedPresetId);

  const chip = (active: boolean) => ({
    paddingHorizontal: space.md,
    paddingVertical: 9,
    borderRadius: radius.md - 2,
    borderWidth: 1,
    borderColor: active ? c.blue : c.border,
    backgroundColor: active ? c.blueSoft : "transparent",
  });

  return (
    <View>
      <Txt v="label" style={{ marginBottom: space.md }}>Hazır ayarlar</Txt>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {TIMER_PRESETS.map((item) => {
          const active = config.presetId === item.id;

          return (
            <Pressable key={item.id} onPress={() => onChange(applyPreset(config, item.id))} style={chip(active)}>
              <Text style={{ fontFamily: active ? fonts.ui.bold : fonts.ui.medium, fontSize: 12, color: active ? c.blue : c.textMuted }}>
                {item.name}
              </Text>
            </Pressable>
          );
        })}

        <View style={chip(config.presetId === "custom")}>
          <Text
            style={{
              fontFamily: config.presetId === "custom" ? fonts.ui.bold : fonts.ui.medium,
              fontSize: 12,
              color: config.presetId === "custom" ? c.blue : c.textMuted,
            }}
          >
            Özel
          </Text>
        </View>
      </View>

      <Txt v="caption" style={{ marginTop: space.md }}>
        {preset?.description ?? "Süreleri aşağıdan istediğin gibi ayarla."}
      </Txt>

      {suggested && config.presetId !== suggested.id && (
        <Pressable
          onPress={() => onChange(applyPreset(config, suggested.id))}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: space.md,
            padding: space.md,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: c.blue,
            backgroundColor: c.blueSoft,
          }}
        >
          <Txt v="caption" color={c.text} style={{ flex: 1, paddingRight: space.sm }}>
            Bu antrenman için önerilen: {suggested.name}
          </Txt>
          <Txt v="label" color={c.blue}>Uygula</Txt>
        </Pressable>
      )}

      <Txt v="label" style={{ marginTop: space.xl }}>Süreler</Txt>
      <Rule style={{ marginTop: space.sm }} />

      <NumberField
        label="Hazırlık süresi"
        hint="2 korna ile başlar. 0 = hazırlık yok"
        value={config.prepSeconds}
        min={0}
        max={TIMER_LIMITS.prepMax}
        step={1}
        onChange={setPrep}
      />
      <NumberField
        label="Atış süresi"
        hint={`1 korna ile başlar · ${formatClock(config.shootSeconds)}`}
        value={config.shootSeconds}
        min={TIMER_LIMITS.shootMin}
        max={TIMER_LIMITS.shootMax}
        step={5}
        onChange={(value) => update({ shootSeconds: value })}
      />
      <NumberField
        label="Korna arası"
        hint="Aynı serideki kornalar arası süre"
        value={config.hornGap}
        min={TIMER_LIMITS.gapMin}
        max={TIMER_LIMITS.gapMax}
        step={0.2}
        decimals={1}
        onChange={(value) => update({ hornGap: value })}
      />
      <NumberField
        label="Son saniye uyarısı"
        hint="Sarı ışık. 0 = kapalı"
        value={config.warnSeconds}
        min={0}
        max={TIMER_LIMITS.warnMax}
        step={5}
        onChange={(value) => update({ warnSeconds: value })}
      />

      <Txt v="label" style={{ marginTop: space.xl }}>Ses ve titreşim</Txt>
      <Rule style={{ marginTop: space.sm }} />

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: space.sm }}>
        <Txt v="heading" style={{ fontSize: 14 }}>Korna sesi</Txt>
        <Switch value={config.sound} onValueChange={(value) => update({ sound: value })} trackColor={{ true: c.blue, false: c.border }} />
      </View>
      <Rule />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: space.sm }}>
        <Txt v="heading" style={{ fontSize: 14 }}>Titreşim</Txt>
        <Switch value={config.vibrate} onValueChange={(value) => update({ vibrate: value })} trackColor={{ true: c.blue, false: c.border }} />
      </View>
      <Rule />

      <Button label="Korna sesini dene" icon="sound" variant="outline" compact onPress={onTestHorn} style={{ marginTop: space.lg }} />

      <View style={{ marginTop: space.xl, gap: space.sm }}>
        <Sequence prep={config.prepSeconds > 0} />
        <Txt v="caption">Kornalar medya sesiyle çalar, telefonun medya sesini açık tut.</Txt>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Antrenman ekranındaki kompakt şerit (yüksekliği sabit)
// ---------------------------------------------------------------------------

type StripProps = {
  config: TimerConfig;
  onChange: (config: TimerConfig) => void;
  suggestedPresetId?: string;
};

export function TimerStrip({ config, onChange, suggestedPresetId }: StripProps) {
  const { c } = useTheme();
  const timer = useShootingTimer(config);
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const s = useMemo(() => makeStyles(c), [c]);

  const accent = phaseColor(c, timer.phase);
  const shown = timer.phase === "idle" ? config.shootSeconds : timer.seconds;
  const remaining = timer.phase === "idle" ? 1 : 1 - timer.fraction;

  return (
    <>
      <View style={s.strip}>
        <View style={[s.stripAccent, { backgroundColor: accent }]} />

        <View style={s.stripInfo}>
          <Txt v="label" color={accent}>{PHASE_LABELS[timer.phase]}</Txt>
          <Txt v="numL" style={s.stripNumber}>{formatClock(shown)}</Txt>
        </View>

        <IconButton icon="sliders" color={c.textMuted} disabled={timer.running} onPress={() => setOpen(true)} />

        <Button
          label={timer.running ? "Durdur" : timer.phase === "done" ? "Tekrar" : "Başlat"}
          icon={timer.running ? "stop" : "play"}
          variant={timer.running ? "danger" : "primary"}
          compact
          onPress={timer.running ? timer.stop : timer.start}
          style={s.stripButton}
        />

        <View style={s.stripTrack}>
          <View style={[s.stripFill, { width: `${remaining * 100}%`, backgroundColor: accent }]} />
        </View>
      </View>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={s.modalRoot}>
          <Pressable style={s.backdrop} onPress={() => setOpen(false)} />

          <View style={[s.sheet, { paddingBottom: insets.bottom + space.lg }]}>
            <View style={s.sheetHeader}>
              <Txt v="title">Süre ayarları</Txt>
              <IconButton icon="close" onPress={() => setOpen(false)} />
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <TimerSettings
                config={config}
                onChange={onChange}
                onTestHorn={timer.testHorn}
                suggestedPresetId={suggestedPresetId}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

// ---------------------------------------------------------------------------
// Tek başına süre sayacı ekranının içeriği
// ---------------------------------------------------------------------------

type BodyProps = {
  config: TimerConfig;
  onChange: (config: TimerConfig) => void;
  bottomInset: number;
};

export function TimerScreenBody({ config, onChange, bottomInset }: BodyProps) {
  const { c } = useTheme();
  const timer = useShootingTimer(config);
  const s = useMemo(() => makeStyles(c), [c]);

  const accent = phaseColor(c, timer.phase);
  const shown = timer.phase === "idle" ? config.shootSeconds : timer.seconds;
  const remaining = timer.phase === "idle" ? 1 : 1 - timer.fraction;

  return (
    <ScrollView
      contentContainerStyle={[s.body, { paddingBottom: bottomInset + 32 }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={s.face}>
        <View style={s.faceArt} pointerEvents="none">
          <TargetMark size={170} rings={4} color={c.ring} strokeWidth={1} />
        </View>

        <RingGauge value={remaining} max={1} size={290} strokeWidth={7} color={accent} track={c.border} marks={60}>
          <Txt v="label" color={accent} style={s.faceLabel}>{PHASE_LABELS[timer.phase]}</Txt>
          <Txt v="numXL" adjustsFontSizeToFit numberOfLines={1} style={s.faceNumber}>
            {formatClock(shown)}
          </Txt>
          <Txt v="mono">
            {timer.phase === "idle"
              ? `${config.prepSeconds > 0 ? `${config.prepSeconds} sn hazırlık · ` : ""}${formatClock(config.shootSeconds)} atış`
              : timer.phase === "prep"
                ? "ATIŞA HAZIRLAN"
                : timer.phase === "done"
                  ? "OKLARI TOPLA"
                  : "ATIŞ SÜRESİ"}
          </Txt>
        </RingGauge>
      </View>

      <Button
        label={timer.running ? "Durdur" : timer.phase === "done" ? "Tekrar başlat" : "Başlat"}
        icon={timer.running ? "stop" : "play"}
        variant={timer.running ? "danger" : "primary"}
        onPress={timer.running ? timer.stop : timer.start}
        style={s.bigButton}
      />

      <View style={[s.settings, timer.running && s.settingsLocked]} pointerEvents={timer.running ? "none" : "auto"}>
        <TimerSettings config={config} onChange={onChange} onTestHorn={timer.testHorn} />
      </View>
    </ScrollView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    strip: {
      height: 64,
      marginTop: space.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      flexDirection: "row",
      alignItems: "center",
      paddingRight: space.sm,
      gap: space.xs,
      overflow: "hidden",
    },
    stripAccent: { width: 4, alignSelf: "stretch" },
    stripInfo: { flex: 1, paddingLeft: space.md },
    stripNumber: { fontSize: 30, lineHeight: 34 },
    stripButton: { minWidth: 112 },
    stripTrack: { position: "absolute", left: 0, right: 0, bottom: 0, height: 3, backgroundColor: c.surface2 },
    stripFill: { height: 3 },

    modalRoot: { flex: 1, justifyContent: "flex-end" },
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: c.overlay },
    sheet: {
      backgroundColor: c.bg,
      borderTopLeftRadius: radius.lg + 2,
      borderTopRightRadius: radius.lg + 2,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: space.gutter,
      paddingTop: space.lg,
      maxHeight: "88%",
    },
    sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: space.md },

    body: { paddingHorizontal: space.gutter, paddingTop: space.sm },
    face: { alignItems: "center", justifyContent: "center", height: 306 },
    faceArt: { position: "absolute", alignItems: "center", justifyContent: "center" },
    faceLabel: { marginBottom: 2 },
    faceNumber: { fontSize: 84, lineHeight: 90, width: 200, textAlign: "center", marginBottom: 4 },
    bigButton: { marginTop: space.lg },
    settings: { marginTop: space.xl },
    settingsLocked: { opacity: 0.4 },
  });
