import { BEAMS, BEAM_R, FLOOR_Y, HALF, LAYERS } from './config';
import type { Field } from './field';
import { mulberry } from './rng';

export interface ItemType { id: string; name: string; value: number; weight: number; layer: number; r: number }
export const ITEM_TYPES: ItemType[] = [
  { id: 'kirinti', name: 'Bisküvi kırıntısı', value: 2, weight: 20, layer: 0, r: 0.24 },
  { id: 'cekirdek', name: 'Ay çekirdeği', value: 2, weight: 14, layer: 0, r: 0.24 },
  { id: 'toka', name: 'Tel toka', value: 4, weight: 14, layer: 0, r: 0.28 },
  { id: 'pil', name: 'Kumanda pili', value: 5, weight: 12, layer: 0, r: 0.3 },
  { id: 'kulaklik', name: 'Kulaklığın teki', value: 7, weight: 9, layer: 0, r: 0.26 },
  { id: 'kablo', name: 'Şarj kablosu', value: 9, weight: 8, layer: 0, r: 0.36 },
  { id: 'kumanda', name: 'Yedek kumanda', value: 15, weight: 4, layer: 0, r: 0.42 },
  { id: 'jeton', name: 'Telefon jetonu', value: 11, weight: 18, layer: 1, r: 0.27 },
  { id: 'misket', name: 'Cam misket', value: 13, weight: 16, layer: 1, r: 0.26 },
  { id: 'kursun', name: 'Kaset sarma kalemi', value: 10, weight: 14, layer: 1, r: 0.36 },
  { id: 'kaset', name: 'Karışık kaset', value: 24, weight: 11, layer: 1, r: 0.38 },
  { id: 'pul', name: 'Tavla pulu', value: 16, weight: 11, layer: 1, r: 0.27 },
  { id: 'elatari', name: 'El atarisi', value: 48, weight: 4, layer: 1, r: 0.4 },
  { id: 'dugme', name: 'Sedef düğme', value: 24, weight: 17, layer: 2, r: 0.26 },
  { id: 'makara', name: 'Tahta makara', value: 28, weight: 15, layer: 2, r: 0.3 },
  { id: 'yuksuk', name: 'Gümüş yüksük', value: 44, weight: 11, layer: 2, r: 0.28 },
  { id: 'zarf', name: 'Pullu zarf', value: 50, weight: 11, layer: 2, r: 0.36 },
  { id: 'foto', name: 'Kenarı tırtıklı fotoğraf', value: 58, weight: 9, layer: 2, r: 0.36 },
  { id: 'saat', name: 'Köstekli saat', value: 110, weight: 4, layer: 2, r: 0.34 },
];
export const TYPE = new Map(ITEM_TYPES.map((t) => [t.id, t]));

