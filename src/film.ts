import * as THREE from 'three';
import { clamp, lerp } from './core/rng';
import type { Sound } from './audio';
import type { UI } from './ui';
import type { CouchView, Shot } from './view/couch';

type P = [number, number, number];
const mix = (a: P, b: P, k: number): P => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const soft = (k: number) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
interface Plan { at: number; f(k: number, t: number): void }

// Yüzük parmağının kemik uçları (elin kendi ekseninde): yüzük bu yol boyunca kayar.
const FINGER = [[0.027, 0.0085, -0.065], [0.0309, -0.0045, -0.1355], [0.0336, -0.0344, -0.1762], [0.0358, -0.0704, -0.1952], [0.0362, -0.12, -0.206]] as P[], ANG = [0.18, 0.63, 1.08, 1.3];
const LAND = 0.4, Z = 0.42; // yüzüğün düştüğü yer, aralık hizası

/** Açılış filmi: etkileşimsiz, zaman çizelgesiyle yürür. Son planı (yutulma) main.ts girdapla tamamlar. */
export function openingFilm(c: CouchView, ui: UI, s: Sound) {
  const LEN = 43.6, shot = (o: Partial<Shot>) => { c.shot = { p: [0, 1.7, 5], t: [0, 0.8, 0], fov: 32, focus: null, ap: 0, roll: 0, shake: 0.35, ...o }; };
  const nana = c.nana, q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
  const ringOn = (k: number) => { // k: 0 parmak dibi, 4 parmaktan çıktı
    const i = Math.min(3, Math.floor(k)), a = mix(FINGER[i], FINGER[i + 1], k - i); nana.updateMatrixWorld(); c.ring.visible = true;
    nana.localToWorld(c.ring.position.set(...a)); c.ring.quaternion.copy(nana.quaternion).multiply(q.setFromAxisAngle(X, -lerp(ANG[i], ANG[Math.min(3, i + 1)], k - i)));
  };
  const rp = () => c.ring.position.toArray() as P;
  const hand = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => { nana.visible = true; nana.position.set(x, y, z); nana.rotation.set(rx, ry, rz); };
  const reset = () => { nana.visible = c.myHand.visible = c.ring.visible = false; c.gulp = 0; };

  const plans: Plan[] = [
    // 1. Duvardaki düğün fotoğrafı; netlik öndeki tozdan resme kayar.
    { at: 0, f: (k, t) => { reset(); ui.curtain(1 - soft(t / 2.2)); shot({ p: mix([0.5, 2.3, 0.75], [0.12, 2.4, 0.35], soft(k)), t: [-0.2, 2.44, -1.2], fov: 30, focus: lerp(0.6, 1.62, soft((t - 0.6) / 2.6)), ap: 26 }); } },
    // 2. Resimden koltuğa inen vinç.
    { at: 5.6, f: (k) => { reset(); const e = soft(k); shot({ p: mix([-0.5, 2.5, 3.1], [-0.85, 1.75, 5.1], e), t: mix([-0.15, 2.2, -1.2], [0.1, 0.92, 0], e), fov: 36, ap: 9 }); } },
    // 3. Babaannenin eli kadifede.
    { at: 11.4, f: (k, t) => { reset(); const m = Math.sin(t * 0.95); hand(0.62 + m * 0.07, 1.04, 0.72 - m * 0.05, -0.02, 0.62 + m * 0.05, 0.03); ringOn(0.42); shot({ p: mix([-0.12, 1.86, 1.12], [0.0, 1.74, 1.02], k), t: [0.47, 1.0, 0.5], fov: 29, focus: null, f: rp(), ap: 24 }); } },
    // 4. Yakın: yüzük incelmiş parmaktan kayar.
    { at: 17.6, f: (k, t) => { reset(); const l = soft(t / 1.6); hand(0.6, lerp(1.09, 1.3, l), 0.74, lerp(-0.05, -0.32, l), 0.62, lerp(0, -0.12, l)); ringOn(t < 1.3 ? 0.42 + 0.12 * soft(t / 1.3) : 0.54 + 3.46 * Math.pow(span(t, 1.3, 2.9), 2.1)); shot({ p: mix([0.2, 1.98, 0.86], [0.12, 1.86, 0.74], k), t: mix([0.5, 1.2, 0.5], [0.46, 1.14, 0.46], soft(k)), fov: 27, f: rp(), ap: 26 }); } },
    // 5. Ağır çekim düşüş.
    { at: 20.5, f: (k, t) => { reset(); c.ring.visible = true; c.ring.position.set(LAND, lerp(1.75, 1.2, k * 0.55 + k * k * 0.45), Z); c.ring.rotation.set(0.5 + t * 1.1, t * 1.7, t * 0.8); const r = rp(); shot({ p: [r[0] - 0.36, r[1] + 0.02 - k * 0.05, r[2] + 0.62], t: r, fov: 24, f: r, ap: 30, shake: 0.15 }); } },
    // 6. Minderde seker, yuvarlanır, eşikte durur, düşer.
    { at: 22.5, f: (_, t) => {
      reset(); c.ring.visible = true; const r = c.ring; let x = LAND, z = 0; const roll = span(t, 0.22, 2.9); x = lerp(LAND, 0.034, 1 - (1 - roll) ** 1.9); const TOP = c.ringY(x), spin = (LAND - x) / 0.055; let y = TOP;
      if (t < 0.22) y = lerp(1.3, TOP, (t / 0.22) ** 2); else if (t < 0.62) y = TOP + Math.sin(span(t, 0.22, 0.62) * Math.PI) * 0.13; else if (t < 0.86) y = TOP + Math.sin(span(t, 0.62, 0.86) * Math.PI) * 0.035;
      if (t > 2.9) z = Math.sin((t - 2.9) * 7) * 0.12 * (1 - span(t, 2.9, 3.7)); const d = span(t, 3.75, 4.15); if (d > 0) { x = lerp(0.034, 0, d); y = TOP - 0.42 * d * d; z += d * 1.1; }
      r.position.set(x, y, Z); r.rotation.set(0, 0.25, spin + z); const e = soft(span(t, 0, 3));
      shot({ p: mix([-0.5, 1.03, 1.12], [-0.3, 1.05, 0.98], e), t: [lerp(LAND * 0.75, 0.05, e), 0.93, Z], fov: 27, f: [x, TOP, Z], ap: 24 });
    } },
    // 7. Tepeden: karanlık aralık.
    { at: 27.0, f: (k) => { reset(); const e = soft(k); shot({ p: mix([0.05, 2.25, 1.35], [0, 1.72, 0.95], e), t: [0, 0.8, 0.4], fov: 30, f: [0, 0.88, 0.45], ap: 14 }); } },
    // 8. Kol uzanır, el yan döner ve aralığa girer.
    { at: 31.0, f: (k, t) => { reset(); const h = soft(span(t, 0.5, 3.6)); c.placeHand(c.myHand, 0, Math.max(0.001, h)); c.gulp = 0.32 * soft(span(t, 2.0, 3.6)); shot({ p: mix([-1.5, 1.32, 1.85], [-1.15, 1.2, 1.6], soft(k)), t: [0.02, 0.98, 0.55], fov: 30, f: [0, 0.98, 0.6], ap: 18 }); } },
    // 9. Aralığın içinden yukarı: el ışığı keser, minderler kapanır.
    { at: 35.6, f: (_, t) => {
      reset(); const h = soft(span(t, 0, 2.6)), shut = soft(span(t, 3.0, 4.1)); c.placeHand(c.myHand, 0, 1); c.myHand.position.y = lerp(1.62, 1.16, h); c.myHand.position.z = 0.6; c.myHand.rotation.x = -1.25; c.gulp = lerp(0.95, 0.12, shut); c.ceiling.visible = true;
      shot({ p: [0.015, 0.57, 0.3], t: [0, 1.5, 0.47 + Math.sin(t) * 0.02], fov: 58, focus: 0.42, ap: 9, shake: 0.4 + shut * 4 });
    } },
    // 10. Sessizlik: koltuk nefes alır. Ardından girdap.
    { at: 40.0, f: (k, t) => { reset(); c.placeHand(c.myHand, 0, 1); c.gulp = 0.3 + 0.12 * Math.sin(t * 2.6) + 0.1 * k; shot({ p: mix([0, 1.72, 2.95], [0, 1.6, 2.3], soft(k)), t: [0, 0.86, 0.35], fov: 34, f: [0, 0.98, 0.6], ap: 14, shake: 0.4 + k }); } },
  ];

  const cues: [number, () => void][] = [];
  const say = (a: number, b: number, who: string, line: string) => { cues.push([a, () => ui.say(who, line, true)], [b, () => ui.say('', '')]); };
  say(7.0, 10.9, 'Babaanne', 'Gel yavrum, otur şöyle yanıma.');
  say(12.2, 17.0, 'Babaanne', 'Bu yüzük eskiden sıkardı. Parmağım inceldi, duramıyor artık.');
  say(27.5, 30.6, 'Babaanne', 'Aa! Yüzüğüm! Araya kaçtı.');
  say(31.2, 34.9, 'Babaanne', 'Senin kolun ince, bir uzanıver.');
  say(36.4, 39.4, 'Sen', 'Babaanne… bu koltuğun dibi yok.');
  // Ses: duvar saati, yaylı zemin, müzik kutusu; yüzük düşerken müzik susar.
  for (let t = 0.6; t < 26.6; t += 1) if (t < 20 || t > 22) cues.push([t, () => s.clock(Math.round(t) % 2 === 0)]);
  const pad = (t: number, semis: number[], dur: number, g = 1, bright = 900) => cues.push([t, () => s.pad(semis, dur, g, bright)]);
  pad(0.2, [-24, -12, -5, 0], 7); pad(5.8, [-28, -16, -12, -9], 6.6); pad(11.4, [-31, -19, -12, -7], 6.8); pad(17.4, [-29, -17, -13, -8], 3.4, 0.9);
  const notes: [number, number][] = [[1.4, 0], [2.2, 3], [2.8, 7], [3.4, 8], [4.6, 7], [6.2, 3], [6.8, 5], [7.4, 3], [8.6, 2], [9.8, 0], [11.8, -2], [12.4, 2], [13.0, 5], [14.2, 7], [15.4, 5], [16.0, 3], [17.4, 2], [18.6, -1]];
  for (const [t, n] of notes) cues.push([t, () => s.box(n - 7, 0, 0.13)]);
  cues.push([11.6, () => s.stroke()], [14.6, () => s.stroke()], [18.9, () => s.ringTick(0.35)], [20.5, () => s.shimmer(2)], [22.72, () => s.ringTick(1)], [23.12, () => s.ringTick(0.6)], [23.36, () => s.ringTick(0.35)], [23.4, () => s.ringRoll(1.9)], [26.35, () => s.ringTick(0.25)], [27.0, () => s.thud()]);
  pad(27.1, [-36, -24, -17], 5, 1, 420); pad(31, [-31, -24, -16, -12], 5, 0.9, 600); cues.push([32.6, () => s.stroke()], [34.0, () => s.creak()]);
  pad(35.6, [-36, -29, -24, -23], 5.4, 1.1, 380); cues.push([36.2, () => s.creak()], [38.6, () => s.rumble(2.2)], [39.7, () => s.thud()], [40.9, () => s.creak()], [41.0, () => s.riser(2.6)]);
  cues.sort((a, b) => a[0] - b[0]);

  let n = 0;
  return {
    LEN,
    /** t anını sahneye uygular; geçen sesleri ve yazıları tetikler. */
    at(t: number) { while (n < cues.length && cues[n][0] <= t) cues[n++][1](); let i = 0; while (i + 1 < plans.length && plans[i + 1].at <= t) i++; const p = plans[i], end = plans[i + 1]?.at ?? LEN; if (i) ui.curtain(0); c.ceiling.visible = false; p.f(clamp((t - p.at) / (end - p.at), 0, 1), t - p.at); },
    /** Yutulma planı girdabın altında sürer. */
    swallow(k: number) { reset(); c.placeHand(c.myHand, 0, 1); c.gulp = 0.45 + 0.55 * Math.min(1, k * 2); c.myHand.position.y = 0.99 - k * k * 0.9; const e = soft(k); shot({ p: mix([0, 1.6, 2.3], [0, 1.4, 1.2], e), t: mix([0, 0.86, 0.35], [0, 0.45, 0.42], e), fov: 34, f: [0, 0.98, 0.6], ap: 10 * (1 - k), shake: 1.4 + k * 2 }); },
    end() { reset(); c.shot = null; c.ceiling.visible = false; ui.say('', ''); ui.curtain(0); },
  };
}
