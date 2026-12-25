// SIGHTRA · Precision Hybrid tasarım sistemi: renkler, tipografi, boşluk ve köşe değerleri.

export type ScoreTone = "gold" | "red" | "blue" | "black" | "white" | "miss" | "x";

export type ScoreColor = { fill: string; edge: string; text: string };

export type Palette = {
  mode: "dark" | "light";
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  blue: string;
  yellow: string;
  red: string;
  /** Sadece süre sayacında "atış serbest" ışığı için */
  go: string;
  text: string;
  textMuted: string;
  /** Mavi zemin üzerindeki yazı */
  onBlue: string;
  /** Seçili öğe zemini (mavinin düşük yoğunluklu hali) */
  blueSoft: string;
  /** Hedef halkası dekor çizgileri */
  ring: string;
  overlay: string;
  score: Record<ScoreTone, ScoreColor>;
};

export const darkPalette: Palette = {
  mode: "dark",
  bg: "#090E18",
  surface: "#151F2D",
  surface2: "#1C293A",
  border: "#26364A",
  blue: "#3997F5",
  yellow: "#F4C928",
  red: "#E64A4A",
  go: "#35B27A",
  text: "#F5F7FA",
  textMuted: "#8996A8",
  onBlue: "#04101F",
  blueSoft: "rgba(57,151,245,0.14)",
  ring: "rgba(137,150,168,0.20)",
  overlay: "rgba(5,8,14,0.78)",
  score: {
    gold: { fill: "#F4C928", edge: "#B8951A", text: "#1A1400" },
    red: { fill: "#E64A4A", edge: "#A32F2F", text: "#FFFFFF" },
    blue: { fill: "#3997F5", edge: "#256EB4", text: "#04101F" },
    black: { fill: "#0C1119", edge: "#3A4A60", text: "#F5F7FA" },
    white: { fill: "#EEF1F5", edge: "#9AA6B6", text: "#0E1622" },
    miss: { fill: "#1C293A", edge: "#26364A", text: "#8996A8" },
    x: { fill: "#F4C928", edge: "#B8951A", text: "#1A1400" },
  },
};

export const lightPalette: Palette = {
  mode: "light",
  bg: "#F4F6F9",
  surface: "#FFFFFF",
  surface2: "#EAEFF5",
  border: "#D9E0E9",
  blue: "#2178CE",
  yellow: "#E7B91B",
  red: "#D83F43",
  go: "#1F9460",
  text: "#172233",
  textMuted: "#68778A",
  onBlue: "#FFFFFF",
  blueSoft: "rgba(33,120,206,0.10)",
  ring: "rgba(23,34,51,0.13)",
  overlay: "rgba(23,34,51,0.55)",
  score: {
    gold: { fill: "#E7B91B", edge: "#A98410", text: "#2A2000" },
    red: { fill: "#D83F43", edge: "#9C2A2E", text: "#FFFFFF" },
    blue: { fill: "#2178CE", edge: "#16569A", text: "#FFFFFF" },
    black: { fill: "#1B2330", edge: "#0B111A", text: "#FFFFFF" },
    white: { fill: "#FFFFFF", edge: "#B4C0CF", text: "#172233" },
    miss: { fill: "#EAEFF5", edge: "#D9E0E9", text: "#68778A" },
    x: { fill: "#E7B91B", edge: "#A98410", text: "#2A2000" },
  },
};

// Yazı tipleri (src/app/_layout.tsx içinde yüklenir)
export const fonts = {
  /** Genel arayüz */
  ui: {
    medium: "Manrope_500Medium",
    semibold: "Manrope_600SemiBold",
    bold: "Manrope_700Bold",
    extra: "Manrope_800ExtraBold",
  },
  /** Teknik bilgi ve açıklamalar */
  tech: {
    regular: "IBMPlexSans_400Regular",
    medium: "IBMPlexSans_500Medium",
    semibold: "IBMPlexSans_600SemiBold",
  },
  /** Skor, ölçüm ve sayılar */
  mono: {
    regular: "IBMPlexMono_400Regular",
    medium: "IBMPlexMono_500Medium",
    semibold: "IBMPlexMono_600SemiBold",
    bold: "IBMPlexMono_700Bold",
  },
};

/** 4 tabanlı boşluk ölçeği */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, gutter: 20 };

/** Kontrollü köşe değerleri: aşırı yuvarlak yok */
export const radius = { sm: 4, md: 8, lg: 12 };
