// Haftalık program: planlanan gün ve saatler, programa uyum kontrolü ve hafta serisi.
// Saf mantık: ekran ve depolama içermez.
//
// Kurallar:
// - Bir seans, planlanan başlangıçtan 1 saat önce ile bitişten 2 saat sonra arasında
//   kaydedilen bir antrenmanla tamamlanmış sayılır. Bir antrenman tek seansı karşılar.
// - Hafta, tamamlanan seans sayısı "haftada en az" hedefine ulaşırsa başarılıdır.
// - Seri, üst üste başarılı hafta sayısıdır. İzinli haftalar ve devam eden hafta seriyi bozmaz.
// - Program değişikliği bulunulan haftadan itibaren geçerlidir, geçmiş haftalar eski planla
//   değerlendirilir. Süresi çoktan geçmiş bir seans sonradan eklenirse "kaçırıldı" sayılmaz.

export const DAY_NAMES = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
export const DAY_SHORT = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

const HOUR = 60 * 60 * 1000;
export const WINDOW_BEFORE_MS = HOUR;
export const WINDOW_AFTER_MS = 2 * HOUR;

export type PlanSlot = {
  id: string;
  /** 0 = Pazartesi … 6 = Pazar */
  day: number;
  /** "HH:MM" */
  time: string;
  durationMin: number;
  /** Seansın plana eklendiği an (ms) */
  addedAt: number;
};

export type PlanVersion = {
  /** Bu planın geçerli olmaya başladığı haftanın başlangıcı (Pazartesi 00:00, ms) */
  from: number;
  slots: PlanSlot[];
  /** Haftanın başarılı sayılması için gereken en az seans */
  minSessions: number;
};

export type WeeklyPlan = {
  versions: PlanVersion[];
  /** İzinli sayılan haftaların başlangıçları (ms) */
  skipped: number[];
};

export const EMPTY_PLAN: WeeklyPlan = { versions: [], skipped: [] };

export type SlotState = "done" | "missed" | "upcoming" | "open" | "excluded";

export type SlotReport = {
  slot: PlanSlot;
  start: number;
  end: number;
  state: SlotState;
  recordId?: string;
};

export type WeekStatus = "met" | "missed" | "pending" | "skipped" | "empty" | "none";

export type WeekReport = {
  weekStart: number;
  status: WeekStatus;
  slots: SlotReport[];
  required: number;
  done: number;
};

export type WeeklyStreaks = {
  current: number;
  longest: number;
  totalMet: number;
  totalWeeks: number;
  weeks: WeekReport[];
  thisWeek: WeekReport | null;
};

type RecordLike = { id: string; createdAt: string };

// ---------------------------------------------------------------------------
// Takvim yardımcıları (yerel saat, yaz saati kaymasına dayanıklı)
// ---------------------------------------------------------------------------

export function weekStartMs(date: Date): number {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start.getTime();
}

export function addDaysMs(ms: number, days: number): number {
  const date = new Date(ms);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime();
}

export function parseTime(time: string): { hour: number; minute: number } {
  const [h, m] = time.split(":").map((part) => parseInt(part, 10));
  return {
    hour: Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 0,
    minute: Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : 0,
  };
}

