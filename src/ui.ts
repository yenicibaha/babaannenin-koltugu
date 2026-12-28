import { BAGS, LAMPS, TOOLS, yearAt } from './core/config';
import type { UpgradeKind } from './core/economy';
import type { Game } from './core/game';
import { MEMORIES, TYPE, type Memory } from './core/items';
import { clamp } from './core/rng';

export interface Settings { sens: number; vol: number; shake: boolean }
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const coin = '<i class="dugme k"></i>';
const GREET = [
  ['Hoş geldin evladım. Ben Nuri. Kumaş yerim, dedikodu yemem.', 'Düğmeyle alırım, düğmeyle satarım. Lira burada geçmiyor.', 'Kırıntıya da para veririm. Akşam yemeği o.'],
  ["Doksanlara indin demek. O kazağı ben yedim, söyleme.", 'Kasetleri getir. Bandı lezzetli değil ama satılıyor.', 'Aşağıda biri mırıldanıyor bazen. Sen de duydun mu?'],
  ['O saman bu koltuğun ilk dolgusu. Dedem anlatırdı.', 'Daha derine iniyorsan yavaş in. Orada eşya değil, insan var.', 'Yüzüğü bulursan bana getirme. Ona verecek düğmem yok.'],
];

export class UI {
  onBuy: (k: UpgradeKind) => void = () => {}; onSellAll = () => {}; onSellOne: (id: string) => void = () => {};
  onSettings: (s: Settings) => void = () => {}; onResume = () => {}; onClose = () => {}; onMenu = () => {}; onUnstuck = () => {};
  private ticks: HTMLElement; private memTimer = 0; private nTimer = 0; private greet = ''; private shown = 0; private hurt = 0; private pil = ''; private hpKey = ''; private off = '';
  constructor(readonly settings: Settings) {
    $('#ui').innerHTML = `
<div id="hud" class="gizli"><div id="nisan"></div><div id="hedef"><b></b><span></span></div><div id="ok"><i></i></div><div id="kan"></div><div id="mezura"><div class="serit"></div><div class="ibre"></div></div><div id="yil"><strong></strong><span></span></div>
<div id="para"><span class="dugme"></span><span id="paraS">0</span></div><div id="bildirim" aria-live="polite"></div>
<div id="alt"><div id="can" role="img"></div><div class="et"><span id="canta"></span><span id="cantaS"></span></div><div class="goz"></div><div id="pil"><div class="et"><span id="fener"></span><span id="pilS"></span></div><div class="cubuk"><i></i></div></div></div>
<div id="ipucu" class="gizli"></div><div id="katmanK"></div><div id="aniK"></div></div>
<div id="perde"></div><div id="bant"><i></i><i></i></div><div id="alinti" class="gizli"></div><button id="gec" class="sade gizli">Atla</button><div id="ad"></div><div id="kat2"></div>`;
    this.ticks = $('#mezura .serit');
    // Cetvel bir kez çizilir, sonra yalnızca kaydırılır.
    this.ticks.innerHTML = Array.from({ length: 91 }, (_, m) => `<i style="top:${m * PPM - 1}px;width:${m % 5 ? 12 : 24}px"></i>${m % 5 ? '' : `<b style="top:${m * PPM}px">${m}</b>`}`).join('');
  }
  hud(on: boolean) { $('#hud').classList.toggle('gizli', !on); }
  curtain(v: number, color = '#120a06') { const p = $('#perde'); p.style.opacity = String(v); p.style.background = color; }

