import * as THREE from 'three';
import { BUG_KINDS } from './core/bugs';
import { LAYERS } from './core/config';
import { Game, type GameEvent } from './core/game';
import { MEMORIES, TYPE } from './core/items';
import { clamp, lerp } from './core/rng';
import { deserialize, SAVE_KEY, serialize } from './core/save';
import { Sound } from './audio';
import { openingFilm } from './film';
import { UI, type Settings } from './ui';
import { CouchView } from './view/couch';
import { Vortex } from './view/vortex';
import { WorldView } from './view/world';

type Mode = 'menu' | 'film' | 'oyun' | 'panel' | 'gecis';
const SET_KEY = 'babaannenin-koltugu:ayar';
const settings: Settings = { sens: 1, vol: 0.8, shake: true };
try { const s = JSON.parse(localStorage.getItem(SET_KEY) ?? '{}'); if (typeof s.sens === 'number') settings.sens = clamp(s.sens, 0.2, 3); if (typeof s.vol === 'number') settings.vol = clamp(s.vol, 0, 1); if (typeof s.shake === 'boolean') settings.shake = s.shake; } catch { /* varsayılan ayarlar */ }

const canvas = document.querySelector<HTMLCanvasElement>('#oyun')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true;
const sound = new Sound(), ui = new UI(settings), couch = new CouchView(), vortex = new Vortex();
sound.volume(settings.vol);
let mode: Mode = 'menu', game = new Game(), world = new WorldView(game), scene: 'koltuk' | 'ic' = 'koltuk', elapsed = 0, saveT = 0, hintT = 0, hardWarned = 0, hitStop = 0;
type Place = 'koltuk' | 'ic'; let from: Place = 'koltuk', to: Place = 'ic';
let panel: 'dukkan' | 'defter' | 'dur' | null = null;
world.shake = settings.shake;

// ---------- Kayıt
const readSave = () => { try { return localStorage.getItem(SAVE_KEY); } catch { return null; } };
let saveFailed = false, sinanma = false; // sinanma: geliştirme denetimi oyuncunun kaydına yazmasın
function save() {
  if (scene !== 'ic' || game.finished || sinanma) return;
  try { localStorage.setItem(SAVE_KEY, serialize(game)); } catch { if (!saveFailed) { saveFailed = true; ui.toast('Kayıt yapılamadı: tarayıcı deposu kapalı ya da dolu.', 6000); } }
}
addEventListener('pagehide', save);

function newWorld() { if (game.time === 0 && !game.eco.money && !game.memories.length && scene === 'koltuk') return; disposeWorld(); game = new Game(); world = new WorldView(game); world.shake = settings.shake; resize(); world.prewarm(renderer); }
function disposeWorld() { world.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const q of [m.material ?? []].flat() as THREE.MeshStandardMaterial[]) { q.map?.dispose(); q.dispose(); } }); }

