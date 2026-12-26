import * as THREE from 'three';
import { mulberry } from '../core/rng';

type Draw = (c: CanvasRenderingContext2D, s: number, r: () => number) => void;
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** Kenarları kusursuz döşenen doku: her şekil 9 kopya çizilir. */
function tile(seed: number, base: string, draw: Draw) {
  const s = 256, q = 3; // 768 piksel: yakından bakınca da net
  return canvasTex(s * q, s * q, (c) => {
    c.scale(q, q);
    c.fillStyle = base; c.fillRect(0, 0, s, s);
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      c.save(); c.translate(ox * s, oy * s); draw(c, s, mulberry(seed)); c.restore();
    }
  }, true);
}
/** Sarı döşeme süngeri: ince ve sık gözenek, yer yer yırtık. */
export const foamTex = () => tile(1, '#dcae58', (c, s, r) => {
  for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '196,140,58' : '240,205,128'},.28)`; c.beginPath(); c.arc(r() * s, r() * s, 16 + r() * 34, 0, 7); c.fill(); }
  for (let i = 0; i < 1500; i++) { const x = r() * s, y = r() * s, q = 0.7 + r() * r() * 2.6; c.fillStyle = `rgba(104,64,20,${0.25 + r() * 0.4})`; c.beginPath(); c.ellipse(x, y, q, q * (0.65 + r() * 0.35), r() * 3, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,232,170,.4)'; c.lineWidth = 0.6; c.beginPath(); c.arc(x, y + q * 0.3, q, 0.2, 2.6); c.stroke(); }
  for (let i = 0; i < 16; i++) { c.strokeStyle = ['#6f87a0', '#c9cfd2', '#a3493d'][(r() * 3) | 0]; c.globalAlpha = 0.6; c.lineWidth = 0.9; const x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + r() * 60 - 30, y + r() * 60 - 30, x + r() * 60 - 30, y + r() * 60, x + r() * 50 - 25, y + r() * 60); c.stroke(); c.globalAlpha = 1; }
});
/** Kılıfın içten görünen çuval bezi. */
export const burlapTex = () => tile(5, '#7d6038', (c, s, r) => {
  for (let i = 0; i < 32; i++) for (let k = 0; k < 32; k++) { const u = (i + k) % 2, v = r() * 0.16; c.fillStyle = u ? `rgba(${214 - v * 200},${178 - v * 200},118,.85)` : `rgba(168,132,80,${0.75 + v})`; if (u) c.fillRect(i * 8 + 0.8, k * 8 - 1, 6.2, 9.6); else c.fillRect(i * 8 - 1, k * 8 + 0.8, 9.6, 6.2); }
  for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(238,212,154,.6)'; c.lineWidth = 0.8; const x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r() * 16 - 8, y + r() * 16 - 8); c.stroke(); }
});
export const woodTex = () => tile(6, '#a8713c', (c, s, r) => {
  for (let i = 0; i < 90; i++) { const y = r() * s; c.strokeStyle = `rgba(${r() < 0.6 ? '84,46,18' : '222,170,104'},${0.12 + r() * 0.3})`; c.lineWidth = 0.6 + r() * 2.2; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(s * 0.33, y + 7, s * 0.66, y - 7, s, y); c.stroke(); }
  for (let i = 0; i < 3; i++) { const x = r() * s, y = r() * s; for (let q = 9; q > 1; q -= 2.4) { c.strokeStyle = 'rgba(70,36,14,.55)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y, q * 1.7, q, 0, 0, 7); c.stroke(); } }
});
export const ninetiesTex = () => tile(2, '#5d4f9c', (c, s, r) => {
  for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '30,20,70' : '170,155,230'},0.16)`; c.beginPath(); c.arc(r() * s, r() * s, 3 + r() * 14, 0, 7); c.fill(); }
  for (let i = 0; i < 420; i++) { const x = r() * s, y = r() * s; c.strokeStyle = `rgba(${r() < 0.5 ? '190,178,240' : '52,40,110'},.3)`; c.lineWidth = 0.8 + r(); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + r() * 36 - 18, y + r() * 36 - 18, x + r() * 44 - 22, y + r() * 44 - 22); c.stroke(); } // elyaf lifleri
  const col = ['#35bdb4', '#ef6f9d', '#f2c94c', '#d9d2f0'];
  for (let i = 0; i < 34; i++) {
    const x = r() * s, y = r() * s, a = r() * 6.3, k = (r() * 3) | 0;
    c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = c.fillStyle = col[(r() * 4) | 0]; c.lineWidth = 3.4; c.lineCap = 'round'; c.globalAlpha = 0.85;
    c.beginPath();
    if (k === 0) { c.moveTo(-14, 0); c.lineTo(-7, -7); c.lineTo(0, 0); c.lineTo(7, -7); c.lineTo(14, 0); c.stroke(); }
    else if (k === 1) { c.moveTo(0, -7); c.lineTo(7, 6); c.lineTo(-7, 6); c.closePath(); c.fill(); }
    else { c.arc(0, 0, 5, 0, 7); c.stroke(); }
    c.restore();
  }
});
export const strawTex = () => tile(3, '#8a5832', (c, s, r) => {
  for (let i = 0; i < 620; i++) {
    const x = r() * s, y = r() * s, a = r() * 3.14, l = 10 + r() * 34;
    c.strokeStyle = ['#d3a65a', '#b07a3c', '#5a331b', '#e7cd8d', '#7a4526'][(r() * 5) | 0]; c.globalAlpha = 0.35 + r() * 0.5; c.lineWidth = 0.8 + r() * 1.8;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 6, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  c.globalAlpha = 1;
});
/** Koltuğun kadife kılıfı: kendi çizdiğimiz yinelenen gül deseni. */
export const velvetTex = (base = '#2f5650', petal = '#b9654f', leaf = '#7f9a6a') => tile(4, base, (c, s, r) => {
  for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},0.05)`; c.fillRect(r() * s, r() * s, 1, 4); }
  for (const [x, y, k] of [[64, 64, 1], [192, 192, 1], [192, 64, 0.55], [64, 192, 0.55]] as const) {
    c.save(); c.translate(x, y); c.scale(k, k);
    c.fillStyle = leaf; for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * 1.57 + 0.78); c.beginPath(); c.ellipse(36, 0, 17, 7, 0, 0, 7); c.fill(); c.restore(); }
    c.fillStyle = petal; for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * 1.047); c.beginPath(); c.ellipse(15, 0, 13, 9, 0, 0, 7); c.fill(); c.restore(); }
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill(); c.fillStyle = '#e4b866'; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill();
    c.restore();
  }
});
export const glowTex = () => canvasTex(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
});
