import { useEffect, useMemo, useRef, useState } from "react";
import { Image, PanResponder, StyleSheet, View } from "react-native";
import Svg, { Circle, G, Image as SvgImage, Line, Path } from "react-native-svg";

import type { CircleFit, Point, RefereeResult } from "@/lib/referee";
import { useTheme } from "@/theme/theme";

// Fotoğraf üzerinde nokta işaretleme tuvali.
// - Tüm noktalar fotoğraf piksel koordinatlarında saklanır (ekran boyutundan bağımsız).
// - Parmak sürüklenirken büyüteç açılır; nokta parmağın 56 px üstünde durur, parmak noktayı örtmez.
// - Var olan bir noktaya yakın dokunursan o noktayı taşırsın.

const OFFSET = 56;
const GRAB = 30;
const LOUPE = 132;
const ZOOM = 6;
const MAX_LINE_POINTS = 12;

type Props = {
  uri: string;
  imgW: number;
  imgH: number;
  width: number;
  height: number;
  mode: "line" | "arrow" | "view";
  linePoints: Point[];
  arrowPoints: Point[];
  fit: CircleFit | null;
  result: RefereeResult | null;
  onChangeLine: (points: Point[]) => void;
  onChangeArrow: (points: Point[]) => void;
};

const HALO = "rgba(0,0,0,0.6)";
const CYAN = "#18E0FF";
const YELLOW = "#FFE14D";

type OverlayProps = Pick<Props, "linePoints" | "arrowPoints" | "fit" | "result"> & {
  /** Ekrandaki 1 pikselin fotoğraf pikseli cinsinden karşılığı */
  u: number;
  goColor: string;
  redColor: string;
  uncertainColor: string;
};

function Overlay({ linePoints, arrowPoints, fit, result, u, goColor, redColor, uncertainColor }: OverlayProps) {
  const arc = (() => {
    if (!fit || fit.spanDeg >= 359) return null;
    const point = (deg: number) => ({
      x: fit.cx + fit.r * Math.cos((deg * Math.PI) / 180),
      y: fit.cy + fit.r * Math.sin((deg * Math.PI) / 180),
    });
    const a = point(fit.arcStartDeg);
    const b = point(fit.arcStartDeg + fit.spanDeg);
    return `M ${a.x} ${a.y} A ${fit.r} ${fit.r} 0 ${fit.spanDeg > 180 ? 1 : 0} 1 ${b.x} ${b.y}`;
  })();

  const verdictColor = result
    ? result.verdict === "higher"
      ? goColor
      : result.verdict === "lower"
        ? redColor
        : uncertainColor
    : CYAN;

  const edge = result ? arrowPoints[result.nearestEdge] : null;
  const reach =
    fit && edge
      ? (() => {
          const dx = edge.x - fit.cx;
          const dy = edge.y - fit.cy;
          const dist = Math.hypot(dx, dy) || 1;
          return { x: fit.cx + (dx / dist) * fit.r, y: fit.cy + (dy / dist) * fit.r };
        })()
      : null;

  const dot = (p: Point, key: string, color: string) => (
    <G key={key}>
      <Circle cx={p.x} cy={p.y} r={6 * u} fill={HALO} />
      <Circle cx={p.x} cy={p.y} r={4 * u} fill="none" stroke={color} strokeWidth={1.6 * u} />
      <Circle cx={p.x} cy={p.y} r={1.1 * u} fill={color} />
    </G>
  );

  return (
    <>
      {fit && (
        <>
          <Circle cx={fit.cx} cy={fit.cy} r={fit.r} fill="none" stroke={HALO} strokeWidth={3.6 * u} strokeDasharray={`${7 * u} ${6 * u}`} />
          <Circle cx={fit.cx} cy={fit.cy} r={fit.r} fill="none" stroke={verdictColor} strokeWidth={1.7 * u} strokeDasharray={`${7 * u} ${6 * u}`} />
          {arc && (
            <>
              <Path d={arc} fill="none" stroke={HALO} strokeWidth={4 * u} />
              <Path d={arc} fill="none" stroke={verdictColor} strokeWidth={2.2 * u} />
            </>
          )}
        </>
      )}

      {reach && edge && (
        <>
          <Line x1={edge.x} y1={edge.y} x2={reach.x} y2={reach.y} stroke={HALO} strokeWidth={3.6 * u} />
          <Line x1={edge.x} y1={edge.y} x2={reach.x} y2={reach.y} stroke={verdictColor} strokeWidth={1.8 * u} />
        </>
      )}

      {arrowPoints.length === 2 && (
        <Line
          x1={arrowPoints[0].x}
          y1={arrowPoints[0].y}
          x2={arrowPoints[1].x}
          y2={arrowPoints[1].y}
          stroke={YELLOW}
          strokeWidth={1.2 * u}
          strokeOpacity={0.8}
        />
      )}

      {linePoints.map((p, index) => (
        <G key={`l${index}`}>
          <Circle cx={p.x} cy={p.y} r={6 * u} fill={HALO} />
          <Circle cx={p.x} cy={p.y} r={4 * u} fill="none" stroke={CYAN} strokeWidth={1.6 * u} />
          <Circle cx={p.x} cy={p.y} r={1.1 * u} fill={CYAN} />
        </G>
      ))}
      {arrowPoints.map((p, index) => dot(p, `a${index}`, YELLOW))}
    </>
  );
}