// ---------- Fare ve klavye
let free = false; // fare kilidi verilmezse (ör. gömülü tarayıcı) serbest bakış
const locked = () => document.pointerLockElement === canvas;
function lock() {
  if (locked()) return;
  try { const p = canvas.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => { free = true; }); } catch { free = true; }
}
document.addEventListener('pointerlockerror', () => { free = true; });
document.addEventListener('pointerlockchange', () => { if (locked()) free = false; else if (mode === 'oyun' && !free) openPause(); });
const keys = new Set<string>(); let mouseDig = false;
addEventListener('mousemove', (e) => {
  if (mode !== 'oyun' || !(locked() || free)) return;
  const k = 0.0021 * settings.sens;
  game.input.yaw -= clamp(e.movementX, -250, 250) * k; game.input.pitch = clamp(game.input.pitch - clamp(e.movementY, -250, 250) * k, -1.54, 1.54);
});
addEventListener('mousedown', (e) => { if (mode === 'film') { advance = true; return; } if (mode !== 'oyun' || e.button !== 0) return; if (!locked()) { lock(); if (!free) return; } mouseDig = true; });
addEventListener('mouseup', () => { mouseDig = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { keys.clear(); mouseDig = false; if (mode === 'oyun' && !bot) openPause(); });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('keydown', (e) => {
  if (e.code === 'Tab' || (e.code === 'Space' && mode !== 'panel' && mode !== 'menu')) e.preventDefault();
  if (mode === 'film' && (e.code === 'Space' || e.code === 'Enter') && !e.repeat) { advance = true; if (cinema()) skipping = true; return; }
  if (e.repeat) return;
  if (mode === 'panel') {
    if (e.code === 'Escape' || (panel === 'dukkan' && e.code === 'KeyE') || (panel === 'defter' && e.code === 'Tab')) closePanel();
    else if (panel === 'dukkan') { if (e.code === 'KeyF') ui.onSellAll(); const k = ({ Digit1: 'tool', Digit2: 'bag', Digit3: 'lamp' } as const)[e.code as 'Digit1']; if (k) ui.onBuy(k); }
    return;
  }
  if (mode !== 'oyun') return;
  keys.add(e.code);
  if (e.code === 'Escape') openPause();
  if (e.code === 'Tab') openPanel('defter');
  if (e.code === 'KeyE') { if (game.nearRing && game.takeRing()) return; if (game.nearShop) openPanel('dukkan'); }
  if (e.code === 'KeyR') { if (game.atSurface) { if (game.lastDeep) void rope('in'); else ui.toast('İp şimdilik burada bağlı. Önce biraz in.'); } else void rope('cik'); }
});

// ---------- Paneller
function openPanel(p: 'dukkan' | 'defter') { mode = 'panel'; panel = p; keys.clear(); mouseDig = false; sound.click(); sound.mixer(false, 0); if (p === 'dukkan') { ui.shop(game); save(); } else ui.album(game); if (locked()) document.exitPointerLock(); }
function openPause() { mode = 'panel'; panel = 'dur'; keys.clear(); mouseDig = false; sound.mixer(false, 0); save(); ui.pause(); if (locked()) document.exitPointerLock(); }
function closePanel() { ui.close(); panel = null; mode = 'oyun'; sound.click(); lock(); save(); }
ui.onResume = ui.onClose = closePanel;
ui.onUnstuck = () => { closePanel(); void rope('cik'); };
ui.onMenu = () => { save(); toMenu(); };
ui.onSettings = (s) => { sound.volume(s.vol); world.shake = s.shake; try { localStorage.setItem(SET_KEY, JSON.stringify(s)); } catch { /* ayar bu oturumla sınırlı kalır */ } };
ui.onSellAll = () => { const n = game.eco.bag.length; if (!n) { sound.deny(); return; } game.eco.sellAll(); sound.coins(n); ui.shop(game, false); };
ui.onSellOne = (id) => { if (game.eco.sellOne(id)) { sound.coins(1); ui.shop(game, false); } };
ui.onBuy = (k) => { if (game.eco.buy(k)) { if (k === 'lamp') game.battery = game.eco.lamp.seconds; sound.upgrade(); ui.shop(game, false); } else sound.deny(); };

// ---------- Filmler
let advance = false, skipping = false;
const frame = () => new Promise<void>((r) => tick.push(r)); const tick: (() => void)[] = [];
async function tween(sec: number, f: (k: number) => void) { const t0 = elapsed; while (!skipping) { const k = (elapsed - t0) / sec; if (k >= 1) break; f(k); await frame(); } f(1); }
const ease = (k: number) => k * k * (3 - 2 * k);
async function say(who: string, line: string) {
  if (skipping) return;
  ui.say(who, line); advance = false; const t0 = elapsed, d = 2.4 + line.length * 0.062;
  while (!skipping && !(advance && elapsed - t0 > 0.35) && elapsed - t0 < d) await frame();
  advance = false; ui.say('', '');
}
const move = (from: Partial<CouchView['view']>, to: Partial<CouchView['view']>, k: number, sway = 1) => { const o: Record<string, number> = {}; for (const q of Object.keys(to) as (keyof CouchView['view'])[]) o[q] = lerp(from[q]!, to[q]!, ease(k)); couch.look(o, sway); };
const WIDE = { x: -0.35, y: 1.75, z: 5.4, tx: -0.55, ty: 0.95, tz: 0 }, CLOSE = { x: 0, y: 2.0, z: 2.7, tx: 0, ty: 0.75, tz: 0.15 };

const cinema = () => !!document.querySelector('#bant.acik');
function toMenu() {
  mode = 'menu'; scene = 'koltuk'; panel = null; ui.hud(false); ui.curtain(0); ui.close(); sound.ambience(0, 0, false); sound.mixer(false, 0);
  vortex.active = false; vortex.u.uIn.value = vortex.u.uOut.value = 0; couch.setEra('bugun'); couch.gulp = 0; couch.shot = null; couch.ring.visible = false; for (const h of [couch.myHand, couch.halil, couch.nermin, couch.nana]) h.visible = false;
  couch.look(WIDE);
  ui.menu(!!readSave(), (fresh) => {
    sound.start(); sound.click(); ui.close();
    newWorld();
    if (fresh) { try { localStorage.removeItem(SAVE_KEY); } catch { /* depo yok */ } void intro(); return; }
    if (!deserialize(game, readSave() ?? '')) { newWorld(); void intro().then(() => ui.toast('Eski kayıt okunamadı, baştan başladın.', 5000)); return; }
    mode = 'film'; lock(); sound.gulp(); void (async () => { vortex.u.uEra.value = 0; await swallow('koltuk', 0.9); await drift(0.5); await emerge('ic', 0.8); enter(); })();
  });
}
/** Sahneyi girdaba çeker. dir -1 ise yukarı, geçmişe doğru akar. */
async function swallow(place: Place, sec: number, dir = 1, during: (k: number) => void = () => {}) {
  from = place; Object.assign(vortex, { active: true }); vortex.u.uDir.value = dir; vortex.u.uOut.value = 0;
  await tween2(sec, (k) => { vortex.u.uIn.value = k; during(k); });
}
/** Girdabın ucunda yeni sahneyi açar. */
async function emerge(place: Place, sec: number) { to = place; scene = place; await tween2(sec, (k) => { vortex.u.uOut.value = Math.max(0.001, k); }); vortex.active = false; vortex.u.uIn.value = vortex.u.uOut.value = 0; }
const drift = (sec: number, f: (k: number) => void = () => {}) => tween2(skipping ? 0.15 : sec, f);
function enter() { scene = 'ic'; mode = 'oyun'; ui.hud(true); ui.skip(null); ui.say('', ''); lock(); }
/** Atlama bayrağından bağımsız kısa geçiş. */
async function tween2(sec: number, f: (k: number) => void) { const t0 = elapsed; for (;;) { const k = (elapsed - t0) / sec; if (k >= 1) break; f(k); await frame(); } f(1); }

async function intro() {
  mode = 'film'; skipping = false; keys.clear(); lock(); ui.skip(() => { skipping = true; }); ui.cinema(true); ui.curtain(1);
  const film = openingFilm(couch, ui, sound), t0 = elapsed;
  for (let t = 0; t < film.LEN && !skipping; t = elapsed - t0) { film.at(t); await frame(); }
  // Son plan: minderler açılır, oda girdaba akar, sonsuz koltuktan düşülür, dibinde iç dünya açılır.
  ui.say('', ''); ui.curtain(0); sound.hush(); sound.gulp(); vortex.u.uEra.value = 0;
  await swallow('koltuk', skipping ? 0.5 : 2.3, 1, (k) => film.swallow(k));
  film.end(); sound.fall(skipping ? 0.8 : 6);
  if (!skipping) { ui.title('Babaannenin Koltuğu'); sound.titleChord(); }
  await drift(6.2, (k) => { vortex.u.uEra.value = k * 0.4; if (skipping) ui.title(''); });
  ui.title(''); skipping = false; ui.skip(null); ui.cinema(false);
  game.pos.y = 3.6; game.input.pitch = -0.25;
  await emerge('ic', 1.2); enter();
  ui.layer('BUGÜN', 'Parmak kadar kaldın. Yüzük en dipte, kaz.'); hintT = 0.01;
}

async function ending() {
  mode = 'film'; skipping = false; keys.clear(); mouseDig = false; sound.mixer(false, 0); sound.ringTick(1.4); sound.memory(); ui.prompt(''); ui.skip(() => { skipping = true; }); if (locked()) document.exitPointerLock();
  ui.hud(false); vortex.u.uEra.value = 1; sound.ambience(2, -70, false);
  await swallow('ic', 1.8, -1); sound.waltz(); couch.setEra('gecmis'); couch.gulp = 0; couch.look(WIDE); couch.myHand.visible = false;
  await drift(1.6, (k) => { vortex.u.uEra.value = 1 - k * 0.9; }); await emerge('koltuk', 1.6);
  await say('1964', 'Halil beni istemeye geldiğinde bu koltuğun ucuna ilişti.');
  await say('1964', 'Elini cebine attı. Rengi gitti.');
  let hits = 0;
  await tween(1.2, (k) => move(WIDE, CLOSE, k));
  await tween(2.4, (k) => { couch.dropRing(k, -1.35); const h = k > 0.68 ? 3 : k > 0.5 ? 2 : k > 0.25 ? 1 : 0; if (h > hits) { hits = h; sound.ringTick(1 - h * 0.2); } });
  couch.ring.visible = false;
  await say('1964', 'Yüzük minderlerin arasına kaçmış. Telaşla elini soktu. Ben de soktum.');
  await tween(1.7, (k) => { couch.placeHand(couch.halil, -1, k); couch.placeHand(couch.nermin, 1, clamp(k * 1.25 - 0.25, 0, 1)); couch.gulp = 0.4 * clamp(k * 2 - 1, 0, 1); });
  await say('1964', 'Önce elimi buldu, sonra yüzüğü.');
  await say('1964', 'Bakırdı. Fabrikada, artan bir borudan kendi eğelemişti. Kimse iki düğme vermezdi. Bir daha hiç çıkarmadım.');
  vortex.u.uEra.value = 0; await swallow('koltuk', skipping ? 0.4 : 1.5);
  couch.setEra('bugun'); couch.gulp = 0.3; couch.halil.visible = couch.nermin.visible = false; couch.placeHand(couch.myHand, 0, 1); await drift(0.7); await emerge('koltuk', skipping ? 0.4 : 1.3);
  const show = (k: number) => couch.showRing(k, elapsed);
  await tween(1.8, (k) => { show(k); couch.gulp = 0.3 * (1 - k); });
  await say('Babaanne', 'Buldun mu yavrum? Çok oyalandın.');
  await say('Babaanne', 'O yüzük oraya ilk kez düşmüyor.');
  await say('Babaanne', 'Bazen ben düşürüyorum. Ararken elimi orada biraz tutuyorum.');
  await tween(3, (k) => { show(1); move(CLOSE, WIDE, k); });
  ui.skip(null); skipping = false; ui.say('', ''); if (locked()) document.exitPointerLock(); mode = 'menu';
  couch.ring.visible = false; couch.myHand.visible = false;
  // Yüzük bulundu; kalan anılar için kayıt yüzeyde sürer.
  ui.ending(game, () => { ui.close(); try { localStorage.removeItem(SAVE_KEY); } catch { /* depo yok */ } newWorld(); void intro(); }, () => { ui.close(); game.finished = false; game.pullUp(); enter(); save(); });
  game.finished = false; scene = 'ic'; save(); scene = 'koltuk'; game.finished = true;
}

async function rope(way: 'cik' | 'in') {
  if (mode !== 'oyun') return;
  mode = 'gecis'; keys.clear(); mouseDig = false; sound.mixer(false, 0); sound.rope();
  const p0 = game.input.pitch, up = way === 'cik', d = clamp(-(up ? game.pos.y : game.lastDeep?.y ?? 0) / 70, 0, 1);
  vortex.u.uEra.value = up ? d : 0.1;
  await swallow('ic', 0.42, up ? -1 : 1, (k) => { game.input.pitch = lerp(p0, up ? 1.1 : -1.1, k * k); });
  if (up) { game.pullUp(); game.input.yaw = Math.PI * 0.62; } else game.goDown();
  game.input.pitch = up ? -0.05 : -0.5; save();
  await tween2(0.22, (k) => { vortex.u.uEra.value = up ? d * (1 - k) + 0.1 * k : 0.1 + (d - 0.1) * k; });
  await emerge('ic', 0.5);
  if ((mode as Mode) === 'gecis') mode = 'oyun';
}

// ---------- Oyun olayları → görüntü ve ses
function handle(e: GameEvent) {
  switch (e.t) {
    case 'swing': world.onSwing(); if (game.eco.level.tool < 4) sound.swing(); break;
    case 'dig': {
      const L = LAYERS[e.layer], big = clamp(e.removed * 2.2, 0.15, 1), mixer = game.eco.level.tool === 4;
      sound.dig(e.layer, e.bite * (mixer ? 0.5 : 1)); world.onHit(clamp(0.28 + e.bite * 0.6, 0.2, 0.85) * (mixer ? 0.45 : 1)); ui.hit();
      world.parts.burst(e.p, e.n, L.crumbs, Math.round((mixer ? 5 : 9) + big * 16), 2.4 + big * 2, 0.045 + big * 0.03); world.parts.puff(e.p, e.n, L.color, mixer ? 1 : 3, 0.16);
      if (e.bite < 0.07 && elapsed - hardWarned > 25) { hardWarned = elapsed; ui.toast(`Burası ${game.eco.tool.name.toLocaleLowerCase('tr')} için sert. Nuri'ye uğra.`, 4500); }
      break;
    }
    case 'clang':
      sound.clang(e.wall); world.onHit(e.wall ? 0.2 : 0.4); world.parts.burst(e.p, e.n, e.wall ? [0x2f5650, 0xb9654f] : [0xfff0b0, 0xffc860], 5, 3, 0.03);
      if (elapsed - hardWarned > 6) { hardWarned = elapsed; ui.toast(e.wall ? 'Koltuğun kılıfı bu. Öteye geçilmez, aşağı kaz.' : `${game.eco.tool.name} buraya işlemiyor. Daha güçlü alet gerek.`, 3500); }
      break;
    case 'loose': sound.pop(); world.parts.burst(e.item, { x: 0, y: 1, z: 0 }, [0xffe9a8, 0xffffff], 7, 2.4, 0.03); break;
    case 'collect': { const t = TYPE.get(e.item.type)!; sound.collect(t.value); ui.toast(`${t.name}<em>+${t.value}</em>`); if (game.eco.full) ui.toast('Çanta doldu. <kbd>R</kbd>ile yüzeye çık.', 4000); break; }
    case 'bagFull': sound.deny(); ui.toast('Çanta dolu, bu sığmıyor.'); break;
    case 'memory': { const m = MEMORIES.find((q) => q.id === e.item.type)!; sound.memory(); ui.memory(m); world.parts.burst(e.item, { x: 0, y: 1, z: 0 }, [0xffc36a, 0xfff2d0], 26, 2.6, 0.035); save(); break; }
    case 'bugWarn': sound.bugWarn(); world.trauma = 0.35; if (!game.kills) ui.toast('Duvarların içinden tıkırtı geliyor…', 3500); break;
    case 'bugSpawn': sound.bugOut(panOf(e.bug.p)); world.parts.burst(e.bug.from, e.bug.n, LAYERS[e.bug.kind].crumbs, 22, 3, 0.06); world.parts.puff(e.bug.from, e.bug.n, LAYERS[e.bug.kind].color, 5, 0.25); if (!game.kills && !bugTip) ui.toast('Tahtakurusu! Zıplamadan önce geriniyor, o an vur.', 5000); bugTip = true; break;
    case 'bugLeap': sound.bugLeap(panOf(e.bug.p)); break;
    case 'bugHit': sound.bugHit(e.bug.kind); world.onHit(0.6); ui.hit(); hitStop = game.eco.level.tool === 4 ? 0.012 : 0.05; world.parts.burst(e.p, { x: 0, y: 0.6, z: 0 }, GOO, 9, 3, 0.045); break;
    case 'bugKill': sound.bugKill(e.bug.kind); world.onHit(1); ui.hit(); hitStop = 0.08; world.parts.burst(e.bug.p, { x: 0, y: 1, z: 0 }, GOO, 34, 4.4, 0.07); world.parts.puff(e.bug.p, { x: 0, y: 1, z: 0 }, 0x8c2f26, 6, 0.35); ui.toast(`${BUG_KINDS[e.bug.kind].name} ezildi<em>+${BUG_KINDS[e.bug.kind].reward}</em>`); break;
    case 'bugBite': sound.bite(); ui.bitten(); world.trauma = 1; break;
    case 'ko': ui.toast(e.lost.length ? `Bayıldın. İp seni çekti, ${e.lost.length} eşya aşağıda kaldı.` : 'Bayıldın. İp seni yukarı çekti.', 5500); void rope('cik'); break;
    case 'spring': sound.spring(e.speed); world.springHit(e.i); world.onLand(6); break;
    case 'layer': sound.radio(); ui.layer(LAYERS[e.layer].name, LAYERS[e.layer].tag); world.trauma = 0.7; break;
    case 'chamber': sound.memory(); ui.layer('1964', 'Dip burasıymış.'); break;
    case 'land': if (e.speed > 6) { sound.land(e.speed); world.onLand(e.speed); world.parts.puff(game.pos, { x: 0, y: 1, z: 0 }, LAYERS[game.pos.y > -22 ? 0 : game.pos.y > -45 ? 1 : 2].color, 5, 0.22); } break;
    case 'step': sound.step(game.pos.y > -22 ? 0 : game.pos.y > -45 ? 1 : 2); break;
    case 'climb': sound.climb(); break;
    case 'lowBattery': sound.warn(); ui.toast('Pil bitiyor. <kbd>R</kbd>ile yüzeye çık.', 4500); break;
    case 'batteryDead': ui.toast('Pil bitti, ip seni yukarı çekti. Eşyaların sende.', 5000); void rope('cik'); break;
    case 'ring': void ending(); break;
  }
}
const GOO = [0x9c1f1a, 0xc23a26, 0x5e1210, 0xe07a3a];
const panOf = (p: { x: number; z: number }) => { const d = game.dir, x = p.x - game.pos.x, z = p.z - game.pos.z; return clamp((x * -d.z + z * d.x) / Math.max(1, Math.hypot(x, z)), -1, 1) * 0.85; };
function threat() {
  let best: number | null = null, bd = 9; const c = world.camera;
  for (const b of game.bugs) {
    const d = Math.hypot(b.p.x - game.pos.x, b.p.y - game.pos.y - 1, b.p.z - game.pos.z); if (d > bd) continue;
    v3.set(b.p.x, b.p.y, b.p.z).applyMatrix4(c.matrixWorldInverse); bd = d;
    const seen = v3.z < 0 && Math.abs(v3.x / v3.z) < 0.75 * c.aspect * 0.85 && Math.abs(v3.y / v3.z) < 0.62; best = seen ? null : Math.atan2(v3.x, v3.y + (v3.z > 0 ? -0.6 : 0));
  }
  ui.threat(best);
}
let bugTip = false;
const v3 = new THREE.Vector3();
function prompts(dt: number) {
  if (hintT > 0) hintT += dt;
  let h = '';
  if (game.nearRing) h = '<kbd>E</kbd>Yüzüğü al';
  else if (game.nearShop && game.input.pitch > -0.9) h = game.eco.bag.length ? '<kbd>E</kbd>Eskici Nuri’ye sat' : '<kbd>E</kbd>Eskici Nuri ile konuş';
  else if (game.atSurface && game.lastDeep) h = '<kbd>R</kbd>İple kaldığın yere in';
  else if (hintT > 0 && game.digs < 6) h = '<kbd>Sol tık</kbd>Basılı tut, aşağıya bakıp kaz';
  else if (hintT > 0 && game.eco.earned === 0 && game.eco.bag.length >= 4 && !game.atSurface) h = '<kbd>R</kbd>İpi çek, bulduklarını Nuri’ye sat';
  ui.prompt(h);
}

// ---------- Döngü
/** Çözünürlük ekrana ayak uydurur: kare kaçarsa düşer, rahatsa temkinli yükselir. */
const LEVELS = [0.7, 0.85, 1, 1.25, 1.5]; let qi = 3, quality = LEVELS[qi], slow = 0, frames = 0, calm = 0, best = 34, ceiling = LEVELS.length - 1;
function adapt(ms: number) {
  if (document.hidden || ms > 120 || vortex.active) return;
  best = Math.min(best + 0.004, Math.max(6, ms)); frames++; if (ms > Math.max(18.5, best * 1.45)) slow++;
  if (frames < 90) return;
  const bad = slow / frames; frames = slow = 0;
  if (bad > 0.12 && qi > 0) { ceiling = Math.max(0, qi - 1); qi--; calm = 0; } else if (bad < 0.02 && ++calm > 5 && qi < ceiling) { qi++; calm = 0; } else return;
  quality = LEVELS[qi]; resize();
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, quality)); renderer.setSize(w, h, false); world.resize(w, h); couch.resize(w, h); couch.lens.resize(w, h, Math.min(devicePixelRatio, quality)); vortex.resize(w, h, Math.min(devicePixelRatio, quality)); }
addEventListener('resize', resize);
let bot: import('./dev/bot').Bot | null = null, speedup = 1, frameMs = 0;
function step(dt: number) {
  elapsed += dt; canvas.style.cursor = mode === 'oyun' || mode === 'gecis' ? 'none' : '';
  const waiting = tick.splice(0); for (const f of waiting) f();
  if (scene === 'koltuk') { couch.update(elapsed); if (vortex.active && from === 'ic') world.update(dt, elapsed); else world.terrain.update(0, 4); draw(dt); return; }
  if (mode === 'oyun') {
    const i = game.input, on = (...c: string[]) => c.some((k) => keys.has(k));
    if (!bot) { i.fwd = +on('KeyW', 'ArrowUp') - +on('KeyS', 'ArrowDown'); i.side = +on('KeyD', 'ArrowRight') - +on('KeyA', 'ArrowLeft'); i.up = on('Space'); i.dig = mouseDig || on('KeyF'); }
    const gdt = hitStop > 0 ? dt * 0.12 : dt; hitStop -= dt;
    for (let n = 0; n < speedup && mode === 'oyun'; n++) { if (bot) driveBot(bot, dt); game.tick(gdt); const ev = game.events; game.events = []; for (const e of ev) handle(e); }
    const near = game.nearestMemory(11), d = game.dir;
    sound.hum(dt, near && { d: near.d, pan: clamp(((near.item.x - game.pos.x) * -d.z + (near.item.z - game.pos.z) * d.x) / Math.max(1, near.d), -1, 1) * 0.8 });
    sound.ambience(game.pos.y > -22 ? 0 : game.pos.y > -45 ? 1 : 2, game.pos.y, true); sound.mixer(i.dig && game.eco.level.tool === 4, 0.6);
    prompts(dt); threat();
    if ((saveT += dt) > 20 && !game.bugs.length) { saveT = 0; if ('requestIdleCallback' in window) requestIdleCallback(() => save(), { timeout: 2000 }); else save(); }
  }
  ui.frame(game, dt); world.update(mode === 'panel' ? 0 : dt, elapsed); if (vortex.active && from === 'koltuk') couch.update(elapsed); draw(dt);
}
const paint = (p: Place) => () => { if (p === 'koltuk') couch.render(renderer); else world.render(renderer); };
function draw(dt: number) { if (vortex.active) vortex.render(renderer, dt, paint(from), paint(to)); else paint(scene)(); }
let last = performance.now();
function loop(now: number) { const dt = clamp((now - last) / 1000, 0, 0.1); adapt(now - last); last = now; const t0 = performance.now(); step(dt); frameMs = lerp(frameMs, performance.now() - t0, 0.05); requestAnimationFrame(loop); }

