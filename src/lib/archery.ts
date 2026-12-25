import type { ScoreTone } from "../theme/palette";
import type { TrainingRecord } from "./storage";

// ---------------------------------------------------------------------------
// Puan tuşları
// ---------------------------------------------------------------------------

/** Tek bir ok. X (iç 10) puan olarak 10 sayılır, ayrıca işaretlenir. */
export type Shot = { value: number; x: boolean };

export type ScoreOption = {
  value: number;
  x?: boolean;
  label?: string;
  /** Renk temadan okunur: palette.score[tone] */
  tone: ScoreTone;
};

// Dünya Okçuluk hedef renkleri: 10-9 sarı, 8-7 kırmızı, 6-5 mavi,
// 4-3 siyah, 2-1 beyaz. Isabet etmeyen ok (M) 0 puandır.
export const scoreOptions: ScoreOption[] = [
  { value: 10, tone: "gold" },
  { value: 9, tone: "gold" },
  { value: 8, tone: "red" },
  { value: 7, tone: "red" },
  { value: 6, tone: "blue" },
  { value: 5, tone: "blue" },
  { value: 4, tone: "black" },
  { value: 3, tone: "black" },
  { value: 2, tone: "white" },
  { value: 1, tone: "white" },
  { value: 0, label: "M", tone: "miss" },
];

export const X_OPTION: ScoreOption = { value: 10, x: true, label: "X", tone: "x" };

/** X tuşu her zaman ilk sırada, ardından en az `minimum` puanlı bölgeler ve M. */
export const optionsFromMinimum = (minimum: number): ScoreOption[] => [
  X_OPTION,
  ...scoreOptions.filter(
    (option) => option.value >= minimum || option.value === 0,
  ),
];

export const optionFor = (shot: Shot): ScoreOption =>
  shot.x
    ? X_OPTION
    : (scoreOptions.find((option) => option.value === shot.value) ??
      scoreOptions[scoreOptions.length - 1]);

// ---------------------------------------------------------------------------
// Antrenman sabitleri
// ---------------------------------------------------------------------------

export const indoorDistances = [18, 20, 25, 30];

export const indoorTargets = [
  { name: "3×20 cm Üçlü Hedef Kağıdı", minimum: 6 },
  { name: "Las Vegas Hedef Kağıdı", minimum: 6 },
  { name: "60 cm Çok Halkalı Hedef", minimum: 1 },
  { name: "80 cm Çok Halkalı Hedef", minimum: 1 },
];

// Dış mekan: Dünya Okçuluk turlarında kullanılan mesafeler ve hedef yüzleri.
export const outdoorDistances = [
  { value: 90, hint: "122 cm hedef", face: "122" },
  { value: 70, hint: "Olimpik recurve mesafesi · 122 cm hedef", face: "122" },
  { value: 60, hint: "122 cm hedef", face: "122" },
  { value: 50, hint: "80 cm hedef · Barebow'da 122 cm", face: "80" },
  { value: 30, hint: "80 cm hedef", face: "80" },
];

export const outdoorFaces = [
  { id: "122", title: "122 cm Hedef", subtitle: "10 halka · 1–10 puan", minimum: 1 },
  { id: "80", title: "80 cm Hedef", subtitle: "10 halka · 1–10 puan", minimum: 1 },
  {
    id: "80-6",
    title: "80 cm 6 Halkalı Hedef",
    subtitle: "Sadece 5–10 puan bölgeleri",
    minimum: 5,
  },
];

export const endSizes = [3, 6];
export const arrowGoals: (number | null)[] = [36, 72, null];

export const INDOOR_ARROWS_PER_END = 3;
export const INDOOR_GROUP_SIZE = 30;
export const OUTDOOR_GROUP_SIZE = 36;

export const TAG_OPTIONS = [
  "Rüzgarlı",
  "Yağmurlu",
  "Yorgun",
  "Formda",
  "Yeni ok",
  "Ekipman değişti",
  "Teknik odaklı",
  "Yarışma hazırlığı",
];

// ---------------------------------------------------------------------------
// Genel yardımcılar
// ---------------------------------------------------------------------------

export const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0);

export function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

