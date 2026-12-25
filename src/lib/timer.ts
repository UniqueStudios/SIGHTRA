// Süre sistemi mantığı. Ses, ekran ve depolama içermez, sadece hesap yapar.
//
// Atış düzeni:
//   2 korna  →  hazırlık süresi  →  1 korna  →  atış süresi  →  3 korna
// Hazırlık 0 yapılırsa ilk 2 korna atlanır, doğrudan tek kornayla atış başlar.

export type TimerConfig = {
  /** Seçili hazır ayarın kimliği, elle değiştirilirse "custom" */
  presetId: string;
  /** 0 = hazırlık yok, aksi halde 3–60 */
  prepSeconds: number;
  shootSeconds: number;
  /** Aynı korna serisindeki kornalar arası süre (sn) */
  hornGap: number;
  /** Atışın son kaç saniyesinde sarı uyarı gösterilsin, 0 = kapalı */
  warnSeconds: number;
  sound: boolean;
  vibrate: boolean;
  /** Antrenman ekranında süre şeridi açık mı */
  inTraining: boolean;
};

export type TimerPreset = {
  id: string;
  name: string;
  description: string;
  prepSeconds: number;
  shootSeconds: number;
};

// Süreler Dünya Okçuluk kurallarına göre: 3 ok için 2 dk, 6 ok için 4 dk,
// sırayla atışta ok başına 20 sn, takımda 6 ok için 2 dk, karma takımda 4 ok için 80 sn.
export const TIMER_PRESETS: TimerPreset[] = [
  {
    id: "rank3",
    name: "Sıralama · 3 ok",
    description: "3 okluk seri için 2 dakika",
    prepSeconds: 10,
    shootSeconds: 120,
  },
  {
    id: "rank6",
    name: "Sıralama · 6 ok",
    description: "6 okluk seri için 4 dakika",
    prepSeconds: 10,
    shootSeconds: 240,
  },
  {
    id: "match1",
    name: "Maç · tek ok",
    description: "Sırayla atışta ok başına 20 saniye",
    prepSeconds: 10,
    shootSeconds: 20,
  },
  {
    id: "team6",
    name: "Takım · 6 ok",
    description: "Takım serisi: 6 ok için 2 dakika",
    prepSeconds: 10,
    shootSeconds: 120,
  },
  {
    id: "mixed4",
    name: "Karma takım · 4 ok",
    description: "4 ok için 80 saniye",
    prepSeconds: 10,
    shootSeconds: 80,
  },
  {
    id: "slow3",
    name: "Yavaş tempo · 3 ok",
    description: "Antrenman için rahat tempo, 3 dakika",
    prepSeconds: 10,
    shootSeconds: 180,
  },
];

export const TIMER_LIMITS = {
  prepMax: 60,
  shootMin: 5,
  shootMax: 600,
  gapMin: 0.6,
  gapMax: 3,
  warnMax: 120,
};

