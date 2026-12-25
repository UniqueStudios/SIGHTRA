import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomNav } from "@/components/bottom-nav";
import type { NavId } from "@/components/bottom-nav";
import { PageHeader } from "@/components/page-header";
import { SaveSheet } from "@/components/save-sheet";
import { ScoringView } from "@/components/scoring-view";
import { ScreenFade } from "@/components/screen-fade";
import { SuccessBurst, TargetLoader } from "@/components/target-art";
import { TimerScreenBody } from "@/components/timer-panel";
import { useShotEditor } from "@/hooks/use-shot-editor";
import {
  INDOOR_ARROWS_PER_END,
  INDOOR_GROUP_SIZE,
  OUTDOOR_GROUP_SIZE,
  indoorTargets,
  newRecordLabels,
  optionsFromMinimum,
  outdoorFaces,
  personalRecords,
  recentAverages,
  recordGroupSize,
  recordMinimum,
  scoreDistribution,
  shotFields,
  shotsFromRecord,
  summarize,
  weeklyArrows,
} from "@/lib/archery";
import {
  clearSession,
  deleteTraining,
  getAccount,
  getSession,
  getPlan,
  getTimerConfig,
  getTrainings,
  savePlan,
  saveTimerConfig,
  saveTraining,
  updateTraining,
} from "@/lib/storage";
import type { Shot } from "@/lib/archery";
import type { Account, NewTraining, TrainingRecord } from "@/lib/storage";
import { EMPTY_PLAN, weeklyStreaks } from "@/lib/plan";
import type { WeeklyPlan } from "@/lib/plan";
import { refereeFaceForIndoorTarget } from "@/lib/referee";
import { DEFAULT_TIMER_CONFIG } from "@/lib/timer";
import type { TimerConfig } from "@/lib/timer";
import { CounterScreen } from "@/screens/counter";
import { DetailScreen } from "@/screens/detail";
import { HomeScreen } from "@/screens/home";
import { MenuScreen } from "@/screens/menu";
import { PlanScreen } from "@/screens/plan";
import { ProfileScreen } from "@/screens/profile";
import { RefereeScreen } from "@/screens/referee";
import type { RefereeContext } from "@/screens/referee";
import { IndoorSetup, OutdoorSetup } from "@/screens/setup";
import { StatsScreen } from "@/screens/stats";
import { useTheme } from "@/theme/theme";

type Screen =
  | "home"
  | "menu"
  | "counter"
  | "indoor"
  | "outdoor"
  | "timer"
  | "stats"
  | "detail"
  | "edit"
  | "profile"
  | "referee"
  | "plan";
type IndoorStage = "distance" | "target" | "scoring";
type OutdoorStage = "distance" | "face" | "format" | "scoring";

type PendingSave = {
  key: number;
  summary: string;
  build: (meta: { note: string; tags: string[] }) => NewTraining;
  after: () => void;
};

const confirmDiscard = (
  hasData: boolean,
  onConfirm: () => void,
  message = "Antrenmanı kaydetmeden çıkarsan girdiğin puanlar silinecek.",
) => {
  if (!hasData) {
    onConfirm();
    return;
  }

  Alert.alert("Kaydedilmemiş değişiklikler", message, [
    { text: "Devam Et", style: "cancel" },
    { text: "Çık", style: "destructive", onPress: onConfirm },
  ]);
};

