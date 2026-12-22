import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BarChart } from "@/components/charts";
import { NoteEditor } from "@/components/note-editor";
import { RecordCard } from "@/components/record-card";
import { SaveSheet } from "@/components/save-sheet";
import { ScoringView } from "@/components/scoring-view";
import { SeriesList } from "@/components/series-list";
import { TimerScreenBody } from "@/components/timer-panel";
import { useShotEditor } from "@/hooks/use-shot-editor";
import {
  INDOOR_ARROWS_PER_END,
  INDOOR_GROUP_SIZE,
  OUTDOOR_GROUP_SIZE,
  RECORD_LABELS,
  arrowGoals,
  average,
  endSizes,
  formatDate,
  indoorDistances,
  indoorTargets,
  newRecordLabels,
  optionsFromMinimum,
  outdoorDistances,
  outdoorFaces,
  personalRecords,
  recentAverages,
  recordGroupSize,
  recordLabel,
  recordMinimum,
  shotFields,
  shotsFromRecord,
  summarize,
  trainingStreaks,
  weeklyArrows,
} from "@/lib/archery";
import {
  clearSession,
  deleteTraining,
  getAccount,
  getSession,
  getTimerConfig,
  getTrainings,
  saveTimerConfig,
  saveTraining,
  updateTraining,
} from "@/lib/storage";
import type { Account, NewTraining, TrainingRecord } from "@/lib/storage";
import { DEFAULT_TIMER_CONFIG } from "@/lib/timer";
import type { TimerConfig } from "@/lib/timer";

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
  | "profile";
type IndoorStage = "distance" | "target" | "scoring";
type OutdoorStage = "distance" | "face" | "format" | "scoring";

type PendingSave = {
  key: number;
  summary: string;
  build: (meta: { note: string; tags: string[] }) => NewTraining;
  after: () => void;
};

const confettiColors = [
  "#43A5FF",
  "#FFD166",
  "#EF476F",
  "#06D6A0",
  "#FFFFFF",
  "#A78BFA",
];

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

// ---------------------------------------------------------------------------
// Ana bileşen
// ---------------------------------------------------------------------------

