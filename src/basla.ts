// Açılış: önce yükleme yazısı çizilir, sonra ağır olan oyun yüklenir. Hata olursa ekran boş kalmaz.
const box = document.querySelector<HTMLElement>('#acilis')!;
function fail(detail: string) {
  box.hidden = false; box.className = 'hata'; box.textContent = '';
  const p = document.createElement('p'), d = document.createElement('small'), b = document.createElement('button');
  p.textContent = 'Oyun durdu.'; d.textContent = detail; b.textContent = 'Yenile'; b.onclick = () => location.reload(); box.append(p, d, b);
}
addEventListener('koltuk-hata', (e) => fail((e as CustomEvent<string>).detail));
// Arka plandaki sekmede kare gelmez; süre dolunca yine de başla.
const painted = new Promise<void>((r) => { requestAnimationFrame(() => requestAnimationFrame(() => r())); setTimeout(r, 400); });
void painted.then(() => import('./main')).then(() => { box.hidden = true; }, (e: unknown) => { console.error(e); fail(e instanceof Error ? e.message : String(e)); });