export default function Dashboard() {
  const { username: usernameParam } = useLocalSearchParams<{ username?: string | string[] }>();
  const paramUsername = Array.isArray(usernameParam) ? usernameParam[0] : usernameParam;

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { c } = useTheme();

  const [username, setUsername] = useState<string | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [records, setRecords] = useState<TrainingRecord[]>([]);
  const [timerConfig, setTimerConfig] = useState<TimerConfig>(DEFAULT_TIMER_CONFIG);
  const [loading, setLoading] = useState(true);

  const [screen, setScreen] = useState<Screen>("home");
  const [arrowCount, setArrowCount] = useState(0);
  const [pendingSave, setPendingSave] = useState<PendingSave | null>(null);
  const [success, setSuccess] = useState<{ title: string; lines: string[] } | null>(null);

  // İç mekan
  const [indoorStage, setIndoorStage] = useState<IndoorStage>("distance");
  const [indoorDistance, setIndoorDistance] = useState<number | null>(null);
  const [indoorTarget, setIndoorTarget] = useState("");

  // Dış mekan
  const [outdoorStage, setOutdoorStage] = useState<OutdoorStage>("distance");
  const [outdoorDistance, setOutdoorDistance] = useState<number | null>(null);
  const [outdoorFaceId, setOutdoorFaceId] = useState<string | null>(null);
  const [outdoorArrowsPerEnd, setOutdoorArrowsPerEnd] = useState(6);
  const [outdoorGoal, setOutdoorGoal] = useState<number | null>(72);

  // Kayıt ayrıntısı
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailBack, setDetailBack] = useState<Screen>("home");
  const [detailNote, setDetailNote] = useState("");
  const [detailTags, setDetailTags] = useState<string[]>([]);
  const [timerBack, setTimerBack] = useState<Screen>("home");
  const [refereeCtx, setRefereeCtx] = useState<RefereeContext>({});
  const [refereeBack, setRefereeBack] = useState<Screen>("menu");
  const [plan, setPlan] = useState<WeeklyPlan>(EMPTY_PLAN);
  const [planBack, setPlanBack] = useState<Screen>("home");
  const [burst, setBurst] = useState(0);

  const indoor = useShotEditor();
  const outdoor = useShotEditor(outdoorGoal);
  const edit = useShotEditor();

  const savingRef = useRef(false);
  const dismissSuccess = useCallback(() => setSuccess(null), []);

  // Hesabı, kayıtlı antrenmanları ve süre ayarlarını yükle
  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const key = paramUsername || (await getSession());

        if (!key) {
          router.replace("/");
          return;
        }

        const [loadedAccount, loadedRecords, loadedTimer, loadedPlan] = await Promise.all([
          getAccount(key),
          getTrainings(key),
          getTimerConfig().catch(() => DEFAULT_TIMER_CONFIG),
          getPlan(key).catch(() => EMPTY_PLAN),
        ]);

        if (!active) return;

        if (!loadedAccount) {
          await clearSession();
          router.replace("/");
          return;
        }

        setAccount(loadedAccount);
        setUsername(loadedAccount.username);
        setRecords(loadedRecords);
        setTimerConfig(loadedTimer);
        setPlan(loadedPlan);
      } catch {
        if (active) {
          if (paramUsername) setUsername(paramUsername);
          Alert.alert("Hata", "Kayıtlı veriler yüklenemedi.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [paramUsername, router]);

  const name = account?.displayName || paramUsername || "Okçu";

  const stats = useMemo(() => summarize(records), [records]);
  const pr = useMemo(() => personalRecords(records), [records]);
  // Ekran değişince yeniden hesaplanır, böylece seans pencereleri güncel kalır.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const planStats = useMemo(() => weeklyStreaks(plan, records, new Date()), [plan, records, screen]);
  const averages = useMemo(() => recentAverages(records, 12), [records]);
  const weekly = useMemo(() => weeklyArrows(records, 8), [records]);
  const distribution = useMemo(() => scoreDistribution(records), [records]);

  const openPlan = (from: Screen) => {
    setPlanBack(from);
    setScreen("plan");
  };

  const handlePlanChange = (next: WeeklyPlan) => {
    setPlan(next);
    if (username) savePlan(username, next).catch(() => Alert.alert("Hata", "Program kaydedilemedi."));
  };

  const addArrow = () => {
    const next = arrowCount + 1;
    setArrowCount(next);
    if (next % 60 === 0) setBurst((previous) => previous + 1);
  };

  const openTimer = (from: Screen) => {
    setTimerBack(from);
    setScreen("timer");
  };

  /** Dijital hakemi açar. Antrenmandan açılırsa sonuç seçili oka yazılabilir. */
  const openReferee = (back: Screen, context: RefereeContext = {}) => {
    setRefereeBack(back);
    setRefereeCtx(context);
    setScreen("referee");
  };

  /** Seçili okun puanına göre şüpheli çizgiyi tahmin eder: örn. 8 yazılmış ok için 9/8 çizgisi. */
  const guessLineId = (shot: Shot | undefined, minimum: number) => {
    if (!shot || shot.x || shot.value === 10) return "x";
    if (shot.value === 0) return String(minimum);
    return String(shot.value + 1);
  };

  const refereeFromEditor = (
    back: Screen,
    editor: { shots: Shot[]; selected: number | null; replaceSelected: (shot: Shot) => void },
    faceId: string | undefined,
    minimum: number,
  ) => {
    const shot = editor.selected === null ? undefined : editor.shots[editor.selected];

    openReferee(back, {
      faceId,
      lockFace: faceId !== undefined,
      lineId: guessLineId(shot, minimum),
      onApply: (result) => {
        editor.replaceSelected(result);
        setScreen(back);
      },
    });
  };

  const handleTimerChange = (config: TimerConfig) => {
    setTimerConfig(config);
    saveTimerConfig(config).catch(() => {});
  };

  // KAYIT İŞLEMLERİ

  const persistRecord = async (training: NewTraining) => {
    if (!username || savingRef.current) return null;

    savingRef.current = true;

    try {
      const saved = await saveTraining(username, training);
      setRecords((previous) => [saved, ...previous]);
      return saved;
    } catch {
      Alert.alert("Kayıt başarısız", "Antrenman kaydedilemedi. Lütfen tekrar dene.");
      return null;
    } finally {
      savingRef.current = false;
    }
  };

  /** Not ve etiket panelini açar; onaylanınca kaydeder. */
  const requestSave = (summary: string, build: PendingSave["build"], after: () => void) =>
    setPendingSave({ key: Date.now(), summary, build, after });

  const confirmSave = async (meta: { note: string; tags: string[] }) => {
    if (!pendingSave) return;

    const { build, after, summary } = pendingSave;
    const previous = records;
    const saved = await persistRecord(build(meta));

    if (!saved) return;

    const labels = saved.type === "technical" ? [] : newRecordLabels(previous, saved);

    setPendingSave(null);
    after();
    setSuccess(
      labels.length > 0
        ? { title: "Yeni rekor", lines: labels }
        : { title: "Antrenman kaydedildi", lines: [summary] },
    );
  };

  const handleLogout = () => {
    Alert.alert("Çıkış yap", "Hesabından çıkış yapmak istiyor musun?", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Çıkış Yap",
        style: "destructive",
        onPress: async () => {
          try {
            await clearSession();
          } finally {
            router.replace("/");
          }
        },
      },
    ]);
  };

  // KAYIT AYRINTISI VE DÜZENLEME

  const detailRecord = records.find((record) => record.id === detailId) ?? null;

  const openDetail = (record: TrainingRecord, back: Screen) => {
    setDetailId(record.id);
    setDetailBack(back);
    setDetailNote(record.note ?? "");
    setDetailTags(record.tags ?? []);
    setScreen("detail");
  };

  const detailDirty =
    detailRecord !== null &&
    (detailNote.trim() !== (detailRecord.note ?? "") ||
      JSON.stringify(detailTags) !== JSON.stringify(detailRecord.tags ?? []));

  const saveDetailNote = async () => {
    if (!username || !detailRecord) return;

    try {
      setRecords(
        await updateTraining(username, detailRecord.id, {
          note: detailNote.trim() || undefined,
          tags: detailTags,
        }),
      );
      setSuccess({ title: "Not güncellendi", lines: [] });
    } catch {
      Alert.alert("Hata", "Not kaydedilemedi.");
    }
  };

  const deleteDetailRecord = () => {
    if (!username || !detailRecord) return;

    Alert.alert("Kaydı sil", "Bu antrenman kaydı kalıcı olarak silinecek.", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: async () => {
          try {
            setRecords(await deleteTraining(username, detailRecord.id));
            setScreen(detailBack);
          } catch {
            Alert.alert("Hata", "Kayıt silinemedi.");
          }
        },
      },
    ]);
  };

  const openEdit = (record: TrainingRecord) => {
    edit.reset(shotsFromRecord(record));
    setScreen("edit");
  };

  const editChanged =
    detailRecord !== null &&
    JSON.stringify(edit.shots) !== JSON.stringify(shotsFromRecord(detailRecord));

  const saveEdit = async () => {
    if (!username || !detailRecord || edit.shots.length === 0) return;

    try {
      setRecords(await updateTraining(username, detailRecord.id, shotFields(edit.shots)));
      setScreen("detail");
    } catch {
      Alert.alert("Hata", "Değişiklikler kaydedilemedi.");
    }
  };

  // TEKNİK ANTRENMAN

  const resetCounter = () => {
    Alert.alert("Sayacı sıfırla", "Tüm ok sayısını sıfırlamak istediğine emin misin?", [
      { text: "Vazgeç", style: "cancel" },
      { text: "Sıfırla", style: "destructive", onPress: () => setArrowCount(0) },
    ]);
  };

  const saveCounter = () => {
    if (arrowCount === 0) return;

    const count = arrowCount;

    requestSave(
      `${count} ok`,
      (meta) => ({
        type: "technical",
        distance: null,
        target: "Teknik Antrenman",
        arrowsPerEnd: 0,
        scores: [],
        arrowCount: count,
        total: 0,
        note: meta.note || undefined,
        tags: meta.tags,
      }),
      () => {
        setArrowCount(0);
        setScreen("home");
      },
    );
  };

  // İÇ MEKAN ANTRENMANI

  const startIndoor = () => {
    indoor.reset();
    setIndoorDistance(null);
    setIndoorTarget("");
    setIndoorStage("distance");
    setScreen("indoor");
  };

  const handleIndoorBack = () => {
    if (indoorStage === "distance") {
      setScreen("menu");
    } else if (indoorStage === "target") {
      setIndoorStage("distance");
    } else {
      confirmDiscard(indoor.shots.length > 0, () => {
        indoor.reset();
        setIndoorStage("target");
      });
    }
  };

  const saveIndoor = () => {
    if (indoor.shots.length === 0 || indoorDistance === null) return;

    const fields = shotFields(indoor.shots);
    const distance = indoorDistance;
    const target = indoorTarget;

    requestSave(
      `${fields.arrowCount} ok · ${fields.total} puan`,
      (meta) => ({
        type: "indoor",
        distance,
        target,
        arrowsPerEnd: INDOOR_ARROWS_PER_END,
        ...fields,
        note: meta.note || undefined,
        tags: meta.tags,
      }),
      () => {
        indoor.reset();
        setScreen("home");
      },
    );
  };

  // DIŞ MEKAN ANTRENMANI

  const outdoorFace = outdoorFaces.find((face) => face.id === outdoorFaceId);

  const startOutdoor = () => {
    outdoor.reset();
    setOutdoorDistance(null);
    setOutdoorFaceId(null);
    setOutdoorStage("distance");
    setScreen("outdoor");
  };

  const selectOutdoorDistance = (distance: number) => {
    setOutdoorDistance(distance);
    setOutdoorArrowsPerEnd(distance >= 50 ? 6 : 3);
    setOutdoorGoal(distance === 70 ? 72 : 36);
    setOutdoorStage("face");
  };

  const handleOutdoorBack = () => {
    if (outdoorStage === "distance") {
      setScreen("menu");
    } else if (outdoorStage === "face") {
      setOutdoorStage("distance");
    } else if (outdoorStage === "format") {
      setOutdoorStage("face");
    } else {
      confirmDiscard(outdoor.shots.length > 0, () => {
        outdoor.reset();
        setOutdoorStage("format");
      });
    }
  };

  const saveOutdoor = () => {
    if (outdoor.shots.length === 0 || outdoorDistance === null || !outdoorFace) return;

    const fields = shotFields(outdoor.shots);
    const distance = outdoorDistance;
    const target = outdoorFace.title;
    const perEnd = outdoorArrowsPerEnd;

    requestSave(
      `${fields.arrowCount} ok · ${fields.total} puan`,
      (meta) => ({
        type: "outdoor",
        distance,
        target,
        arrowsPerEnd: perEnd,
        ...fields,
        note: meta.note || undefined,
        tags: meta.tags,
      }),
      () => {
        outdoor.reset();
        setScreen("home");
      },
    );
  };

  // GÖRÜNÜM

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: "center", justifyContent: "center" }}>
        <TargetLoader />
      </View>
    );
  }

  const navScreens: Screen[] = ["home", "menu", "stats", "profile"];
  const showNavigation = navScreens.includes(screen);
  const fadeKey = `${screen}-${indoorStage}-${outdoorStage}`;
  const detailScored = detailRecord !== null && detailRecord.type !== "technical";

  const renderContent = () => {
    switch (screen) {
      case "home":
        return (
          <HomeScreen
            topInset={insets.top}
            name={name}
            stats={stats}
            planStats={planStats}
            hasPlan={plan.versions.length > 0}
            onPlan={() => openPlan("home")}
            records={records}
            onNewTraining={() => setScreen("menu")}
            onTimer={() => openTimer("home")}
            onStats={() => setScreen("stats")}
            onProfile={() => setScreen("profile")}
            onOpenRecord={(record) => openDetail(record, "home")}
          />
        );

      case "menu":
        return (
          <MenuScreen
            topInset={insets.top}
            onBack={() => setScreen("home")}
            onIndoor={startIndoor}
            onOutdoor={startOutdoor}
            onCounter={() => setScreen("counter")}
            onTimer={() => openTimer("menu")}
            onReferee={() => openReferee("menu")}
          />
        );

      case "timer":
        return (
          <View style={{ flex: 1 }}>
            <PageHeader
              title="Süre sayacı"
              subtitle="2 korna · hazırlık · 1 korna · atış · 3 korna"
              topInset={insets.top}
              onBack={() => setScreen(timerBack)}
              rule={false}
            />
            <TimerScreenBody config={timerConfig} onChange={handleTimerChange} bottomInset={insets.bottom} />
          </View>
        );

      case "counter":
        return (
          <CounterScreen
            topInset={insets.top}
            bottomInset={insets.bottom}
            count={arrowCount}
            burst={burst}
            onAdd={addArrow}
            onUndo={() => setArrowCount((previous) => Math.max(0, previous - 1))}
            onReset={resetCounter}
            onSave={saveCounter}
            onBack={() =>
              confirmDiscard(
                arrowCount > 0,
                () => {
                  setArrowCount(0);
                  setScreen("menu");
                },
                "Kaydetmeden çıkarsan ok sayın silinecek.",
              )
            }
          />
        );

      case "indoor":
        return indoorStage !== "scoring" ? (
          <IndoorSetup
            stage={indoorStage}
            topInset={insets.top}
            onBack={handleIndoorBack}
            onPickDistance={(distance) => {
              setIndoorDistance(distance);
              setIndoorStage("target");
            }}
            onPickTarget={(target) => {
              setIndoorTarget(target);
              setIndoorStage("scoring");
            }}
          />
        ) : (
          <ScoringView
            heading="İÇ MEKAN"
            info={`${indoorDistance} M · ${indoorTarget}`}
            options={optionsFromMinimum(indoorTargets.find((item) => item.name === indoorTarget)?.minimum ?? 1)}
            shots={indoor.shots}
            arrowsPerEnd={INDOOR_ARROWS_PER_END}
            groupSize={INDOOR_GROUP_SIZE}
            goal={null}
            selectedIndex={indoor.selected}
            topInset={insets.top}
            bottomInset={insets.bottom}
            onSelect={indoor.setSelected}
            onAdd={indoor.press}
            onUndo={indoor.remove}
            onSave={saveIndoor}
            onBack={handleIndoorBack}
            onReferee={() =>
              refereeFromEditor(
                "indoor",
                indoor,
                refereeFaceForIndoorTarget(indoorTarget),
                indoorTargets.find((item) => item.name === indoorTarget)?.minimum ?? 1,
              )
            }
            timer={{ config: timerConfig, onChange: handleTimerChange, suggestedPresetId: "rank3" }}
          />
        );

      case "outdoor":
        return outdoorStage !== "scoring" ? (
          <OutdoorSetup
            stage={outdoorStage}
            topInset={insets.top}
            distance={outdoorDistance}
            faceId={outdoorFaceId}
            arrowsPerEnd={outdoorArrowsPerEnd}
            goal={outdoorGoal}
            onBack={handleOutdoorBack}
            onPickDistance={selectOutdoorDistance}
            onPickFace={(id) => {
              setOutdoorFaceId(id);
              setOutdoorStage("format");
            }}
            onChangeEnd={setOutdoorArrowsPerEnd}
            onChangeGoal={setOutdoorGoal}
            onStart={() => {
              outdoor.reset();
              setOutdoorStage("scoring");
            }}
          />
        ) : (
          outdoorFace && (
            <ScoringView
              heading="DIŞ MEKAN"
              info={`${outdoorDistance} M · ${outdoorFace.title} · ${outdoorArrowsPerEnd} OK/SERİ`}
              options={optionsFromMinimum(outdoorFace.minimum)}
              shots={outdoor.shots}
              arrowsPerEnd={outdoorArrowsPerEnd}
              groupSize={OUTDOOR_GROUP_SIZE}
              goal={outdoorGoal}
              selectedIndex={outdoor.selected}
              topInset={insets.top}
              bottomInset={insets.bottom}
              onSelect={outdoor.setSelected}
              onAdd={outdoor.press}
              onUndo={outdoor.remove}
              onSave={saveOutdoor}
              onBack={handleOutdoorBack}
              onReferee={() => refereeFromEditor("outdoor", outdoor, outdoorFace.id, outdoorFace.minimum)}
              timer={{
                config: timerConfig,
                onChange: handleTimerChange,
                suggestedPresetId: outdoorArrowsPerEnd === 6 ? "rank6" : "rank3",
              }}
            />
          )
        );

      case "stats":
        return (
          <StatsScreen
            topInset={insets.top}
            stats={stats}
            pr={pr}
            planStats={planStats}
            onPlan={() => openPlan("stats")}
            averages={averages}
            weekly={weekly}
            distribution={distribution}
            records={records}
            onOpenRecord={(record) => openDetail(record, "stats")}
          />
        );

      case "detail":
        return detailRecord ? (
          <DetailScreen
            topInset={insets.top}
            record={detailRecord}
            note={detailNote}
            tags={detailTags}
            dirty={detailDirty}
            onBack={() => setScreen(detailBack)}
            onChangeNote={setDetailNote}
            onChangeTags={setDetailTags}
            onSaveNote={saveDetailNote}
            onEdit={() => openEdit(detailRecord)}
            onDelete={deleteDetailRecord}
          />
        ) : null;

      case "edit":
        return detailRecord && detailScored ? (
          <ScoringView
            heading="KAYDI DÜZENLE"
            info={`${detailRecord.distance} M · ${detailRecord.target}`}
            options={optionsFromMinimum(recordMinimum(detailRecord))}
            shots={edit.shots}
            arrowsPerEnd={detailRecord.arrowsPerEnd}
            groupSize={recordGroupSize(detailRecord)}
            goal={null}
            selectedIndex={edit.selected}
            topInset={insets.top}
            bottomInset={insets.bottom}
            saveLabel="Değişiklikleri kaydet"
            onSelect={edit.setSelected}
            onAdd={edit.press}
            onUndo={edit.remove}
            onSave={saveEdit}
            onReferee={() =>
              refereeFromEditor(
                "edit",
                edit,
                detailRecord.type === "outdoor"
                  ? outdoorFaces.find((item) => item.title === detailRecord.target)?.id
                  : refereeFaceForIndoorTarget(detailRecord.target),
                recordMinimum(detailRecord),
              )
            }
            onBack={() =>
              confirmDiscard(
                editChanged,
                () => setScreen("detail"),
                "Kaydetmeden çıkarsan yaptığın değişiklikler silinecek.",
              )
            }
          />
        ) : null;

      case "plan":
        return (
          <PlanScreen
            topInset={insets.top}
            bottomInset={insets.bottom}
            plan={plan}
            planStats={planStats}
            onChange={handlePlanChange}
            onBack={() => setScreen(planBack)}
          />
        );

      case "referee":
        return (
          <RefereeScreen
            topInset={insets.top}
            bottomInset={insets.bottom}
            context={refereeCtx}
            onBack={() => setScreen(refereeBack)}
          />
        );

      case "profile":
        return (
          <ProfileScreen
            topInset={insets.top}
            name={name}
            createdAt={account?.createdAt}
            stats={stats}
            onLogout={handleLogout}
          />
        );
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenFade key={fadeKey}>{renderContent()}</ScreenFade>

      {showNavigation && (
        <BottomNav active={screen as NavId} bottomInset={insets.bottom} onSelect={(id) => setScreen(id)} />
      )}

      {pendingSave && (
        <SaveSheet
          key={pendingSave.key}
          summary={pendingSave.summary}
          bottomInset={insets.bottom}
          onCancel={() => setPendingSave(null)}
          onConfirm={confirmSave}
        />
      )}

      {success && <SuccessBurst title={success.title} lines={success.lines} onDone={dismissSuccess} />}
    </View>
  );
}