/** Babaannenin anıları: yukarıdan aşağıya, bugünden 1964'e. */
export interface Memory { id: string; year: number; title: string; text: string; x: number; y: number; z: number }
export const MEMORIES: Memory[] = [
  { id: 'naylon', year: 2025, title: 'Naylonlu kumanda', x: 1.6, y: -5, z: 1.2, text: 'Televizyonu izlediğimden değil. Evde bir ses olsun diye açıyorum.' },
  { id: 'telefon', year: 2021, title: 'Torunun verdiği telefon', x: -1.8, y: -11.5, z: 0.4, text: 'Görüntülü aramayı bana sen öğrettin. Sen aramadan önce saçımı tarıyorum, bunu bilmiyorsun.' },
  { id: 'gozluk', year: 2019, title: "Halil'in gözlüğü", x: 1.4, y: -18.5, z: -1.4, text: 'Dedenin gözlüğü. O gittiğinden beri koltuğun sol yanına oturmuyorum. Isıtan yok.' },
  { id: 'seker', year: 1999, title: 'Nikâh şekeri', x: -1.6, y: -26, z: 1.6, text: 'Baban evlendi. Nikâhta gözüme toz kaçtı dedim. Dedene de aynı toz kaçmış.' },
  { id: 'radyo', year: 1994, title: 'Radyodan çekilen kaset', x: 1.9, y: -33, z: 0.6, text: 'Bizim şarkı çıkınca Halil koşar, kayda basardı. Hepsinin başı eksik. Biz başını ezberden söylerdik.' },
  { id: 'uc', year: 1990, title: 'Üç jeton', x: -0.6, y: -40.5, z: -1.8, text: 'Baban askerden üç jetonluk arardı. İkisinde konuşur, üçüncüsünde susardık. Kapatmaya kıyamazdık.' },
  { id: 'patik', year: 1968, title: 'Tek patik', x: -1.7, y: -48, z: 0.8, text: "Baban bu koltukta uyurdu, ben örerdim. Diğer teki hâlâ bulamadım. Sende mi, koltuk?" },
  { id: 'nikah', year: 1966, title: 'Düğün fotoğrafı', x: 1.8, y: -54.5, z: -0.9, text: 'Kravat komşunun, gülüş kendinin. Babam bu koltuğu çeyiz diye verdi. "Sağlamdır" dedi, "her şeyi tutar."' },
  { id: 'mektup', year: 1965, title: "Halil'in ilk mektubu", x: -0.9, y: -61, z: 1.5, text: '"Selam ederim" yazmış, altına bir şey daha yazıp silmiş. Işığa tutunca okunuyor. Altmış yıldır ışığa tutarım.' },
];

export interface Item { id: number; type: string; memory: boolean; x: number; y: number; z: number; r: number; spin: number; state: 0 | 1 | 2; vy: number; hx: number; hy: number; hz: number }

export function generateItems(field: Field, seed = 77): Item[] {
  const rnd = mulberry(seed);
  const items: Item[] = MEMORIES.map((m, i) => mk(i, m.id, true, m.x, m.y, m.z, 0.42, i * 0.7));
  for (const L of LAYERS) {
    const types = ITEM_TYPES.filter((t) => t.layer === L.id);
    const total = types.reduce((s, t) => s + t.weight, 0);
    const bottom = L.id === 2 ? -64 : L.bottom + 0.4, top = L.id === 0 ? -0.9 : L.top - 0.4;
    const cell = [2.35, 2.6, 2.7][L.id];
    for (let y = top; y > bottom; y -= cell) for (let x = -HALF + 1.6; x < HALF - 1; x += cell) for (let z = -HALF + 1.6; z < HALF - 1; z += cell) {
      if (rnd() < 0.12) continue;
      const px = x + (rnd() - 0.5) * 1.5, py = Math.max(bottom, y - rnd() * 1.5), pz = z + (rnd() - 0.5) * 1.5;
      let w = rnd() * total, t = types[0];
      for (t of types) if ((w -= t.weight) < 0) break;
      const spin = rnd() * 6.28;
      if (field.shellSdf(px, py, pz) > -0.5 || py < FLOOR_Y + 7) continue;
      if (MEMORIES.some((m) => Math.hypot(m.x - px, m.y - py, m.z - pz) < 1.3)) continue;
      // Kirişe denk gelen eşya üstüne kayar; sıra ve sayı değişmez, eski kayıtlar geçerli kalır.
      const beam = BEAMS.find((b) => Math.abs(py - b.y) < BEAM_R + 0.35 && Math.abs((b.axis === 'x' ? pz : px) - b.c) < BEAM_R + 0.35);
      items.push(mk(items.length, t.id, false, px, beam ? beam.y + BEAM_R + 0.5 : py, pz, t.r, spin));
    }
  }
  return items;
}
function mk(id: number, type: string, memory: boolean, x: number, y: number, z: number, r: number, spin: number): Item {
  return { id, type, memory, x, y, z, r, spin, state: 0, vy: 0, hx: x, hy: y, hz: z };
}
