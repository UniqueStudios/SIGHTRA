import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";

import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { Button, IconButton, Rule, SectionLabel, Stepper, Txt } from "@/components/ui";
import {
  DAY_NAMES,
  DAY_SHORT,
  addDaysMs,
  addSlot,
  formatTime,
  parseTime,
  removeSlot,
  setMinSessions,
  toggleSkipThisWeek,
  updateSlot,
  versionFor,
  weekStartMs,
} from "@/lib/plan";
import type { PlanSlot, SlotState, WeekStatus, WeeklyPlan, WeeklyStreaks } from "@/lib/plan";
import { fonts, radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Props = {
  topInset: number;
  bottomInset: number;
  plan: WeeklyPlan;
  planStats: WeeklyStreaks;
  onChange: (plan: WeeklyPlan) => void;
  onBack: () => void;
};

const MONTHS = ["OCA", "ŞUB", "MAR", "NİS", "MAY", "HAZ", "TEM", "AĞU", "EYL", "EKİ", "KAS", "ARA"];

const STATUS_LABEL: Record<WeekStatus, string> = {
  met: "TAMAM",
  missed: "KAÇTI",
  pending: "DEVAM",
  skipped: "İZİNLİ",
  empty: "—",
  none: "—",
};

// ---------------------------------------------------------------------------
// Seans ekleme / düzenleme paneli
// ---------------------------------------------------------------------------

type SheetProps = {
  initial: { day: number; slot?: PlanSlot };
  bottomInset: number;
  onCancel: () => void;
  onSave: (data: { day: number; time: string; durationMin: number }) => void;
  onDelete?: () => void;
};

function SlotSheet({ initial, bottomInset, onCancel, onSave, onDelete }: SheetProps) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const start = parseTime(initial.slot?.time ?? "18:00");
  const [day, setDay] = useState(initial.day);
  const [hour, setHour] = useState(start.hour);
  const [minute, setMinute] = useState(start.minute);
  const [duration, setDuration] = useState(initial.slot?.durationMin ?? 90);

  const endTotal = hour * 60 + minute + duration;
  const endLabel = formatTime(Math.floor(endTotal / 60) % 24, endTotal % 60);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={s.sheetRoot} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={s.backdrop} onPress={onCancel} />

        <View style={[s.sheet, { paddingBottom: bottomInset + space.lg }]}>
          <Txt v="label">{initial.slot ? "Seansı düzenle" : "Yeni seans"}</Txt>
          <Txt v="numL" style={s.sheetTime}>
            {formatTime(hour, minute)} – {endLabel}
          </Txt>

          <View style={s.dayChips}>
            {DAY_SHORT.map((label, index) => (
              <Pressable key={label} onPress={() => setDay(index)} style={[s.dayChip, index === day && s.dayChipActive]}>
                <Text style={[s.dayChipText, index === day && s.dayChipTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </View>

          <Rule style={{ marginTop: space.md }} />
          <Stepper label="Saat" value={hour} min={0} max={23} display={(value) => String(value).padStart(2, "0")} onChange={setHour} />
          <Rule />
          <Stepper label="Dakika" value={minute} min={0} max={55} step={5} display={(value) => String(value).padStart(2, "0")} onChange={setMinute} />
          <Rule />
          <Stepper label="Süre" value={duration} min={30} max={240} step={15} display={(value) => `${value} dk`} onChange={setDuration} />
          <Rule />

          <Txt v="caption" style={s.sheetNote}>
            Bu saatten 1 saat önce ile bitişten 2 saat sonra arasında kaydettiğin antrenman seansı tamamlar.
          </Txt>

          <View style={s.sheetActions}>
            {onDelete && <IconButton icon="trash" bordered color={c.red} onPress={onDelete} />}
            <Button label="Vazgeç" variant="outline" compact onPress={onCancel} style={{ flex: 1 }} />
            <Button
              label="Kaydet"
              icon="check"
              compact
              onPress={() => onSave({ day, time: formatTime(hour, minute), durationMin: duration })}
              style={{ flex: 1.4 }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Ekran
// ---------------------------------------------------------------------------

export function PlanScreen({ topInset, bottomInset, plan, planStats, onChange, onBack }: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const now = new Date();

  const [editing, setEditing] = useState<{ day: number; slot?: PlanSlot } | null>(null);

  const thisWeekStart = weekStartMs(now);
  const version = versionFor(plan, thisWeekStart);
  const slots = version?.slots ?? [];
  const minSessions = version?.minSessions ?? 0;
  const skipped = plan.skipped.includes(thisWeekStart);
  const thisWeek = planStats.thisWeek;

  const stateOf = (id: string): SlotState | undefined => thisWeek?.slots.find((item) => item.slot.id === id)?.state;

  const stateColor = (state?: SlotState) =>
    state === "done" ? c.go : state === "missed" ? c.red : state === "open" ? c.yellow : c.border;

  const history = planStats.weeks.slice(-8).reverse();

  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottomInset + space.xxl }}>
        <PageHeader
          title="Haftalık program"
          subtitle="Planladığın gün ve saatlerde antrenman yaptıkça hafta serin büyür."
          topInset={topInset}
          onBack={onBack}
          rule={false}
        />

        <View style={s.meter}>
          <View style={s.meterMain}>
            <Txt v="label">Hafta serisi</Txt>
            <Txt v="numXL" style={s.meterValue} color={planStats.current > 0 ? c.yellow : c.text}>
              {planStats.current}
            </Txt>
          </View>
          <Rule vertical />
          <View style={s.meterSide}>
            <View style={s.meterCell}>
              <Txt v="label">En uzun</Txt>
              <Txt v="numM">{planStats.longest}</Txt>
            </View>
            <Rule />
            <View style={s.meterCell}>
              <Txt v="label">Tamamlanan</Txt>
              <Txt v="numM">{planStats.totalMet}/{planStats.totalWeeks}</Txt>
            </View>
            <Rule />
            <View style={s.meterCell}>
              <Txt v="label">Bu hafta</Txt>
              <Txt v="numM">{thisWeek && thisWeek.required > 0 ? `${thisWeek.done}/${thisWeek.required}` : "–"}</Txt>
            </View>
          </View>
        </View>

        <SectionLabel title="Program" />
        <Rule />
        {DAY_NAMES.map((name, day) => {
          const daySlots = slots.filter((slot) => slot.day === day).sort((a, b) => a.time.localeCompare(b.time));

          return (
            <View key={name}>
              <View style={s.dayRow}>
                <View style={s.dayName}>
                  <Txt v="heading" style={{ fontSize: 14 }}>{name}</Txt>
                </View>

                <View style={s.slotWrap}>
                  {daySlots.length === 0 && <Txt v="caption">Dinlenme</Txt>}
                  {daySlots.map((slot) => {
                    const state = stateOf(slot.id);

                    return (
                      <Pressable
                        key={slot.id}
                        onPress={() => setEditing({ day, slot })}
                        style={[s.slotChip, { borderColor: stateColor(state) }]}
                      >
                        {state === "done" && <Icon name="check" size={13} color={c.go} strokeWidth={2.4} />}
                        <Txt v="numS">{slot.time}</Txt>
                        <Txt v="mono" style={{ fontSize: 10 }}>{slot.durationMin} dk</Txt>
                      </Pressable>
                    );
                  })}
                </View>

                <IconButton icon="plus" color={c.blue} onPress={() => setEditing({ day })} />
              </View>
              <Rule />
            </View>
          );
        })}

        <SectionLabel title="Hedef" />
        <View style={s.padded}>
          <Stepper
            label="Haftada en az"
            hint="Bu kadar seans tamamlanırsa hafta başarılı sayılır."
            value={minSessions || 1}
            min={1}
            max={Math.max(slots.length, 1)}
            disabled={slots.length === 0}
            display={(value) => `${value} seans`}
            onChange={(value) => onChange(setMinSessions(plan, now, value))}
          />
          <Rule />

          <View style={s.switchRow}>
            <View style={{ flex: 1, paddingRight: space.md }}>
              <Txt v="heading" style={{ fontSize: 14 }}>Bu haftayı izinli say</Txt>
              <Txt v="caption" style={{ marginTop: 2 }}>Hastalık, sakatlık ya da seyahat için. Seriyi bozmaz, saymaz da.</Txt>
            </View>
            <Switch
              value={skipped}
              disabled={plan.versions.length === 0}
              onValueChange={() => onChange(toggleSkipThisWeek(plan, now))}
              trackColor={{ true: c.blue, false: c.border }}
            />
          </View>
          <Rule />
        </View>

        <SectionLabel title="Son haftalar" />
        {history.length === 0 ? (
          <View style={s.empty}>
            <Txt v="caption">Program kurduğunda haftalık sonuçlar burada görünür.</Txt>
          </View>
        ) : (
          <>
            <Rule />
            {history.map((week) => {
              const startDate = new Date(week.weekStart);
              const endDate = new Date(addDaysMs(week.weekStart, 6));
              const color =
                week.status === "met" ? c.go : week.status === "missed" ? c.red : week.status === "pending" ? c.yellow : c.textMuted;

              return (
                <View key={week.weekStart}>
                  <View style={s.historyRow}>
                    <View style={{ flex: 1 }}>
                      <Txt v="numS">
                        {startDate.getDate()}–{endDate.getDate()} {MONTHS[endDate.getMonth()]}
                      </Txt>
                      <View style={s.dots}>
                        {week.slots
                          .filter((item) => item.state !== "excluded")
                          .map((item) => (
                            <View
                              key={item.slot.id}
                              style={[
                                s.dot,
                                item.state === "done"
                                  ? { backgroundColor: c.go, borderColor: c.go }
                                  : item.state === "missed"
                                    ? { backgroundColor: c.red, borderColor: c.red }
                                    : { borderColor: c.blue },
                              ]}
                            />
                          ))}
                      </View>
                    </View>
                    <Txt v="numS" style={{ marginRight: space.md }}>
                      {week.required > 0 ? `${week.done}/${week.required}` : ""}
                    </Txt>
                    <Txt v="label" color={color} style={{ minWidth: 56, textAlign: "right" }}>
                      {STATUS_LABEL[week.status]}
                    </Txt>
                  </View>
                  <Rule />
                </View>
              );
            })}
          </>
        )}

        <Txt v="caption" style={s.footnote}>
          Program değişiklikleri bulunduğun haftadan itibaren geçerli olur, geçmiş haftalar eski planla değerlendirilir.
          Süresi çoktan geçmiş bir seansı sonradan eklersen o seans kaçırılmış sayılmaz.
        </Txt>
      </ScrollView>

      {editing && (
        <SlotSheet
          key={editing.slot?.id ?? `new-${editing.day}`}
          initial={editing}
          bottomInset={bottomInset}
          onCancel={() => setEditing(null)}
          onSave={(data) => {
            onChange(editing.slot ? updateSlot(plan, now, editing.slot.id, data) : addSlot(plan, now, data));
            setEditing(null);
          }}
          onDelete={
            editing.slot
              ? () => {
                  onChange(removeSlot(plan, now, editing.slot!.id));
                  setEditing(null);
                }
              : undefined
          }
        />
      )}
    </>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    meter: {
      flexDirection: "row",
      marginHorizontal: space.gutter,
      marginTop: space.lg,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.lg,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
    meterMain: { flex: 1.1, padding: space.lg, justifyContent: "center" },
    meterValue: { fontSize: 64, lineHeight: 68 },
    meterSide: { flex: 1 },
    meterCell: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.md, paddingVertical: space.md },

    dayRow: { flexDirection: "row", alignItems: "center", paddingLeft: space.gutter, paddingRight: space.sm, paddingVertical: space.sm, minHeight: 60 },
    dayName: { width: 96 },
    slotWrap: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: space.sm, alignItems: "center" },
    slotChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: space.md,
      paddingVertical: 8,
      borderRadius: radius.md - 2,
      borderWidth: 1,
      backgroundColor: c.surface,
    },

    padded: { paddingHorizontal: space.gutter },
    switchRow: { flexDirection: "row", alignItems: "center", paddingVertical: space.md },

    empty: {
      marginHorizontal: space.gutter,
      padding: space.xl,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.border,
      borderRadius: radius.lg,
    },
    historyRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: space.gutter, paddingVertical: space.md },
    dots: { flexDirection: "row", gap: 4, marginTop: 6 },
    dot: { width: 10, height: 10, borderRadius: 2, borderWidth: 1.5, backgroundColor: "transparent" },
    footnote: { paddingHorizontal: space.gutter, marginTop: space.xl },

    sheetRoot: { flex: 1, justifyContent: "flex-end" },
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: c.overlay },
    sheet: {
      backgroundColor: c.bg,
      borderTopLeftRadius: radius.lg + 2,
      borderTopRightRadius: radius.lg + 2,
      borderWidth: 1,
      borderColor: c.border,
      padding: space.gutter,
    },
    sheetTime: { marginTop: space.xs },
    dayChips: { flexDirection: "row", gap: 4, marginTop: space.lg },
    dayChip: { flex: 1, height: 38, borderRadius: radius.md - 2, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center" },
    dayChipActive: { borderColor: c.blue, backgroundColor: c.blueSoft },
    dayChipText: { fontFamily: fonts.mono.medium, fontSize: 11, color: c.textMuted },
    dayChipTextActive: { color: c.blue, fontFamily: fonts.mono.bold },
    sheetNote: { marginTop: space.md },
    sheetActions: { flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: space.lg },
  });
