import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";

import { Txt } from "@/components/ui";
import { archeryToneLabel } from "@/components/chart-labels";
import { fonts } from "@/theme/palette";
import type { ScoreTone } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

// ---------------------------------------------------------------------------
// Gelişim çizgisi: ölçüm cihazı ızgarası, son nokta hedef halkası ile işaretli
// ---------------------------------------------------------------------------

export function TrendChart({
  data,
  height = 160,
}: {
  data: { label: string; value: number }[];
  height?: number;
}) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);

  const values = data.map((item) => item.value);
  const low = Math.max(0, Math.floor(Math.min(...values)) - 1);
  const high = 10;
  const padLeft = 24;
  const padRight = 12;
  const padTop = 10;
  const padBottom = 22;
  const innerWidth = Math.max(0, width - padLeft - padRight);
  const innerHeight = height - padTop - padBottom;

  const x = (index: number) =>
    padLeft + (data.length === 1 ? innerWidth / 2 : (index / (data.length - 1)) * innerWidth);
  const y = (value: number) => padTop + (1 - (value - low) / (high - low)) * innerHeight;

  const step = high - low > 6 ? 2 : 1;
  const ticks: number[] = [];
  for (let tick = low; tick <= high; tick += step) ticks.push(tick);

  const last = data.length - 1;

  return (
    <View style={{ height }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={height}>
          {ticks.map((tick) => (
            <Line
              key={tick}
              x1={padLeft}
              x2={width - padRight}
              y1={y(tick)}
              y2={y(tick)}
              stroke={c.border}
              strokeWidth={StyleSheet.hairlineWidth}
            />
          ))}
          {ticks.map((tick) => (
            <SvgText
              key={`l${tick}`}
              x={padLeft - 8}
              y={y(tick) + 3}
              fontSize={9}
              fontFamily={fonts.mono.regular}
              fill={c.textMuted}
              textAnchor="end"
            >
              {tick}
            </SvgText>
          ))}

          <Polyline
            points={data.map((item, index) => `${x(index)},${y(item.value)}`).join(" ")}
            fill="none"
            stroke={c.blue}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {data.map((item, index) =>
            index === last ? null : (
              <Circle key={index} cx={x(index)} cy={y(item.value)} r={2.5} fill={c.surface} stroke={c.blue} strokeWidth={1.5} />
            ),
          )}

          <Circle cx={x(last)} cy={y(data[last].value)} r={8} stroke={c.blue} strokeOpacity={0.35} strokeWidth={1} fill="none" />
          <Circle cx={x(last)} cy={y(data[last].value)} r={3.5} fill={c.blue} />

          <SvgText x={padLeft} y={height - 6} fontSize={9} fontFamily={fonts.mono.regular} fill={c.textMuted}>
            {data[0].label}
          </SvgText>
          {data.length > 1 && (
            <SvgText x={width - padRight} y={height - 6} fontSize={9} fontFamily={fonts.mono.regular} fill={c.textMuted} textAnchor="end">
              {data[last].label}
            </SvgText>
          )}
        </Svg>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Çubuk grafik: ince çubuklar, mono etiketler, son çubuk vurgulu
// ---------------------------------------------------------------------------

export function BarChart({
  data,
  max,
  height = 110,
}: {
  data: { label: string; value: number }[];
  max: number;
  height?: number;
}) {
  const { c } = useTheme();
  const lastIndex = data.length - 1;

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", height, gap: 6 }}>
        {data.map((item, index) => {
          const ratio = max > 0 ? Math.min(1, item.value / max) : 0;

          return (
            <View key={index} style={{ flex: 1, height, justifyContent: "flex-end", alignItems: "center" }}>
              {item.value > 0 && (
                <Txt v="mono" style={{ fontSize: 9, marginBottom: 3 }}>
                  {item.value}
                </Txt>
              )}
              <View
                style={{
                  width: "58%",
                  height: Math.max(ratio * (height - 16), item.value > 0 ? 2 : 0),
                  backgroundColor: c.blue,
                  opacity: index === lastIndex ? 1 : 0.45,
                  borderTopLeftRadius: 2,
                  borderTopRightRadius: 2,
                }}
              />
            </View>
          );
        })}
      </View>

      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />

      <View style={{ flexDirection: "row", gap: 6, marginTop: 6 }}>
        {data.map((item, index) => (
          <Txt key={index} v="mono" style={{ flex: 1, fontSize: 8, textAlign: "center" }}>
            {item.label}
          </Txt>
        ))}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Puan dağılımı: hedef renk bölgelerine göre ok sayıları
// ---------------------------------------------------------------------------

export function DistributionBar({ data }: { data: { tone: ScoreTone; count: number }[] }) {
  const { c } = useTheme();
  const total = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <View>
      <View style={{ flexDirection: "row", height: 12, gap: 2 }}>
        {data
          .filter((item) => item.count > 0)
          .map((item) => (
            <View
              key={item.tone}
              style={{
                flex: item.count,
                backgroundColor: c.score[item.tone].fill,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: c.score[item.tone].edge,
                borderRadius: 2,
              }}
            />
          ))}
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 14, rowGap: 10 }}>
        {data.map((item) => (
          <View key={item.tone} style={{ width: "33.33%", flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: c.score[item.tone].fill,
                borderWidth: 1,
                borderColor: c.score[item.tone].edge,
              }}
            />
            <View>
              <Txt v="numS">{item.count}</Txt>
              <Txt v="mono" style={{ fontSize: 9 }}>
                {archeryToneLabel[item.tone]}
                {total > 0 ? ` · %${Math.round((item.count / total) * 100)}` : ""}
              </Txt>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