export default function Dashboard() {
  const { username: usernameParam } = useLocalSearchParams<{
    username?: string | string[];
  }>();
  const paramUsername = Array.isArray(usernameParam)
    ? usernameParam[0]
    : usernameParam;

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = insets.top + 16;

  const [username, setUsername] = useState<string | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [records, setRecords] = useState<TrainingRecord[]>([]);
  const [timerConfig, setTimerConfig] = useState<TimerConfig>(
    DEFAULT_TIMER_CONFIG,
  );
  const [loading, setLoading] = useState(true);

  const [screen, setScreen] = useState<Screen>("home");
  const [arrowCount, setArrowCount] = useState(0);
  const [pendingSave, setPendingSave] = useState<PendingSave | null>(null);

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

  const indoor = useShotEditor();
  const outdoor = useShotEditor(outdoorGoal);
  const edit = useShotEditor();

  const [confettiValues] = useState(() =>
    Array.from({ length: 28 }, () => new Animated.Value(0)),
  );
  const savingRef = useRef(false);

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

        const [loadedAccount, loadedRecords, loadedTimer] = await Promise.all([
          getAccount(key),
          getTrainings(key),
          getTimerConfig().catch(() => DEFAULT_TIMER_CONFIG),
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
  const streaks = useMemo(() => trainingStreaks(records), [records]);
  const averages = useMemo(() => recentAverages(records, 12), [records]);
  const weekly = useMemo(() => weeklyArrows(records, 8), [records]);

  const openTimer = (from: Screen) => {
    setTimerBack(from);
    setScreen("timer");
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
      Alert.alert(
        "Kayıt başarısız",
        "Antrenman kaydedilemedi. Lütfen tekrar dene.",
      );
      return null;
    } finally {
      savingRef.current = false;
    }
  };

  /** Not ve etiket panelini açar; onaylanınca kaydeder. */
  const requestSave = (
    summary: string,
    build: PendingSave["build"],
    after: () => void,
  ) => setPendingSave({ key: Date.now(), summary, build, after });

  const confirmSave = async (meta: { note: string; tags: string[] }) => {
    if (!pendingSave) return;

    const { build, after, summary } = pendingSave;
    const previous = records;
    const saved = await persistRecord(build(meta));

    if (!saved) return;

    const labels =
      saved.type === "technical" ? [] : newRecordLabels(previous, saved);

    setPendingSave(null);
    after();

    Alert.alert(
      labels.length > 0 ? "🏆 Yeni rekor!" : "Antrenman kaydedildi",
      labels.length > 0 ? labels.join("\n") : summary,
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
      const next = await updateTraining(username, detailRecord.id, {
        note: detailNote.trim() || undefined,
        tags: detailTags,
      });
      setRecords(next);
      Alert.alert("Kaydedildi", "Not ve etiketler güncellendi.");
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
    JSON.stringify(edit.shots) !==
      JSON.stringify(shotsFromRecord(detailRecord));

  const saveEdit = async () => {
    if (!username || !detailRecord || edit.shots.length === 0) return;

    try {
      setRecords(
        await updateTraining(username, detailRecord.id, shotFields(edit.shots)),
      );
      setScreen("detail");
    } catch {
      Alert.alert("Hata", "Değişiklikler kaydedilemedi.");
    }
  };

  // TEKNİK ANTRENMAN

  const playConfetti = () => {
    confettiValues.forEach((value) => value.setValue(0));

    Animated.parallel(
      confettiValues.map((value) =>
        Animated.timing(value, {
          toValue: 1,
          duration: 1100,
          useNativeDriver: true,
        }),
      ),
    ).start();
  };

  const addArrow = () => {
    const nextCount = arrowCount + 1;
    setArrowCount(nextCount);

    if (nextCount % 60 === 0) playConfetti();
  };

  const undoArrow = () => setArrowCount((previous) => Math.max(0, previous - 1));

  const resetCounter = () => {
    Alert.alert(
      "Sayacı Sıfırla",
      "Tüm ok sayısını sıfırlamak istediğine emin misin?",
      [
        { text: "Vazgeç", style: "cancel" },
        {
          text: "Evet, Sıfırla",
          style: "destructive",
          onPress: () => {
            setArrowCount(0);
            confettiValues.forEach((value) => value.setValue(0));
          },
        },
      ],
    );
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
    if (
      outdoor.shots.length === 0 ||
      outdoorDistance === null ||
      !outdoorFace
    ) {
      return;
    }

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

  // ORTAK GÖRÜNÜMLER

  const renderConfetti = () => (
    <View pointerEvents="none" style={styles.confettiLayer}>
      {confettiValues.map((progress, index) => {
        const direction = index % 2 === 0 ? 1 : -1;
        const distance = 45 + (index % 7) * 22;

        return (
          <Animated.View
            key={index}
            style={[
              styles.confettiPiece,
              {
                backgroundColor: confettiColors[index % confettiColors.length],
                opacity: progress.interpolate({
                  inputRange: [0, 0.1, 0.75, 1],
                  outputRange: [0, 1, 1, 0],
                }),
                transform: [
                  {
                    translateX: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, direction * distance],
                    }),
                  },
                  {
                    translateY: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -120 - (index % 5) * 20],
                    }),
                  },
                  {
                    rotate: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: ["0deg", `${direction * 600}deg`],
                    }),
                  },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );

  const renderSetupHeader = (title: string, onBack: () => void) => (
    <View style={[styles.indoorHeader, { paddingTop: topPad }]}>
      <TouchableOpacity onPress={onBack} style={styles.backButton}>
        <Text style={styles.backText}>← Geri</Text>
      </TouchableOpacity>

      <Text style={styles.brand}>SIGHTRA</Text>
      <Text style={styles.counterSubtitle}>{title}</Text>
    </View>
  );

  const renderPageHeader = (
    title: string,
    description: string,
    onBack?: () => void,
  ) => (
    <View style={[styles.pageHeader, { paddingTop: topPad }]}>
      {onBack && (
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>← Geri</Text>
        </TouchableOpacity>
      )}

      <Text style={styles.brand}>SIGHTRA</Text>
      <Text style={styles.pageTitle}>{title}</Text>
      {!!description && <Text style={styles.pageDescription}>{description}</Text>}
    </View>
  );

  const renderNavigation = () => {
    const bottom = Math.max(insets.bottom, 8);

    const items: { id: Screen; icon: string; label: string }[] = [
      { id: "home", icon: "⌂", label: "Ana Sayfa" },
      { id: "menu", icon: "◎", label: "Antrenman" },
      { id: "stats", icon: "▤", label: "İstatistik" },
      { id: "profile", icon: "☰", label: "Profil" },
    ];

    return (
      <View
        style={[
          styles.navigation,
          { height: 64 + bottom, paddingBottom: bottom },
        ]}
      >
        {items.map((item) => {
          const active = screen === item.id;

          return (
            <TouchableOpacity
              key={item.id}
              style={styles.navItem}
              onPress={() => setScreen(item.id)}
            >
              <Text style={active ? styles.navIconActive : styles.navIcon}>
                {item.icon}
              </Text>
              <Text style={active ? styles.navTextActive : styles.navText}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const renderRecordList = (
    list: TrainingRecord[],
    emptyText: string,
    back: Screen,
  ) =>
    list.length === 0 ? (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyIcon}>◎</Text>
        <Text style={styles.emptyTitle}>Henüz kayıt yok</Text>
        <Text style={styles.emptyDescription}>{emptyText}</Text>
      </View>
    ) : (
      list.map((record) => (
        <RecordCard
          key={record.id}
          record={record}
          onPress={(item) => openDetail(item, back)}
        />
      ))
    );

  const renderOptionCard = (
    icon: string,
    title: string,
    description: string,
    onPress: () => void,
  ) => (
    <TouchableOpacity
      style={styles.optionCard}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text style={styles.optionIcon}>{icon}</Text>
      <View style={styles.optionInfo}>
        <Text style={styles.optionTitle}>{title}</Text>
        <Text style={styles.optionDescription}>{description}</Text>
      </View>
      <Text style={styles.arrow}>→</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <StatusBar barStyle="light-content" />
        <ActivityIndicator color="#43A5FF" size="large" />
      </View>
    );
  }

  const showNavigation =
    screen === "home" || screen === "stats" || screen === "profile";

  const indoorOptions = optionsFromMinimum(
    indoorTargets.find((target) => target.name === indoorTarget)?.minimum ?? 1,
  );

  const recommendedFace = outdoorDistances.find(
    (item) => item.value === outdoorDistance,
  )?.face;

  const detailIsScored = detailRecord !== null && detailRecord.type !== "technical";
  const detailXCount = detailRecord?.innerTens?.length ?? 0;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* ANA SAYFA */}

      {screen === "home" && (
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={[styles.header, { paddingTop: topPad }]}>
            <View>
              <Text style={styles.brand}>SIGHTRA</Text>
              <Text style={styles.subtitle}>OKÇULUK PERFORMANS SİSTEMİ</Text>
            </View>

            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {name.charAt(0).toUpperCase()}
              </Text>
            </View>
          </View>

          <View style={styles.welcome}>
            <Text style={styles.muted}>HOŞ GELDİN</Text>
            <Text style={styles.username}>{name}</Text>
            <Text style={styles.description}>
              Bugün hedeflerine bir adım daha yaklaş.
            </Text>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Performans Özeti</Text>
            <Text style={styles.period}>GENEL</Text>
          </View>

          <View style={styles.stats}>
            <View style={styles.statCard}>
              <Text style={styles.statIcon}>◎</Text>
              <Text style={styles.statValue}>{stats.totalArrows}</Text>
              <Text style={styles.statLabel}>TOPLAM ATIŞ</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statIcon}>◷</Text>
              <Text style={styles.statValue}>{stats.trainingCount}</Text>
              <Text style={styles.statLabel}>ANTRENMAN</Text>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Antrenman</Text>
          </View>

          <TouchableOpacity
            style={styles.trainingCard}
            onPress={() => setScreen("menu")}
            activeOpacity={0.8}
          >
            <View style={styles.trainingIcon}>
              <Text style={styles.trainingIconText}>↗</Text>
            </View>

            <View style={styles.trainingInfo}>
              <Text style={styles.trainingTitle}>Yeni Antrenman</Text>
              <Text style={styles.trainingDescription}>
                Yeni bir antrenman kaydı oluştur.
              </Text>
            </View>

            <Text style={styles.arrow}>→</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.trainingCard, styles.trainingCardPlain]}
            onPress={() => openTimer("home")}
            activeOpacity={0.8}
          >
            <View style={[styles.trainingIcon, styles.trainingIconPlain]}>
              <Text style={styles.trainingIconText}>⏱</Text>
            </View>

            <View style={styles.trainingInfo}>
              <Text style={styles.trainingTitle}>Süre Sayacı</Text>
              <Text style={styles.trainingDescription}>
                Kornalı hazırlık ve atış süresi.
              </Text>
            </View>

            <Text style={styles.arrow}>→</Text>
          </TouchableOpacity>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Son Antrenmanlar</Text>

            {records.length > 5 ? (
              <TouchableOpacity onPress={() => setScreen("stats")}>
                <Text style={styles.periodLink}>TÜMÜNÜ GÖR</Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.period}>SON KAYITLAR</Text>
            )}
          </View>

          {renderRecordList(
            records.slice(0, 5),
            "İlk antrenmanını kaydettiğinde burada görüntülenecek.",
            "home",
          )}

          <View style={styles.bottomSpace} />
        </ScrollView>
      )}

      {/* ANTRENMAN MENÜSÜ */}

      {screen === "menu" && (
        <ScrollView showsVerticalScrollIndicator={false}>
          {renderPageHeader(
            "Antrenman Türü",
            "Gerçekleştireceğin antrenmanı seç.",
            () => setScreen("home"),
          )}

          {renderOptionCard("⌂", "İç Mekan", "Salon antrenmanları", startIndoor)}
          {renderOptionCard(
            "☀",
            "Dış Mekan",
            "Açık alan antrenmanları",
            startOutdoor,
          )}
          {renderOptionCard(
            "◎",
            "Teknik Antrenman",
            "Ok sayacı ve teknik çalışmalar",
            () => setScreen("counter"),
          )}
          {renderOptionCard(
            "⏱",
            "Süre Sayacı",
            "Kornalı hazırlık ve atış süresi",
            () => openTimer("menu"),
          )}
        </ScrollView>
      )}

      {/* SÜRE SAYACI */}

      {screen === "timer" && (
        <View style={styles.flexFill}>
          {renderPageHeader(
            "Süre Sayacı",
            "2 korna, hazırlık, 1 korna, atış, 3 korna.",
            () => setScreen(timerBack),
          )}

          <TimerScreenBody
            config={timerConfig}
            onChange={handleTimerChange}
            bottomInset={insets.bottom}
          />
        </View>
      )}

      {/* TEKNİK ANTRENMAN */}

      {screen === "counter" && (
        <View
          style={[
            styles.counterPage,
            { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 },
          ]}
        >
          {renderConfetti()}

          <View style={styles.counterHeader}>
            <TouchableOpacity
              onPress={() =>
                confirmDiscard(
                  arrowCount > 0,
                  () => {
                    setArrowCount(0);
                    setScreen("menu");
                  },
                  "Kaydetmeden çıkarsan ok sayın silinecek.",
                )
              }
              style={styles.backButton}
            >
              <Text style={styles.backText}>← Geri</Text>
            </TouchableOpacity>

            <Text style={styles.brand}>SIGHTRA</Text>
            <Text style={styles.counterSubtitle}>TEKNİK ANTRENMAN</Text>
          </View>

          <View style={styles.counterContent}>
            <Text style={styles.counterLabel}>ATILAN OK SAYISI</Text>

            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={styles.counterNumber}
            >
              {arrowCount}
            </Text>

            <Text style={styles.counterUnit}>OK</Text>

            <TouchableOpacity
              style={styles.counterButton}
              onPress={addArrow}
              activeOpacity={0.75}
            >
              <Text style={styles.counterPlus}>+</Text>
              <Text style={styles.counterButtonText}>OK EKLE</Text>
            </TouchableOpacity>

            <Text style={styles.counterHint}>
              Her dokunuşta bir ok sayılır.
            </Text>

            {arrowCount > 0 && arrowCount % 60 === 0 && (
              <Text style={styles.milestoneText}>
                ✦ {arrowCount} OK TAMAMLANDI! ✦
              </Text>
            )}

            <View style={styles.counterActions}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={undoArrow}
                activeOpacity={0.8}
              >
                <Text style={styles.actionText}>↶ Geri Al</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButton}
                onPress={resetCounter}
                activeOpacity={0.8}
              >
                <Text style={styles.actionText}>⟳ Sıfırla</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.counterSaveButton,
                arrowCount === 0 && styles.dimmed,
              ]}
              onPress={saveCounter}
              disabled={arrowCount === 0}
              activeOpacity={0.8}
            >
              <Text style={styles.saveText}>ANTRENMANI KAYDET</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.counterFooter}>FOCUS. TRACK. IMPROVE.</Text>
        </View>
      )}

      {/* İÇ MEKAN: MESAFE VE HEDEF SEÇİMİ */}

      {screen === "indoor" && indoorStage !== "scoring" && (
        <ScrollView
          style={styles.indoorPage}
          showsVerticalScrollIndicator={false}
        >
          {renderSetupHeader("İÇ MEKAN ANTRENMANI", handleIndoorBack)}

          {indoorStage === "distance" && (
            <View style={styles.setupContainer}>
              <Text style={styles.setupTitle}>Mesafe Seçimi</Text>
              <Text style={styles.setupDescription}>
                Antrenmanını hangi mesafede gerçekleştireceksin?
              </Text>

              {indoorDistances.map((distance) => (
                <TouchableOpacity
                  key={distance}
                  style={styles.setupOption}
                  onPress={() => {
                    setIndoorDistance(distance);
                    setIndoorStage("target");
                  }}
                >
                  <Text style={styles.setupOptionText}>{distance} METRE</Text>
                  <Text style={styles.arrow}>→</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {indoorStage === "target" && (
            <View style={styles.setupContainer}>
              <Text style={styles.setupTitle}>Hedef Kağıdı</Text>
              <Text style={styles.setupDescription}>
                Kullanacağın hedef kağıdını seç.
              </Text>

              {indoorTargets.map((target) => (
                <TouchableOpacity
                  key={target.name}
                  style={styles.setupOption}
                  onPress={() => {
                    setIndoorTarget(target.name);
                    setIndoorStage("scoring");
                  }}
                >
                  <View style={styles.flexFill}>
                    <Text style={styles.setupOptionText}>{target.name}</Text>
                    <Text style={styles.targetSubtext}>
                      {target.minimum === 6
                        ? "6–10 puan bölgeleri"
                        : "1–10 puan bölgeleri"}
                    </Text>
                  </View>

                  <Text style={styles.arrow}>→</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* İÇ MEKAN: PUAN TAKİBİ */}

      {screen === "indoor" && indoorStage === "scoring" && (
        <ScoringView
          heading="İÇ MEKAN ANTRENMANI"
          info={`${indoorDistance} METRE  •  ${indoorTarget}`}
          options={indoorOptions}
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
          timer={{
            config: timerConfig,
            onChange: handleTimerChange,
            suggestedPresetId: "rank3",
          }}
        />
      )}

      {/* DIŞ MEKAN: MESAFE, HEDEF VE SERİ AYARLARI */}

      {screen === "outdoor" && outdoorStage !== "scoring" && (
        <ScrollView
          style={styles.indoorPage}
          showsVerticalScrollIndicator={false}
        >
          {renderSetupHeader("DIŞ MEKAN ANTRENMANI", handleOutdoorBack)}

          {outdoorStage === "distance" && (
            <View style={styles.setupContainer}>
              <Text style={styles.setupTitle}>Mesafe Seçimi</Text>
              <Text style={styles.setupDescription}>
                Açık alanda hangi mesafeden atış yapacaksın?
              </Text>

              {outdoorDistances.map((item) => (
                <TouchableOpacity
                  key={item.value}
                  style={styles.setupOption}
                  onPress={() => selectOutdoorDistance(item.value)}
                >
                  <View style={styles.flexFill}>
                    <Text style={styles.setupOptionText}>
                      {item.value} METRE
                    </Text>
                    <Text style={styles.targetSubtext}>{item.hint}</Text>
                  </View>

                  <Text style={styles.arrow}>→</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {outdoorStage === "face" && (
            <View style={styles.setupContainer}>
              <Text style={styles.setupTitle}>Hedef Yüzü</Text>
              <Text style={styles.setupDescription}>
                {outdoorDistance} metre için kullanacağın hedef yüzünü seç.
              </Text>

              {outdoorFaces.map((face) => (
                <TouchableOpacity
                  key={face.id}
                  style={styles.setupOption}
                  onPress={() => {
                    setOutdoorFaceId(face.id);
                    setOutdoorStage("format");
                  }}
                >
                  <View style={styles.flexFill}>
                    <Text style={styles.setupOptionText}>{face.title}</Text>
                    <Text style={styles.targetSubtext}>{face.subtitle}</Text>
                    {face.id === recommendedFace && (
                      <Text style={styles.recommendedText}>ÖNERİLEN</Text>
                    )}
                  </View>

                  <Text style={styles.arrow}>→</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {outdoorStage === "format" && (
            <View style={styles.setupContainer}>
              <Text style={styles.setupTitle}>Seri Ayarları</Text>
              <Text style={styles.setupDescription}>
                {outdoorDistance} metre · {outdoorFace?.title}
              </Text>

              <Text style={styles.groupLabel}>SERİ BAŞINA OK</Text>
              <View style={styles.chipRow}>
                {endSizes.map((size) => (
                  <TouchableOpacity
                    key={size}
                    style={[
                      styles.chip,
                      outdoorArrowsPerEnd === size && styles.chipActive,
                    ]}
                    onPress={() => setOutdoorArrowsPerEnd(size)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        outdoorArrowsPerEnd === size && styles.chipTextActive,
                      ]}
                    >
                      {size} OK
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.groupLabel, styles.groupLabelSpaced]}>
                HEDEF OK SAYISI
              </Text>
              <View style={styles.chipRow}>
                {arrowGoals.map((goal) => (
                  <TouchableOpacity
                    key={goal ?? "free"}
                    style={[
                      styles.chip,
                      outdoorGoal === goal && styles.chipActive,
                    ]}
                    onPress={() => setOutdoorGoal(goal)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        outdoorGoal === goal && styles.chipTextActive,
                      ]}
                    >
                      {goal === null ? "SERBEST" : `${goal} OK`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {outdoorDistance === 70 &&
                outdoorFaceId === "122" &&
                outdoorGoal === 72 && (
                  <Text style={styles.formatNote}>
                    Olimpik recurve sıralama turu: 70 m, 122 cm hedef, 72 ok.
                    En yüksek puan 720&apos;dir.
                  </Text>
                )}

              <TouchableOpacity
                style={styles.startButton}
                onPress={() => {
                  outdoor.reset();
                  setOutdoorStage("scoring");
                }}
              >
                <Text style={styles.saveText}>ANTRENMANA BAŞLA</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}

      {/* DIŞ MEKAN: PUAN TAKİBİ */}

      {screen === "outdoor" && outdoorStage === "scoring" && outdoorFace && (
        <ScoringView
          heading="DIŞ MEKAN ANTRENMANI"
          info={`${outdoorDistance} METRE  •  ${outdoorFace.title}  •  ${outdoorArrowsPerEnd} OK/SERİ`}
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
          timer={{
            config: timerConfig,
            onChange: handleTimerChange,
            suggestedPresetId: outdoorArrowsPerEnd === 6 ? "rank6" : "rank3",
          }}
        />
      )}

      {/* İSTATİSTİK */}

      {screen === "stats" && (
        <ScrollView showsVerticalScrollIndicator={false}>
          {renderPageHeader(
            "İstatistikler",
            "Tüm antrenman kayıtların bu cihazda saklanır.",
          )}

          <View style={styles.stats}>
            <View style={styles.statCard}>
              <Text style={styles.statValueSmall}>{stats.trainingCount}</Text>
              <Text style={styles.statLabel}>ANTRENMAN</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statValueSmall}>{stats.totalArrows}</Text>
              <Text style={styles.statLabel}>TOPLAM OK</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statValueSmall}>{stats.bestAverage}</Text>
              <Text style={styles.statLabel}>EN İYİ ORT.</Text>
            </View>
          </View>

          <View style={styles.breakdownCard}>
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownValue}>{stats.indoorCount}</Text>
              <Text style={styles.breakdownLabel}>İç Mekan</Text>
            </View>
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownValue}>{stats.outdoorCount}</Text>
              <Text style={styles.breakdownLabel}>Dış Mekan</Text>
            </View>
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownValue}>{stats.technicalCount}</Text>
              <Text style={styles.breakdownLabel}>Teknik</Text>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Gelişim</Text>
          </View>

          <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>OK BAŞINA ORTALAMA · SON 12 ANTRENMAN</Text>
            {averages.length === 0 ? (
              <Text style={styles.chartEmpty}>
                Puan girdiğin antrenmanlar burada grafik olarak görünür.
              </Text>
            ) : (
              <BarChart data={averages} max={10} decimals={1} />
            )}
          </View>

          <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>HAFTALIK ATIŞ · SON 8 HAFTA</Text>
            {weekly.every((item) => item.value === 0) ? (
              <Text style={styles.chartEmpty}>
                Haftalık atış sayın burada görünür.
              </Text>
            ) : (
              <BarChart
                data={weekly}
                max={Math.max(...weekly.map((item) => item.value), 1)}
                color="#06D6A0"
              />
            )}
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Kişisel Rekorlar</Text>
          </View>

          <View style={styles.prCard}>
            {RECORD_LABELS.map(({ key, text, decimals }) => {
              const best = pr[key];

              return (
                <View key={key} style={styles.prRow}>
                  <View style={styles.flexFill}>
                    <Text style={styles.prLabel}>{text}</Text>
                    <Text style={styles.prMeta}>
                      {best
                        ? `${recordLabel(best.record)} · ${formatDate(best.record.createdAt)}`
                        : "Henüz yok"}
                    </Text>
                  </View>
                  <Text style={styles.prValue}>
                    {best ? best.value.toFixed(decimals) : "–"}
                  </Text>
                </View>
              );
            })}

            <View style={styles.prRow}>
              <View style={styles.flexFill}>
                <Text style={styles.prLabel}>Toplam X · 10</Text>
                <Text style={styles.prMeta}>Tüm puanlı antrenmanlar</Text>
              </View>
              <Text style={styles.prValue}>
                {stats.totalX} · {stats.totalTens}
              </Text>
            </View>

            <View style={[styles.prRow, styles.prRowLast]}>
              <View style={styles.flexFill}>
                <Text style={styles.prLabel}>Üst üste antrenman günü</Text>
                <Text style={styles.prMeta}>
                  En uzun seri: {streaks.longest} gün · Toplam{" "}
                  {streaks.trainingDays} gün
                </Text>
              </View>
              <Text style={styles.prValue}>{streaks.current}</Text>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Tüm Kayıtlar</Text>
          </View>

          {renderRecordList(
            records,
            "Kaydettiğin antrenmanlar burada listelenir.",
            "stats",
          )}

          <View style={styles.bottomSpace} />
        </ScrollView>
      )}

      {/* KAYIT AYRINTISI */}

      {screen === "detail" && detailRecord && (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {renderPageHeader(
            recordLabel(detailRecord),
            detailRecord.type === "technical"
              ? formatDate(detailRecord.createdAt)
              : `${detailRecord.distance} m · ${detailRecord.target} · ${formatDate(detailRecord.createdAt)}`,
            () => setScreen(detailBack),
          )}

          <View style={styles.stats}>
            {detailIsScored ? (
              <>
                <View style={styles.statCardCompact}>
                  <Text style={styles.statValueSmall}>{detailRecord.total}</Text>
                  <Text style={styles.statLabel}>PUAN</Text>
                </View>
                <View style={styles.statCardCompact}>
                  <Text style={styles.statValueSmall}>
                    {average(detailRecord.total, detailRecord.arrowCount)}
                  </Text>
                  <Text style={styles.statLabel}>ORT.</Text>
                </View>
                <View style={styles.statCardCompact}>
                  <Text style={styles.statValueSmall}>
                    {detailRecord.arrowCount}
                  </Text>
                  <Text style={styles.statLabel}>OK</Text>
                </View>
                <View style={styles.statCardCompact}>
                  <Text style={[styles.statValueSmall, styles.xValue]}>
                    {detailXCount}
                  </Text>
                  <Text style={styles.statLabel}>X</Text>
                </View>
              </>
            ) : (
              <View style={styles.statCard}>
                <Text style={styles.statValueSmall}>
                  {detailRecord.arrowCount}
                </Text>
                <Text style={styles.statLabel}>ATILAN OK</Text>
              </View>
            )}
          </View>

          {detailIsScored && (
            <View style={styles.detailSeries}>
              <SeriesList
                shots={shotsFromRecord(detailRecord)}
                arrowsPerEnd={detailRecord.arrowsPerEnd}
                groupSize={recordGroupSize(detailRecord)}
              />
            </View>
          )}

          <View style={styles.detailSection}>
            <NoteEditor
              note={detailNote}
              tags={detailTags}
              onChangeNote={setDetailNote}
              onChangeTags={setDetailTags}
            />

            {detailDirty && (
              <TouchableOpacity
                style={styles.startButton}
                onPress={saveDetailNote}
              >
                <Text style={styles.saveText}>NOTU KAYDET</Text>
              </TouchableOpacity>
            )}

            {detailIsScored && (
              <TouchableOpacity
                style={styles.outlineButton}
                onPress={() => openEdit(detailRecord)}
              >
                <Text style={styles.outlineText}>OKLARI DÜZENLE</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.deleteButton}
              onPress={deleteDetailRecord}
            >
              <Text style={styles.logoutText}>KAYDI SİL</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.bottomSpace} />
        </ScrollView>
      )}

      {/* KAYIT DÜZENLEME */}

      {screen === "edit" && detailRecord && detailIsScored && (
        <ScoringView
          heading="KAYDI DÜZENLE"
          info={`${detailRecord.distance} METRE  •  ${detailRecord.target}`}
          options={optionsFromMinimum(recordMinimum(detailRecord))}
          shots={edit.shots}
          arrowsPerEnd={detailRecord.arrowsPerEnd}
          groupSize={recordGroupSize(detailRecord)}
          goal={null}
          selectedIndex={edit.selected}
          topInset={insets.top}
          bottomInset={insets.bottom}
          saveLabel="DEĞİŞİKLİKLERİ KAYDET"
          onSelect={edit.setSelected}
          onAdd={edit.press}
          onUndo={edit.remove}
          onSave={saveEdit}
          onBack={() =>
            confirmDiscard(
              editChanged,
              () => setScreen("detail"),
              "Kaydetmeden çıkarsan yaptığın değişiklikler silinecek.",
            )
          }
        />
      )}

      {/* PROFİL */}

      {screen === "profile" && (
        <ScrollView showsVerticalScrollIndicator={false}>
          {renderPageHeader("Profil", "")}

          <View style={styles.profileCard}>
            <View style={styles.profileAvatar}>
              <Text style={styles.profileAvatarText}>
                {name.charAt(0).toUpperCase()}
              </Text>
            </View>

            <Text style={styles.profileName}>{name}</Text>

            {account && (
              <Text style={styles.profileMeta}>
                Üyelik: {formatDate(account.createdAt)}
              </Text>
            )}
          </View>

          <View style={styles.breakdownCard}>
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownValue}>{stats.trainingCount}</Text>
              <Text style={styles.breakdownLabel}>Antrenman</Text>
            </View>
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownValue}>{stats.totalArrows}</Text>
              <Text style={styles.breakdownLabel}>Toplam Ok</Text>
            </View>
          </View>

          <Text style={styles.profileNote}>
            Hesabın ve kayıtların yalnızca bu cihazda saklanır. Uygulamayı
            silersen veriler de silinir.
          </Text>

          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.logoutText}>ÇIKIŞ YAP</Text>
          </TouchableOpacity>

          <View style={styles.bottomSpace} />
        </ScrollView>
      )}

      {showNavigation && renderNavigation()}

      {pendingSave && (
        <SaveSheet
          key={pendingSave.key}
          summary={pendingSave.summary}
          bottomInset={insets.bottom}
          onCancel={() => setPendingSave(null)}
          onConfirm={confirmSave}
        />
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Stiller
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#080D18",
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
  },
  flexFill: {
    flex: 1,
  },
  dimmed: {
    opacity: 0.4,
  },

  // ANA SAYFA

  header: {
    paddingHorizontal: 24,
    paddingBottom: 25,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: {
    color: "#43A5FF",
    fontSize: 23,
    fontWeight: "800",
    letterSpacing: 4,
  },
  subtitle: {
    color: "#657991",
    fontSize: 8,
    letterSpacing: 1.5,
    marginTop: 5,
  },
  avatar: {
    width: 43,
    height: 43,
    borderRadius: 15,
    backgroundColor: "#142B47",
    borderWidth: 1,
    borderColor: "#258BFF",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#43A5FF",
    fontSize: 19,
    fontWeight: "700",
  },
  welcome: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 32,
  },
  muted: {
    color: "#43A5FF",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
  },
  username: {
    color: "#FFFFFF",
    fontSize: 32,
    fontWeight: "800",
    marginTop: 8,
  },
  description: {
    color: "#8492A8",
    fontSize: 13,
    marginTop: 8,
  },
  sectionHeader: {
    paddingHorizontal: 24,
    marginBottom: 15,
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  period: {
    color: "#657991",
    fontSize: 9,
    letterSpacing: 1,
  },
  periodLink: {
    color: "#43A5FF",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  stats: {
    flexDirection: "row",
    paddingHorizontal: 24,
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 15,
    padding: 17,
  },
  statIcon: {
    color: "#43A5FF",
    fontSize: 24,
  },
  statValue: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
    marginTop: 12,
  },
  statValueSmall: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "800",
  },
  statLabel: {
    color: "#8492A8",
    fontSize: 9,
    letterSpacing: 1,
    marginTop: 5,
  },
  trainingCard: {
    marginHorizontal: 24,
    marginBottom: 28,
    backgroundColor: "#12243B",
    borderWidth: 1,
    borderColor: "#23518A",
    borderRadius: 15,
    padding: 17,
    flexDirection: "row",
    alignItems: "center",
  },
  trainingIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: "#1976E8",
    alignItems: "center",
    justifyContent: "center",
  },
  trainingIconText: {
    color: "#FFFFFF",
    fontSize: 25,
  },
  trainingInfo: {
    flex: 1,
    marginLeft: 13,
  },
  trainingTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  trainingDescription: {
    color: "#8492A8",
    fontSize: 11,
    marginTop: 5,
  },
  arrow: {
    color: "#43A5FF",
    fontSize: 23,
  },
  emptyCard: {
    marginHorizontal: 24,
    backgroundColor: "#101827",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#26354B",
    padding: 25,
    alignItems: "center",
  },
  emptyIcon: {
    color: "#43A5FF",
    fontSize: 35,
    marginBottom: 12,
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  emptyDescription: {
    color: "#8492A8",
    fontSize: 11,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 18,
  },
  navigation: {
    backgroundColor: "#0D1523",
    borderTopWidth: 1,
    borderTopColor: "#26354B",
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  navItem: {
    alignItems: "center",
    gap: 4,
    minWidth: 64,
  },
  navIconActive: {
    color: "#43A5FF",
    fontSize: 23,
  },
  navIcon: {
    color: "#657991",
    fontSize: 22,
  },
  navTextActive: {
    color: "#43A5FF",
    fontSize: 9,
  },
  navText: {
    color: "#657991",
    fontSize: 9,
  },
  bottomSpace: {
    height: 25,
  },

  // SAYFA BAŞLIKLARI VE MENÜ

  pageHeader: {
    paddingHorizontal: 24,
    paddingBottom: 25,
  },
  backButton: {
    alignSelf: "flex-start",
    paddingVertical: 12,
    paddingRight: 15,
    marginBottom: 10,
  },
  backText: {
    color: "#43A5FF",
    fontSize: 14,
    fontWeight: "600",
  },
  pageTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    marginTop: 20,
  },
  pageDescription: {
    color: "#8492A8",
    fontSize: 13,
    marginTop: 9,
    lineHeight: 20,
  },
  optionCard: {
    marginHorizontal: 24,
    marginBottom: 15,
    padding: 20,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 17,
    flexDirection: "row",
    alignItems: "center",
  },
  optionIcon: {
    color: "#43A5FF",
    fontSize: 34,
    width: 55,
  },
  optionInfo: {
    flex: 1,
  },
  optionTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  optionDescription: {
    color: "#8492A8",
    fontSize: 11,
    marginTop: 6,
  },

  // TEKNİK ANTRENMAN

  counterPage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    overflow: "hidden",
  },
  counterHeader: {
    width: "100%",
    alignItems: "center",
  },
  counterSubtitle: {
    color: "#8492A8",
    fontSize: 10,
    letterSpacing: 2,
    marginTop: 10,
  },
  counterContent: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  counterLabel: {
    color: "#8492A8",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 3,
  },
  counterNumber: {
    color: "#FFFFFF",
    fontSize: 100,
    fontWeight: "900",
    textAlign: "center",
    width: "100%",
    marginTop: 12,
    fontVariant: ["tabular-nums"],
  },
  counterUnit: {
    color: "#43A5FF",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 5,
    marginTop: -3,
    marginBottom: 24,
  },
  counterButton: {
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: "#1976E8",
    borderWidth: 7,
    borderColor: "#285C96",
    alignItems: "center",
    justifyContent: "center",
    elevation: 12,
  },
  counterPlus: {
    color: "#FFFFFF",
    fontSize: 75,
    fontWeight: "300",
    lineHeight: 82,
  },
  counterButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
  },
  counterHint: {
    color: "#657991",
    fontSize: 12,
    marginTop: 16,
  },
  milestoneText: {
    color: "#FFD166",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: 12,
  },
  counterActions: {
    flexDirection: "row",
    gap: 15,
    marginTop: 22,
  },
  actionButton: {
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 24,
  },
  actionText: {
    color: "#AABBD0",
    fontSize: 12,
    fontWeight: "600",
  },
  counterSaveButton: {
    alignSelf: "stretch",
    height: 50,
    marginTop: 14,
    backgroundColor: "#1976E8",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  counterFooter: {
    color: "#52647B",
    fontSize: 9,
    letterSpacing: 3,
  },
  confettiLayer: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
  },
  confettiPiece: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: 9,
    height: 15,
    borderRadius: 2,
  },

  // KURULUM EKRANLARI (iç ve dış mekan)

  indoorPage: {
    flex: 1,
    paddingHorizontal: 24,
  },
  indoorHeader: {
    alignItems: "center",
    paddingBottom: 24,
  },
  setupContainer: {
    paddingBottom: 35,
  },
  setupTitle: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "800",
    marginTop: 10,
  },
  setupDescription: {
    color: "#8492A8",
    fontSize: 13,
    marginTop: 9,
    marginBottom: 25,
    lineHeight: 20,
  },
  setupOption: {
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 14,
    padding: 19,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  setupOptionText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  targetSubtext: {
    color: "#8492A8",
    fontSize: 10,
    marginTop: 6,
  },
  recommendedText: {
    color: "#06D6A0",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    marginTop: 6,
  },
  groupLabel: {
    color: "#8EA6C5",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  groupLabelSpaced: {
    marginTop: 26,
  },
  chipRow: {
    flexDirection: "row",
    gap: 10,
  },
  chip: {
    flex: 1,
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#26354B",
    backgroundColor: "#101827",
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: {
    borderColor: "#258BFF",
    backgroundColor: "#12243B",
  },
  chipText: {
    color: "#8492A8",
    fontSize: 13,
    fontWeight: "800",
  },
  chipTextActive: {
    color: "#FFFFFF",
  },
  formatNote: {
    color: "#8492A8",
    fontSize: 11,
    lineHeight: 18,
    marginTop: 20,
  },
  startButton: {
    height: 58,
    backgroundColor: "#1976E8",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 28,
  },

  // İSTATİSTİK VE PROFİL

  breakdownCard: {
    marginHorizontal: 24,
    marginBottom: 20,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 15,
    paddingVertical: 16,
    flexDirection: "row",
  },
  breakdownItem: {
    flex: 1,
    alignItems: "center",
  },
  breakdownValue: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
  },
  breakdownLabel: {
    color: "#8492A8",
    fontSize: 10,
    marginTop: 5,
  },
  profileCard: {
    marginHorizontal: 24,
    marginBottom: 20,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 15,
    padding: 24,
    alignItems: "center",
  },
  profileAvatar: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: "#142B47",
    borderWidth: 1,
    borderColor: "#258BFF",
    alignItems: "center",
    justifyContent: "center",
  },
  profileAvatarText: {
    color: "#43A5FF",
    fontSize: 32,
    fontWeight: "700",
  },
  profileName: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
    marginTop: 14,
  },
  profileMeta: {
    color: "#8492A8",
    fontSize: 12,
    marginTop: 6,
  },
  profileNote: {
    color: "#657991",
    fontSize: 11,
    lineHeight: 18,
    marginHorizontal: 24,
    marginBottom: 24,
  },
  logoutButton: {
    marginHorizontal: 24,
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#5B2A3A",
    backgroundColor: "#1A0F18",
    alignItems: "center",
    justifyContent: "center",
  },
  logoutText: {
    color: "#EF476F",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.5,
  },

  // YENİ: ortak
  saveText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  trainingCardPlain: {
    backgroundColor: "#101827",
    borderColor: "#26354B",
    marginTop: -14,
  },
  trainingIconPlain: {
    backgroundColor: "#142B47",
  },
  statCardCompact: {
    flex: 1,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 15,
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  xValue: {
    color: "#FFD84D",
  },

  // YENİ: grafikler ve rekorlar
  chartCard: {
    marginHorizontal: 24,
    marginBottom: 14,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 15,
    padding: 16,
  },
  chartTitle: {
    color: "#8EA6C5",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: 16,
  },
  chartEmpty: {
    color: "#657991",
    fontSize: 11,
    lineHeight: 17,
  },
  prCard: {
    marginHorizontal: 24,
    marginBottom: 20,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 15,
    paddingHorizontal: 16,
  },
  prRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#1C293B",
  },
  prRowLast: {
    borderBottomWidth: 0,
  },
  prLabel: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  prMeta: {
    color: "#657991",
    fontSize: 10,
    marginTop: 4,
  },
  prValue: {
    color: "#43A5FF",
    fontSize: 20,
    fontWeight: "900",
    marginLeft: 10,
  },

  // YENİ: kayıt ayrıntısı
  detailSeries: {
    paddingHorizontal: 24,
  },
  detailSection: {
    paddingHorizontal: 24,
    paddingTop: 6,
  },
  outlineButton: {
    height: 52,
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#23518A",
    backgroundColor: "#12243B",
    alignItems: "center",
    justifyContent: "center",
  },
  outlineText: {
    color: "#43A5FF",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  deleteButton: {
    height: 52,
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#5B2A3A",
    backgroundColor: "#1A0F18",
    alignItems: "center",
    justifyContent: "center",
  },
});
