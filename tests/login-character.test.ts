import { describe, expect, it } from 'vitest';
import {
  CENTER_FRAME,
  coverFrame,
  gazeFrame,
  gazeTowards,
  JUMP_FRAMES,
} from '../lib/login-character';

// Sprite'ta gözle doğrulanmış yön aralıkları (0-indexed, uçlar dahil).
const DIRECTIONS: [string, number, number, [number, number]][] = [
  ['karşı', 0, 0, [149, 151]],
  ['sol', -1, 0, [26, 33]],
  ['sol-aşağı', -1, 1, [20, 33]],
  ['aşağı', 0, 1, [42, 46]],
  ['sağ-aşağı', 1, 1, [53, 80]],
  ['sağ', 1, 0, [62, 84]],
  ['sağ-yukarı', 1, -1, [86, 104]],
  ['yukarı', 0, -1, [106, 118]],
  ['sol-yukarı', -1, -1, [126, 142]],
];

describe('login character gaze', () => {
  it.each(DIRECTIONS)('%s yönünde doğru pozu seçer', (_, x, y, [min, max]) => {
    // Sonuç, karakterin o an hangi karede olduğundan bağımsız olmalı.
    for (const [, fromX, fromY] of DIRECTIONS) {
      const from = gazeFrame({ x: fromX, y: fromY }, CENTER_FRAME);
      const frame = gazeFrame({ x, y }, from);
      expect(frame).toBeGreaterThanOrEqual(min);
      expect(frame).toBeLessThanOrEqual(max);
    }
  });

  it('form üzerinde soldan sağa giderken tek bir poz sıçraması yapar', () => {
    let frame = gazeFrame({ x: -1, y: 1 }, CENTER_FRAME);
    let jumps = 0;
    for (let x = -1; x <= 1; x += 0.01) {
      const next = gazeFrame({ x, y: 1 }, frame);
      if (Math.abs(next - frame) > JUMP_FRAMES) jumps += 1;
      frame = next;
    }
    expect(jumps).toBe(1);
  });

  it('poz sınırında titreyen imleçle kare değiştirip durmaz', () => {
    let boundary = -1;
    let frame = gazeFrame({ x: boundary, y: 1 }, CENTER_FRAME);
    while (boundary < 1) {
      const next = gazeFrame({ x: boundary, y: 1 }, frame);
      if (Math.abs(next - frame) > JUMP_FRAMES) break;
      frame = next;
      boundary += 0.005;
    }

    let jumps = 0;
    for (let i = 0; i < 40; i++) {
      const x = boundary + (i % 2 ? 0.01 : -0.01);
      const next = gazeFrame({ x, y: 1 }, frame);
      if (Math.abs(next - frame) > JUMP_FRAMES) jumps += 1;
      frame = next;
    }
    expect(jumps).toBeLessThanOrEqual(1);
  });

  it('yönü pencereye göre değil karakterin gözlerine göre hesaplar', () => {
    const eyes = { x: 640, y: 180 };
    expect(gazeTowards(eyes, eyes, 1280)).toEqual({ x: 0, y: 0 });
    // Pencerenin üst yarısında ama gözlerin altında: aşağı bakmalı.
    expect(gazeTowards({ x: 640, y: 380 }, eyes, 1280).y).toBe(1);
    expect(gazeTowards({ x: 5000, y: -5000 }, eyes, 1280)).toEqual({
      x: 1,
      y: -1,
    });
  });

  it('dar ekranda kenara dokununca tam dönüş verir', () => {
    expect(gazeTowards({ x: 10, y: 400 }, { x: 187, y: 150 }, 375).x).toBe(-1);
  });

  it('elleri kaldırma ve indirme karelerini kendi çekiminde tutar', () => {
    expect([coverFrame('raise', 0), coverFrame('raise', 1)]).toEqual([152, 164]);
    expect([coverFrame('lower', 1), coverFrame('lower', 0)]).toEqual([202, 209]);
    expect(coverFrame('raise', 4)).toBe(164);
  });
});
