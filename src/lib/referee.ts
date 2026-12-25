// Dijital hakem: fotoğraftan işaretlenen noktalarla hedef çizgisinin dairesini bulur,
// çizginin görünmeyen kısmını bu daireyle uzatır ve okun çizgiye değip değmediğini hesaplar.
// Saf geometri: ekran, kamera ya da depolama içermez.

export type Point = { x: number; y: number };

export type CircleFit = {
  cx: number;
  cy: number;
  r: number;
  /** Noktaların daireden ortalama sapması (px) */
  rms: number;
  /** İşaretlenen noktaların kapladığı yay açısı (derece) */
  spanDeg: number;
  /** Yayın başlangıç açısı (derece, saat yönünde artar) */
  arcStartDeg: number;
  n: number;
  /** (JᵀJ)⁻¹: merkez ve yarıçap tahmininin birim kovaryansı. Belirsizlik hesabında kullanılır. */
  cov: number[][] | null;
};

export type Verdict = "higher" | "lower" | "uncertain";

export type RefereeResult = {
  verdict: Verdict;
  /** Okun çizgiye en yakın kenarı ile çizginin dış kenarı arasındaki fark (px).
   *  Pozitif: ok çizgiye değiyor ya da içine giriyor. Negatif: çizginin dışında. */
  marginPx: number;
  uncertaintyPx: number;
  /** Ölçek biliniyorsa milimetre karşılıkları */
  marginMm: number | null;
  uncertaintyMm: number | null;
  arrowWidthMm: number | null;
  /** Okun yaya olan açısal uzaklığı: 0 ise ok işaretlenen yayın içinde */
  extrapolationDeg: number;
  nearestEdge: 0 | 1;
  warnings: string[];
};

const RAD = Math.PI / 180;

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

export const angleDeg = (point: Point, cx: number, cy: number) => {
  const angle = Math.atan2(point.y - cy, point.x - cx) / RAD;
  return (angle + 360) % 360;
};

/** Noktaları kapsayan en küçük yayı bulur (en geniş boşluğun karşısı). */
function arcOf(angles: number[]) {
  const sorted = [...angles].sort((a, b) => a - b);
  let gap = -1;
  let gapIndex = 0;

  sorted.forEach((angle, index) => {
    const next = index === sorted.length - 1 ? sorted[0] + 360 : sorted[index + 1];
    if (next - angle > gap) {
      gap = next - angle;
      gapIndex = index;
    }
  });

  return {
    start: sorted[(gapIndex + 1) % sorted.length],
    span: Math.max(0, 360 - gap),
  };
}

/** Bir açının, yayın dışında kalan en kısa uzaklığı (yay içindeyse 0). */
export function distanceToArc(angle: number, start: number, span: number) {
  const offset = (angle - start + 360) % 360;
  if (offset <= span) return 0;
  return Math.min(offset - span, 360 - offset);
}

/**
 * En küçük kareler dairesi. Önce hızlı cebirsel çözüm (Kåsa), sonra
 * kısa yaylarda oluşan sapmayı gidermek için geometrik düzeltme (Gauss-Newton).
 */