export function RefereeCanvas({
  uri,
  imgW,
  imgH,
  width,
  height,
  mode,
  linePoints,
  arrowPoints,
  fit,
  result,
  onChangeLine,
  onChangeArrow,
}: Props) {
  const { c } = useTheme();

  const scale = Math.min(width / imgW, height / imgH);
  const dispW = imgW * scale;
  const dispH = imgH * scale;
  const offX = (width - dispW) / 2;
  const offY = (height - dispH) / 2;

  const [active, setActive] = useState<Point | null>(null);
  const working = useRef<Point[]>([]);
  const dragIndex = useRef(-1);

  // Hareket sırasında güncel değerleri okumak için (PanResponder bir kez oluşturulur).
  const live = useRef({ mode, linePoints, arrowPoints, scale, offX, offY, imgW, imgH, onChangeLine, onChangeArrow });
  useEffect(() => {
    live.current = { mode, linePoints, arrowPoints, scale, offX, offY, imgW, imgH, onChangeLine, onChangeArrow };
  });

  const responder = useMemo(() => {
    const toImage = (lx: number, ly: number): Point => {
      const s = live.current;
      const x = (lx - s.offX) / s.scale;
      const y = (ly - OFFSET - s.offY) / s.scale;
      return { x: Math.min(s.imgW, Math.max(0, x)), y: Math.min(s.imgH, Math.max(0, y)) };
    };

    const commit = (points: Point[]) => {
      const s = live.current;
      if (s.mode === "line") s.onChangeLine(points);
      else if (s.mode === "arrow") s.onChangeArrow(points);
    };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => live.current.mode !== "view",
      onMoveShouldSetPanResponder: () => live.current.mode !== "view",
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        const s = live.current;
        const p = toImage(event.nativeEvent.locationX, event.nativeEvent.locationY);
        const list = s.mode === "line" ? s.linePoints : s.arrowPoints;
        const max = s.mode === "line" ? MAX_LINE_POINTS : 2;

        working.current = [...list];

        let nearest = -1;
        let best = Infinity;
        working.current.forEach((q, index) => {
          const d = Math.hypot((q.x - p.x) * s.scale, (q.y - p.y) * s.scale);
          if (d < best) {
            best = d;
            nearest = index;
          }
        });

        // Yakında nokta varsa onu taşı, liste doluysa en yakını taşı, değilse yeni nokta ekle.
        if (nearest >= 0 && (best < GRAB || working.current.length >= max)) {
          dragIndex.current = nearest;
          working.current[nearest] = p;
        } else {
          dragIndex.current = working.current.length;
          working.current.push(p);
        }

        commit([...working.current]);
        setActive(p);
      },
      onPanResponderMove: (event) => {
        if (dragIndex.current < 0) return;
        const p = toImage(event.nativeEvent.locationX, event.nativeEvent.locationY);
        working.current[dragIndex.current] = p;
        commit([...working.current]);
        setActive(p);
      },
      onPanResponderRelease: () => {
        dragIndex.current = -1;
        setActive(null);
      },
      onPanResponderTerminate: () => {
        dragIndex.current = -1;
        setActive(null);
      },
    });
  }, []);

  if (width <= 0 || height <= 0) return null;

  const overlayProps = {
    linePoints,
    arrowPoints,
    fit,
    result,
    goColor: c.go,
    redColor: c.red,
    uncertainColor: c.yellow,
  };

  // Büyüteç: noktanın etrafındaki küçük alan, ZOOM kat büyütülmüş
  const loupeSpan = LOUPE / (scale * ZOOM);
  const loupeUnit = 1 / (scale * ZOOM);
  const sx = active ? active.x * scale + offX : 0;
  const sy = active ? active.y * scale + offY : 0;
  const loupeLeft = Math.min(Math.max(sx - LOUPE / 2, 6), Math.max(6, width - LOUPE - 6));
  const above = sy - LOUPE - 70;
  const loupeTop = above >= 6 ? above : Math.min(sy + OFFSET + 48, height - LOUPE - 6);

  return (
    <View style={{ width, height }}>
      <View style={{ position: "absolute", left: offX, top: offY, width: dispW, height: dispH }}>
        <Image source={{ uri }} style={{ width: dispW, height: dispH }} resizeMode="stretch" />
        <Svg style={StyleSheet.absoluteFill} width={dispW} height={dispH} viewBox={`0 0 ${imgW} ${imgH}`}>
          <Overlay {...overlayProps} u={1 / scale} />
        </Svg>
      </View>

      {mode !== "view" && <View style={StyleSheet.absoluteFill} {...responder.panHandlers} />}

      {active && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: loupeLeft,
            top: loupeTop,
            width: LOUPE,
            height: LOUPE,
            borderRadius: LOUPE / 2,
            overflow: "hidden",
            borderWidth: 2,
            borderColor: "#FFFFFF",
            backgroundColor: "#000",
          }}
        >
          <Svg
            width={LOUPE}
            height={LOUPE}
            viewBox={`${active.x - loupeSpan / 2} ${active.y - loupeSpan / 2} ${loupeSpan} ${loupeSpan}`}
          >
            <SvgImage x={0} y={0} width={imgW} height={imgH} href={{ uri }} preserveAspectRatio="none" />
            <Overlay {...overlayProps} u={loupeUnit} />
            <Line x1={active.x - 14 * loupeUnit} y1={active.y} x2={active.x - 5 * loupeUnit} y2={active.y} stroke="#FFFFFF" strokeWidth={1 * loupeUnit} />
            <Line x1={active.x + 5 * loupeUnit} y1={active.y} x2={active.x + 14 * loupeUnit} y2={active.y} stroke="#FFFFFF" strokeWidth={1 * loupeUnit} />
            <Line x1={active.x} y1={active.y - 14 * loupeUnit} x2={active.x} y2={active.y - 5 * loupeUnit} stroke="#FFFFFF" strokeWidth={1 * loupeUnit} />
            <Line x1={active.x} y1={active.y + 5 * loupeUnit} x2={active.x} y2={active.y + 14 * loupeUnit} stroke="#FFFFFF" strokeWidth={1 * loupeUnit} />
          </Svg>
        </View>
      )}
    </View>
  );
}

