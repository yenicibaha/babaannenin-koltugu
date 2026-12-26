/** Yalnızca geliştirme modu: tarayıcı denetimi için kareleri beklemeden ilerletir, gerçek klavye olayı yollar. */
type Dev = { adim(n: number, dt: number): void; mod: string; oyun: import('../core/game').Game };
export const ileri = async (d: Dev, sn: number) => { for (let i = 0; i < sn * 30; i++) { d.adim(1, 1 / 30); for (let k = 0; k < 6; k++) await Promise.resolve(); } return [d.mod, d.oyun.pos, d.oyun.memories.length]; };
export const tus = (code: string, type = 'keydown') => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
