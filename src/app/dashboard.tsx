import { useLocalSearchParams, useRouter } from "expo-router";
import type { ComponentRef } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Account, NewTraining, TrainingRecord } from "@/lib/storage";
import {
  clearSession,
  deleteTraining,
  getAccount,
  getSession,
  getTrainings,
  saveTraining,
} from "@/lib/storage";

type Screen =
  | "home"
  | "menu"
  | "counter"
  | "indoor"
  | "outdoor"
  | "stats"
  | "profile";
type IndoorStage = "distance" | "target" | "scoring";
type OutdoorStage = "distance" | "face" | "format" | "scoring";

type ScoreOption = {
  value: number;
  label?: string;
  color: string;
  edge: string;
  textColor: string;
};

// ---------------------------------------------------------------------------
// Sabitler
// ---------------------------------------------------------------------------

const confettiColors = [
  "#43A5FF",
  "#FFD166",
  "#EF476F",
  "#06D6A0",
  "#FFFFFF",
  "#A78BFA",
];

// Dünya Okçuluk hedef renkleri: 10-9 sarı, 8-7 kırmızı, 6-5 mavi,
// 4-3 siyah, 2-1 beyaz. Isabet etmeyen ok (M) 0 puandır.
const scoreOptions: ScoreOption[] = [
  { value: 10, color: "#F2C200", edge: "#A98A00", textColor: "#1A1400" },
  { value: 9, color: "#F2C200", edge: "#A98A00", textColor: "#1A1400" },
  { value: 8, color: "#E53935", edge: "#9A2420", textColor: "#FFFFFF" },
  { value: 7, color: "#E53935", edge: "#9A2420", textColor: "#FFFFFF" },
  { value: 6, color: "#1976D2", edge: "#0F4A87", textColor: "#FFFFFF" },
  { value: 5, color: "#1976D2", edge: "#0F4A87", textColor: "#FFFFFF" },
  { value: 4, color: "#2B2B2B", edge: "#6A6A6A", textColor: "#FFFFFF" },
  { value: 3, color: "#2B2B2B", edge: "#6A6A6A", textColor: "#FFFFFF" },
  { value: 2, color: "#F0F0F0", edge: "#A5A5A5", textColor: "#111111" },
  { value: 1, color: "#F0F0F0", edge: "#A5A5A5", textColor: "#111111" },
  {
    value: 0,
    label: "M",
    color: "#8039B8",
    edge: "#53247B",
    textColor: "#FFFFFF",
  },
];

const optionsFromMinimum = (minimum: number) =>
  scoreOptions.filter(
    (option) => option.value >= minimum || option.value === 0,
  );

const indoorDistances = [18, 20, 25, 30];

const indoorTargets = [
  { name: "3×20 cm Üçlü Hedef Kağıdı", minimum: 6 },
  { name: "Las Vegas Hedef Kağıdı", minimum: 6 },
  { name: "60 cm Çok Halkalı Hedef", minimum: 1 },
  { name: "80 cm Çok Halkalı Hedef", minimum: 1 },
];

// Dış mekan: Dünya Okçuluk turlarında kullanılan mesafeler ve hedef yüzleri.
const outdoorDistances = [
  { value: 90, hint: "122 cm hedef", face: "122" },
  { value: 70, hint: "Olimpik recurve mesafesi · 122 cm hedef", face: "122" },
  { value: 60, hint: "122 cm hedef", face: "122" },
  { value: 50, hint: "80 cm hedef · Barebow'da 122 cm", face: "80" },
  { value: 30, hint: "80 cm hedef", face: "80" },
];

const outdoorFaces = [
  {
    id: "122",
    title: "122 cm Hedef",
    subtitle: "10 halka · 1–10 puan",
    minimum: 1,
  },
  {
    id: "80",
    title: "80 cm Hedef",
    subtitle: "10 halka · 1–10 puan",
    minimum: 1,
  },
  {
    id: "80-6",
    title: "80 cm 6 Halkalı Hedef",
    subtitle: "Sadece 5–10 puan bölgeleri",
    minimum: 5,
  },
];