export const average = (total: number, count: number) =>
  count > 0 ? (total / count).toFixed(2) : "0.00";

export const formatDate = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const shortDate = (date: Date) =>
  `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;

// ---------------------------------------------------------------------------
// Kayıt ↔ ok listesi dönüşümleri
// ---------------------------------------------------------------------------

export const shotsFromRecord = (record: TrainingRecord): Shot[] =>
  record.scores.map((value, index) => ({
    value,
    x: record.innerTens?.includes(index) ?? false,
  }));

export const shotFields = (shots: Shot[]) => ({
  scores: shots.map((shot) => shot.value),
  innerTens: shots.flatMap((shot, index) => (shot.x ? [index] : [])),
  arrowCount: shots.length,
  total: sum(shots.map((shot) => shot.value)),
});

export const recordMinimum = (record: TrainingRecord): number => {
  if (record.type === "indoor") {
    return indoorTargets.find((item) => item.name === record.target)?.minimum ?? 1;
  }
  if (record.type === "outdoor") {
    return outdoorFaces.find((item) => item.title === record.target)?.minimum ?? 1;
  }
  return 1;
};

export const recordGroupSize = (record: TrainingRecord) =>
  record.type === "outdoor" ? OUTDOOR_GROUP_SIZE : INDOOR_GROUP_SIZE;

export const recordLabel = (record: TrainingRecord) =>
  record.type === "indoor"
    ? "İç Mekan"
    : record.type === "outdoor"
      ? "Dış Mekan"
      : "Teknik Antrenman";

const isScored = (record: TrainingRecord) =>
  record.type !== "technical" && record.arrowCount > 0;

// ---------------------------------------------------------------------------
// İstatistik
// ---------------------------------------------------------------------------

export function summarize(records: TrainingRecord[]) {
  const scored = records.filter(isScored);

  const best =
    scored.length > 0
      ? Math.max(...scored.map((record) => record.total / record.arrowCount))
      : null;

  return {
    totalArrows: sum(records.map((record) => record.arrowCount)),
    trainingCount: records.length,
    indoorCount: records.filter((record) => record.type === "indoor").length,
    outdoorCount: records.filter((record) => record.type === "outdoor").length,
    technicalCount: records.filter((record) => record.type === "technical")
      .length,
    bestAverage: best === null ? "–" : best.toFixed(2),
    totalX: sum(scored.map((record) => record.innerTens?.length ?? 0)),
    totalTens: sum(
      scored.map((record) => record.scores.filter((score) => score === 10).length),
    ),
  };
}

type Best = { value: number; record: TrainingRecord } | null;

export type PersonalRecords = {
  bestAverage: Best;
  bestEnd3: Best;
  bestEnd6: Best;
  bestSet30: Best;
  bestSet36: Best;
};

const better = (current: Best, value: number, record: TrainingRecord): Best =>
  current === null || value > current.value ? { value, record } : current;

export function personalRecords(records: TrainingRecord[]): PersonalRecords {
  const result: PersonalRecords = {
    bestAverage: null,
    bestEnd3: null,
    bestEnd6: null,
    bestSet30: null,
    bestSet36: null,
  };

  for (const record of records.filter(isScored)) {
    // Tek tük ok atılan antrenmanlar ortalama rekorunu bozmasın.
    if (record.arrowCount >= 12) {
      result.bestAverage = better(
        result.bestAverage,
        record.total / record.arrowCount,
        record,
      );
    }

    for (const end of chunk(record.scores, record.arrowsPerEnd)) {
      if (end.length !== record.arrowsPerEnd) continue;
      if (record.arrowsPerEnd === 3) {
        result.bestEnd3 = better(result.bestEnd3, sum(end), record);
      } else if (record.arrowsPerEnd === 6) {
        result.bestEnd6 = better(result.bestEnd6, sum(end), record);
      }
    }

    const groupSize = recordGroupSize(record);

    for (const group of chunk(record.scores, groupSize)) {
      if (group.length !== groupSize) continue;
      if (groupSize === 30) {
        result.bestSet30 = better(result.bestSet30, sum(group), record);
      } else {
        result.bestSet36 = better(result.bestSet36, sum(group), record);
      }
    }
  }

  return result;
}

const RECORD_LABELS: { key: keyof PersonalRecords; text: string; decimals: number }[] =
  [
    { key: "bestAverage", text: "En iyi ortalama", decimals: 2 },
    { key: "bestEnd3", text: "En iyi 3'lü seri", decimals: 0 },
    { key: "bestEnd6", text: "En iyi 6'lı seri", decimals: 0 },
    { key: "bestSet30", text: "En iyi 30 ok", decimals: 0 },
    { key: "bestSet36", text: "En iyi 36 ok", decimals: 0 },
  ];

export { RECORD_LABELS };

/** Yeni kaydın kırdığı rekorların listesi. İlk puanlı antrenman rekor sayılmaz. */
export function newRecordLabels(
  previous: TrainingRecord[],
  added: TrainingRecord,
): string[] {
  if (!previous.some(isScored)) return [];

  const before = personalRecords(previous);
  const after = personalRecords([added, ...previous]);

  return RECORD_LABELS.flatMap(({ key, text, decimals }) => {
    const next = after[key];
    const old = before[key];
    return next && next.record.id === added.id && (!old || next.value > old.value)
      ? [`${text}: ${next.value.toFixed(decimals)}`]
      : [];
  });
}

export function recentAverages(records: TrainingRecord[], limit = 12) {
  return records
    .filter(isScored)
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-limit)
    .map((record) => ({
      label: shortDate(new Date(record.createdAt)),
      value: record.total / record.arrowCount,
    }));
}

const startOfWeek = (date: Date) => {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7)); // Pazartesi
  return result;
};

export function weeklyArrows(records: TrainingRecord[], weeks = 8) {
  const current = startOfWeek(new Date());
  const buckets = new Map<number, number>();
  const result: { label: string; value: number; key: number }[] = [];

  for (let offset = weeks - 1; offset >= 0; offset -= 1) {
    const start = new Date(current);
    start.setDate(start.getDate() - offset * 7);
    result.push({ label: shortDate(start), value: 0, key: start.getTime() });
    buckets.set(start.getTime(), result.length - 1);
  }

  for (const record of records) {
    const index = buckets.get(startOfWeek(new Date(record.createdAt)).getTime());
    if (index !== undefined) result[index].value += record.arrowCount;
  }

  return result.map(({ label, value }) => ({ label, value }));
}

const dayNumber = (iso: string) => {
  const date = new Date(iso);
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000,
  );
};

/** Üst üste antrenman yapılan gün serisi. Bugün veya dün antrenman varsa seri sürer. */
export function trainingStreaks(records: TrainingRecord[], now = new Date()) {
  const days = Array.from(
    new Set(records.map((record) => dayNumber(record.createdAt))),
  ).sort((a, b) => a - b);

  let longest = 0;
  let run = 0;

  days.forEach((day, index) => {
    run = index > 0 && day === days[index - 1] + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  });

  const today = dayNumber(now.toISOString());
  let current = 0;

  if (days.length > 0 && days[days.length - 1] >= today - 1) {
    current = 1;
    for (let index = days.length - 1; index > 0; index -= 1) {
      if (days[index] - 1 === days[index - 1]) current += 1;
      else break;
    }
  }

  return { current, longest, trainingDays: days.length };
}

const toneOf = (value: number): ScoreTone =>
  value >= 9 ? "gold" : value >= 7 ? "red" : value >= 5 ? "blue" : value >= 3 ? "black" : value >= 1 ? "white" : "miss";

/** Puanlı antrenmanlardaki tüm okların renk bölgelerine göre dağılımı. */
export function scoreDistribution(records: TrainingRecord[]) {
  const counts: Record<string, number> = {
    gold: 0, red: 0, blue: 0, black: 0, white: 0, miss: 0,
  };

  for (const record of records.filter(isScored)) {
    for (const value of record.scores) counts[toneOf(value)] += 1;
  }

  return (["gold", "red", "blue", "black", "white", "miss"] as ScoreTone[]).map((tone) => ({
    tone,
    count: counts[tone],
  }));
}

export type Summary = ReturnType<typeof summarize>;