export function fitCircle(points: Point[]): CircleFit | null {
  const n = points.length;
  if (n < 3) return null;

  const mx = mean(points.map((p) => p.x));
  const my = mean(points.map((p) => p.y));

  let suu = 0, suv = 0, svv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;

  for (const p of points) {
    const u = p.x - mx;
    const v = p.y - my;
    suu += u * u;
    suv += u * v;
    svv += v * v;
    suuu += u * u * u;
    svvv += v * v * v;
    suvv += u * v * v;
    svuu += v * u * u;
  }

  const det = suu * svv - suv * suv;
  if (Math.abs(det) < 1e-9) return null; // noktalar aynı doğru üzerinde

  const b1 = (suuu + suvv) / 2;
  const b2 = (svvv + svuu) / 2;
  const uc = (b1 * svv - b2 * suv) / det;
  const vc = (b2 * suu - b1 * suv) / det;

  let cx = uc + mx;
  let cy = vc + my;
  let r = Math.sqrt(uc * uc + vc * vc + (suu + svv) / n);

  for (let iteration = 0; iteration < 30; iteration += 1) {
    let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0, i = 0;
    let ga = 0, gb = 0, gc = 0;

    for (const p of points) {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy) || 1e-9;
      const res = dist - r;
      const jx = -dx / dist;
      const jy = -dy / dist;
      const jr = -1;

      a += jx * jx; b += jx * jy; c += jx * jr;
      d += jy * jy; e += jy * jr;
      f += jr * jr;
      ga += jx * res; gb += jy * res; gc += jr * res;
    }

    // (JᵀJ + λI) δ = -Jᵀf, 3×3 sistem
    const lambda = 1e-6 * (a + d + f);
    const m = [
      [a + lambda, b, c, -ga],
      [b, d + lambda, e, -gb],
      [c, e, f + lambda, -gc],
    ];

    for (let col = 0; col < 3; col += 1) {
      let pivot = col;
      for (let row = col + 1; row < 3; row += 1) {
        if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row;
      }
      [m[col], m[pivot]] = [m[pivot], m[col]];
      if (Math.abs(m[col][col]) < 1e-12) break;

      for (let row = 0; row < 3; row += 1) {
        if (row === col) continue;
        const factor = m[row][col] / m[col][col];
        for (let k = col; k < 4; k += 1) m[row][k] -= factor * m[col][k];
      }
    }

    const step = [m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2]];
    if (!step.every(Number.isFinite)) break;

    cx += step[0];
    cy += step[1];
    r += step[2];

    if (Math.hypot(step[0], step[1], step[2]) < 1e-9) break;
  }

  if (!Number.isFinite(cx + cy + r) || r <= 0) return null;

  const residuals = points.map((p) => Math.hypot(p.x - cx, p.y - cy) - r);
  const rms = Math.sqrt(mean(residuals.map((value) => value * value)));
  const arc = arcOf(points.map((p) => angleDeg(p, cx, cy)));

  // Son çözümde JᵀJ matrisi ve tersi
  let na = 0, nb = 0, nc = 0, nd = 0, ne = 0, nf = 0;
  for (const p of points) {
    const dx = p.x - cx;
    const dy = p.y - cy;
    const dist = Math.hypot(dx, dy) || 1e-9;
    const jx = -dx / dist;
    const jy = -dy / dist;
    na += jx * jx; nb += jx * jy; nc += -jx;
    nd += jy * jy; ne += -jy;
    nf += 1;
  }
  const cof = [
    [nd * nf - ne * ne, -(nb * nf - ne * nc), nb * ne - nd * nc],
    [-(nb * nf - nc * ne), na * nf - nc * nc, -(na * ne - nb * nc)],
    [nb * ne - nc * nd, -(na * ne - nc * nb), na * nd - nb * nb],
  ];
  const detN = na * cof[0][0] + nb * cof[0][1] + nc * cof[0][2];
  const cov =
    Math.abs(detN) < 1e-12
      ? null
      : cof.map((row) => row.map((value) => value / detN));

  return { cx, cy, r, rms, spanDeg: arc.span, arcStartDeg: arc.start, n, cov };
}

type EvaluateOptions = {
  /** Çizginin gerçek yarıçapı (mm). Verilirse sonuç milimetre olarak da gösterilir. */
  ringRadiusMm?: number;
};

/**
 * Okun iki kenar noktasını daireyle karşılaştırır.
 * Kural: ok çizgiye değiyorsa yüksek puanlı bölgeye yazılır. Yani okun çizgiye
 * en yakın kenarı, çizginin dış kenarına (dairenin yarıçapına) ulaşıyorsa "higher".
 */