export const DEFAULT_TIMER_CONFIG: TimerConfig = {
  presetId: "rank3",
  prepSeconds: 10,
  shootSeconds: 120,
  hornGap: 1,
  warnSeconds: 30,
  sound: true,
  vibrate: true,
  inTraining: false,
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const numberOr = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

/** Bozuk, eksik veya sınır dışı değerleri güvenli aralığa getirir. */
export function normalizeTimerConfig(
  input?: Partial<TimerConfig> | null,
): TimerConfig {
  const base = { ...DEFAULT_TIMER_CONFIG, ...(input ?? {}) };

  const hornGap =
    Math.round(
      clamp(numberOr(base.hornGap, 1), TIMER_LIMITS.gapMin, TIMER_LIMITS.gapMax) *
        10,
    ) / 10;

  const prepRaw = Math.round(numberOr(base.prepSeconds, 10));
  // Hazırlık, korna serisinden uzun olmalı ki kornalar birbirine karışmasın.
  const prepSeconds =
    prepRaw <= 0
      ? 0
      : clamp(Math.max(prepRaw, Math.ceil(hornGap) + 1), 3, TIMER_LIMITS.prepMax);

  return {
    presetId: typeof base.presetId === "string" ? base.presetId : "custom",
    prepSeconds,
    shootSeconds: Math.round(
      clamp(
        numberOr(base.shootSeconds, 120),
        TIMER_LIMITS.shootMin,
        TIMER_LIMITS.shootMax,
      ),
    ),
    hornGap,
    warnSeconds: Math.round(
      clamp(numberOr(base.warnSeconds, 30), 0, TIMER_LIMITS.warnMax),
    ),
    sound: base.sound !== false,
    vibrate: base.vibrate !== false,
    inTraining: base.inTraining === true,
  };
}

export function applyPreset(config: TimerConfig, presetId: string): TimerConfig {
  const preset = TIMER_PRESETS.find((item) => item.id === presetId);

  if (!preset) return { ...config, presetId: "custom" };

  return normalizeTimerConfig({
    ...config,
    presetId: preset.id,
    prepSeconds: preset.prepSeconds,
    shootSeconds: preset.shootSeconds,
  });
}

export type TimerPhase = "idle" | "prep" | "shoot" | "warn" | "done";

export type TimerPlan = {
  /** Korna zamanları, başlangıçtan itibaren ms */
  hornAt: number[];
  prepMs: number;
  shootEndMs: number;
  warnMs: number;
  /** Son kornalar bittikten sonra döngünün kapanacağı an */
  endMs: number;
  sound: boolean;
  vibrate: boolean;
};

const HORN_TAIL_MS = 700;

export function buildPlan(config: TimerConfig): TimerPlan {
  const gap = Math.round(config.hornGap * 1000);
  const prepMs = config.prepSeconds * 1000;
  const shootEndMs = prepMs + config.shootSeconds * 1000;

  const hornAt: number[] = [];

  if (prepMs > 0) hornAt.push(0, gap); // 2 korna: hazırlan
  hornAt.push(prepMs); // 1 korna: atış başlasın
  hornAt.push(shootEndMs, shootEndMs + gap, shootEndMs + 2 * gap); // 3 korna: süre bitti

  const warnMs =
    config.warnSeconds > 0 && config.warnSeconds < config.shootSeconds
      ? config.warnSeconds * 1000
      : 0;

  return {
    hornAt,
    prepMs,
    shootEndMs,
    warnMs,
    endMs: shootEndMs + 2 * gap + HORN_TAIL_MS,
    sound: config.sound,
    vibrate: config.vibrate,
  };
}

export function phaseAt(
  plan: TimerPlan,
  elapsedMs: number,
): { phase: TimerPhase; seconds: number; fraction: number } {
  if (elapsedMs < plan.prepMs) {
    return {
      phase: "prep",
      seconds: Math.ceil((plan.prepMs - elapsedMs) / 1000),
      fraction: elapsedMs / plan.prepMs,
    };
  }

  if (elapsedMs < plan.shootEndMs) {
    const remaining = plan.shootEndMs - elapsedMs;
    const warn = plan.warnMs > 0 && remaining <= plan.warnMs;

    return {
      phase: warn ? "warn" : "shoot",
      seconds: Math.ceil(remaining / 1000),
      fraction: (elapsedMs - plan.prepMs) / (plan.shootEndMs - plan.prepMs),
    };
  }

  return { phase: "done", seconds: 0, fraction: 1 };
}

/** 125 → "2:05", 45 → "45" */
export function formatClock(totalSeconds: number): string {
  if (totalSeconds < 60) return String(totalSeconds);

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export const PHASE_LABELS: Record<TimerPhase, string> = {
  idle: "HAZIR",
  prep: "HAZIRLAN",
  shoot: "ATIŞ",
  warn: "SON SANİYELER",
  done: "SÜRE DOLDU",
};
