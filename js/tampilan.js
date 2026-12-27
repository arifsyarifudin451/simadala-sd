/* tampilan.js — mode terang/gelap, logo sekolah, halaman login, foto pengguna, footer. Setelan per perangkat ada di localStorage (bukan rahasia). */
const Lokal = { ambil(k, d) { try { const v = localStorage.getItem('simadala_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, simpan(k, v) { try { localStorage.setItem('simadala_' + k, JSON.stringify(v)); } catch (e) { } } };

/* ---------- mode terang / gelap ---------- */
const Tema = { gelap: () => document.documentElement.dataset.tema === 'gelap',
  pasang(g) { const r = document.documentElement; r.classList.add('ganti-tema'); if (g) r.dataset.tema = 'gelap'; else delete r.dataset.tema; const m = $('meta[name=theme-color]'); if (m) m.content = g ? '#0A1A38' : '#02255B'; Lokal.simpan('tema', g ? 'gelap' : 'terang'); requestAnimationFrame(() => requestAnimationFrame(() => r.classList.remove('ganti-tema'))); $$('[data-a=tema]').forEach(b => { b.setAttribute('aria-pressed', g); const i = $('.ik', b); if (i) i.outerHTML = ic(g ? 'sun' : 'moon'); const t = $('[data-teks]', b); if (t) t.textContent = g ? 'Mode terang' : 'Mode gelap'; }); }
};
Aksi.tema = () => Tema.pasang(!Tema.gelap());

/* ---------- identitas sekolah: logo, wallpaper login, footer ---------- */
const Tampilan = { d: Lokal.ambil('tampilan', {}),
  logo() { return this.d.logo || './img/icon-192.png'; }, wallpaper() { return this.d.wallpaper || './img/wallpaper.webp'; }, opasitas() { const n = +this.d.opasitas; return this.d.opasitas === undefined || isNaN(n) ? 35 : n; },
  nama(n) { n = n || this.d.nama || ''; return !n || /isi nama sekolah/.test(n) ? '' : n; },
  footer(n) { return `© Copyright ${esc(this.nama(n) || 'SIMADALA-SD')} 2026 · Hak Cipta Dilindungi`; },
  /** info: { nama, logoVer, wpVer, opasitas }. Gambar hanya diunduh saat versinya berubah, lalu disimpan agar tampil seketika. */
  async segarkan(info) {
    const v = x => x && x !== '0' ? String(x) : '', lv = v(info.logoVer), wv = v(info.wpVer), d = this.d; if (info.nama) d.nama = info.nama; if (info.opasitas !== undefined) d.opasitas = info.opasitas;
    if (lv !== (d.logoVer || '') || wv !== (d.wpVer || '')) { if (lv || wv) { if (this.jalan) return; this.jalan = true; try { const r = await API.panggil('publik.tampilan', { v: lv + '-' + wv }, { diam: true }); Object.assign(d, { logo: r.logo, wallpaper: r.wallpaper, logoVer: lv, wpVer: wv }); } catch (e) { return; } finally { this.jalan = false; } } else Object.assign(d, { logo: '', wallpaper: '', logoVer: '', wpVer: '' }); }
    Lokal.simpan('tampilan', d); this.pasang();
  },
  pasang() { $$('img[data-logo]').forEach(i => { const s = this.logo(); if (i.getAttribute('src') !== s) i.src = s; i.classList.toggle('sekolah', !!this.d.logo); }); $$('[data-hak]').forEach(e => { e.innerHTML = this.footer(e.dataset.hak); }); const w = $('.login > .wp'); if (w) { w.style.backgroundImage = `url("${this.wallpaper()}")`; w.style.opacity = this.opasitas() / 100; } },
  img: () => `<img data-logo class="${Tampilan.d.logo ? 'sekolah' : ''}" src="${esc(Tampilan.logo())}" alt="Logo sekolah">`
};

/* ---------- foto pengguna ---------- */
/** u: { nama, foto } → foto bulat, atau inisial bila belum ada foto. */
const avatar = (u, k) => u.foto ? `<img class="avatar ${k || ''}" src="${esc(u.foto)}" alt="">` : `<span class="avatar ${k || ''}" aria-hidden="true">${esc(inisial(u.nama))}</span>`;
const Gambar = {
  buka: f => new Promise((ok, gagal) => { const i = new Image(), u = URL.createObjectURL(f); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); gagal(new Error('Gambar tidak bisa dibaca. Pakai JPG atau PNG.')); }; i.src = u; }),
  /** Potong penuh ke ukuran w×h (tengah), keluaran JPEG dengan panjang data ≤ maks. */
  potong(i, w, h, maks) { let m = .84, s; for (let n = 0; n < 14; n++) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const x = c.getContext('2d'), r = Math.max(c.width / i.width, c.height / i.height), lw = i.width * r, lh = i.height * r; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, (c.width - lw) / 2, (c.height - lh) / 2.4, lw, lh); s = c.toDataURL('image/jpeg', m); if (s.length <= maks) return s; if (m > .55) m -= .08; else { w *= .86; h *= .86; } } return s; },
  async foto(f) { return this.potong(await this.buka(f), 200, 200, 26000); }, async wallpaper(f) { const i = await this.buka(f), w = Math.min(1600, i.width), r = Math.min(1.9, Math.max(1.3, i.width / i.height)); return this.potong(i, w, w / r, 168000); },
  pilih: () => new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => ok(i.files[0] || null); i.click(); })
};
async function simpanFotoku(foto) { const r = await T('profil.foto', { foto }, { kena: ['atur.data', 'atur.foto'] }); Object.assign(Muka.boot.me, { foto, fotoVer: r.fotoVer }); Toko.simpan('boot', Muka.boot); Muka.h = 0; Muka.gambarRangka(true); Router.gambarUlang(true); UI.toast(foto ? 'Foto profil diganti.' : 'Foto profil dihapus.', 'ok'); }
Aksi.fotoku = async () => { const f = await Gambar.pilih(); if (!f) return; try { await simpanFotoku(await Gambar.foto(f)); } catch (e) { if (!(e instanceof ApiError)) UI.galat(e); } };
Aksi.hapusFotoku = async () => { if (await UI.konfirmasi('Hapus foto profil Anda? Menu akan memakai inisial nama.', { ok: 'Hapus', bahaya: true })) await simpanFotoku('').catch(() => { }); };