const endSizes = [3, 6];
const arrowGoals: (number | null)[] = [36, 72, null];

const INDOOR_ARROWS_PER_END = 3;
const INDOOR_GROUP_SIZE = 30;
const OUTDOOR_GROUP_SIZE = 36;

// ---------------------------------------------------------------------------
// Yardımcılar
// ---------------------------------------------------------------------------

const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0);

function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

const average = (total: number, count: number) =>
  count > 0 ? (total / count).toFixed(2) : "0.00";

const formatDate = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const confirmDiscard = (hasData: boolean, onConfirm: () => void) => {
  if (!hasData) {
    onConfirm();
    return;
  }

  Alert.alert(
    "Kaydedilmemiş puanlar",
    "Antrenmanı kaydetmeden çıkarsan girdiğin puanlar silinecek.",
    [
      { text: "Devam Et", style: "cancel" },
      { text: "Çık", style: "destructive", onPress: onConfirm },
    ],
  );
};

// ---------------------------------------------------------------------------
// Puan giriş ekranı (iç ve dış mekan ortak)
//
// Düzen üç sabit parçadan oluşur: üstte özet, ortada kayan seri listesi,
// altta puan tuşları. Tuşlar listenin dışında olduğu için puan girildikçe
// yerlerinden oynamaz.
// ---------------------------------------------------------------------------

type ScoringViewProps = {
  heading: string;
  info: string;
  options: ScoreOption[];
  scores: number[];
  arrowsPerEnd: number;
  groupSize: number;
  goal: number | null;
  topInset: number;
  bottomInset: number;
  onAdd: (value: number) => void;
  onUndo: () => void;
  onSave: () => void;
  onBack: () => void;
};

