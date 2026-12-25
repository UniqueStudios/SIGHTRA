import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/icons";
import { RefereeCanvas } from "@/components/referee-canvas";
import { TargetLoader } from "@/components/target-art";
import { Button, IconButton, Rule, Txt } from "@/components/ui";
import {
  REFEREE_FACES,
  evaluateArrow,
  fitCircle,
  refereeLines,
} from "@/lib/referee";
import type { Point } from "@/lib/referee";
import { fonts, radius, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

export type RefereeContext = {
  faceId?: string;
  /** Antrenmandan açıldıysa hedef yüzü sabittir */
  lockFace?: boolean;
  lineId?: string;
  /** Verilirse sonuç puana yazılabilir */
  onApply?: (shot: { value: number; x: boolean }) => void;
};

type Props = {
  topInset: number;
  bottomInset: number;
  context: RefereeContext;
  onBack: () => void;
};

type Photo = { uri: string; w: number; h: number };

const MAX_SIDE = 2000;
const labelOf = (shot: { value: number; x: boolean }) =>
  shot.x ? "X" : shot.value === 0 ? "M" : String(shot.value);

export function RefereeScreen({ topInset, bottomInset, context, onBack }: Props) {
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [faceId, setFaceId] = useState(context.faceId ?? "60");
  const [lineId, setLineId] = useState(context.lineId ?? "x");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [busy, setBusy] = useState(false);
  const [linePoints, setLinePoints] = useState<Point[]>([]);
  const [arrowPoints, setArrowPoints] = useState<Point[]>([]);
  const [area, setArea] = useState({ w: 0, h: 0 });

  const face = REFEREE_FACES.find((item) => item.id === faceId) ?? REFEREE_FACES[1];
  const lines = useMemo(() => refereeLines(face), [face]);
  const line = lines.find((item) => item.id === lineId) ?? lines[0];

  const fit = useMemo(() => fitCircle(linePoints), [linePoints]);
  const result = useMemo(
    () =>
      step === 3 && fit && arrowPoints.length === 2
        ? evaluateArrow(fit, [arrowPoints[0], arrowPoints[1]], { ringRadiusMm: line.radiusMm })
        : null,
    [step, fit, arrowPoints, line.radiusMm],
  );

  const selectFace = (id: string) => {
    const next = refereeLines(REFEREE_FACES.find((item) => item.id === id) ?? face);
    setFaceId(id);
    setLineId((previous) => (next.some((item) => item.id === previous) ? previous : next[0].id));
  };

  const acquire = async (fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Alert.alert("Kamera izni gerekli", "Fotoğraf çekebilmek için kamera iznini ver.");
          return;
        }
      }

      const picked = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });

      if (picked.canceled || !picked.assets[0]) return;

      setBusy(true);
      const asset = picked.assets[0];

      // Yeniden kaydetmek yön bilgisini (EXIF) piksellere işler ve büyük fotoğrafı küçültür.
      const manipulator = ImageManipulator.manipulate(asset.uri);
      if (Math.max(asset.width, asset.height) > MAX_SIDE) {
        manipulator.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
      }
      const rendered = await manipulator.renderAsync();
      const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });

      setPhoto({ uri: saved.uri, w: saved.width, h: saved.height });
      setLinePoints([]);
      setArrowPoints([]);
      setStep(1);
    } catch {
      Alert.alert("Fotoğraf hazırlanamadı", "Lütfen tekrar dene.");
    } finally {
      setBusy(false);
    }
  };

  const goBack = () => {
    if (step === 0) onBack();
    else setStep((previous) => (previous - 1) as 0 | 1 | 2 | 3);
  };

  const restart = () => {
    setPhoto(null);
    setLinePoints([]);
    setArrowPoints([]);
    setStep(0);
  };

  const apply = (shot: { value: number; x: boolean }) => context.onApply?.(shot);

  // ---------------------------------------------------------------------------

  const renderSetup = () => (
    <ScrollView contentContainerStyle={[s.setup, { paddingBottom: bottomInset + space.xl }]} showsVerticalScrollIndicator={false}>
      <Txt v="display" style={s.title}>Dijital hakem</Txt>
      <Txt v="caption" style={s.intro}>
        Şüpheli okun fotoğrafını çek. Çizginin görünen kısımlarını işaretle, araç çizgiyi daire olarak
        uzatıp okun çizgiye değip değmediğini hesaplasın.
      </Txt>

      <Txt v="label" style={s.sectionLabel}>Hedef yüzü</Txt>
      {context.lockFace ? (
        <Txt v="heading">{face.title}</Txt>
      ) : (
        <View style={s.chips}>
          {REFEREE_FACES.map((item) => (
            <Pressable key={item.id} onPress={() => selectFace(item.id)} style={[s.chip, item.id === faceId && s.chipActive]}>
              <Text style={[s.chipText, item.id === faceId && s.chipTextActive]}>{item.title}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Txt v="label" style={s.sectionLabel}>Şüpheli çizgi</Txt>
      <View style={s.chips}>
        {lines.map((item) => (
          <Pressable key={item.id} onPress={() => setLineId(item.id)} style={[s.chipSmall, item.id === line.id && s.chipActive]}>
            <Text style={[s.chipTextMono, item.id === line.id && s.chipTextActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <Txt v="caption" style={s.lineNote}>
        Ok bu çizgiye değiyorsa {labelOf(line.higher)}, değmiyorsa {labelOf(line.lower)} yazılır. Çizginin dış
        kenarı merkezden {line.radiusMm} mm uzakta.
      </Txt>

      <Rule style={s.rule} />

      <Txt v="label" style={s.sectionLabel}>İyi fotoğraf için</Txt>
      {[
        "Hedefe dik ve mümkün olduğunca yakından çek. Eğik çekim halkayı elips yapar ve sonucu bozar.",
        "Gölgesiz, iyi ışıkta çek. Okun hedefe girdiği yer ve çizgi net görünsün.",
        "Resmi müsabakada oku hakem çıkarır. Fotoğrafı ok yerindeyken çek.",
      ].map((tip) => (
        <View key={tip} style={s.tip}>
          <View style={s.tipDot} />
          <Txt v="caption" style={{ flex: 1 }}>{tip}</Txt>
        </View>
      ))}

      <View style={s.photoButtons}>
        <Button label="Fotoğraf çek" icon="camera" onPress={() => acquire(true)} style={{ flex: 1 }} />
        <Button label="Galeriden seç" icon="image" variant="outline" onPress={() => acquire(false)} style={{ flex: 1 }} />
      </View>
    </ScrollView>
  );

  const renderPanel = () => {
    if (step === 1) {
      return (
        <>
          <Txt v="heading">Çizgiyi işaretle</Txt>
          <Txt v="caption" style={s.panelText}>
            Şüpheli çizginin <Text style={s.strong}>dış kenarında</Text>, görünen kısımlara dokun. Birbirinden uzak en az
            4 nokta seç. Sürüklerken büyüteç açılır. Bir noktayı taşımak için üstüne dokunup sürükle.
          </Txt>
          <View style={s.stats}>
            <Txt v="numS">{linePoints.length} nokta</Txt>
            {fit && (
              <Txt v="mono">
                yay {Math.round(fit.spanDeg)}° · sapma {fit.rms.toFixed(1)} px
              </Txt>
            )}
          </View>
          <View style={s.panelButtons}>
            <Button
              label="Geri al"
              icon="undo"
              variant="outline"
              compact
              disabled={linePoints.length === 0}
              onPress={() => setLinePoints((previous) => previous.slice(0, -1))}
              style={s.half}
            />
            <Button label="Devam" icon="arrow" compact disabled={linePoints.length < 3 || !fit} onPress={() => setStep(2)} style={s.half} />
          </View>
        </>
      );
    }

    if (step === 2) {
      return (
        <>
          <Txt v="heading">Oku işaretle</Txt>
          <Txt v="caption" style={s.panelText}>
            Okun gövdesinin <Text style={s.strong}>iki kenarına</Text>, ok hedefe girdiği yerde dokun. Araç çizgiye yakın olan
            kenarı kullanır.
          </Txt>
          <View style={s.stats}>
            <Txt v="numS">{arrowPoints.length}/2 nokta</Txt>
          </View>
          <View style={s.panelButtons}>
            <Button
              label="Geri al"
              icon="undo"
              variant="outline"
              compact
              disabled={arrowPoints.length === 0}
              onPress={() => setArrowPoints((previous) => previous.slice(0, -1))}
              style={s.half}
            />
            <Button label="Hesapla" icon="check" compact disabled={arrowPoints.length < 2} onPress={() => setStep(3)} style={s.half} />
          </View>
        </>
      );
    }

    if (!result) return null;

    const color = result.verdict === "higher" ? c.go : result.verdict === "lower" ? c.red : c.yellow;
    const unit = result.marginMm !== null ? "mm" : "px";
    const margin = result.marginMm ?? result.marginPx;
    const uncertainty = result.uncertaintyMm ?? result.uncertaintyPx;
    const title =
      result.verdict === "higher" ? "Çizgiye değiyor" : result.verdict === "lower" ? "Çizgiye değmiyor" : "Kesin değil";
    const subtitle =
      result.verdict === "higher"
        ? `Puan: ${labelOf(line.higher)}`
        : result.verdict === "lower"
          ? `Puan: ${labelOf(line.lower)}`
          : "Fark, ölçüm belirsizliğinin içinde. Hakem kararı gerekir.";

    return (
      <>
        <View style={s.verdict}>
          <View style={[s.verdictBar, { backgroundColor: color }]} />
          <View style={{ flex: 1 }}>
            <Txt v="title" color={color}>{title}</Txt>
            <Txt v="numM">{subtitle}</Txt>
          </View>
        </View>

        <View style={s.numbers}>
          <View style={s.numberCell}>
            <Txt v="label">Fark</Txt>
            <Txt v="numS">
              {margin >= 0 ? "+" : "−"}
              {Math.abs(margin).toFixed(2)} {unit}
            </Txt>
          </View>
          <Rule vertical />
          <View style={s.numberCell}>
            <Txt v="label">Belirsizlik</Txt>
            <Txt v="numS">±{uncertainty.toFixed(2)} {unit}</Txt>
          </View>
          <Rule vertical />
          <View style={s.numberCell}>
            <Txt v="label">Uzantı</Txt>
            <Txt v="numS">{Math.round(result.extrapolationDeg)}°</Txt>
          </View>
        </View>

        <Txt v="caption" style={s.panelText}>
          {margin >= 0
            ? "Ok, çizginin dış kenarına ulaşıyor ya da içine giriyor."
            : "Ok, çizginin dış kenarına ulaşmıyor."}{" "}
          {result.marginMm === null ? "" : `Ok kalınlığı yaklaşık ${result.arrowWidthMm?.toFixed(1)} mm görünüyor.`}
        </Txt>

        {result.warnings.map((warning) => (
          <View key={warning} style={s.warning}>
            <Icon name="close" size={13} color={c.yellow} strokeWidth={2.4} />
            <Txt v="caption" color={c.text} style={{ flex: 1 }}>{warning}</Txt>
          </View>
        ))}

        <Txt v="caption" style={s.disclaimer}>
          Bu araç yardımcıdır. Resmi müsabakada hakemin kararı geçerlidir.
        </Txt>

        <View style={s.panelButtons}>
          {context.onApply && result.verdict !== "uncertain" && (
            <Button
              label={`Puanı uygula · ${labelOf(result.verdict === "higher" ? line.higher : line.lower)}`}
              icon="check"
              compact
              onPress={() => apply(result.verdict === "higher" ? line.higher : line.lower)}
              style={{ flex: 1 }}
            />
          )}
          {context.onApply && result.verdict === "uncertain" && (
            <>
              <Button label={`Yaz · ${labelOf(line.higher)}`} variant="outline" compact onPress={() => apply(line.higher)} style={s.half} />
              <Button label={`Yaz · ${labelOf(line.lower)}`} variant="outline" compact onPress={() => apply(line.lower)} style={s.half} />
            </>
          )}
        </View>
        <View style={s.panelButtons}>
          <Button label="Noktaları düzenle" icon="edit" variant="outline" compact onPress={() => setStep(1)} style={s.half} />
          <Button label="Yeni fotoğraf" icon="camera" variant="ghost" compact onPress={restart} style={s.half} />
        </View>
      </>
    );
  };

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: topInset + space.sm }]}>
        <View style={s.headerRow}>
          <IconButton icon="back" onPress={goBack} />
          <Txt v="label" color={c.text}>Dijital hakem</Txt>
          <View style={{ width: 44 }} />
        </View>
        <View style={s.ticks}>
          {[0, 1, 2, 3].map((index) => (
            <View key={index} style={[s.tick, index <= step && { backgroundColor: c.blue }]} />
          ))}
        </View>
      </View>

      {step === 0 ? (
        renderSetup()
      ) : (
        <>
          <View style={s.canvasArea} onLayout={(event) => setArea({ w: event.nativeEvent.layout.width, h: event.nativeEvent.layout.height })}>
            {photo && area.w > 0 && (
              <RefereeCanvas
                uri={photo.uri}
                imgW={photo.w}
                imgH={photo.h}
                width={area.w}
                height={area.h}
                mode={step === 1 ? "line" : step === 2 ? "arrow" : "view"}
                linePoints={linePoints}
                arrowPoints={arrowPoints}
                fit={fit}
                result={result}
                onChangeLine={setLinePoints}
                onChangeArrow={setArrowPoints}
              />
            )}
          </View>

          <ScrollView
            style={s.panel}
            contentContainerStyle={[s.panelContent, { paddingBottom: bottomInset + space.md }]}
            showsVerticalScrollIndicator={false}
          >
            {renderPanel()}
          </ScrollView>
        </>
      )}

      {busy && (
        <View style={s.busy}>
          <TargetLoader />
          <Txt v="caption" color="#FFFFFF" style={{ marginTop: space.lg }}>Fotoğraf hazırlanıyor</Txt>
        </View>
      )}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1 },
    header: { paddingHorizontal: space.gutter, paddingBottom: space.sm },
    headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    ticks: { flexDirection: "row", gap: 4, marginTop: space.xs },
    tick: { flex: 1, height: 3, borderRadius: 2, backgroundColor: c.border },

    setup: { paddingHorizontal: space.gutter, paddingTop: space.md },
    title: { fontSize: 32, lineHeight: 36 },
    intro: { marginTop: space.sm },
    sectionLabel: { marginTop: space.xl, marginBottom: space.md },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    chip: { paddingHorizontal: space.md, paddingVertical: 10, borderRadius: radius.md - 2, borderWidth: 1, borderColor: c.border },
    chipSmall: { paddingHorizontal: space.md, paddingVertical: 8, borderRadius: radius.md - 2, borderWidth: 1, borderColor: c.border, minWidth: 62, alignItems: "center" },
    chipActive: { borderColor: c.blue, backgroundColor: c.blueSoft },
    chipText: { fontFamily: fonts.ui.medium, fontSize: 12, color: c.textMuted },
    chipTextMono: { fontFamily: fonts.mono.medium, fontSize: 12, color: c.textMuted },
    chipTextActive: { color: c.blue, fontFamily: fonts.ui.bold },
    lineNote: { marginTop: space.md },
    rule: { marginTop: space.xl },
    tip: { flexDirection: "row", gap: space.sm, marginBottom: space.sm, alignItems: "flex-start" },
    tipDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: c.blue, marginTop: 8 },
    photoButtons: { flexDirection: "row", gap: space.sm, marginTop: space.xl },

    canvasArea: { flex: 1, backgroundColor: c.surface2 },
    panel: { flexGrow: 0, maxHeight: "46%", borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border, backgroundColor: c.surface },
    panelContent: { padding: space.gutter, gap: space.sm },
    panelText: { marginTop: 2 },
    strong: { fontFamily: fonts.tech.semibold, color: c.text },
    stats: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.xs },
    panelButtons: { flexDirection: "row", gap: space.sm, marginTop: space.xs },
    half: { flex: 1 },

    verdict: { flexDirection: "row", alignItems: "center", gap: space.md },
    verdictBar: { width: 4, alignSelf: "stretch", borderRadius: 2 },
    numbers: { flexDirection: "row", borderWidth: 1, borderColor: c.border, borderRadius: radius.md, backgroundColor: c.bg },
    numberCell: { flex: 1, paddingVertical: space.sm, paddingHorizontal: space.md, gap: 2 },
    warning: { flexDirection: "row", gap: space.sm, alignItems: "flex-start", marginTop: 2 },
    disclaimer: { marginTop: space.xs },
    busy: { ...StyleSheet.absoluteFill, backgroundColor: c.overlay, alignItems: "center", justifyContent: "center", zIndex: 20 },
  });
