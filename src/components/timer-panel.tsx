import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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

// Atış alanındaki ışık düzeni: kırmızı bekle, yeşil atış, sarı son saniyeler.
// Renk tek başına işaret olmasın diye her fazın yazısı da gösterilir.
const PHASE_COLORS: Record<TimerPhase, { bg: string; fg: string }> = {
  idle: { bg: "#101827", fg: "#AABBD0" },
  prep: { bg: "#B3261E", fg: "#FFFFFF" },
  shoot: { bg: "#1B8F4E", fg: "#FFFFFF" },
  warn: { bg: "#E0A100", fg: "#1A1400" },
  done: { bg: "#B3261E", fg: "#FFFFFF" },
};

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

function NumberField({
  label,
  hint,
  value,
  min,
  max,
  step,
  decimals = 0,
  unit = "sn",
  onChange,
}: NumberFieldProps) {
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

  return (
    <View style={styles.field}>
      <View style={styles.fieldInfo}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {!!hint && <Text style={styles.fieldHint}>{hint}</Text>}
      </View>

      <View style={styles.stepper}>
        <TouchableOpacity
          style={styles.stepButton}
          onPress={() => apply(value - step)}
        >
          <Text style={styles.stepText}>−</Text>
        </TouchableOpacity>

        <View style={styles.valueBox}>
          <TextInput
            style={styles.valueInput}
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
          <Text style={styles.valueUnit}>{unit}</Text>
        </View>

        <TouchableOpacity
          style={styles.stepButton}
          onPress={() => apply(value + step)}
        >
          <Text style={styles.stepText}>+</Text>
        </TouchableOpacity>
      </View>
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

export function TimerSettings({
  config,
  onChange,
  onTestHorn,
  suggestedPresetId,
}: SettingsProps) {
  const update = (patch: Partial<TimerConfig>) =>
    onChange(normalizeTimerConfig({ ...config, ...patch, presetId: "custom" }));

  // Hazırlık ya 0 (kapalı) ya da en az 3 sn olabilir.
  const setPrep = (value: number) =>
    update({
      prepSeconds:
        value > 0 && value < 3 ? (value < config.prepSeconds ? 0 : 3) : value,
    });

  const preset = TIMER_PRESETS.find((item) => item.id === config.presetId);
  const suggested = TIMER_PRESETS.find((item) => item.id === suggestedPresetId);

  return (
    <View>
      <Text style={styles.sectionLabel}>HAZIR AYARLAR</Text>

      <View style={styles.presets}>
        {TIMER_PRESETS.map((item) => {
          const active = config.presetId === item.id;

          return (
            <Pressable
              key={item.id}
              onPress={() => onChange(applyPreset(config, item.id))}
              style={[styles.preset, active && styles.presetActive]}
            >
              <Text style={[styles.presetText, active && styles.presetTextActive]}>
                {item.name}
              </Text>
            </Pressable>
          );
        })}

        <View
          style={[
            styles.preset,
            config.presetId === "custom" && styles.presetActive,
          ]}
        >
          <Text
            style={[
              styles.presetText,
              config.presetId === "custom" && styles.presetTextActive,
            ]}
          >
            Özel
          </Text>
        </View>
      </View>

      <Text style={styles.presetDescription}>
        {preset?.description ?? "Süreleri aşağıdan istediğin gibi ayarla."}
      </Text>

      {suggested && config.presetId !== suggested.id && (
        <TouchableOpacity
          style={styles.suggestion}
          onPress={() => onChange(applyPreset(config, suggested.id))}
        >
          <Text style={styles.suggestionText}>
            Bu antrenman için önerilen: {suggested.name}
          </Text>
          <Text style={styles.suggestionAction}>UYGULA</Text>
        </TouchableOpacity>
      )}

      <Text style={[styles.sectionLabel, styles.sectionSpaced]}>SÜRELER</Text>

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

      <Text style={[styles.sectionLabel, styles.sectionSpaced]}>SES VE TİTREŞİM</Text>

      <View style={styles.switchRow}>
        <Text style={styles.fieldLabel}>Korna sesi</Text>
        <Switch
          value={config.sound}
          onValueChange={(value) => update({ sound: value })}
          trackColor={{ true: "#1976E8", false: "#26354B" }}
        />
      </View>

      <View style={styles.switchRow}>
        <Text style={styles.fieldLabel}>Titreşim</Text>
        <Switch
          value={config.vibrate}
          onValueChange={(value) => update({ vibrate: value })}
          trackColor={{ true: "#1976E8", false: "#26354B" }}
        />
      </View>

      <TouchableOpacity style={styles.testButton} onPress={onTestHorn}>
        <Text style={styles.testText}>♪ KORNA SESİNİ DENE</Text>
      </TouchableOpacity>

      <Text style={styles.sequenceNote}>
        Sıra: 2 korna → hazırlık → 1 korna → atış → 3 korna. Süre kornaların
        telefon sesi (medya sesi) ile çalar, sesi açık tut.
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Antrenman ekranındaki kompakt şerit
// ---------------------------------------------------------------------------

type StripProps = {
  config: TimerConfig;
  onChange: (config: TimerConfig) => void;
  suggestedPresetId?: string;
};

export function TimerStrip({ config, onChange, suggestedPresetId }: StripProps) {
  const timer = useShootingTimer(config);
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const colors = PHASE_COLORS[timer.phase];
  const shown = timer.phase === "idle" ? config.shootSeconds : timer.seconds;

  return (
    <>
      <View style={[styles.strip, { backgroundColor: colors.bg }]}>
        <View style={styles.stripInfo}>
          <Text style={[styles.stripLabel, { color: colors.fg }]}>
            {PHASE_LABELS[timer.phase]}
          </Text>
          <Text style={[styles.stripNumber, { color: colors.fg }]}>
            {formatClock(shown)}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.stripGear, timer.running && styles.dimmed]}
          onPress={() => setOpen(true)}
          disabled={timer.running}
        >
          <Text style={[styles.stripGearText, { color: colors.fg }]}>⚙</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.stripButton}
          onPress={timer.running ? timer.stop : timer.start}
        >
          <Text style={styles.stripButtonText}>
            {timer.running ? "DURDUR" : timer.phase === "done" ? "TEKRAR" : "BAŞLAT"}
          </Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />

          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Süre Ayarları</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Text style={styles.sheetClose}>Kapat</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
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
  const timer = useShootingTimer(config);

  const colors = PHASE_COLORS[timer.phase];
  const shown = timer.phase === "idle" ? config.shootSeconds : timer.seconds;

  return (
    <ScrollView
      contentContainerStyle={[styles.body, { paddingBottom: bottomInset + 30 }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.face, { backgroundColor: colors.bg }]}>
        <Text style={[styles.faceLabel, { color: colors.fg }]}>
          {PHASE_LABELS[timer.phase]}
        </Text>
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[styles.faceNumber, { color: colors.fg }]}
        >
          {formatClock(shown)}
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.bigButton, timer.running && styles.bigButtonStop]}
        onPress={timer.running ? timer.stop : timer.start}
        activeOpacity={0.8}
      >
        <Text style={styles.bigButtonText}>
          {timer.running ? "DURDUR" : timer.phase === "done" ? "TEKRAR BAŞLAT" : "BAŞLAT"}
        </Text>
      </TouchableOpacity>

      <View style={[styles.settingsCard, timer.running && styles.dimmed]} pointerEvents={timer.running ? "none" : "auto"}>
        <TimerSettings
          config={config}
          onChange={onChange}
          onTestHorn={timer.testHorn}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  dimmed: { opacity: 0.4 },

  // Ayarlar
  sectionLabel: {
    color: "#8EA6C5",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  sectionSpaced: { marginTop: 24 },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  preset: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#26354B",
    backgroundColor: "#101827",
  },
  presetActive: { borderColor: "#258BFF", backgroundColor: "#12243B" },
  presetText: { color: "#8492A8", fontSize: 12, fontWeight: "700" },
  presetTextActive: { color: "#FFFFFF" },
  presetDescription: {
    color: "#8492A8",
    fontSize: 11,
    marginTop: 12,
    lineHeight: 17,
  },
  suggestion: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#23518A",
    backgroundColor: "#12243B",
  },
  suggestionText: { color: "#AABBD0", fontSize: 11, flex: 1, paddingRight: 8 },
  suggestionAction: {
    color: "#43A5FF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1C293B",
  },
  fieldInfo: { flex: 1, paddingRight: 10 },
  fieldLabel: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  fieldHint: { color: "#657991", fontSize: 10, marginTop: 4, lineHeight: 14 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#26354B",
    backgroundColor: "#101827",
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: { color: "#43A5FF", fontSize: 20, fontWeight: "700" },
  valueBox: {
    width: 72,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#26354B",
    backgroundColor: "#0D1523",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  valueInput: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
    minWidth: 30,
    textAlign: "right",
    padding: 0,
  },
  valueUnit: { color: "#657991", fontSize: 10 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  testButton: {
    height: 48,
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#23518A",
    backgroundColor: "#12243B",
    alignItems: "center",
    justifyContent: "center",
  },
  testText: { color: "#43A5FF", fontSize: 12, fontWeight: "800", letterSpacing: 1.5 },
  sequenceNote: {
    color: "#657991",
    fontSize: 11,
    lineHeight: 17,
    marginTop: 16,
    marginBottom: 6,
  },

  // Antrenman şeridi (yüksekliği sabit)
  strip: {
    height: 62,
    marginTop: 10,
    borderRadius: 14,
    paddingLeft: 16,
    paddingRight: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stripInfo: { flex: 1 },
  stripLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 1.5 },
  stripNumber: {
    fontSize: 30,
    fontWeight: "900",
    marginTop: -2,
    fontVariant: ["tabular-nums"],
  },
  stripGear: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  stripGearText: { fontSize: 22 },
  stripButton: {
    height: 44,
    minWidth: 96,
    paddingHorizontal: 14,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.38)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  stripButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.5,
  },

  // Alt panel
  modalRoot: { flex: 1, justifyContent: "flex-end" },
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
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  sheetTitle: { color: "#FFFFFF", fontSize: 20, fontWeight: "800" },
  sheetClose: { color: "#43A5FF", fontSize: 14, fontWeight: "700" },

  // Tek başına sayaç
  body: { paddingHorizontal: 24, paddingTop: 6 },
  face: {
    height: 250,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  faceLabel: { fontSize: 14, fontWeight: "800", letterSpacing: 4 },
  faceNumber: {
    fontSize: 118,
    fontWeight: "900",
    width: "100%",
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  bigButton: {
    height: 62,
    marginTop: 16,
    borderRadius: 14,
    backgroundColor: "#1976E8",
    alignItems: "center",
    justifyContent: "center",
  },
  bigButtonStop: { backgroundColor: "#8C2B3A" },
  bigButtonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800", letterSpacing: 2 },
  settingsCard: {
    marginTop: 24,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#26354B",
    backgroundColor: "#101827",
  },
});
