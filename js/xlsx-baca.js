/* xlsx-baca.js — membaca Excel (.xlsx) langsung di peramban tanpa pustaka, lalu mengenali tabel Kaldik & Analisis Dinas. */
const BacaXlsx = (function () {
  async function unzip(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf); let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('Berkas ini bukan .xlsx yang valid. Simpan ulang dari Excel sebagai .xlsx.');
    const n = v.getUint16(e + 10, true), o = {}; let p = v.getUint32(e + 16, true);
    for (let i = 0; i < n; i++) { const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true), nama = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)); if (/\.(xml|rels)$/.test(nama)) { const a = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), d = u.subarray(a, a + cs); o[nama] = m === 0 ? new TextDecoder().decode(d) : await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); } p += 46 + nl + xl + cl; } return o;
  }
  const xml = s => new DOMParser().parseFromString(s, 'application/xml'), tag = (n, t) => Array.from(n.getElementsByTagNameNS('*', t));
  const kolom = r => { let n = 0; for (const c of r.replace(/\d+/g, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
  /** → [{ nama, baris:[[nilai]] }] */
  async function baca(buf) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Peramban ini terlalu lama untuk membaca Excel. Pakai Chrome atau Edge terbaru.'); const z = await unzip(buf); if (!z['xl/workbook.xml']) throw new Error('Berkas ini bukan Excel .xlsx.');
    const ss = z['xl/sharedStrings.xml'] ? tag(xml(z['xl/sharedStrings.xml']), 'si').map(si => tag(si, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')) : [], rel = {}; tag(xml(z['xl/_rels/workbook.xml.rels']), 'Relationship').forEach(r => { rel[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\//, '').replace(/^(?!xl\/)/, 'xl/'); });
    return tag(xml(z['xl/workbook.xml']), 'sheet').map(s => { const d = z[rel[s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')]], b = []; if (!d) return null; tag(xml(d), 'c').forEach(c => { const r = c.getAttribute('r'); if (!r) return; const y = +r.replace(/\D+/g, '') - 1, x = kolom(r), t = c.getAttribute('t'), v = tag(c, 'v')[0]; let q = t === 'inlineStr' ? tag(c, 't').map(k => k.textContent).join('') : v ? v.textContent : ''; if (t === 's') q = ss[+q] || ''; else if (v && t !== 'str' && t !== 'b' && t !== 'e' && q !== '' && isFinite(q)) q = Number(q); if (t === 'e') q = ''; if (q !== '') (b[y] = b[y] || [])[x] = q; }); return { nama: s.getAttribute('name'), baris: b }; }).filter(Boolean);
  }
  const T = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  /** Tabel rincian (No, Tanggal, Uraian) → kegiatan. */
  function kegiatan(sheets, ta) {
    const o = []; sheets.forEach(s => {
      for (let y = 0; y < s.baris.length; y++) { const r = s.baris[y]; if (!r) continue; for (let x = 0; x < r.length; x++) {
        if (!/^(hari\s*[\/,&]?\s*)?(tanggal|tgl)\b/i.test(T(r[x]))) continue; let u = -1; for (let k = x + 1; k < r.length; k++) if (/uraian|kegiatan|keterangan/i.test(T(r[k]))) { u = k; break; } if (u < 0) continue; let no = -1; for (let k = x - 1; k >= 0 && k >= x - 3; k--) if (/^no\.?$/i.test(T(r[k]))) no = k; let kosong = 0, akhir = r.length; for (let k = u + 1; k < r.length; k++) if (/^no\.?$/i.test(T(r[k]))) { akhir = k; break; }
        for (let j = y + 1; j < s.baris.length && kosong < 4; j++) { const b = s.baris[j] || [], tg = []; for (let k = x; k < u; k++) if (T(b[k])) tg.push(b[k]); const ur = b.slice(u, Math.max(u + 1, Math.min(akhir, u + 8))).map(T).filter(Boolean).join(' '); if (!ur && !tg.length) { kosong++; continue; } kosong = 0; const teks = tg.length === 1 ? tg[0] : tg.map(T).join(' '), nomor = no >= 0 ? T(b[no]) : ''; if (!ur) continue; const d = KALDIK.uraiTanggal(teks, ta.tglMulai); if (!tg.length && !nomor && o.length) { o[o.length - 1].uraian += ' ' + ur; continue; } if (!d && /^(mengetahui|kepala|nip|catatan)/i.test(ur)) break;
          const kat = KALDIK.tebakKategori(ur, d && d.mulai), kira = /perkiraan|tentatif/i.test(ur); o.push({ asal: T(teks), tglMulai: d ? d.mulai : '', tglSelesai: d ? d.selesai : '', bulan: d && !d.pasti ? d.bulan : '', uraian: ur, kategori: kat, statusTanggal: !d || !d.pasti || kira ? 'perkiraan' : 'pasti', jumlahHari: d && !d.pasti && kat === 'TKA' ? 4 : '', kelasTerdampak: '' }); }
      } } }); const lihat = {}; return o.filter(k => { const c = k.tglMulai + k.tglSelesai + k.uraian.toLowerCase(); if (lihat[c]) return false; return (lihat[c] = true); });
  }
  /** Tabel Analisis 21 kolom → { 'YYYY-MM': { 3:..16 } } */
  function analisis(sheets, ta) {
    const bl = KALDIK.bulanTA(ta), o = {}; sheets.forEach(s => { let peta = null; s.baris.forEach(r => { if (!r) return; const no = {}; r.forEach((v, x) => { const m = T(v).match(/^\(?(\d{1,2})\)?$/); if (m && +m[1] >= 1 && +m[1] <= 21 && !(m[1] in no)) no[+m[1]] = x; }); if ([1, 2, 3, 4, 5, 11, 19, 21].every(k => k in no) && no[21] > no[1]) { peta = peta || no; return; }
      const mi = r.findIndex(v => typeof v === 'string' && bl.some(b => new RegExp('^' + KALDIK.BULAN[+b.slice(5) - 1].slice(0, 3), 'i').test(T(v))) && T(v).length < 18); if (mi < 0) return; const q = T(r[mi]).toLowerCase().slice(0, 3).replace('peb', 'feb'), b = bl.find(k => KALDIK.BULAN[+k.slice(5) - 1].toLowerCase().slice(0, 3) === q); if (!b || o[b]) return; const c = {}; let n = 0; KALDIK.KOL_ISI.forEach(k => { const v = Number(r[peta ? peta[k] : mi + k - 2]); if (isFinite(v) && r[peta ? peta[k] : mi + k - 2] !== undefined) { c[k] = v; n++; } else c[k] = 0; }); if (c[3] !== KALDIK.jmlHari(b) || n < 3) return; o[b] = c; }); }); return Object.keys(o).length >= 6 ? o : null;
  }
  return { baca, kegiatan, analisis };
})();