export function evaluateArrow(
  fit: CircleFit,
  edges: [Point, Point],
  options: EvaluateOptions = {},
): RefereeResult {
  const distances = edges.map((p) => Math.hypot(p.x - fit.cx, p.y - fit.cy));
  const nearestEdge: 0 | 1 = distances[0] <= distances[1] ? 0 : 1;
  const marginPx = fit.r - distances[nearestEdge];

  const phi = angleDeg(edges[nearestEdge], fit.cx, fit.cy);
  const extrapolationDeg = distanceToArc(phi, fit.arcStartDeg, fit.spanDeg);

  // Belirsizlik (yaklaşık %95): daire tahmininin okun bulunduğu açıdaki hatası ile
  // okun kendi işaretleme hatası birlikte. Az nokta, dar yay ve uzun uzantı hatayı büyütür.
  const sigmaMark = Math.max(1, 0.0015 * fit.r);
  const dof = Math.max(fit.n - 3, 1);
  const sigmaFit = Math.max(Math.sqrt((fit.rms * fit.rms * fit.n) / dof), sigmaMark);
  const g = [Math.cos(phi * RAD), Math.sin(phi * RAD), 1];
  let gQg = 0;

  if (fit.cov) {
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) gQg += g[i] * fit.cov[i][j] * g[j];
    }
  }

  const uncertaintyPx = fit.cov
    ? 2 * Math.sqrt(sigmaFit * sigmaFit * Math.max(gQg, 0) + sigmaMark * sigmaMark)
    : 0.25 * fit.r;

  const verdict: Verdict =
    Math.abs(marginPx) <= uncertaintyPx ? "uncertain" : marginPx > 0 ? "higher" : "lower";

  const mmPerPx = options.ringRadiusMm ? options.ringRadiusMm / fit.r : null;
  const arrowWidthPx = Math.hypot(edges[0].x - edges[1].x, edges[0].y - edges[1].y);

  const warnings: string[] = [];

  if (fit.n < 4) warnings.push("Daha güvenilir sonuç için çizgiye en az 4 nokta işaretle.");
  if (fit.spanDeg < 40) {
    warnings.push("Noktalar çizginin çok dar bir kısmında. Birbirinden daha uzak noktalar seç.");
  }
  if (extrapolationDeg > 60) {
    warnings.push(
      `Ok, işaretlediğin yayın ${Math.round(extrapolationDeg)}° dışında. Uzantı uzun olduğu için sonuç daha az güvenilir.`,
    );
  }
  if (fit.rms > 0.01 * fit.r) {
    warnings.push(
      "Noktalar tam bir daireye oturmuyor. Fotoğraf eğik çekilmiş ya da bir nokta kaymış olabilir.",
    );
  }
  if (mmPerPx !== null) {
    const widthMm = arrowWidthPx * mmPerPx;
    if (widthMm < 3 || widthMm > 12) {
      warnings.push(
        `Ok kenarları arası yaklaşık ${widthMm.toFixed(1)} mm görünüyor. Ok kalınlığı genelde 4–10 mm olur, kenarları tekrar işaretle.`,
      );
    }
  } else if (arrowWidthPx < 3) {
    warnings.push("Ok kenarları birbirine çok yakın işaretlenmiş.");
  }

  return {
    verdict,
    marginPx,
    uncertaintyPx,
    marginMm: mmPerPx === null ? null : marginPx * mmPerPx,
    uncertaintyMm: mmPerPx === null ? null : uncertaintyPx * mmPerPx,
    arrowWidthMm: mmPerPx === null ? null : arrowWidthPx * mmPerPx,
    extrapolationDeg,
    nearestEdge,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Hedef yüzleri ve çizgiler
// ---------------------------------------------------------------------------

export type RefereeFace = {
  id: string;
  title: string;
  /** Halka kalınlığı (mm). Çizgilerin yarıçapı bundan hesaplanır. */
  ringWidthMm: number;
  /** Yüzde bulunan en düşük puan bölgesi */
  minimum: number;
};

export const REFEREE_FACES: RefereeFace[] = [
  { id: "40", title: "40 cm yüz · 3×20 / Las Vegas", ringWidthMm: 20, minimum: 6 },
  { id: "60", title: "60 cm yüz", ringWidthMm: 30, minimum: 1 },
  { id: "80", title: "80 cm yüz", ringWidthMm: 40, minimum: 1 },
  { id: "80-6", title: "80 cm 6 halkalı yüz", ringWidthMm: 40, minimum: 5 },
  { id: "122", title: "122 cm yüz", ringWidthMm: 61, minimum: 1 },
];

export type RefereeLine = {
  id: string;
  label: string;
  higher: { value: number; x: boolean };
  lower: { value: number; x: boolean };
  /** Çizginin dış kenarının merkeze uzaklığı (mm) */
  radiusMm: number;
};

/** Yüzdeki tüm puan çizgileri, içten dışa: X/10, 10/9, ... en dıştaki/M. */
export function refereeLines(face: RefereeFace): RefereeLine[] {
  const lines: RefereeLine[] = [
    {
      id: "x",
      label: "X / 10",
      higher: { value: 10, x: true },
      lower: { value: 10, x: false },
      radiusMm: face.ringWidthMm / 2,
    },
  ];

  for (let value = 10; value >= face.minimum; value -= 1) {
    const below = value === face.minimum ? 0 : value - 1;

    lines.push({
      id: String(value),
      label: `${value} / ${below === 0 ? "M" : below}`,
      higher: { value, x: false },
      lower: { value: below, x: false },
      radiusMm: (11 - value) * face.ringWidthMm,
    });
  }

  return lines;
}

const INDOOR_FACE_BY_TARGET: Record<string, string> = {
  "3×20 cm Üçlü Hedef Kağıdı": "40",
  "Las Vegas Hedef Kağıdı": "40",
  "60 cm Çok Halkalı Hedef": "60",
  "80 cm Çok Halkalı Hedef": "80",
};

export const refereeFaceForIndoorTarget = (target: string) => INDOOR_FACE_BY_TARGET[target] ?? "60";
