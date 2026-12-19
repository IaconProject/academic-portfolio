// Giriş sayfasındaki karakterin bakış matematiği. DOM'a dokunmaz; böylece
// kare seçimi tarayıcı olmadan test edilebilir.

export type Gaze = { x: number; y: number };
export type CoverClip = 'raise' | 'lower';

// Karelerdeki gözlük merkezinin sprite içindeki oransal konumu.
export const EYE_ANCHOR = { x: 0.5, y: 0.415 };

// Tam karşıya bakan, sakin ifadeli kare.
export const CENTER_FRAME = 151;

// İki ardışık çizim arasında bundan büyük kare farkı, videoda birbirini
// izlemeyen iki poz demektir; geçiş yumuşatılarak gösterilir.
export const JUMP_FRAMES = 8;

type Keypoint = readonly [frame: number, x: number, y: number];

// Sprite kareleri tek tek ölçülerek çıkarılan bakış haritası (0-indexed).
// x: -1 ekranın solu → 1 ekranın sağı, y: -1 yukarı → 1 aşağı.
// Her dal videoda kesintisiz ilerleyen bir harekettir; aradaki kareler
// doğrusal olarak doldurulur.
const GAZE_BRANCHES: readonly (readonly Keypoint[])[] = [
  // Baş aşağı-ortadan sola dönüyor.
  [
    [12, -0.35, 0.4],
    [20, -0.62, 0.42],
    [26, -0.82, 0.38],
    [33, -1, 0.22],
  ],
  // Aşağı → sağ → sağ-yukarı → yukarı → sol-yukarı.
  [
    [42, 0, 0.6],
    [46, 0.2, 0.55],
    [50, 0.45, 0.48],
    [54, 0.75, 0.4],
    [62, 1, 0.25],
    [80, 1, 0.1],
    [82, 1, -0.08],
    [84, 0.95, -0.28],
    [86, 0.85, -0.48],
    [88, 0.72, -0.66],
    [104, 0.6, -0.78],
    [106, 0.35, -0.9],
    [109, 0.1, -0.95],
    [116, -0.2, -0.95],
    [122, -0.4, -0.88],
    [126, -0.6, -0.75],
    [142, -0.75, -0.6],
  ],
  // Sol-yukarıdan karşıya dönüş.
  [
    [142, -0.75, -0.6],
    [143, -0.55, -0.42],
    [144, -0.35, -0.26],
    [146, -0.12, -0.08],
    [CENTER_FRAME, 0, 0],
  ],
];

// Uzaktaki bir poza geçmek için gereken ek yakınlık. Sınırda duran imlecin
// kareyi iki poz arasında titretmesini önler.
const SWITCH_PENALTY = 0.06;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Ekrandaki bir noktanın karakterin gözlerine göre yönü (-1..1). */
export function gazeTowards(
  point: { x: number; y: number },
  eyes: { x: number; y: number },
  viewportWidth: number
): Gaze {
  // Dar ekranda da kenara varmadan tam dönüş elde edilir.
  const reachX = clamp(viewportWidth * 0.4, 120, 260);
  const reachY = 200;
  return {
    x: clamp((point.x - eyes.x) / reachX, -1, 1),
    y: clamp((point.y - eyes.y) / reachY, -1, 1),
  };
}

/** Bakış yönüne en yakın kare; `currentFrame` ekrandaki karedir. */
export function gazeFrame(gaze: Gaze, currentFrame: number): number {
  let bestFrame = CENTER_FRAME;
  let bestScore = Infinity;

  for (const branch of GAZE_BRANCHES) {
    for (let i = 1; i < branch.length; i++) {
      const [frameA, ax, ay] = branch[i - 1];
      const [frameB, bx, by] = branch[i];
      const dx = bx - ax;
      const dy = by - ay;
      const t = clamp(
        ((gaze.x - ax) * dx + (gaze.y - ay) * dy) / (dx * dx + dy * dy),
        0,
        1
      );
      const frame = Math.round(frameA + (frameB - frameA) * t);
      const distance = Math.hypot(
        gaze.x - (ax + dx * t),
        gaze.y - (ay + dy * t)
      );
      const score =
        distance +
        (Math.abs(frame - currentFrame) > JUMP_FRAMES ? SWITCH_PENALTY : 0);
      if (score < bestScore) {
        bestScore = score;
        bestFrame = frame;
      }
    }
  }

  return bestFrame;
}

// Elleri kaldırma ve indirme videoda iki ayrı çekimdir. İkisi de "gözler ne
// kadar kapalı" (0..1) değerine bağlandığı için hareket yarıda kesilirse
// aynı yoldan geri döner.
const COVER_CLIPS: Record<CoverClip, { open: number; closed: number }> = {
  raise: { open: 152, closed: 164 },
  lower: { open: 209, closed: 202 },
};

/** Ellerin gözleri kapatma oranına (0 açık, 1 kapalı) karşılık gelen kare. */
export function coverFrame(clip: CoverClip, progress: number): number {
  const { open, closed } = COVER_CLIPS[clip];
  return Math.round(open + (closed - open) * clamp(progress, 0, 1));
}
