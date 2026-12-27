/* inti.js — mesin peramban: API, cache data (tampil dulu, segarkan di latar), penggabung permintaan, router, dan komponen dasar. */
'use strict';
const CFG = window.CONFIG || {};
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, k) => `<svg class="ik ${k || ''}" aria-hidden="true"><use href="#i-${String(n).replace('i:', '')}"/></svg>`;
const jeda = ms => new Promise(r => setTimeout(r, ms));
function debounce(f, ms) { let t; const g = (...a) => { clearTimeout(t); t = setTimeout(() => { t = 0; f(...a); }, ms); }; g.batal = () => clearTimeout(t); return g; }
function sidikData(d) { const s = JSON.stringify(d) || ''; let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
const idBaru = a => a + '-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');
const hariIni = () => { const d = new Date(); return KALDIK.iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
const salinObj = o => JSON.parse(JSON.stringify(o));
const waktuTampil = s => !s ? '' : KALDIK.fmt(String(s).slice(0, 10), 'pendek') + (s.length > 11 ? ' ' + s.slice(11, 16).replace(':', '.') : '');

/* ---------- penyimpanan: localStorage bila "Ingat saya", selain itu sessionStorage ---------- */
const Toko = {
  ambil(k) { try { const v = sessionStorage.getItem('sim_' + k) || localStorage.getItem('sim_' + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
  simpan(k, v) { const t = Sesi.ingat ? localStorage : sessionStorage; try { t.setItem('sim_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  hapus(k) { try { sessionStorage.removeItem('sim_' + k); localStorage.removeItem('sim_' + k); } catch (e) { } },
  bersih() { try { [sessionStorage, localStorage].forEach(t => Object.keys(t).filter(k => k.startsWith('sim_') && !k.startsWith('sim_draf_')).forEach(k => t.removeItem(k))); } catch (e) { } }
};
const Sesi = { token: '', ingat: false, uid: '',
  pulihkan() { const s = Toko.ambil('sesi'); if (!s) return false; this.token = s.token; this.uid = s.uid; this.ingat = !!s.ingat; return true; },
  pasang(token, uid, ingat) { this.token = token; if (uid) this.uid = uid; if (ingat !== undefined) this.ingat = ingat; Toko.simpan('sesi', { token: this.token, uid: this.uid, ingat: this.ingat }); },
  akhiri(pesan) { if (!this.token) return; this.token = ''; this.uid = ''; Toko.bersih(); Data.kosongkan(); Muka.keluar(pesan); } };

/* ---------- API: POST text/plain (tanpa preflight), batas waktu, ulang otomatis untuk baca & server sibuk ---------- */
class ApiError extends Error { constructor(c, m, f) { super(m || 'Terjadi kesalahan.'); this.code = c || 'SERVER'; this.fields = f || null; } }
const Bilah = { n: 0, on() { if (++this.n === 1) this.t = setTimeout(() => $('#muat').classList.add('on'), 120); }, off() { if (--this.n <= 0) { this.n = 0; clearTimeout(this.t); $('#muat').classList.remove('on'); } } };
const BACA = new Set(['auth.boot', 'ta.data', 'profil.logo', 'beranda.data', 'notif.list', 'atur.data', 'sistem.status', 'log.list', 'kaldik.berkas', 'paket.data', 'cp.semua', 'jurnal.data', 'naskah.list', 'naskah.isi', 'dok.salinan', 'setuju.list', 'laporan.data', 'template.list', 'ai.kuota', 'ai.list', 'ai.katalog', 'publik.info', 'publik.verifikasi', 'batch', 'dok.unduh']);
const API = { luring: false, ms: 0,
  async panggil(aksi, payload, o = {}) {
    const req = { action: aksi, token: Sesi.token, payload: Object.assign({}, payload || {}) }; if (o.sesudah) req.payload._sesudah = o.sesudah; if (!o.diam) Bilah.on();
    try {
      const r = await this._kirim(req, o, 0); if (r.tokenBaru) Sesi.pasang(r.tokenBaru); this.ms = r.ms; if (r.nq > 0) kurasArsip();
      if (!r.ok) { const e = r.error || {}; if (e.code === 'AUTH_REQUIRED') Sesi.akhiri(e.message); if (e.code === 'WAJIB_GANTI') Muka.wajibGanti(); throw new ApiError(e.code, e.message, e.fields); } return o.lengkap ? r : r.data;
    } finally { if (!o.diam) Bilah.off(); }
  },
  async _kirim(req, o, n) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), o.batas || 45000), ulang = BACA.has(req.action) || o.ulang;
    try { const r = await fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); const s = await r.text(); let j; try { j = JSON.parse(s); } catch (e) { throw new ApiError('RESPONS', 'Server membalas tidak valid. Periksa URL /exec dan akses "Siapa saja".'); } clearTimeout(t); this.setLuring(false); if (!j.ok && j.error && j.error.code === 'SERVER_BUSY' && n < 3) { await jeda(600 * (n + 1)); return this._kirim(req, o, n + 1); } return j; }
    catch (e) { clearTimeout(t); if (ulang && n < 2 && !(e instanceof ApiError)) { await jeda(700 * (n + 1)); return this._kirim(req, o, n + 1); } if (e instanceof ApiError) throw e; this.setLuring(!navigator.onLine); throw new ApiError('JARINGAN', e.name === 'AbortError' ? 'Server tidak merespons. Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet.'); }
  },
  setLuring(v) { if (this.luring === v) return; this.luring = v; document.body.classList.toggle('luring', v); if (v) UI.toast('Anda sedang luring. Data terakhir tetap bisa dibaca.', 'bad'); },
  hangatkan() { try { const t = +sessionStorage.getItem('sim_hangat') || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem('sim_hangat', Date.now()); fetch(CFG.GAS_URL + '?w=1', { mode: 'no-cors' }).catch(() => { }); } catch (e) { } }
};
const kurasArsip = debounce(async () => { for (let i = 0; i < 6; i++) { try { const r = await API.panggil('dok.kuras', {}, { diam: true, batas: 120000 }); if (!r.proses || !r.sisa) break; } catch (e) { break; } } Data.basikan(['setuju.list', 'laporan.data', 'naskah.list', 'paket.data']); }, 500);

/* ---------- lapisan data ---------- */
const Data = { c: {}, jalan: {}, epoch: 0, tulis: 0, antre: null, SEGAR: 30000,
  k: (a, p) => a + '|' + JSON.stringify(p || {}), lihat(a, p) { const e = this.c[this.k(a, p)]; return e ? e.d : undefined; },
  ambil(a, p, o = {}) { const k = this.k(a, p), e = this.c[k]; if (e && !o.paksa) { if ((e.basi || Date.now() - e.t > this.SEGAR) && !this.tulis) this._ambil(a, p, k, true).catch(() => { }); return Promise.resolve(e.d); } return this._ambil(a, p, k, false, o.paksa); },
  _ambil(a, p, k, latar, paksa) {
    if (this.jalan[k]) return this.jalan[k]; const ep = this.epoch, pr = this._gabung(a, paksa ? Object.assign({ _fresh: true }, p) : p, latar).then(d => { delete this.jalan[k]; const l = this.c[k]; if (ep !== this.epoch && l) { l.basi = true; return l.d; } const h = sidikData(d); this.c[k] = { d, t: Date.now(), h }; this.simpan(); if (l && l.h !== h && latar) Router.segarkan(k); return d; }, e => { delete this.jalan[k]; throw e; }); this.jalan[k] = pr; return pr;
  },
  _gabung(a, p, diam) { return new Promise((ok, gagal) => { if (!this.antre) { this.antre = []; setTimeout(() => this._kirim(), 0); } this.antre.push({ a, p, ok, gagal, diam }); }); },
  _kirim() { const q = this.antre; this.antre = null; while (q.length) { const b = q.splice(0, 10); if (b.length === 1) { const j = b[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; } API.panggil('batch', { calls: b.map(j => ({ action: j.a, payload: j.p })) }, { diam: b.every(j => j.diam) }).then(h => b.forEach((j, i) => { const r = h[i] || {}; if (r.tokenBaru) Sesi.pasang(r.tokenBaru); if (r.ok) return j.ok(r.data); const e = r.error || {}; if (e.code === 'AUTH_REQUIRED') Sesi.akhiri(e.message); j.gagal(new ApiError(e.code, e.message, e.fields)); }), e => b.forEach(j => j.gagal(e))); } },
  /** Ubah cache di tempat (layar langsung terbarui), lalu gambar ulang. */
  ubah(a, p, f) { const e = this.c[this.k(a, p)]; if (!e) return; const n = f(e.d); if (n !== undefined) e.d = n; e.h = 0; e.t = Date.now(); this.simpan(); },
  isi(a, p, d) { this.c[this.k(a, p)] = { d, t: Date.now(), h: sidikData(d) }; this.simpan(); },
  /** Tandai basi menurut awalan aksi, lalu segarkan diam-diam (hanya yang pernah dibuka). */
  basikan(awalan) { Object.keys(this.c).forEach(k => { if (awalan.some(a => a === '*' || k.startsWith(a + '|'))) this.c[k].basi = true; }); this.segarkanBasi(); },
  segarkanBasi: debounce(() => { if (Data.tulis) return Data.segarkanBasi(); const urut = Object.keys(Data.c).filter(k => Data.c[k].basi).sort((a, b) => (Router.dipakai.has(b) ? 1 : 0) - (Router.dipakai.has(a) ? 1 : 0) || Data.c[b].t - Data.c[a].t).slice(0, 8); urut.forEach(k => { const i = k.indexOf('|'); Data._ambil(k.slice(0, i), JSON.parse(k.slice(i + 1)), k, true).catch(() => { }); }); }, 600),
  prefetch(l) { l.forEach(([a, p]) => { const k = this.k(a, p); if (!this.c[k] && !this.jalan[k]) this._ambil(a, p || {}, k, true).catch(() => { }); }); },
  kosongkan() { this.c = {}; this.jalan = {}; this.epoch++; }, simpan: debounce(() => { if (!Sesi.token) return; const o = {}; Object.keys(Data.c).filter(k => !k.startsWith('naskah.isi') && !k.startsWith('dok.salinan') && !k.startsWith('log')).sort((a, b) => Data.c[b].t - Data.c[a].t).slice(0, 40).forEach(k => { o[k] = { d: Data.c[k].d, t: Data.c[k].t, h: Data.c[k].h }; }); if (!Toko.simpan('swr', o)) Toko.hapus('swr'); }, 1200),
  pulihkan() { const o = Toko.ambil('swr') || {}; Object.keys(o).forEach(k => { o[k].basi = true; this.c[k] = o[k]; }); }
};
const Q = (a, p, o) => Data.ambil(a, p, o);
/** TULIS. o.dulu: ubah layar sebelum server menjawab; o.kena: awalan aksi yang perlu disegarkan; gagal → data asli dimuat ulang. */
async function T(aksi, payload, o = {}) { Data.epoch++; Data.tulis++; if (o.dulu) { o.dulu(); Router.gambarUlang(); } try { const r = await API.panggil(aksi, payload, { diam: !!o.dulu || o.diam, ulang: o.ulang, batas: o.batas }); Data.tulis--; if (o.nanti) { o.nanti(r); Router.gambarUlang(); } if (o.kena) Data.basikan(o.kena); return r; } catch (e) { Data.tulis--; if (o.dulu && o.kena) Data.basikan(o.kena); if (!o.senyap) UI.galat(e); throw e; } }

/* ---------- router ---------- */
const Halaman = {}, Aksi = {};
const Router = { seq: 0, kini: null, q: {}, dipakai: new Set(), el: null,
  urai() { const h = location.hash.replace(/^#\/?/, '') || 'beranda', [p, s] = h.split('?'), b = p.split('/'), q = {}; new URLSearchParams(s || '').forEach((v, k) => { q[k] = v; }); return { id: b[0], arg: b[1] || '', q }; },
  buka(h) { if (location.hash === h) this.tampil(); else location.hash = h; },
  butuh(H, r) { return (H.muat ? H.muat(r.q, r.arg) : []) || []; },
  async tampil() {
    const r = this.urai(), H = Halaman[r.id] || Halaman.beranda; if (!Muka.siap(r)) return; if (!Muka.boleh(H)) return this.buka('#/beranda'); const seq = ++this.seq, pindah = this.kini !== H || this.arg !== r.arg; if (pindah && this.kini && this.kini.tutup) this.kini.tutup(); this.kini = H; this.q = r.q; this.arg = r.arg; Muka.tandai(H, r); UI.tutupMenu(); if (pindah) window.scrollTo(0, 0);
    const l = this.butuh(H, r); this.dipakai = new Set(l.map(x => Data.k(x[0], x[1]))); const ada = l.map(x => Data.lihat(x[0], x[1])); if (ada.every(x => x !== undefined)) { this.lukis(H, ada, r, pindah); l.forEach(x => Q(x[0], x[1])); return; }
    const t = setTimeout(() => { if (seq === this.seq) $('#isi').innerHTML = UI.kerangka(H.kerangka); }, 90); try { const d = await Promise.all(l.map(x => Q(x[0], x[1]))); clearTimeout(t); if (seq === this.seq) this.lukis(H, d, r, true); } catch (e) { clearTimeout(t); if (seq === this.seq && Sesi.token) $('#isi').innerHTML = `<div class="hal">${UI.kosong('i:cloud-off', 'Data belum bisa dimuat', esc(e.message), `<button class="btn utama-b" data-a="muatUlang">${ic('refresh-cw')} Coba lagi</button>`)}</div>`; }
  },
  lukis(H, d, r, masuk) { const w = document.createElement('div'); w.className = 'hal' + (masuk ? ' masuk' : ''); w.innerHTML = H.gambar(...d, r); $('#isi').replaceChildren(w); this.el = w; if (H.sudah) H.sudah(w, d, r); },
  mengetik() { const a = document.activeElement; return a && $('#isi') && $('#isi').contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox'; },
  /** Gambar ulang dari cache tanpa kedip; posisi gulir tetap; ditunda bila pengguna sedang mengetik. */
  gambarUlang(paksa) { const H = this.kini; if (!H || !this.el || (H.tahan && !paksa)) return; if (this.mengetik() && !paksa) { this.tunda = true; return; } this.tunda = false; const r = { id: H.id, arg: this.arg, q: this.q }, l = this.butuh(H, r), d = l.map(x => Data.lihat(x[0], x[1])); if (d.some(x => x === undefined)) return; const g = $$('.gulir', this.el).map(x => x.scrollLeft), y = window.scrollY; this.lukis(H, d, r, false); $$('.gulir', this.el).forEach((x, i) => { if (g[i]) x.scrollLeft = g[i]; }); window.scrollTo(0, y); },
  segarkan(k) { if (k.startsWith('auth.boot')) return; if (this.dipakai.has(k)) this._s = this._s || (setTimeout(() => { this._s = 0; this.gambarUlang(); }, 100)); }
};
window.addEventListener('hashchange', () => Router.tampil());
document.addEventListener('focusout', () => setTimeout(() => { if (Router.tunda && !Router.mengetik()) Router.gambarUlang(); }, 80));

/* ---------- komponen ---------- */
const UI = {
  kosong: (i, j, t, a) => `<div class="kartu kosong">${ic(i)}<b>${j}</b><p>${t || ''}</p>${a || ''}</div>`,
  info: (t, k, i) => `<div class="info ${k || ''}">${ic(i || (k === 'kuning' || k === 'merahp' ? 'i:triangle-alert' : k === 'hijau' ? 'i:circle-check' : 'i:info'))}<div class="isi1">${t}</div></div>`,
  status: (s, perlu) => perlu ? `<span class="pil PERLU">Perlu diperbarui</span>` : `<span class="pil ${s || 'DRAF'}">${KUR.STATUS[s] || 'Belum diajukan'}</span>`,
  kerangka: j => `<div class="hal"><div class="skel" style="height:44px;max-width:420px"></div>${j === 'kartu' ? `<div class="grid-n">${'<div class="skel" style="height:190px"></div>'.repeat(6)}</div>` : `<div class="metrik">${'<div class="skel" style="height:104px"></div>'.repeat(4)}</div><div class="skel" style="height:320px"></div>`}</div>`,
  opsi: (l, v) => l.map(x => { const [a, b] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`; }).join(''),
  bidang: (n, l, isi, o = {}) => `<div class="bidang ${o.k || ''}" data-f="${n}"><label for="f-${n}">${l}${o.wajib ? ' <span class="merah" aria-hidden="true">*</span>' : ''}</label>${isi}${o.ket ? `<small>${o.ket}</small>` : ''}<span class="galat" hidden></span></div>`,
  teks: (n, l, v, o = {}) => UI.bidang(n, l, o.baris ? `<textarea id="f-${n}" name="${n}" rows="${o.baris}" maxlength="${o.maks || 5000}" placeholder="${esc(o.ph || '')}" ${o.mati ? 'disabled' : ''}>${esc(v)}</textarea>` : `<input id="f-${n}" name="${n}" type="${o.tipe || 'text'}" value="${esc(v)}" maxlength="${o.maks || 300}" placeholder="${esc(o.ph || '')}" ${o.attr || ''} ${o.mati ? 'disabled' : ''}>`, o),
  pilih: (n, l, d, v, o = {}) => UI.bidang(n, l, `<select id="f-${n}" name="${n}" ${o.attr || ''} ${o.mati ? 'disabled' : ''}>${UI.opsi(d, v)}</select>`, o),
  baca(el) { const o = {}; $$('[name]', el).forEach(x => { if (x.type === 'radio') { if (x.checked) o[x.name] = x.value; } else o[x.name] = x.type === 'checkbox' ? x.checked : x.value.trim(); }); return o; },
  salah(el, f) { $$('.bidang', el).forEach(b => { b.classList.remove('salah'); const g = $('.galat', b); if (g) g.hidden = true; }); if (!f) return; let p = null; Object.keys(f).forEach(k => { const b = $(`[data-f="${k}"]`, el); if (!b || typeof f[k] !== 'string') return; b.classList.add('salah'); const g = $('.galat', b); g.textContent = f[k]; g.hidden = false; p = p || b; }); if (p) { const i = $('input,select,textarea', p); if (i) i.focus(); } },
  toast(m, k, aksi) { const e = document.createElement('div'); e.className = 'roti ' + (k || ''); e.innerHTML = ic(k === 'bad' ? 'i:triangle-alert' : k === 'ok' ? 'i:circle-check' : 'i:info') + `<span>${esc(m)}</span>` + (aksi ? `<button>${esc(aksi.t)}</button>` : ''); if (aksi) $('button', e).onclick = () => { e.remove(); aksi.f(); }; $('#toast').append(e); while ($('#toast').children.length > 3) $('#toast').firstChild.remove(); setTimeout(() => e.remove(), aksi ? 12000 : k === 'bad' ? 6000 : 3200); },
  galat(e) { if (e && (e.code === 'AUTH_REQUIRED' || e.code === 'WAJIB_GANTI')) return; UI.toast((e && e.message) || 'Terjadi kesalahan.', 'bad'); },
  /** Modal: { judul, isi, kaki, lebar, aksi:{nama(el,ev)}, buka(el), tutup() } → { el, tutup } */
  modal(o) { const l = document.createElement('div'); l.className = 'lapis'; l.innerHTML = `<div class="modal ${o.lebar ? 'lebar' : ''}" role="dialog" aria-modal="true" aria-label="${esc(o.judul)}"><header><h2>${esc(o.judul)}</h2><button class="btn ikon polos kc" data-a="_tutup" aria-label="Tutup">${ic('x')}</button></header><div class="badan">${o.isi}</div>${o.kaki ? `<footer>${o.kaki}</footer>` : ''}</div>`; const asal = document.activeElement, m = { el: l, aksi: o.aksi || {}, tutup: () => { if (!l.isConnected) return; l.remove(); UI.tumpuk = UI.tumpuk.filter(x => x !== m); document.body.style.overflow = UI.tumpuk.length ? 'hidden' : ''; if (o.tutup) o.tutup(); if (asal && asal.isConnected) asal.focus(); } }; UI.tumpuk.push(m); $('#lapis').append(l); document.body.style.overflow = 'hidden'; l.addEventListener('mousedown', e => { if (e.target === l && !o.kaku) m.tutup(); }); const f = $('.badan input:not([type=hidden]):not(:disabled),.badan select:not(:disabled),.badan textarea:not(:disabled)', l); if (f && matchMedia('(min-width:761px)').matches) f.focus(); else $('.modal', l).focus(); if (o.buka) o.buka(l, m); return m; }, tumpuk: [],
  konfirmasi(html, o = {}) { return new Promise(ok => { let j = false; UI.modal({ judul: o.judul || 'Konfirmasi', isi: `<div>${html}</div>`, kaki: `<button class="btn" data-a="_tutup">Batal</button><button class="btn ${o.bahaya ? 'bahaya' : 'utama-b'}" data-a="ya">${esc(o.ok || 'Ya, lanjutkan')}</button>`, aksi: { ya() { j = true; UI.tumpuk[UI.tumpuk.length - 1].tutup(); } }, tutup: () => ok(j) }); }); },
  /** Formulir modal: kirim(nilai) dipanggil; galat server menandai kolomnya. */
  formulir(o) { const m = UI.modal(Object.assign({}, o, { isi: `<form class="tumpuk" novalidate>${o.isi}<button type="submit" hidden></button></form>`, kaki: `${o.kiri || ''}<button class="btn" data-a="_tutup">Batal</button><button class="btn utama-b" data-a="_kirim">${esc(o.tombol || 'Simpan')}</button>` })), f = $('form', m.el), kirim = async () => { const b = $('[data-a=_kirim]', m.el); if (b.disabled) return; UI.salah(f); b.disabled = true; b.classList.add('sibuk'); try { if (await o.kirim(UI.baca(f), m) !== false) m.tutup(); } catch (e) { UI.salah(f, e.fields); if (!e.fields || !Object.keys(e.fields).some(k => $(`[data-f="${k}"]`, f))) UI.galat(e); } finally { b.disabled = false; b.classList.remove('sibuk'); } }; m.aksi._kirim = kirim; f.addEventListener('submit', e => { e.preventDefault(); kirim(); }); return m; },
  menu(el, d) { UI.tutupMenu(); const m = document.createElement('div'); m.className = 'menupop'; m.innerHTML = d.filter(Boolean).map((x, i) => x.href ? `<a href="${esc(x.href)}" ${x.luar ? 'target="_blank" rel="noopener"' : ''}>${ic(x.i)}<span>${esc(x.t)}</span></a>` : `<button data-i="${i}" class="${x.bahaya ? 'merah' : ''}">${ic(x.i)}<span>${esc(x.t)}</span></button>`).join(''); document.body.append(m); const r = el.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight; m.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.right - w)) + 'px'; m.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px'; m.onclick = e => { const b = e.target.closest('[data-i]'); UI.tutupMenu(); if (b) d.filter(Boolean)[+b.dataset.i].f(); }; setTimeout(() => document.addEventListener('pointerdown', UI._mp = e => { if (!m.contains(e.target)) UI.tutupMenu(); }), 0); },
  tutupMenu() { $$('.menupop').forEach(m => m.remove()); if (UI._mp) { document.removeEventListener('pointerdown', UI._mp); UI._mp = null; } },
  async sibuk(b, f) { if (b.classList.contains('sibuk')) return; const h = b.innerHTML; b.classList.add('sibuk'); b.disabled = true; try { return await f(); } finally { if (b.isConnected) { b.classList.remove('sibuk'); b.disabled = false; if (b.innerHTML !== h && b.dataset.tetap) b.innerHTML = h; } } }
};
/* satu pendengar untuk semua klik/ubah/ketik: data-a, data-u, data-k → modal teratas, halaman aktif, lalu global */
function jalankanAksi(jenis, e) { const el = e.target.closest && e.target.closest(`[data-${jenis}]`); if (!el || el.disabled) return; const n = el.dataset[jenis], m = UI.tumpuk[UI.tumpuk.length - 1]; if (n === '_tutup' && m) { e.preventDefault(); return m.tutup(); } const f = (m && m.el.contains(el) && m.aksi[n]) || (Router.kini && Router.kini.aksi && Router.kini.aksi[n]) || Aksi[n]; if (!f) return; if (jenis === 'a' && el.tagName !== 'A' && el.type !== 'checkbox') e.preventDefault(); const h = f.call(Router.kini && Router.kini.aksi, el, e, m); if (h && h.catch) h.catch(x => { if (!(x instanceof ApiError)) { console.error(x); UI.galat(x); } }); }
document.addEventListener('click', e => jalankanAksi('a', e)); document.addEventListener('change', e => jalankanAksi('u', e)); document.addEventListener('input', e => jalankanAksi('k', e));
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if ($('.menupop')) return UI.tutupMenu(); const m = UI.tumpuk[UI.tumpuk.length - 1]; if (m) m.tutup(); });
Aksi.muatUlang = () => Router.tampil();

/* ---------- skrip tambahan (dimuat saat perlu) & unduhan ---------- */
const _skrip = {}; const muatSkrip = n => _skrip[n] = _skrip[n] || new Promise((ok, gagal) => { const s = document.createElement('script'); s.src = './js/' + n + '.js'; s.onload = ok; s.onerror = () => { delete _skrip[n]; s.remove(); gagal(new Error('Berkas aplikasi gagal dimuat. Periksa koneksi.')); }; document.head.append(s); });
const MIME = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf' };
const Unduh = {
  simpan(u8, nama, ext) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([u8], { type: MIME[ext] })); a.href = u; a.download = String(nama).replace(/[\\/:*?"<>|]/g, '-') + '.' + ext; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); UI.toast(a.download + ' diunduh.', 'ok'); },
  async logo() { if (!Muka.boot || !Muka.boot.profil.logoVer || Muka.boot.profil.logoVer === '0') return {}; try { return await Q('profil.logo', { v: Muka.boot.profil.logoVer }); } catch (e) { return {}; } },
  /** fmt: 'docx' | 'pdf'. Aksara yang tidak didukung PDF bawaan (mis. Arab) memakai dialog cetak peramban. */
  async dok(d, fmt) { await muatSkrip('berkas'); const g = await this.logo(); d = Object.assign({}, d, { gambar: { logo: g.logo, logoPemda: g.logoPemda } }); if (fmt === 'docx') return this.simpan(BERKAS.docx(d), d.namaBerkas, 'docx'); if (BERKAS.bisaPdf(d)) return this.simpan(BERKAS.pdf(d), d.namaBerkas, 'pdf'); UI.toast('Dokumen memuat aksara khusus. Pilih "Simpan sebagai PDF" di dialog cetak.'); Pratinjau.buka(d, { cetak: true }); },
  async xlsx(sheets, nama) { await muatSkrip('berkas'); this.simpan(BERKAS.xlsx(sheets), nama, 'xlsx'); }
};
/* ---------- pratinjau dokumen (HTML) dari model yang sama dengan Word/PDF ---------- */
const Pratinjau = {
  sel(c, t) { const s = c !== null && typeof c === 'object' && !Array.isArray(c) ? c : { x: c }, g = []; if (s.bg) g.push('background:#' + s.bg.replace('#', '')); if (s.warna) g.push('color:#' + s.warna.replace('#', '')); if (s.b) g.push('font-weight:700'); if (s.al) g.push('text-align:' + { c: 'center', r: 'right', l: 'left' }[s.al]); if (s.v === 'm') g.push('vertical-align:middle'); const x = Array.isArray(s.x) ? s.x.join('\n') : s.x == null ? '' : String(s.x); return `<${t}${s.cs > 1 ? ` colspan="${s.cs}"` : ''}${s.rs > 1 ? ` rowspan="${s.rs}"` : ''}${g.length ? ` style="${g.join(';')}"` : ''}>${esc(x).replace(/^\s*[-*]\s+/gm, '• ').replace(/\n/g, '<br>')}</${t}>`; },
  tabel(b) { const tot = b.kolom.reduce((a, c) => a + c, 0); return `<div class="gulir-k"><table class="${b.garis === false ? 'p' : 'g'} ${b.rapat ? 'rapat' : ''}"><colgroup>${b.kolom.map(k => `<col style="width:${(k / tot * 100).toFixed(2)}%">`).join('')}</colgroup>${(b.kepala || []).length ? '<thead>' + b.kepala.map(r => '<tr>' + r.map(c => this.sel(c, 'th')).join('') + '</tr>').join('') + '</thead>' : ''}<tbody>${(b.baris || []).map(r => '<tr>' + r.map(c => this.sel(c, 'td')).join('') + '</tr>').join('')}</tbody></table></div>`; },
  blok(l) { return l.map(b => b.t === 'h1' ? `<h3>${esc(b.x)}</h3>` : b.t === 'h2' ? `<h4>${esc(b.x)}</h4>` : b.t === 'p' ? `<p style="${b.b ? 'font-weight:700;' : ''}${b.i ? 'font-style:italic;' : ''}">${esc(b.x)}</p>` : b.t === 'li' ? `<${b.no ? 'ol start="' + (b.awal || 1) + '"' : 'ul'}>${b.items.map(i => `<li>${esc(i)}</li>`).join('')}</${b.no ? 'ol' : 'ul'}>` : b.t === 'tabel' ? this.tabel(b) : b.t === 'jeda' ? '<hr style="border:0;border-top:1px dashed #CBD5E1;margin:16px 0;break-after:page">' : '').join(''); },
  html(d) { const k = d.kop || {}, t = d.ttd, s = d.sah, g = Data.lihat('profil.logo', { v: Muka.boot ? Muka.boot.profil.logoVer : '' }) || {}; return `<article class="kertas" lang="id"><div class="kopd"><span>${g.logoPemda ? `<img src="${esc(g.logoPemda)}" alt="">` : ''}</span><div><b>${esc((k.pemda || '').toUpperCase())}</b><b>${esc((k.dinas || '').toUpperCase())}</b><b style="font-size:16px">${esc((k.sekolah || '').toUpperCase())}</b><span class="kecil">${esc(k.alamat)}</span></div><span>${g.logo ? `<img src="${esc(g.logo)}" alt="">` : ''}</span></div><h2 class="jd">${esc(d.judul)}</h2><p class="sb">${esc(d.sub)}</p>${(d.identitas || []).length ? `<table class="p"><tbody>${d.identitas.map(r => `<tr><td style="width:27%">${esc(r[0])}</td><td style="width:8px">:</td><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>` : ''}${this.blok(d.isi)}${t ? `<div class="ttdd"><div>Mengetahui,<br>Kepala ${esc(k.sekolah)}<div class="rg">${s ? '<span class="pil hijau">Disetujui elektronik</span>' : ''}</div><b>${esc((t.kepsek || {}).nama || '……………………')}</b><br>NIP ${esc((t.kepsek || {}).nip || '-')}</div><div>${esc(t.kota ? t.kota + ', ' : '')}${esc(t.tanggal)}<br>${esc((t.guru || {}).jabatan || 'Guru')}<div class="rg"></div><b>${esc((t.guru || {}).nama || '……………………')}</b><br>NIP ${esc((t.guru || {}).nip || '-')}</div></div>` : ''}${s ? `<p class="kecil redup">Disetujui secara elektronik oleh ${esc(s.oleh)} pada ${esc(s.waktu)}. Kode verifikasi: ${esc(s.kode)}.</p>` : ''}</article>`; },
  buka(d, o = {}) { const m = UI.modal({ judul: 'Pratinjau ' + d.judul, lebar: true, isi: `<div style="border:1px solid var(--garis);border-radius:10px;overflow:hidden">${this.html(d)}</div>`, kaki: `<button class="btn" data-a="cetak">${ic('printer')} Cetak</button><button class="btn" data-a="word">${ic('file-text')} Word</button><button class="btn utama-b" data-a="pdf">${ic('file-down')} PDF</button>`, aksi: { cetak: () => window.print(), word: b => UI.sibuk(b, () => Unduh.dok(d, 'docx')), pdf: b => UI.sibuk(b, () => Unduh.dok(d, 'pdf')) } }); if (o.cetak) setTimeout(() => window.print(), 300); return m; }
};
