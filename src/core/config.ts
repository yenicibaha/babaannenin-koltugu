/** Dünya ölçüleri. 1 birim = parmak kadar kalmış oyuncunun yaklaşık bir adımı. */
export const V = 0.4; // voksel kenarı
export const CHUNK = 16;
export const CX = 3, CY = 12, CZ = 3;
export const NX = CX * CHUNK, NY = CY * CHUNK, NZ = CZ * CHUNK; // hücre sayıları
export const X0 = (-NX / 2) * V, Z0 = (-NZ / 2) * V;
export const Y_TOP = 2.4;
export const Y0 = Y_TOP - NY * V;
export const HALF = 8; // kazılabilir alanın yarı genişliği
export const FLOOR_Y = -71.5; // yüzük odasının tabanı
/** Yüzük odası elipsoidi; <1 içerisi. */
export const chamberDist = (x: number, y: number, z: number) => Math.hypot(x / 7.3, (y + 68.8) / 3.8, z / 7.3);
export const RING_POS = { x: 0, y: FLOOR_Y + 1.25, z: 0 };
export const SPAWN = { x: 2.6, y: 0.4, z: -5.2 };
export const SHOP_POS = { x: 0, y: 0, z: -6.6 };
/** Eskicinin tezgâhının altı kazılamaz. */
export const SHOP_SLAB = { z: -4.2, yMin: -3 };

/** Koltuğun tahta iskeleti: kazılamayan yatay kirişler. axis uzandığı eksen, c öbür eksendeki yeri. */
export const BEAM_R = 0.45;
export const BEAMS: { axis: 'x' | 'z'; y: number; c: number }[] = [
  { axis: 'x', y: -4.2, c: 4.6 }, { axis: 'z', y: -9.5, c: -4.8 }, { axis: 'x', y: -15.2, c: -3.9 }, { axis: 'z', y: -21, c: 4.3 },
  { axis: 'x', y: -28.4, c: 4.1 }, { axis: 'z', y: -35.6, c: -4.2 }, { axis: 'x', y: -43, c: -4.5 },
  { axis: 'z', y: -50.6, c: 4.4 }, { axis: 'x', y: -57.4, c: 4.2 }, { axis: 'z', y: -62.6, c: -4.4 },
];
/** Minder yayları: gömülüdür, açığa çıkınca üstüne düşeni zıplatır. y tabanı. */
export const SPRING_H = 1.7, SPRING_R = 0.62;
export const SPRINGS: [number, number, number][] = [
  [-4.6, -0.75, 3.2], [5.2, -0.9, 5], [-2.8, -5, -1.6], [4.2, -8, 1.8], [-3.6, -13.4, 3.4], [2.8, -17.6, -3.6], [-0.4, -20.4, 3.6],
  [3.6, -25.5, 0.4], [-3.4, -30, -2.8], [0.6, -36.5, 3.4], [4.4, -39, -2.4], [-3.2, -46.6, 3], [3.4, -52.6, -3.4], [-2.6, -59.4, -2.6],
];

export interface Layer {
  id: number; name: string; tag: string; top: number; bottom: number;
  hardness: number; color: number; fog: number; crumbs: number[];
}
export const LAYERS: Layer[] = [
  { id: 0, name: 'BUGÜN', tag: 'Sünger, kırıntı ve kayıp kablolar', top: 0, bottom: -22, hardness: 1, color: 0xd9ae5c, fog: 0x3a2a16, crumbs: [0xe8c477, 0xc9973f, 0xf3ddb0, 0x9b6b34] },
  { id: 1, name: "1990'LAR", tag: 'Elyaf, desenli kumaş ve jeton sesi', top: -22, bottom: -45, hardness: 2.9, color: 0x6a5aa8, fog: 0x1d1638, crumbs: [0x7d6bc4, 0x35b5b0, 0xe86a9a, 0xd9d2f0] },
  { id: 2, name: "1960'LAR", tag: 'Saman, çuval bezi ve eski mektuplar', top: -45, bottom: -80, hardness: 6.4, color: 0x9a6236, fog: 0x24110a, crumbs: [0xb98a4c, 0xd8b878, 0x6b3f22, 0x8c2f26] },
];
export function layerAt(y: number): Layer {
  return y > LAYERS[0].bottom ? LAYERS[0] : y > LAYERS[1].bottom ? LAYERS[1] : LAYERS[2];
}
/** Derinliği yıla çevirir: yüzey 2026, en dip 1964. Hikâye eşyalarının yıllarıyla uyumlu. */
const YEAR_MARKS: [number, number][] = [[0, 2026], [-20, 2019], [-22, 1999], [-42, 1990], [-45, 1969], [-66, 1964]];
export function yearAt(y: number): number {
  if (y >= 0) return 2026;
  for (let i = 1; i < YEAR_MARKS.length; i++) {
    const [y1, a1] = YEAR_MARKS[i], [y0, a0] = YEAR_MARKS[i - 1];
    if (y >= y1) return Math.round(a0 + ((a1 - a0) * (y - y0)) / (y1 - y0));
  }
  return 1964;
}

export interface Tool { name: string; cost: number; power: number; radius: number; rate: number; note: string }
export const TOOLS: Tool[] = [
  { name: 'Çay kaşığı', cost: 0, power: 0.21, radius: 0.88, rate: 3.2, note: 'Elinde tek kalan şey.' },
  { name: 'Tatlı çatalı', cost: 26, power: 0.36, radius: 0.95, rate: 3.5, note: 'Üç dişli, dişli rakip.' },
  { name: 'Dikiş makası', cost: 110, power: 0.64, radius: 1.03, rate: 3.7, note: 'Bisküvi kutusundan çıktı.' },
  { name: 'Bakır kepçe', cost: 420, power: 1.1, radius: 1.18, rate: 3.5, note: 'Bayramdan bayrama iner raftan.' },
  { name: 'El mikseri', cost: 1300, power: 1.0, radius: 1.22, rate: 8, note: 'Artık şaka yapmıyorsun.' },
];
export interface Bag { name: string; cost: number; slots: number; note: string }
export const BAGS: Bag[] = [
  { name: 'Pantolon cebi', cost: 0, slots: 6, note: 'Altı eşya, bir de delik.' },
  { name: 'Bozuk para kesesi', cost: 22, slots: 10, note: 'Ağzı çıt diye kapanır.' },
  { name: 'Dikiş kutusu', cost: 110, slots: 16, note: 'İçinden bisküvi çıkmadı.' },
  { name: 'Pazar filesi', cost: 450, slots: 26, note: 'Doldukça uzar.' },
];
export interface Lamp { name: string; cost: number; seconds: number; range: number; sense: number; note: string }
export const LAMPS: Lamp[] = [
  { name: 'Anahtarlık feneri', cost: 0, seconds: 75, range: 9, sense: 2.4, note: 'Pil zayıf, niyet iyi.' },
  { name: 'Telefon ışığı', cost: 24, seconds: 115, range: 12, sense: 3.0, note: 'Yüzde on iki şarjla.' },
  { name: 'Gece lambası', cost: 130, seconds: 165, range: 15, sense: 3.7, note: 'Karanlıktan korkmazsın artık.' },
  { name: 'Pilli el feneri', cost: 520, seconds: 240, range: 19, sense: 4.6, note: 'Elektrik kesintisi emektarı.' },
];