function ScoringView({
  heading,
  info,
  options,
  scores,
  arrowsPerEnd,
  groupSize,
  goal,
  topInset,
  bottomInset,
  onAdd,
  onUndo,
  onSave,
  onBack,
}: ScoringViewProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const total = sum(scores);
  const goalReached = goal !== null && scores.length >= goal;

  const keysPerRow =
    options.length <= 6 ? options.length : Math.ceil(options.length / 2);
  const keyRows = chunk(options, keysPerRow);
  const keyHeight = keyRows.length === 1 ? 64 : 54;

  const groups = chunk(scores, groupSize);
  const endsPerGroup = Math.ceil(groupSize / arrowsPerEnd);
  const cellSize = arrowsPerEnd > 3 ? 28 : 32;

  return (
    <View style={styles.scoringScreen}>
      <View style={[styles.scoringTop, { paddingTop: topInset + 8 }]}>
        <View style={styles.scoringTopRow}>
          <TouchableOpacity onPress={onBack} style={styles.scoringBack}>
            <Text style={styles.backText}>← Geri</Text>
          </TouchableOpacity>

          <Text style={styles.scoringHeading}>{heading}</Text>

          <View style={styles.scoringBackSpacer} />
        </View>

        <Text style={styles.scoringInfo} numberOfLines={1}>
          {info}
        </Text>

        <View style={styles.scoreSummary}>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>TOPLAM</Text>
            <Text style={styles.summaryValue}>{total}</Text>
          </View>

          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>ORTALAMA</Text>
            <Text style={styles.summaryValue}>
              {average(total, scores.length)}
            </Text>
          </View>

          <View
            style={[styles.summaryBox, goalReached && styles.summaryBoxDone]}
          >
            <Text style={styles.summaryLabel}>OK</Text>
            <Text style={styles.summaryValue}>
              {scores.length}
              {goal !== null ? `/${goal}` : ""}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scoringList}
        contentContainerStyle={styles.scoringListContent}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() =>
          scrollRef.current?.scrollToEnd({ animated: true })
        }
      >
        {scores.length === 0 && (
          <View style={styles.emptyCardInline}>
            <Text style={styles.emptyTitle}>Henüz puan girilmedi</Text>
            <Text style={styles.emptyDescription}>
              İlk okun için aşağıdaki puan tuşlarından birine dokun.
            </Text>
          </View>
        )}

        {groups.map((groupScores, groupIndex) => (
          <View key={groupIndex} style={styles.setCard}>
            <View style={styles.setHeader}>
              <Text style={styles.setTitle}>SET {groupIndex + 1}</Text>
              <Text style={styles.setTotal}>{sum(groupScores)} PUAN</Text>
            </View>

            {chunk(groupScores, arrowsPerEnd).map((endScores, rowIndex) => (
              <View key={rowIndex} style={styles.seriesRow}>
                <Text style={styles.seriesNumber}>
                  {groupIndex * endsPerGroup + rowIndex + 1}.
                </Text>

                <View style={styles.seriesArrows}>
                  {endScores.map((score, arrowIndex) => {
                    const option = scoreOptions.find(
                      (item) => item.value === score,
                    );

                    return (
                      <View
                        key={arrowIndex}
                        style={[
                          styles.seriesScore,
                          {
                            width: cellSize,
                            height: cellSize,
                            backgroundColor: option?.color ?? "#26354B",
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: option?.textColor ?? "#FFFFFF",
                            fontWeight: "800",
                          }}
                        >
                          {score === 0 ? "M" : score}
                        </Text>
                      </View>
                    );
                  })}

                  {Array.from(
                    { length: arrowsPerEnd - endScores.length },
                    (_, index) => (
                      <View
                        key={`empty-${index}`}
                        style={[
                          styles.emptySeriesScore,
                          { width: cellSize, height: cellSize },
                        ]}
                      />
                    ),
                  )}
                </View>

                <Text style={styles.seriesTotal}>{sum(endScores)}</Text>
              </View>
            ))}
          </View>
        ))}

        {goalReached && (
          <Text style={styles.goalDoneText}>
            ✦ HEDEF OK SAYISINA ULAŞTIN · ANTRENMANI KAYDET ✦
          </Text>
        )}
      </ScrollView>

      <View style={[styles.keypad, { paddingBottom: bottomInset + 12 }]}>
        {keyRows.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.keyRow}>
            {row.map((option) => (
              <Pressable
                key={option.value}
                disabled={goalReached}
                onPress={() => onAdd(option.value)}
                style={({ pressed }) => [
                  styles.key,
                  {
                    height: keyHeight,
                    backgroundColor: option.color,
                    borderBottomColor: option.edge,
                  },
                  pressed && styles.keyPressed,
                  goalReached && styles.keyDisabled,
                ]}
              >
                <Text style={[styles.keyText, { color: option.textColor }]}>
                  {option.label ?? option.value}
                </Text>
              </Pressable>
            ))}

            {Array.from({ length: keysPerRow - row.length }, (_, index) => (
              <View key={`spacer-${index}`} style={styles.keySpacer} />
            ))}
          </View>
        ))}

        <View style={styles.keypadActions}>
          <TouchableOpacity
            style={[styles.undoButton, scores.length === 0 && styles.dimmed]}
            onPress={onUndo}
            disabled={scores.length === 0}
          >
            <Text style={styles.undoText}>↶ Geri Al</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.saveButton, scores.length === 0 && styles.dimmed]}
            onPress={onSave}
            disabled={scores.length === 0}
          >
            <Text style={styles.saveText}>ANTRENMANI KAYDET</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Kayıt kartı
// ---------------------------------------------------------------------------

