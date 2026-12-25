import Svg, { Circle, Line, Path, Rect } from "react-native-svg";

// Tek bir ikon ailesi: 24 birimlik ızgara, 1.75 çizgi kalınlığı, yuvarlak uçlar.
// Hedef ve nişangâh geometrisi (halka, artı, nokta) ailenin ortak dilidir.

export type IconName =
  | "target"
  | "crosshair"
  | "stats"
  | "profile"
  | "back"
  | "chevron"
  | "close"
  | "check"
  | "plus"
  | "undo"
  | "timer"
  | "sliders"
  | "note"
  | "trash"
  | "sun"
  | "indoor"
  | "sound"
  | "play"
  | "stop"
  | "edit"
  | "arrow"
  | "trophy"
  | "camera"
  | "image";

type Props = {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
};

export function Icon({ name, size = 22, color, strokeWidth = 1.75 }: Props) {
  const body = (() => {
    switch (name) {
      case "target":
        return (
          <>
            <Circle cx="12" cy="12" r="9" />
            <Circle cx="12" cy="12" r="5" />
            <Circle cx="12" cy="12" r="1.1" fill={color} stroke="none" />
          </>
        );
      case "crosshair":
        return (
          <>
            <Circle cx="12" cy="12" r="6.5" />
            <Line x1="12" y1="2.5" x2="12" y2="7" />
            <Line x1="12" y1="17" x2="12" y2="21.5" />
            <Line x1="2.5" y1="12" x2="7" y2="12" />
            <Line x1="17" y1="12" x2="21.5" y2="12" />
            <Circle cx="12" cy="12" r="1" fill={color} stroke="none" />
          </>
        );
      case "stats":
        return (
          <>
            <Line x1="3.5" y1="20.5" x2="20.5" y2="20.5" />
            <Line x1="7" y1="17" x2="7" y2="12.5" />
            <Line x1="12" y1="17" x2="12" y2="7.5" />
            <Line x1="17" y1="17" x2="17" y2="4" />
          </>
        );
      case "profile":
        return (
          <>
            <Circle cx="12" cy="8.5" r="3.5" />
            <Path d="M5 20c.6-3.8 3.4-6 7-6s6.4 2.2 7 6" />
          </>
        );
      case "back":
        return <Path d="M15 5l-7 7 7 7" />;
      case "chevron":
        return <Path d="M9 5l7 7-7 7" />;
      case "close":
        return <Path d="M6 6l12 12M18 6L6 18" />;
      case "check":
        return <Path d="M5 12.5l4.5 4.5L19 7.5" />;
      case "plus":
        return <Path d="M12 5v14M5 12h14" />;
      case "undo":
        return (
          <>
            <Path d="M8 5L4 9l4 4" />
            <Path d="M4 9h10a5.5 5.5 0 0 1 0 11H9" />
          </>
        );
      case "timer":
        return (
          <>
            <Circle cx="12" cy="13.5" r="7.5" />
            <Line x1="12" y1="13.5" x2="12" y2="9.5" />
            <Line x1="9.5" y1="3" x2="14.5" y2="3" />
          </>
        );
      case "sliders":
        return (
          <>
            <Path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
            <Circle cx="15" cy="7" r="2" />
            <Circle cx="9" cy="17" r="2" />
          </>
        );
      case "note":
        return (
          <>
            <Path d="M6 3.5h8.5L19 8v12.5H6z" />
            <Path d="M9 12h7M9 16h7" />
          </>
        );
      case "trash":
        return <Path d="M4.5 7h15M9.5 7V4h5v3M6.5 7l1 13h9l1-13" />;
      case "sun":
        return (
          <>
            <Circle cx="12" cy="12" r="3.5" />
            <Path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
          </>
        );
      case "indoor":
        return <Path d="M3.5 11L12 4l8.5 7M6 9.5V20h12V9.5" />;
      case "sound":
        return (
          <>
            <Path d="M4 10v4h3.5L12 18V6L7.5 10z" />
            <Path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10" />
          </>
        );
      case "play":
        return <Path d="M8 5.5l10 6.5-10 6.5z" />;
      case "stop":
        return <Rect x="6.5" y="6.5" width="11" height="11" rx="1.5" />;
      case "edit":
        return <Path d="M4 20h4L19.5 8.5l-4-4L4 16z" />;
      case "arrow":
        return <Path d="M4 12h16M14 6l6 6-6 6" />;
      case "camera":
        return (
          <>
            <Path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z" />
            <Circle cx="12" cy="13.5" r="3.2" />
          </>
        );
      case "image":
        return (
          <>
            <Rect x="4" y="5" width="16" height="14" rx="2" />
            <Circle cx="9" cy="10" r="1.5" />
            <Path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" />
          </>
        );
      case "trophy":
        return (
          <Path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1.2A3 3 0 0 0 8 10M16 6h3v1.2A3 3 0 0 1 16 10M12 13v4M9 20h6" />
        );
    }
  })();

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {body}
    </Svg>
  );
}