  frame(g: Game, dt: number) {
    const y = Math.min(0, g.pos.y), d = -y, off = `translate3d(0,${(-d * PPM).toFixed(1)}px,0)`; if (off !== this.off) this.ticks.style.transform = this.off = off;
    text('#hedef b', g.inChamber ? 'Yüzük burada' : `Yüzüğe ${Math.max(1, Math.round(70 - d))} cm`); text('#hedef span', goal(g));
    if (this.hpKey !== String(g.hp)) { this.hpKey = String(g.hp); $('#can').innerHTML = Array.from({ length: 5 }, (_, i) => `<svg viewBox="0 0 24 22" class="${i < g.hp ? '' : 'bos'}"><path d="M12 21C5 15 1 11 1 6.5A5.5 5.5 0 0 1 12 4a5.5 5.5 0 0 1 11 2.5C23 11 19 15 12 21Z"/></svg>`).join(''); $('#can').setAttribute('aria-label', `Can: ${g.hp} / 5`); }
    if (this.hurt > 0) { this.hurt = Math.max(0, this.hurt - dt * 1.7); $('#kan').style.opacity = this.hurt.toFixed(2); }
    text('#yil strong', String(yearAt(y))); text('#yil span', g.atSurface ? 'Minderin altı' : `${d.toFixed(0)} cm derinde`);
    this.shown += (g.eco.money - this.shown) * Math.min(1, dt * 9); if (Math.abs(this.shown - g.eco.money) < 0.6) this.shown = g.eco.money; text('#paraS', String(Math.round(this.shown)));
    text('#canta', BAGS[g.eco.level.bag].name); text('#cantaS', `${g.eco.bag.length}/${g.eco.capacity}`);
    const goz = $('.goz'), key = `${g.eco.bag.length}/${g.eco.capacity}`; if (goz.dataset.k !== key) { goz.dataset.k = key; goz.innerHTML = Array.from({ length: g.eco.capacity }, (_, i) => `<i class="${i < g.eco.bag.length ? 'd' : ''}"></i>`).join(''); }
    text('#fener', LAMPS[g.eco.level.lamp].name); text('#pilS', `${Math.ceil(g.battery)} sn`); const pw = `scaleX(${g.batteryRatio.toFixed(3)})`; if (pw !== this.pil) $('.cubuk i').style.transform = this.pil = pw; $('#pil').classList.toggle('az', g.batteryRatio < 0.22 && !g.inChamber);
    if (this.memTimer > 0 && (this.memTimer -= dt) <= 0) $('#aniK').innerHTML = '';
    this.nTimer = Math.max(0, this.nTimer - dt); if (this.nTimer === 0) $('#nisan').classList.remove('vur');
  }
  bitten() { this.hurt = 1; }
  /** Görüş dışındaki en yakın böceğin yönü; null ise ok gizlenir. */
  threat(angle: number | null) { const o = $('#ok'); o.classList.toggle('acik', angle !== null); if (angle !== null) o.style.transform = `translate(-50%,-50%) rotate(${angle.toFixed(2)}rad)`; }
  hit() { $('#nisan').classList.add('vur'); this.nTimer = 0.07; }
  prompt(html: string) { const e = $('#ipucu'); if (e.dataset.h === html) return; e.dataset.h = html; e.innerHTML = html; e.classList.toggle('gizli', !html); }
  toast(html: string, ms = 2200) { const p = document.createElement('p'); p.innerHTML = html; const b = $('#bildirim'); b.append(p); while (b.children.length > 6) b.firstElementChild!.remove(); setTimeout(() => p.remove(), ms); }
  layer(name: string, tag: string) { $('#katmanK').innerHTML = `<div id="katman"><h2>${name}</h2><p>${tag}</p></div>`; setTimeout(() => ($('#katmanK').innerHTML = ''), 4500); }
  memory(m: Memory) { $('#aniK').innerHTML = `<div id="ani"><b>${m.year}</b><div><h3>${m.title}</h3><p>${m.text}</p></div></div>`; this.memTimer = 5 + m.text.length * 0.045; }
  say(who: string, line: string, auto = false) { const a = $('#alinti'); a.classList.toggle('gizli', !line); a.innerHTML = line ? `${who ? `<span>${who}</span>` : ''}<p>${line}</p>${auto ? '' : '<small>Devam: tıkla veya Boşluk</small>'}` : ''; }
  skip(cb: (() => void) | null) { const b = $('#gec'); b.classList.toggle('gizli', !cb); b.onclick = (e) => { e.stopPropagation(); cb?.(); }; }
/** Sinema bandı; açıkken yazılar bandın içine iner. */
  cinema(on: boolean) { $('#bant').classList.toggle('acik', on); $('#alinti').classList.toggle('film', on); $('#gec').textContent = on ? 'Atla (Boşluk)' : 'Atla'; }
  title(name: string) { $('#ad').innerHTML = name ? `<h1>${name}</h1>` : ''; }