/** Yalnızca geliştirme modu: bot dükkânı ve ipi oyunun kendi yollarından kullanır. */
function driveBot(b: import('./dev/bot').Bot, dt: number) { const w = b.think(dt); if (w === 'ring') game.takeRing(); if (w === 'up') { game.pullUp(); b.shop(); game.goDown(); } }

resize(); world.prewarm(renderer, () => vortex.prewarm(renderer, paint('koltuk'), paint('ic'))); toMenu(); requestAnimationFrame(loop);
canvas.addEventListener('webglcontextlost', () => { save(); dispatchEvent(new CustomEvent('koltuk-hata', { detail: 'Ekran kartı bağlantısı koptu. İlerlemen kaydedildi.' })); });
if (import.meta.env.DEV) {
  void import('./dev/denetim').then((m) => Object.assign(window, { ileri: (sn: number) => m.ileri((window as never as { gelistirici: Parameters<typeof m.ileri>[0] }).gelistirici, sn), tus: m.tus }));
  Object.assign(window, { gelistirici: {
    get oyun() { return game; }, get dunya() { return world; }, koltuk: couch, get kareMs() { return frameMs; }, get mod() { return mode; }, get sure() { return elapsed; }, get kalite() { return quality; }, kaydetme() { sinanma = true; },
    async bot(hiz = 1) { const { Bot } = await import('./dev/bot'); bot = new Bot(game); speedup = hiz; }, async atla(y: number, alet = 0, fener = 1) { (await import('./dev/atla')).derinlige(game, y, alet, fener); }, botDur() { bot = null; speedup = 1; }, get sefer() { return bot?.log ?? []; },
    adim(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt); }, bilgi: () => ({ ...renderer.info.render, frameMs, mode, y: game.pos.y, program: renderer.info.programs?.length, doku: renderer.info.memory.textures }),
  } });
}