export const formatTime = (hour: number, minute: number) =>
  `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

function slotTimes(weekStart: number, slot: PlanSlot) {
  const { hour, minute } = parseTime(slot.time);
  const day = new Date(weekStart);
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate() + slot.day, hour, minute).getTime();
  const end = start + slot.durationMin * 60 * 1000;
  return { start, end, from: start - WINDOW_BEFORE_MS, to: end + WINDOW_AFTER_MS };
}

// ---------------------------------------------------------------------------
// Değerlendirme
// ---------------------------------------------------------------------------

export function versionFor(plan: WeeklyPlan, weekStart: number): PlanVersion | null {
  let found: PlanVersion | null = null;
  for (const version of plan.versions) {
    if (version.from <= weekStart && (found === null || version.from >= found.from)) found = version;
  }
  return found;
}

export function evaluateWeek(
  plan: WeeklyPlan,
  records: RecordLike[],
  weekStart: number,
  now: Date,
): WeekReport {
  const version = versionFor(plan, weekStart);
  const skipped = plan.skipped.includes(weekStart);

  if (!version) {
    return { weekStart, status: skipped ? "skipped" : "none", slots: [], required: 0, done: 0 };
  }

  const nowMs = now.getTime();
  const nextWeek = addDaysMs(weekStart, 7);

  const times = records
    .map((record) => ({ id: record.id, time: new Date(record.createdAt).getTime() }))
    .filter((item) => Number.isFinite(item.time))
    .sort((a, b) => a.time - b.time);

  const used = new Set<string>();

  const slots: SlotReport[] = version.slots
    .map((slot) => ({ slot, ...slotTimes(weekStart, slot) }))
    .sort((a, b) => a.start - b.start)
    .map(({ slot, start, end, from, to }) => {
      // Plana eklendiği anda süresi çoktan geçmiş seans zorunlu sayılmaz.
      if (slot.addedAt > to) return { slot, start, end, state: "excluded" as SlotState };

      const hit = times.find((item) => !used.has(item.id) && item.time >= from && item.time <= to);

      if (hit) {
        used.add(hit.id);
        return { slot, start, end, state: "done" as SlotState, recordId: hit.id };
      }

      const state: SlotState = nowMs > to ? "missed" : nowMs >= from ? "open" : "upcoming";
      return { slot, start, end, state };
    });

  const active = slots.filter((item) => item.state !== "excluded");
  const done = active.filter((item) => item.state === "done").length;
  const possible = active.filter((item) => item.state === "open" || item.state === "upcoming").length;
  const required = active.length === 0 ? 0 : Math.max(1, Math.min(version.minSessions || active.length, active.length));

  let status: WeekStatus;

  if (skipped) status = "skipped";
  else if (active.length === 0) status = "empty";
  else if (done >= required) status = "met";
  else if (nowMs >= nextWeek || done + possible < required) status = "missed";
  else status = "pending";

  return { weekStart, status, slots, required, done };
}

export function weeklyStreaks(plan: WeeklyPlan, records: RecordLike[], now: Date): WeeklyStreaks {
  const firstVersion = plan.versions.reduce<number | null>(
    (min, version) => (min === null || version.from < min ? version.from : min),
    null,
  );
  const currentWeek = weekStartMs(now);

  if (firstVersion === null || firstVersion > currentWeek) {
    return { current: 0, longest: 0, totalMet: 0, totalWeeks: 0, weeks: [], thisWeek: null };
  }

  const weeks: WeekReport[] = [];
  for (let start = firstVersion; start <= currentWeek; start = addDaysMs(start, 7)) {
    weeks.push(evaluateWeek(plan, records, start, now));
  }

  let run = 0;
  let longest = 0;
  let totalMet = 0;
  let totalWeeks = 0;

  for (const week of weeks) {
    if (week.status === "met") {
      run += 1;
      totalMet += 1;
      totalWeeks += 1;
      longest = Math.max(longest, run);
    } else if (week.status === "missed") {
      run = 0;
      totalWeeks += 1;
    }
    // izinli, boş ve devam eden hafta seriyi ne artırır ne bozar
  }

  return { current: run, longest, totalMet, totalWeeks, weeks, thisWeek: weeks[weeks.length - 1] ?? null };
}

// ---------------------------------------------------------------------------
// Düzenleme
// ---------------------------------------------------------------------------

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const clampMin = (min: number, count: number) => (count === 0 ? 0 : Math.max(1, Math.min(count, Math.round(min) || count)));

/** Bulunulan haftanın planını değiştirir. Önceki haftalar eski planla kalır. */
function editCurrentWeek(
  plan: WeeklyPlan,
  now: Date,
  mutate: (version: PlanVersion) => { slots: PlanSlot[]; minSessions: number },
): WeeklyPlan {
  const weekStart = weekStartMs(now);
  const base = versionFor(plan, weekStart) ?? { from: weekStart, slots: [], minSessions: 0 };
  const next = mutate(base);

  const version: PlanVersion = {
    from: weekStart,
    slots: next.slots,
    minSessions: clampMin(next.minSessions, next.slots.length),
  };

  return {
    ...plan,
    versions: [...plan.versions.filter((item) => item.from !== weekStart), version].sort((a, b) => a.from - b.from),
  };
}

export function addSlot(
  plan: WeeklyPlan,
  now: Date,
  data: { day: number; time: string; durationMin: number },
): WeeklyPlan {
  return editCurrentWeek(plan, now, (version) => {
    const allRequired = version.minSessions >= version.slots.length;
    const slots = [...version.slots, { id: newId(), addedAt: now.getTime(), ...data }];
    return { slots, minSessions: allRequired ? slots.length : version.minSessions };
  });
}

export function updateSlot(
  plan: WeeklyPlan,
  now: Date,
  id: string,
  data: { day: number; time: string; durationMin: number },
): WeeklyPlan {
  return editCurrentWeek(plan, now, (version) => ({
    slots: version.slots.map((slot) => (slot.id === id ? { ...slot, ...data } : slot)),
    minSessions: version.minSessions,
  }));
}

export function removeSlot(plan: WeeklyPlan, now: Date, id: string): WeeklyPlan {
  return editCurrentWeek(plan, now, (version) => {
    const slots = version.slots.filter((slot) => slot.id !== id);
    return { slots, minSessions: Math.min(version.minSessions, slots.length) };
  });
}

export function setMinSessions(plan: WeeklyPlan, now: Date, minSessions: number): WeeklyPlan {
  return editCurrentWeek(plan, now, (version) => ({ slots: version.slots, minSessions }));
}

export function toggleSkipThisWeek(plan: WeeklyPlan, now: Date): WeeklyPlan {
  const weekStart = weekStartMs(now);
  const skipped = plan.skipped.includes(weekStart)
    ? plan.skipped.filter((item) => item !== weekStart)
    : [...plan.skipped, weekStart];
  return { ...plan, skipped };
}

/** Depodan okunan, bozuk olabilecek veriyi güvenli hale getirir. */
export function normalizePlan(input: unknown): WeeklyPlan {
  if (!input || typeof input !== "object") return EMPTY_PLAN;
  const raw = input as Partial<WeeklyPlan>;

  const versions = Array.isArray(raw.versions)
    ? raw.versions
        .filter((version) => version && typeof version.from === "number" && Array.isArray(version.slots))
        .map((version) => ({
          from: version.from,
          minSessions: typeof version.minSessions === "number" ? version.minSessions : version.slots.length,
          slots: version.slots
            .filter(
              (slot) =>
                slot &&
                typeof slot.id === "string" &&
                typeof slot.day === "number" &&
                slot.day >= 0 &&
                slot.day <= 6 &&
                typeof slot.time === "string",
            )
            .map((slot) => ({
              id: slot.id,
              day: Math.round(slot.day),
              time: slot.time,
              durationMin: typeof slot.durationMin === "number" ? slot.durationMin : 90,
              addedAt: typeof slot.addedAt === "number" ? slot.addedAt : 0,
            })),
        }))
        .sort((a, b) => a.from - b.from)
    : [];

  const skipped = Array.isArray(raw.skipped) ? raw.skipped.filter((item) => typeof item === "number") : [];

  return { versions, skipped };
}