  private open(html: string) { const r = $('#kat2'); r.innerHTML = html; return r; }
  close() { $('#kat2').innerHTML = ''; }
  get panelOpen() { return !!$('#kat2').children.length; }
  private settingsHtml() { const s = this.settings; return `<div class="ayar"><label for="sens">Fare hassasiyeti</label><output>${s.sens.toFixed(2)}</output><input id="sens" type="range" min="0.2" max="3" step="0.05" value="${s.sens}"></div><div class="ayar"><label for="vol">Ses</label><output>${Math.round(s.vol * 100)}%</output><input id="vol" type="range" min="0" max="1" step="0.05" value="${s.vol}"></div><div class="ayar"><label for="shake">Ekran sarsıntısı</label><input id="shake" type="checkbox" ${s.shake ? 'checked' : ''}></div>`; }
  private bindSettings(r: HTMLElement) {
    const upd = () => this.onSettings(this.settings);
    const a = r.querySelector<HTMLInputElement>('#sens')!, b = r.querySelector<HTMLInputElement>('#vol')!, c = r.querySelector<HTMLInputElement>('#shake')!;
    a.oninput = () => { this.settings.sens = +a.value; (a.previousElementSibling as HTMLElement).textContent = this.settings.sens.toFixed(2); upd(); };
    b.oninput = () => { this.settings.vol = +b.value; (b.previousElementSibling as HTMLElement).textContent = `${Math.round(this.settings.vol * 100)}%`; upd(); };
    c.onchange = () => { this.settings.shake = c.checked; upd(); };
  }
  menu(hasSave: boolean, start: (fresh: boolean) => void) {
    const r = this.open(`<div id="menu"><h1 lang="en">Grandma’s<br>Couch</h1><p>Babaannenin yüzüğü koltuğun dibinde, 70 cm aşağıda. Kaz, bulduğunu sat, aletini geliştir, tahtakurularını ez ve yüzüğe ulaş.</p>${matchMedia('(hover: none) and (pointer: coarse)').matches ? '<p><b>Bu oyun klavye ve fare ister. Bilgisayardan aç.</b></p>' : ''}<div class="dgm">${hasSave ? '<button class="ana" data-a="devam">Devam et</button><button data-a="yeni">Baştan başla</button>' : '<button class="ana" data-a="yeni">Başla</button>'}<button data-a="ayar">Ayarlar</button></div><div class="tus"><kbd>W A S D</kbd>yürü <kbd>Sol tık</kbd>kaz ve vur <kbd>Boşluk</kbd>zıpla, duvara tırman<br><kbd>E</kbd>konuş <kbd>R</kbd>ipi çek <kbd>Tab</kbd>anı defteri <kbd>Esc</kbd>duraklat</div></div>`);
    r.onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button'), a = b?.dataset.a; if (!b) return;
      if (a === 'devam') start(false);
      if (a === 'yeni') { if (hasSave && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Kayıt silinsin mi? Tekrar bas'; return; } start(true); }
      if (a === 'ayar') this.settingsPanel(() => this.menu(hasSave, start));
    };
  }
  private settingsPanel(back: () => void) { const r = this.open(`<div class="panel"><div class="kutu"><h2>Ayarlar</h2>${this.settingsHtml()}<div class="sira"><button class="ana" data-a="x">Tamam</button></div></div></div>`); this.bindSettings(r); r.onclick = (e) => { if ((e.target as HTMLElement).dataset.a === 'x') back(); }; }
  pause() {
    const r = this.open(`<div class="panel"><div class="kutu"><h2>Duraklatıldı</h2>${this.settingsHtml()}<div class="sira"><button class="ana" data-a="d">Devam et</button><button data-a="s">Sıkıştım, yüzeye çek</button><button data-a="m">Kaydet ve menüye dön</button></div></div></div>`);
    this.bindSettings(r); r.onclick = (e) => { const a = (e.target as HTMLElement).dataset.a; if (a === 'd') this.onResume(); if (a === 's') this.onUnstuck(); if (a === 'm') this.onMenu(); };
  }
  album(g: Game) {
    const r = this.open(`<div class="panel" id="defter"><div class="kutu"><h2>Anı defteri, ${g.memories.length}/${MEMORIES.length}</h2><ol>${MEMORIES.map((m) => g.memories.includes(m.id) ? `<li><b>${m.year}</b><div><strong>${m.title}</strong><p>${m.text}</p></div></li>` : `<li class="yok"><b>?</b><p>Henüz bulunmadı. ${(-m.y).toFixed(0)} cm civarında bir şey mırıldanıyor.</p></li>`).join('')}</ol><div class="sira" style="margin-top:18px"><button class="ana" data-a="d">Kapat</button></div></div></div>`);
    r.onclick = (e) => { if ((e.target as HTMLElement).dataset.a === 'd') this.onClose(); };
  }
  shop(g: Game, fresh = true) {
    if (fresh) { const l = GREET[g.seenLayer]; this.greet = l[(Math.random() * l.length) | 0]; }
    const e = g.eco, groups = new Map<string, number>(); for (const id of e.bag) groups.set(id, (groups.get(id) ?? 0) + 1);
    const card = (k: UpgradeKind, title: string, now: string, eff: string) => { const n = e.next(k); return `<article><h4>${n ? n.name : now}</h4><p>${n ? `${n.note} <em>${eff}</em>` : `${title} için daha iyisi yok.`}</p>${n ? `<button class="${e.canBuy(k) ? 'ana' : ''}" data-buy="${k}" ${e.canBuy(k) ? '' : 'disabled'}>${coin} ${n.cost}</button>` : '<button disabled>En iyisi</button>'}</article>`; };
    const nt = e.next('tool') as (typeof TOOLS)[0] | null, nb = e.next('bag') as (typeof BAGS)[0] | null, nl = e.next('lamp') as (typeof LAMPS)[0] | null;
    const r = this.open(`<div class="panel" id="dukkan"><div class="kutu"><header><div><h2>Eskici Nuri</h2><p>“${this.greet}”</p></div><div class="cuzdan"><i class="dugme"></i>${e.money}</div></header>
<section><h3>Çantan (${e.bag.length}/${e.capacity})</h3><ul class="liste">${[...groups].map(([id, n]) => { const t = TYPE.get(id)!; return `<li><span>${t.name}${n > 1 ? ` ×${n}` : ''}</span>${coin} ${t.value}<button data-sell="${id}">Sat</button></li>`; }).join('') || '<li>Çanta boş. Aşağıda seni bekleyen çok şey var.</li>'}</ul><button class="sat ana" data-a="hepsi" ${e.bag.length ? '' : 'disabled'}>Hepsini sat, ${e.bagValue} düğme</button></section>
<section><h3>Geliştir</h3><div class="gelis">${card('tool', 'Alet', e.tool.name, nt ? `Kazı gücü ${speed(e.tool)} → ${speed(nt)}` : '')}${card('bag', 'Çanta', BAGS[e.level.bag].name, nb ? `${e.capacity} → ${nb.slots} göz` : '')}${card('lamp', 'Fener', e.lamp.name, nl ? `${e.lamp.seconds} → ${nl.seconds} sn, daha uzağı sezer` : '')}</div><button class="sade" data-a="x">Kapat (E)</button></section></div></div>`);
    r.onclick = (ev) => { const b = (ev.target as HTMLElement).closest('button'); if (!b) return; if (b.dataset.buy) this.onBuy(b.dataset.buy as UpgradeKind); if (b.dataset.sell) this.onSellOne(b.dataset.sell); if (b.dataset.a === 'hepsi') this.onSellAll(); if (b.dataset.a === 'x') this.onClose(); };
  }
  ending(g: Game, again: () => void, cont: () => void) {
    const n = g.memories.length, m = Math.max(1, Math.round(g.time / 60));
    const r = this.open(`<div id="son"><div><h1>Yüzük babaannende.</h1><p>${m} dakika kazdın, ${g.kills} tahtakurusu ezdin, eskiciden ${g.eco.earned.toLocaleString('tr')} düğme kazandın.</p><p>${n === MEMORIES.length ? 'Dokuz anının dokuzunu da buldun. Bu akşam anlatacak çok şey var.' : `Dokuz anıdan ${n} tanesini buldun. Kalanlar hâlâ minderlerin arasında, acelesi yok.`}</p><div class="dgm"><button class="ana" data-a="c">${n === MEMORIES.length ? 'Koltuğa geri dön' : 'Kalan anıları ara'}</button><button data-a="n">Baştan başla</button></div></div></div>`);
    r.onclick = (e) => { const a = (e.target as HTMLElement).dataset.a; if (a === 'c') cont(); if (a === 'n') again(); };
  }
}
const PPM = 26;
/** Oyuncunun şu an yapması gereken tek şey. */
function goal(g: Game): string {
  const e = g.eco;
  if (g.bugs.length) return 'Tahtakurusu! Üstüne bakıp vur';
  if (g.inChamber) return 'Yaklaş ve E ile al';
  if (g.atSurface) return e.bag.length ? 'Bulduklarını Nuri’ye sat' : (['tool', 'bag', 'lamp'] as const).some((k) => e.canBuy(k)) ? 'Nuri’den yeni alet al' : g.lastDeep ? 'R ile kaldığın yere in' : 'Aşağı kaz, parlayan eşyaları topla';
  if (e.full) return 'Çanta dolu: R ile çık, Nuri’ye sat';
  if (g.batteryRatio < 0.22) return 'Pil bitiyor: R ile çık';
  return 'Aşağı kaz, parlayan eşyaları topla';
}
const speed = (t: { power: number; rate: number }) => clamp(Math.round(t.power * t.rate * 10), 1, 999);
const text = (s: string, v: string) => { const e = $(s); if (e.textContent !== v) e.textContent = v; };