function RecordCard({
  record,
  onDelete,
}: {
  record: TrainingRecord;
  onDelete: (record: TrainingRecord) => void;
}) {
  const isTechnical = record.type === "technical";

  const title =
    record.type === "indoor"
      ? "İç Mekan"
      : record.type === "outdoor"
        ? "Dış Mekan"
        : "Teknik Antrenman";

  const icon =
    record.type === "indoor" ? "⌂" : record.type === "outdoor" ? "☀" : "◎";

  const meta = isTechnical
    ? formatDate(record.createdAt)
    : `${record.distance} m · ${record.target} · ${formatDate(record.createdAt)}`;

  return (
    <View style={styles.recordCard}>
      <View style={styles.recordIcon}>
        <Text style={styles.recordIconText}>{icon}</Text>
      </View>

      <View style={styles.recordInfo}>
        <Text style={styles.recordTitle}>{title}</Text>
        <Text style={styles.recordMeta} numberOfLines={2}>
          {meta}
        </Text>
      </View>

      <View style={styles.recordScore}>
        {isTechnical ? (
          <>
            <Text style={styles.recordScoreValue}>{record.arrowCount}</Text>
            <Text style={styles.recordScoreLabel}>OK</Text>
          </>
        ) : (
          <>
            <Text style={styles.recordScoreValue}>{record.total}</Text>
            <Text style={styles.recordScoreLabel}>
              {record.arrowCount} OK · ORT.{" "}
              {average(record.total, record.arrowCount)}
            </Text>
          </>
        )}

        <TouchableOpacity onPress={() => onDelete(record)} hitSlop={10}>
          <Text style={styles.recordDelete}>Sil</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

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
  const [loading, setLoading] = useState(true);

  const [screen, setScreen] = useState<Screen>("home");
  const [arrowCount, setArrowCount] = useState(0);

  // İç mekan
  const [indoorStage, setIndoorStage] = useState<IndoorStage>("distance");
  const [indoorDistance, setIndoorDistance] = useState<number | null>(null);
  const [indoorTarget, setIndoorTarget] = useState("");
  const [indoorScores, setIndoorScores] = useState<number[]>([]);

  // Dış mekan
  const [outdoorStage, setOutdoorStage] = useState<OutdoorStage>("distance");
  const [outdoorDistance, setOutdoorDistance] = useState<number | null>(null);
  const [outdoorFaceId, setOutdoorFaceId] = useState<string | null>(null);
  const [outdoorArrowsPerEnd, setOutdoorArrowsPerEnd] = useState(6);
  const [outdoorGoal, setOutdoorGoal] = useState<number | null>(72);
  const [outdoorScores, setOutdoorScores] = useState<number[]>([]);

  const [confettiValues] = useState(() =>
    Array.from({ length: 28 }, () => new Animated.Value(0)),
  );
  const savingRef = useRef(false);

  // Hesabı ve kayıtlı antrenmanları yükle
  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const key = paramUsername || (await getSession());

        if (!key) {
          router.replace("/");
          return;
        }

        const [loadedAccount, loadedRecords] = await Promise.all([
          getAccount(key),
          getTrainings(key),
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

  const stats = useMemo(() => {
    const scored = records.filter(
      (record) => record.type !== "technical" && record.arrowCount > 0,
    );

    const best =
      scored.length > 0
        ? Math.max(...scored.map((record) => record.total / record.arrowCount))
        : null;

    return {
      totalArrows: sum(records.map((record) => record.arrowCount)),
      trainingCount: records.length,
      indoorCount: records.filter((record) => record.type === "indoor").length,
      outdoorCount: records.filter((record) => record.type === "outdoor")
        .length,
      technicalCount: records.filter((record) => record.type === "technical")
        .length,
      bestAverage: best === null ? "–" : best.toFixed(2),
    };
  }, [records]);

  // KAYIT İŞLEMLERİ

  const persistRecord = async (training: NewTraining) => {
    if (!username || savingRef.current) return false;

    savingRef.current = true;

    try {
      const saved = await saveTraining(username, training);
      setRecords((previous) => [saved, ...previous]);
      return true;
    } catch {
      Alert.alert(
        "Kayıt başarısız",
        "Antrenman kaydedilemedi. Lütfen tekrar dene.",
      );
      return false;
    } finally {
      savingRef.current = false;
    }
  };

  const handleDeleteRecord = (record: TrainingRecord) => {
    if (!username) return;

    Alert.alert("Kaydı sil", "Bu antrenman kaydı kalıcı olarak silinecek.", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: async () => {
          try {
            setRecords(await deleteTraining(username, record.id));
          } catch {
            Alert.alert("Hata", "Kayıt silinemedi.");
          }
        },
      },
    ]);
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

  const undoArrow = () => {
    setArrowCount((previous) => Math.max(0, previous - 1));
  };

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

  const saveCounter = async () => {
    if (arrowCount === 0) return;

    const saved = await persistRecord({
      type: "technical",
      distance: null,
      target: "Teknik Antrenman",
      arrowsPerEnd: 0,
      scores: [],
      arrowCount,
      total: 0,
    });

    if (saved) {
      Alert.alert("Antrenman kaydedildi", `${arrowCount} ok kaydedildi.`);
      setArrowCount(0);
      setScreen("home");
    }
  };

  // İÇ MEKAN ANTRENMANI

  const startIndoor = () => {
    setIndoorScores([]);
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
      confirmDiscard(indoorScores.length > 0, () => {
        setIndoorScores([]);
        setIndoorStage("target");
      });
    }
  };

  const saveIndoor = async () => {
    if (indoorScores.length === 0 || indoorDistance === null) return;

    const total = sum(indoorScores);

    const saved = await persistRecord({
      type: "indoor",
      distance: indoorDistance,
      target: indoorTarget,
      arrowsPerEnd: INDOOR_ARROWS_PER_END,
      scores: indoorScores,
      arrowCount: indoorScores.length,
      total,
    });

    if (saved) {
      Alert.alert(
        "Antrenman kaydedildi",
        `${indoorScores.length} ok · ${total} puan`,
      );
      setIndoorScores([]);
      setScreen("home");
    }
  };

  // DIŞ MEKAN ANTRENMANI

  const outdoorFace = outdoorFaces.find((face) => face.id === outdoorFaceId);

  const startOutdoor = () => {
    setOutdoorScores([]);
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
      confirmDiscard(outdoorScores.length > 0, () => {
        setOutdoorScores([]);
        setOutdoorStage("format");
      });
    }
  };

  const saveOutdoor = async () => {
    if (
      outdoorScores.length === 0 ||
      outdoorDistance === null ||
      !outdoorFace
    ) {
      return;
    }

    const total = sum(outdoorScores);

    const saved = await persistRecord({
      type: "outdoor",
      distance: outdoorDistance,
      target: outdoorFace.title,
      arrowsPerEnd: outdoorArrowsPerEnd,
      scores: outdoorScores,
      arrowCount: outdoorScores.length,
      total,
    });

    if (saved) {
      Alert.alert(
        "Antrenman kaydedildi",
        `${outdoorScores.length} ok · ${total} puan`,
      );
      setOutdoorScores([]);
      setScreen("home");
    }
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

  const renderRecordList = (list: TrainingRecord[], emptyText: string) =>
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
          onDelete={handleDeleteRecord}
        />
      ))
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
          )}

          <View style={styles.bottomSpace} />
        </ScrollView>
      )}

      {/* ANTRENMAN MENÜSÜ */}

      {screen === "menu" && (
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={[styles.pageHeader, { paddingTop: topPad }]}>
            <TouchableOpacity
              onPress={() => setScreen("home")}
              style={styles.backButton}
            >
              <Text style={styles.backText}>← Geri</Text>
            </TouchableOpacity>

            <Text style={styles.brand}>SIGHTRA</Text>
            <Text style={styles.pageTitle}>Antrenman Türü</Text>
            <Text style={styles.pageDescription}>
              Gerçekleştireceğin antrenmanı seç.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.optionCard}
            onPress={startIndoor}
            activeOpacity={0.8}
          >
            <Text style={styles.optionIcon}>⌂</Text>
            <View style={styles.optionInfo}>
              <Text style={styles.optionTitle}>İç Mekan</Text>
              <Text style={styles.optionDescription}>Salon antrenmanları</Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.optionCard}
            onPress={startOutdoor}
            activeOpacity={0.8}
          >
            <Text style={styles.optionIcon}>☀</Text>
            <View style={styles.optionInfo}>
              <Text style={styles.optionTitle}>Dış Mekan</Text>
              <Text style={styles.optionDescription}>
                Açık alan antrenmanları
              </Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.optionCard}
            onPress={() => setScreen("counter")}
            activeOpacity={0.8}
          >
            <Text style={styles.optionIcon}>◎</Text>
            <View style={styles.optionInfo}>
              <Text style={styles.optionTitle}>Teknik Antrenman</Text>
              <Text style={styles.optionDescription}>
                Ok sayacı ve teknik çalışmalar
              </Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </TouchableOpacity>
        </ScrollView>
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
                confirmDiscard(arrowCount > 0, () => {
                  setArrowCount(0);
                  setScreen("menu");
                })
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
          scores={indoorScores}
          arrowsPerEnd={INDOOR_ARROWS_PER_END}
          groupSize={INDOOR_GROUP_SIZE}
          goal={null}
          topInset={insets.top}
          bottomInset={insets.bottom}
          onAdd={(value) => setIndoorScores((previous) => [...previous, value])}
          onUndo={() => setIndoorScores((previous) => previous.slice(0, -1))}
          onSave={saveIndoor}
          onBack={handleIndoorBack}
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
                  <Pressable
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
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.groupLabel, styles.groupLabelSpaced]}>
                HEDEF OK SAYISI
              </Text>
              <View style={styles.chipRow}>
                {arrowGoals.map((goal) => (
                  <Pressable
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
                  </Pressable>
                ))}
              </View>

              {outdoorDistance === 70 &&
                outdoorFaceId === "122" &&
                outdoorGoal === 72 && (
                  <Text style={styles.formatNote}>
                    Olimpik recurve sıralama turu: 70 m, 122 cm hedef, 72 ok. En
                    yüksek puan 720&apos;dir.
                  </Text>
                )}

              <TouchableOpacity
                style={styles.startButton}
                onPress={() => {
                  setOutdoorScores([]);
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
          scores={outdoorScores}
          arrowsPerEnd={outdoorArrowsPerEnd}
          groupSize={OUTDOOR_GROUP_SIZE}
          goal={outdoorGoal}
          topInset={insets.top}
          bottomInset={insets.bottom}
          onAdd={(value) =>
            setOutdoorScores((previous) =>
              outdoorGoal !== null && previous.length >= outdoorGoal
                ? previous
                : [...previous, value],
            )
          }
          onUndo={() => setOutdoorScores((previous) => previous.slice(0, -1))}
          onSave={saveOutdoor}
          onBack={handleOutdoorBack}
        />
      )}

      {/* İSTATİSTİK */}

      {screen === "stats" && (
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={[styles.pageHeader, { paddingTop: topPad }]}>
            <Text style={styles.brand}>SIGHTRA</Text>
            <Text style={styles.pageTitle}>İstatistikler</Text>
            <Text style={styles.pageDescription}>
              Tüm antrenman kayıtların bu cihazda saklanır.
            </Text>
          </View>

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
            <Text style={styles.sectionTitle}>Tüm Kayıtlar</Text>
          </View>

          {renderRecordList(
            records,
            "Kaydettiğin antrenmanlar burada listelenir.",
          )}

          <View style={styles.bottomSpace} />
        </ScrollView>
      )}

      {/* PROFİL */}

      {screen === "profile" && (
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={[styles.pageHeader, { paddingTop: topPad }]}>
            <Text style={styles.brand}>SIGHTRA</Text>
            <Text style={styles.pageTitle}>Profil</Text>
          </View>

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
  emptyCardInline: {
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

  // PUAN GİRİŞ EKRANI

  scoringScreen: {
    flex: 1,
  },
  scoringTop: {
    paddingHorizontal: 24,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1C293B",
  },
  scoringTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  scoringBack: {
    paddingVertical: 8,
    paddingRight: 12,
    minWidth: 70,
  },
  scoringBackSpacer: {
    minWidth: 70,
  },
  scoringHeading: {
    color: "#8492A8",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
  },
  scoringInfo: {
    color: "#657991",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 2,
  },
  scoreSummary: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  summaryBox: {
    flex: 1,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 14,
    padding: 12,
  },
  summaryBoxDone: {
    borderColor: "#06D6A0",
  },
  summaryLabel: {
    color: "#8492A8",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },
  summaryValue: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900",
    marginTop: 6,
    fontVariant: ["tabular-nums"],
  },
  scoringList: {
    flex: 1,
  },
  scoringListContent: {
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 20,
  },
  setCard: {
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  setHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#26354B",
    marginBottom: 5,
  },
  setTitle: {
    color: "#43A5FF",
    fontSize: 13,
    fontWeight: "900",
  },
  setTotal: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  seriesRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#1C293B",
  },
  seriesNumber: {
    color: "#8492A8",
    width: 30,
    fontSize: 11,
    fontWeight: "700",
  },
  seriesArrows: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
  },
  seriesScore: {
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  emptySeriesScore: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#34445A",
    borderStyle: "dashed",
  },
  seriesTotal: {
    color: "#FFFFFF",
    width: 35,
    textAlign: "right",
    fontSize: 14,
    fontWeight: "900",
  },
  goalDoneText: {
    color: "#06D6A0",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    textAlign: "center",
    marginTop: 6,
  },

  // PUAN TUŞLARI (ekranın altına sabit)

  keypad: {
    paddingHorizontal: 24,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#26354B",
    backgroundColor: "#0D1523",
    gap: 8,
  },
  keyRow: {
    flexDirection: "row",
    gap: 8,
  },
  key: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    borderBottomWidth: 4,
  },
  keyPressed: {
    transform: [{ scale: 0.93 }],
    opacity: 0.85,
  },
  keyDisabled: {
    opacity: 0.35,
  },
  keySpacer: {
    flex: 1,
  },
  keyText: {
    fontSize: 22,
    fontWeight: "900",
  },
  keypadActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  undoButton: {
    flex: 1,
    height: 48,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  undoText: {
    color: "#AABBD0",
    fontSize: 12,
    fontWeight: "700",
  },
  saveButton: {
    flex: 2,
    height: 48,
    backgroundColor: "#1976E8",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.5,
  },

  // KAYIT KARTLARI

  recordCard: {
    marginHorizontal: 24,
    marginBottom: 10,
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  recordIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#142B47",
    alignItems: "center",
    justifyContent: "center",
  },
  recordIconText: {
    color: "#43A5FF",
    fontSize: 20,
  },
  recordInfo: {
    flex: 1,
    marginLeft: 12,
  },
  recordTitle: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  recordMeta: {
    color: "#8492A8",
    fontSize: 10,
    marginTop: 4,
    lineHeight: 15,
  },
  recordScore: {
    alignItems: "flex-end",
    marginLeft: 8,
  },
  recordScoreValue: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900",
  },
  recordScoreLabel: {
    color: "#657991",
    fontSize: 9,
    marginTop: 2,
  },
  recordDelete: {
    color: "#EF476F",
    fontSize: 10,
    fontWeight: "700",
    marginTop: 6,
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
});
