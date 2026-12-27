/* DIBUAT OTOMATIS oleh alat/bangun.js dari backend/*.gs — jangan disunting langsung. */
/**
 * Berkas.gs — Pembuat berkas murni JavaScript: ZIP, DOCX, XLSX, PDF, QR, PNG (tanpa pustaka luar).
 * Dipakai server (arsip Drive) dan peramban (unduhan seketika). Disalin ke frontend/js/berkas.js.
 *
 * Model dokumen: { judul, sub, orientasi:'P'|'L', kop:{pemda,dinas,sekolah,alamat}, identitas:[[k,v]], isi:[blok], ttd:{kiri,kanan}, namaBerkas }
 * Blok: {t:'h1'|'h2'|'p'|'li'|'tabel'|'jeda'|'spasi'} ; sel tabel: teks atau {x,b,i,bg,cs,rs,al,fs,warna}
 */
var BERKAS = (function () {
  /* ================= byte & zip ================= */
  function utf8(s) {
    s = String(s); var o = [], i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      if (c >= 0xD800 && c < 0xDC00 && i + 1 < s.length) { c = 0x10000 + ((c - 0xD800) << 10) + (s.charCodeAt(++i) - 0xDC00); }
      if (c < 0x80) o.push(c); else if (c < 0x800) o.push(0xC0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) o.push(0xE0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else o.push(0xF0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return Uint8Array.from(o);
  }
  function latin(s) { var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; }
  function gabung(list) { var n = 0, p = 0; list.forEach(function (a) { n += a.length; }); var u = new Uint8Array(n); list.forEach(function (a) { u.set(a, p); p += a.length; }); return u; }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function dariB64(s) {
    s = String(s).replace(/^data:[^,]*,/, '').replace(/[^A-Za-z0-9+\/]/g, ''); var n = Math.floor(s.length * 3 / 4), u = new Uint8Array(n), p = 0, b = 0, k = 0;
    for (var i = 0; i < s.length; i++) { b = b << 6 | B64.indexOf(s.charAt(i)); k += 6; if (k >= 8) { k -= 8; u[p++] = b >> k & 255; b &= (1 << k) - 1; } }
    return u.subarray(0, p);
  }
  var CRCT = null;
  function crc32(u) { if (!CRCT) { CRCT = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRCT[n] = c >>> 0; } } var r = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) r = CRCT[(r ^ u[i]) & 255] ^ (r >>> 8); return (r ^ 0xFFFFFFFF) >>> 0; }
  function le(n, b) { var o = []; for (var i = 0; i < b; i++) o.push(n >>> (8 * i) & 255); return o; }
  /** entri: [{ n: 'jalur', d: Uint8Array|string }] → Uint8Array zip (tanpa kompresi) */
  function zip(entri) {
    var out = [], pusat = [], off = 0;
    entri.forEach(function (e) {
      var d = typeof e.d === 'string' ? utf8(e.d) : e.d, n = utf8(e.n), c = crc32(d), h = [].concat(le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x5C21, 2), le(c, 4), le(d.length, 4), le(d.length, 4), le(n.length, 2), le(0, 2));
      var lok = gabung([Uint8Array.from([0x50, 0x4B, 3, 4].concat(h)), n]); out.push(lok, d);
      pusat.push(gabung([Uint8Array.from([0x50, 0x4B, 1, 2, 20, 0].concat(h, le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(off, 4))), n])); off += lok.length + d.length;
    });
    var p = gabung(pusat); return gabung(out.concat([p, Uint8Array.from([0x50, 0x4B, 5, 6, 0, 0, 0, 0].concat(le(entri.length, 2), le(entri.length, 2), le(p.length, 4), le(off, 4), le(0, 2)))]));
  }
  function x(s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* ================= QR (mode byte, koreksi M, versi 1–10) ================= */
  var QR = (function () {
    var BLOK = [0, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]];
    var POLA = [0, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
    var EXP = [], LOG = [], z = 1; for (var i = 0; i < 255; i++) { EXP[i] = z; LOG[z] = i; z <<= 1; if (z & 256) z ^= 285; } for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
    function ecc(d, n) {
      var g = [1], i, j; for (i = 0; i < n; i++) { var h = g.concat([0]); for (j = 0; j < g.length; j++) h[j + 1] ^= g[j] ? EXP[(LOG[g[j]] + i) % 255] : 0; g = h; }
      var r = d.concat(Array(n).fill(0)); for (i = 0; i < d.length; i++) { var f = r[i]; if (f) for (j = 0; j < g.length; j++) if (g[j]) r[i + j] ^= EXP[(LOG[f] + LOG[g[j]]) % 255]; } return r.slice(d.length);
    }
    function bch(v, g, n) { var d = v << n; function len(q) { var l = 0; while (q) { l++; q >>= 1; } return l; } while (len(d) >= len(g)) d ^= g << (len(d) - len(g)); return v << n | d; }
    var MASK = [function (r, c) { return (r + c) % 2 === 0; }, function (r) { return r % 2 === 0; }, function (r, c) { return c % 3 === 0; }, function (r, c) { return (r + c) % 3 === 0; }, function (r, c) { return ((r >> 1) + Math.floor(c / 3)) % 2 === 0; },
      function (r, c) { return r * c % 2 + r * c % 3 === 0; }, function (r, c) { return (r * c % 2 + r * c % 3) % 2 === 0; }, function (r, c) { return ((r + c) % 2 + r * c % 3) % 2 === 0; }];
    function denda(m) {
      var n = m.length, s = 0, r, c, k, g = 0;
      for (k = 0; k < 2; k++) for (r = 0; r < n; r++) { var jl = 1, brs = ''; for (c = 0; c < n; c++) { var v = k ? m[c][r] : m[r][c]; brs += v ? 1 : 0; if (c && v === (k ? m[c - 1][r] : m[r][c - 1])) { jl++; if (jl === 5) s += 3; else if (jl > 5) s++; } else jl = 1; } var q = brs.match(/(?=00001011101|10111010000)/g); if (q) s += 40 * q.length; }
      for (r = 0; r < n; r++) for (c = 0; c < n; c++) { if (m[r][c]) g++; if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) s += 3; }
      return s + Math.floor(Math.abs(g * 20 - n * n * 10) / (n * n)) * 10;
    }
    /** → matriks boolean */
    return function (teks) {
      var data = Array.from(utf8(teks)), v = 0, bl, kap; for (var i = 1; i <= 10; i++) { bl = BLOK[i]; kap = bl[1] * bl[2] + (bl[3] ? bl[3] * bl[4] : 0); if (data.length + (i > 9 ? 3 : 2) <= kap) { v = i; break; } } if (!v) throw new Error('Teks QR terlalu panjang.');
      var bit = []; function tulis(n, l) { for (var i = l - 1; i >= 0; i--) bit.push(n >> i & 1); } tulis(4, 4); tulis(data.length, v > 9 ? 16 : 8); data.forEach(function (d) { tulis(d, 8); }); tulis(0, Math.min(4, kap * 8 - bit.length)); while (bit.length % 8) bit.push(0);
      var cw = []; for (i = 0; i < bit.length; i += 8) cw.push(parseInt(bit.slice(i, i + 8).join(''), 2)); for (i = 0; cw.length < kap; i++) cw.push(i % 2 ? 17 : 236);
      var bd = [], be = [], p = 0; for (var g = 1; g < bl.length; g += 2) for (i = 0; i < bl[g]; i++) { var d = cw.slice(p, p + bl[g + 1]); p += bl[g + 1]; bd.push(d); be.push(ecc(d, bl[0])); }
      var akhir = [], mx = Math.max.apply(null, bd.map(function (a) { return a.length; })); for (i = 0; i < mx; i++) bd.forEach(function (a) { if (i < a.length) akhir.push(a[i]); }); for (i = 0; i < bl[0]; i++) be.forEach(function (a) { akhir.push(a[i]); });
      var n = v * 4 + 17, m = [], f = [], r, c; for (r = 0; r < n; r++) { m.push(Array(n).fill(false)); f.push(Array(n).fill(false)); }
      function set(r, c, w) { if (r >= 0 && c >= 0 && r < n && c < n) { m[r][c] = !!w; f[r][c] = true; } }
      [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (o) { for (var r = -1; r < 8; r++) for (var c = -1; c < 8; c++) set(o[0] + r, o[1] + c, r >= 0 && r < 7 && c >= 0 && c < 7 && (r === 0 || r === 6 || c === 0 || c === 6 || (r > 1 && r < 5 && c > 1 && c < 5))); });
      POLA[v].forEach(function (a) { POLA[v].forEach(function (b) { if (f[a][b]) return; for (var r = -2; r < 3; r++) for (var c = -2; c < 3; c++) set(a + r, b + c, Math.max(Math.abs(r), Math.abs(c)) !== 1); }); });
      for (i = 8; i < n - 8; i++) { if (!f[6][i]) set(6, i, i % 2 === 0); if (!f[i][6]) set(i, 6, i % 2 === 0); }
      function format(k) { var q = bch(k, 0x537, 10) ^ 0x5412; for (var i = 0; i < 15; i++) { var w = q >> i & 1; if (i < 6) set(i, 8, w); else if (i < 8) set(i + 1, 8, w); else set(n - 15 + i, 8, w); if (i < 8) set(8, n - 1 - i, w); else if (i < 9) set(8, 15 - i, w); else set(8, 14 - i, w); } set(n - 8, 8, 1); }
      format(0); if (v > 6) { var vi = bch(v, 0x1F25, 12); for (i = 0; i < 18; i++) { set(Math.floor(i / 3), i % 3 + n - 11, vi >> i & 1); set(i % 3 + n - 11, Math.floor(i / 3), vi >> i & 1); } }
      var ab = []; akhir.forEach(function (q) { for (var i = 7; i >= 0; i--) ab.push(q >> i & 1); }); var idx = 0, naik = true;
      for (c = n - 1; c > 0; c -= 2) { if (c === 6) c--; for (i = 0; i < n; i++) { r = naik ? n - 1 - i : i; for (var j = 0; j < 2; j++) if (!f[r][c - j]) m[r][c - j] = !!ab[idx++]; } naik = !naik; }
      var tetap = f.map(function (a) { return a.slice(); }), asli = m.map(function (a) { return a.slice(); }), terbaik = null, nilai = 1e9;
      for (var k = 0; k < 8; k++) { m = asli.map(function (a, r) { return a.map(function (w, c) { return tetap[r][c] ? w : w !== MASK[k](r, c); }); }); format(k); var s = denda(m); if (s < nilai) { nilai = s; terbaik = m; } }
      return terbaik;
    };
  })();
  /** Matriks → PNG 8-bit abu-abu. */
  function png(mx, skala, tepi) {
    skala = skala || 6; tepi = tepi == null ? 4 : tepi; var n = (mx.length + tepi * 2) * skala, raw = new Uint8Array(n * (n + 1)), p = 0;
    for (var y = 0; y < n; y++) { raw[p++] = 0; var r = Math.floor(y / skala) - tepi; for (var q = 0; q < n; q++) { var c = Math.floor(q / skala) - tepi; raw[p++] = mx[r] && mx[r][c] ? 0 : 255; } }
    var blok = [Uint8Array.from([0x78, 1])]; for (var i = 0; i < raw.length; i += 65535) { var d = raw.subarray(i, Math.min(raw.length, i + 65535)); blok.push(Uint8Array.from([i + 65535 >= raw.length ? 1 : 0].concat(le(d.length, 2), le(~d.length & 0xFFFF, 2))), d); }
    var a = 1, b = 0; for (i = 0; i < raw.length; i++) { a = (a + raw[i]) % 65521; b = (b + a) % 65521; } function be(v) { return [v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255]; } blok.push(Uint8Array.from(be((b << 16 | a) >>> 0)));
    function chunk(t, d) { var h = gabung([latin(t), d]); return gabung([Uint8Array.from(be(d.length)), h, Uint8Array.from(be(crc32(h)))]); }
    return gabung([Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', Uint8Array.from(be(n).concat(be(n), [8, 0, 0, 0, 0]))), chunk('IDAT', gabung(blok)), chunk('IEND', new Uint8Array(0))]);
  }

  /* ================= pembantu model dokumen ================= */
  function sel(c) { return c !== null && typeof c === 'object' && !Array.isArray(c) ? c : { x: c }; }
  function barisTeks(v) { return (Array.isArray(v) ? v.join('\n') : String(v == null ? '' : v)).split(/\r?\n/).map(function (l) { return l.replace(/^\s*[-*•]\s+/, '• ').replace(/\*\*(.+?)\*\*/g, '$1'); }); }
  /** Teks bebas guru → blok paragraf, poin, dan angka. */
  function teksKeBlok(t) {
    var o = [], kini = null; String(t || '').split(/\r?\n/).forEach(function (l) {
      var s = l.trim(); if (!s) { kini = null; return; } var m;
      if ((m = s.match(/^#{1,4}\s+(.*)/))) { o.push({ t: 'h2', x: m[1].replace(/\*\*/g, '') }); kini = null; return; }
      if ((m = s.match(/^[-*•]\s+(.*)/))) { if (!kini || kini.no) { kini = { t: 'li', items: [] }; o.push(kini); } kini.items.push(m[1].replace(/\*\*(.+?)\*\*/g, '$1')); return; }
      if ((m = s.match(/^(\d+)[.)]\s+(.*)/))) { if (!kini || !kini.no) { kini = { t: 'li', no: true, awal: +m[1], items: [] }; o.push(kini); } kini.items.push(m[2].replace(/\*\*(.+?)\*\*/g, '$1')); return; }
      kini = null; o.push({ t: 'p', x: s.replace(/\*\*(.+?)\*\*/g, '$1') });
    }); return o;
  }

  /* ================= DOCX ================= */
  var FONT = 'Arial';
  function rpr(o) { return '<w:rPr><w:rFonts w:ascii="' + FONT + '" w:hAnsi="' + FONT + '" w:cs="' + FONT + '"/>' + (o.b ? '<w:b/>' : '') + (o.i ? '<w:i/>' : '') + (o.warna ? '<w:color w:val="' + o.warna.replace('#', '') + '"/>' : '') + '<w:sz w:val="' + Math.round((o.fs || 11) * 2) + '"/><w:szCs w:val="' + Math.round((o.fs || 11) * 2) + '"/></w:rPr>'; }
  function run(t, o) { return '<w:r>' + rpr(o || {}) + '<w:t xml:space="preserve">' + x(t) + '</w:t></w:r>'; }
  function par(t, o) {
    o = o || {}; var al = { c: 'center', r: 'right', j: 'both' }[o.al];
    return '<w:p><w:pPr>' + (o.keep ? '<w:keepNext/>' : '') + '<w:spacing w:before="' + (o.sb || 0) + '" w:after="' + (o.sa == null ? 80 : o.sa) + '" w:line="' + (o.lh || 264) + '" w:lineRule="auto"/>' + (o.ind ? '<w:ind w:left="' + o.ind + '" w:hanging="' + (o.hang || 0) + '"/>' : '') + (al ? '<w:jc w:val="' + al + '"/>' : '') + (o.ol != null ? '<w:outlineLvl w:val="' + o.ol + '"/>' : '') + '</w:pPr>' + (o.xml || run(t, o)) + '</w:p>';
  }
  function tblDocx(b, lebar) {
    var kol = b.kolom, tot = kol.reduce(function (a, c) { return a + c; }, 0), w = kol.map(function (k) { return Math.round(lebar * k / tot); }), fs = b.fs || 9.5, garis = b.garis === false ? 'nil' : 'single', pegang = {};
    function baris(r, kepala) {
      var ci = 0, s = '<w:tr><w:trPr>' + (kepala ? '<w:tblHeader/>' : '') + (r.some(function (q) { return String(sel(q).x == null ? '' : sel(q).x).length > 700; }) ? '' : '<w:cantSplit/>') + '</w:trPr>';
      function lanjut() { while (pegang[ci] && pegang[ci].n > 0) { var p = pegang[ci]; p.n--; s += '<w:tc><w:tcPr><w:tcW w:w="' + p.w + '" w:type="dxa"/>' + (p.cs > 1 ? '<w:gridSpan w:val="' + p.cs + '"/>' : '') + '<w:vMerge/>' + (p.bg ? '<w:shd w:val="clear" w:color="auto" w:fill="' + p.bg + '"/>' : '') + '</w:tcPr><w:p/></w:tc>'; ci += p.cs; } }
      r.forEach(function (c0) {
        lanjut(); var c = sel(c0), cs = c.cs || 1, lw = 0, i; for (i = 0; i < cs; i++) lw += w[ci + i] || 0; var bg = (c.bg || (kepala ? b.bgKepala || 'E8EEF9' : '')).replace('#', '');
        if (c.rs > 1) pegang[ci] = { n: c.rs - 1, cs: cs, w: lw, bg: bg };
        s += '<w:tc><w:tcPr><w:tcW w:w="' + lw + '" w:type="dxa"/>' + (cs > 1 ? '<w:gridSpan w:val="' + cs + '"/>' : '') + (c.rs > 1 ? '<w:vMerge w:val="restart"/>' : '') + (bg ? '<w:shd w:val="clear" w:color="auto" w:fill="' + bg + '"/>' : '') + '<w:vAlign w:val="' + (c.v === 't' || (!kepala && !c.v) ? 'top' : 'center') + '"/></w:tcPr>' +
          barisTeks(c.x).map(function (l) { return par(l, { b: c.b || kepala, i: c.i, warna: c.warna, fs: c.fs || fs, al: c.al || (kepala ? 'c' : ''), sa: 0, lh: 250, ind: /^• /.test(l) ? 170 : 0, hang: /^• /.test(l) ? 170 : 0 }); }).join('') + '</w:tc>'; ci += cs;
      }); lanjut(); return s + '</w:tr>';
    }
    var sisi = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (g) { return '<w:' + g + ' w:val="' + garis + '" w:sz="4" w:space="0" w:color="7F8BA3"/>'; }).join(''), mg = b.rapat ? 40 : 85;
    return '<w:tbl><w:tblPr><w:tblW w:w="' + w.reduce(function (a, c) { return a + c; }, 0) + '" w:type="dxa"/><w:tblBorders>' + sisi + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="' + (b.rapat ? 15 : 45) + '" w:type="dxa"/><w:left w:w="' + mg + '" w:type="dxa"/><w:bottom w:w="' + (b.rapat ? 15 : 45) + '" w:type="dxa"/><w:right w:w="' + mg + '" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' +
      w.map(function (a) { return '<w:gridCol w:w="' + a + '"/>'; }).join('') + '</w:tblGrid>' + (b.kepala || []).map(function (r) { return baris(r, true); }).join('') + (b.baris || []).map(function (r) { return baris(r, false); }).join('') + '</w:tbl>' + par('', { fs: 5, sa: 40 });
  }
  function blokDocx(isi, lebar) {
    return isi.map(function (b) {
      if (b.t === 'h1') return par(b.x, { b: 1, fs: 12.5, sb: 200, sa: 80, ol: 0, keep: 1, warna: '02255B' }); if (b.t === 'h2') return par(b.x, { b: 1, fs: 11, sb: 120, sa: 60, ol: 1, keep: 1 });
      if (b.t === 'p') return par(b.x, { b: b.b, i: b.i, al: b.al || 'j', fs: b.fs, warna: b.warna }); if (b.t === 'li') return b.items.map(function (s, i) { return par('', { ind: 360, hang: 300, sa: 40, al: 'j', xml: run(b.no ? (b.awal || 1) + i + '.' : '•', {}) + '<w:r><w:tab/></w:r>' + run(s, {}) }).replace('<w:spacing', '<w:tabs><w:tab w:val="left" w:pos="360"/></w:tabs><w:spacing'); }).join('');
      if (b.t === 'tabel') return tblDocx(b, lebar); if (b.t === 'jeda') return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'; if (b.t === 'spasi') return par('', { fs: b.h || 6, sa: 0 }); return '';
    }).join('');
  }
  function gambarDocx(rid, id, cm) { var e = Math.round(cm * 360000); return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + e + '" cy="' + e + '"/><wp:docPr id="' + id + '" name="Gambar' + id + '"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="' + id + '" name="Gambar' + id + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + e + '" cy="' + e + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'; }
  var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
  var XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  function halaman(or) { return or === 'L' ? { w: 16838, h: 11906, m: 964, isi: 14910 } : { w: 11906, h: 16838, m: 1134, isi: 9638 }; }
  /** Template bawaan (DOCX berisi penanda {{...}}). Juga diunggah ke Google Docs saat setup. */
  function templateBawaan(or) {
    var H = halaman(or), g = function (ls) { return { baris: ls }; };
    function selT(w, isi) { return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/></w:tcPr>' + isi + '</w:tc>'; }
    var kw = [1500, H.isi - 3000, 1500], kop = '<w:tbl><w:tblPr><w:tblW w:w="' + H.isi + '" w:type="dxa"/><w:tblBorders><w:bottom w:val="thinThickSmallGap" w:sz="18" w:space="0" w:color="000000"/></w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' + kw.map(function (a) { return '<w:gridCol w:w="' + a + '"/>'; }).join('') + '</w:tblGrid><w:tr>' +
      selT(kw[0], par('{{LOGO_PEMDA}}', { al: 'c', fs: 8 })) + selT(kw[1], par('{{PEMDA|kapital}}', { al: 'c', b: 1, fs: 12, sa: 0 }) + par('{{DINAS|kapital}}', { al: 'c', b: 1, fs: 12, sa: 0 }) + par('{{SEKOLAH_NAMA|kapital}}', { al: 'c', b: 1, fs: 15, sa: 0 }) + par('{{SEKOLAH_ALAMAT}}', { al: 'c', fs: 9, sa: 60 })) + selT(kw[2], par('{{LOGO_SEKOLAH}}', { al: 'c', fs: 8 })) + '</w:tr></w:tbl>';
    var hw = Math.floor(H.isi / 2);
    var ttd = '<w:tbl><w:tblPr><w:tblW w:w="' + hw * 2 + '" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="' + hw + '"/><w:gridCol w:w="' + hw + '"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>' +
      selT(hw, par('Mengetahui,', { al: 'c', sa: 0, keep: 1 }) + par('Kepala {{SEKOLAH_NAMA}}', { al: 'c', sa: 60, keep: 1 }) + par('{{QR_1}}', { al: 'c', sa: 60, keep: 1 }) + par('{{KEPSEK_NAMA}}', { al: 'c', b: 1, sa: 0, keep: 1 }) + par('NIP {{KEPSEK_NIP}}', { al: 'c', sa: 0 })) +
      selT(hw, par('{{KOTA}}, {{TANGGAL}}', { al: 'c', sa: 0, keep: 1 }) + par('{{GURU_JABATAN}}', { al: 'c', sa: 60, keep: 1 }) + par('{{TTD_2}}', { al: 'c', sa: 60, keep: 1 }) + par('{{GURU_NAMA}}', { al: 'c', b: 1, sa: 0, keep: 1 }) + par('NIP {{GURU_NIP}}', { al: 'c', sa: 0 })) + '</w:tr></w:tbl>';
    var body = kop + par('', { fs: 6, sa: 0 }) + par('{{JUDUL|kapital}}', { al: 'c', b: 1, fs: 14, sa: 20, sb: 80 }) + par('{{SUB_JUDUL}}', { al: 'c', fs: 11, sa: 140 }) + par('{{IDENTITAS}}') + par('{{ISI_DOKUMEN}}') + par('', { fs: 8, sa: 60 }) + ttd + par('{{KETERANGAN_VERIFIKASI}}', { fs: 8, sb: 160, warna: '64748B' }) +
      '<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="' + H.w + '" w:h="' + H.h + '"' + (or === 'L' ? ' w:orient="landscape"' : '') + '/><w:pgMar w:top="' + H.m + '" w:right="' + H.m + '" w:bottom="' + H.m + '" w:left="' + H.m + '" w:header="500" w:footer="450" w:gutter="0"/></w:sectPr>';
    var bid = function (k) { return '<w:r>' + rpr({ fs: 8, warna: '64748B' }) + '<w:fldChar w:fldCharType="begin"/></w:r><w:r>' + rpr({ fs: 8, warna: '64748B' }) + '<w:instrText xml:space="preserve"> ' + k + ' </w:instrText></w:r><w:r>' + rpr({ fs: 8 }) + '<w:fldChar w:fldCharType="separate"/></w:r>' + run('1', { fs: 8, warna: '64748B' }) + '<w:r>' + rpr({ fs: 8 }) + '<w:fldChar w:fldCharType="end"/></w:r>'; };
    var kaki = XML + '<w:ftr ' + NS + '>' + par('', { al: 'c', sa: 0, xml: run('{{JUDUL}} · {{SEKOLAH_NAMA}} · Halaman ', { fs: 8, warna: '64748B' }) + bid('PAGE') + run(' dari ', { fs: 8, warna: '64748B' }) + bid('NUMPAGES') }) + '</w:ftr>';
    return [{ n: '[Content_Types].xml', d: XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>' },
      { n: '_rels/.rels', d: XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
      { n: 'word/_rels/document.xml.rels', d: XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>' },
      { n: 'word/styles.xml', d: XML + '<w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="' + FONT + '" w:hAnsi="' + FONT + '" w:cs="' + FONT + '"/><w:sz w:val="22"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>' },
      { n: 'word/footer1.xml', d: kaki }, { n: 'word/document.xml', d: XML + '<w:document ' + NS + '><w:body>' + body + '</w:body></w:document>' }];
  }
  function judulKata(s) { return String(s).toLowerCase().replace(/(^|\s)\S/g, function (c) { return c.toUpperCase(); }); }
  function ubah(v, m) { v = v == null ? '' : String(v); (m || []).forEach(function (q) { q = q.trim(); if (q === 'kapital') v = v.toUpperCase(); else if (q === 'kecil') v = v.toLowerCase(); else if (q === 'judul') v = judulKata(v); else if (/^bawaan:/.test(q) && !v.trim()) v = q.slice(7); }); return v; }
  var POLA_TANDA = /\{\{\s*([A-Za-z0-9_]+)\s*((?:\|[^{}|]*)*)\}\}/g;
  /** Daftar penanda di XML Word → [{ kunci, ubah }] */
  function pindaiTanda(entri) {
    var o = {}; entri.forEach(function (e) { if (typeof e.d !== 'string' || !/^word\/(document|header\d*|footer\d*)\.xml$/.test(e.n)) return; e.d.split('</w:p>').forEach(function (p) { var t = (p.match(/<w:t[ >][^<]*<\/w:t>|<w:t>[^<]*<\/w:t>/g) || []).map(function (q) { return q.replace(/<[^>]+>/g, ''); }).join(''), m; POLA_TANDA.lastIndex = 0; while ((m = POLA_TANDA.exec(t))) o[m[1].toUpperCase()] = 1; }); });
    return Object.keys(o);
  }
  /** Isi template: nilai = {KUNCI: teks}, blok = {KUNCI: xml paragraf/tabel}, gambar = {KUNCI: {d,ext,cm}} */
  function isiTemplate(entri, nilai, blok, gambar) {
    var hasil = entri.map(function (e) { return { n: e.n, d: e.d }; }), media = {}, no = 900;
    Object.keys(gambar || {}).forEach(function (k) { var g = gambar[k]; if (!g) return; no++; media[k] = { rid: 'rIdSim' + no, id: no, n: 'media/sim' + no + '.' + g.ext, g: g }; });
    var pakai = {};
    hasil.forEach(function (e) {
      if (typeof e.d !== 'string' || !/^word\/(document|header\d*|footer\d*)\.xml$/.test(e.n)) return; var badan = e.n === 'word/document.xml';
      e.d = e.d.replace(/<w:p(?: [^>]*)?>(?:(?!<w:p[ >])[\s\S])*?<\/w:p>/g, function (p) {
        if (p.indexOf('{{') < 0 && !/\{<\/w:t>[\s\S]*<w:t[^>]*>\{/.test(p)) return p;
        var potong = [], re = /<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g, m; while ((m = re.exec(p))) potong.push({ a: m.index, b: m.index + m[0].length, t: m[1] });
        var semua = potong.map(function (q) { return q.t; }).join(''), tunggal = semua.trim().match(/^\{\{\s*([A-Za-z0-9_]+)\s*(?:\|[^{}]*)?\}\}$/);
        if (tunggal && badan) { var k0 = tunggal[1].toUpperCase(); if (blok && blok[k0] != null) return blok[k0]; if (media[k0]) { pakai[k0] = 1; return p.replace(/<w:r[ >][\s\S]*<\/w:r>/, gambarDocx(media[k0].rid, media[k0].id, media[k0].g.cm)); } }
        // hitung teks akhir tiap potongan; nilai masuk ke potongan tempat penanda dimulai (gaya ikut penanda)
        var baru = potong.map(function () { return ''; }), pos = 0, awal = potong.map(function (q) { var z = pos; pos += q.t.length; return z; }), m2, akhir = 0; POLA_TANDA.lastIndex = 0;
        function milik(i) { for (var j = potong.length - 1; j >= 0; j--) if (i >= awal[j] && potong[j].t.length) return j; return 0; }
        function salin(a, b) { for (var i = a; i < b; i++) baru[milik(i)] += semua.charAt(i); }
        while ((m2 = POLA_TANDA.exec(semua))) { salin(akhir, m2.index); var k = m2[1].toUpperCase(), v = nilai[k]; baru[milik(m2.index)] += v === undefined && !(k in (gambar || {})) && !(blok && k in blok) ? m2[0] : x(ubah(v, m2[2].split('|').slice(1))); akhir = m2.index + m2[0].length; }
        salin(akhir, semua.length); var out = '', c = 0; potong.forEach(function (q, i) { out += p.slice(c, q.a) + '<w:t xml:space="preserve">' + baru[i] + '</w:t>'; c = q.b; }); return out + p.slice(c);
      });
    });
    var ada = Object.keys(pakai); if (ada.length) {
      hasil.forEach(function (e) {
        if (e.n === 'word/_rels/document.xml.rels') e.d = e.d.replace('</Relationships>', ada.map(function (k) { return '<Relationship Id="' + media[k].rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="' + media[k].n + '"/>'; }).join('') + '</Relationships>');
        if (e.n === '[Content_Types].xml') ['png', 'jpeg'].forEach(function (x0) { if (e.d.indexOf('Extension="' + x0 + '"') < 0) e.d = e.d.replace(/(<Types[^>]*>)/, '$1<Default Extension="' + x0 + '" ContentType="image/' + x0 + '"/>'); });
        if (e.n === 'word/document.xml' && e.d.indexOf('xmlns:wp=') < 0) e.d = e.d.replace('<w:document ', '<w:document xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ');
      }); ada.forEach(function (k) { hasil.push({ n: 'word/' + media[k].n, d: media[k].g.d }); });
    }
    return hasil;
  }
  function tabelIdentitas(id, or) { return { t: 'tabel', garis: false, rapat: true, fs: 10.5, kolom: or === 'L' ? [18, 1.5, 80] : [27, 2, 71], baris: id.map(function (r) { return [r[0], ':', r[1]]; }) }; }
  /** Nilai penanda dari model dokumen. */
  function nilaiDok(d) {
    var k = d.kop || {}, t = d.ttd || {}, kp = t.kepsek || {}, g = t.guru || {}, s = d.sah || null;
    return { PEMDA: k.pemda, DINAS: k.dinas, SEKOLAH_NAMA: k.sekolah, SEKOLAH_ALAMAT: k.alamat, JUDUL: d.judul, SUB_JUDUL: d.sub || '', KOTA: t.kota, TANGGAL: t.tanggal, KEPSEK_NAMA: kp.nama || '....................................', KEPSEK_NIP: kp.nip || '-', GURU_NAMA: g.nama || '....................................', GURU_NIP: g.nip || '-', GURU_JABATAN: g.jabatan || 'Guru', TTD_2: '',
      KODE_VERIFIKASI: s ? s.kode : '', URL_VERIFIKASI: s ? s.url : '', KETERANGAN_VERIFIKASI: s ? 'Disetujui secara elektronik oleh ' + s.oleh + ' pada ' + s.waktu + '. Kode verifikasi: ' + s.kode + '. Keaslian dapat diperiksa di ' + s.url : '', TAHUN_AJARAN: d.ta || '' };
  }
  function docx(d, template) {
    var H = halaman(d.orientasi), g = d.gambar || {}, sah = d.sah, nilai = nilaiDok(d);
    var blok = { IDENTITAS: d.identitas && d.identitas.length ? blokDocx([tabelIdentitas(d.identitas, d.orientasi)], H.isi) : '<w:p/>', ISI_DOKUMEN: blokDocx(d.isi, H.isi) };
    var gb = { LOGO_PEMDA: g.logoPemda ? { d: dariB64(g.logoPemda), ext: 'jpeg', cm: 1.9 } : null, LOGO_SEKOLAH: g.logo ? { d: dariB64(g.logo), ext: 'jpeg', cm: 1.9 } : null, QR_1: sah ? { d: png(QR(sah.url), 5, 2), ext: 'png', cm: 2.3 } : null };
    if (!sah) blok.QR_1 = blok.TTD_2 = par('', { sa: 0, fs: 11 }) + par('', { sa: 0, fs: 11 }) + par('', { sa: 0, fs: 11 }); else blok.TTD_2 = par('', { sa: 0, fs: 11 }) + par('', { sa: 0, fs: 11 }) + par('', { sa: 0, fs: 11 }) + par('', { sa: 0, fs: 11 });
    if (!sah) blok.KETERANGAN_VERIFIKASI = '';
    return zip(isiTemplate(template || templateBawaan(d.orientasi), nilai, blok, gb));
  }

  /* ================= PDF (Helvetica, A4) ================= */
  var LB = '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584'.split(',').map(Number);
  var LT = '278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584'.split(',').map(Number);
  var WA = { 8226: 149, 8211: 150, 8212: 151, 8216: 145, 8217: 146, 8220: 147, 8221: 148, 8230: 133, 8364: 128, 8482: 153 }, LW = { 149: 350, 150: 556, 151: 1000, 145: 222, 146: 222, 147: 333, 148: 333, 133: 1000, 183: 278, 176: 400, 188: 834, 189: 834, 190: 834, 215: 584, 247: 584, 177: 584, 178: 333, 179: 333 };
  var GANTI = { '→': '->', '←': '<-', '≥': '>=', '≤': '<=', '≠': '!=', '≈': '~', '−': '-', '✓': 'v', '✔': 'v', '●': '•', '○': 'o', '▪': '•', '■': '•', '\u00a0': ' ', '\t': '   ', 'ʼ': "'", '‐': '-', '‑': '-', '⅓': '1/3', '⅔': '2/3', '⅕': '1/5', '⅛': '1/8', '√': 'akar ', '\u200b': '', '\ufeff': '' };
  function wa(s) { var o = ''; s = String(s == null ? '' : s); for (var i = 0; i < s.length; i++) { var c = s.charAt(i), n = s.charCodeAt(i); if (GANTI[c] !== undefined) { o += GANTI[c] === '•' ? String.fromCharCode(149) : GANTI[c]; continue; } if (WA[n]) o += String.fromCharCode(WA[n]); else if (n < 127 || (n > 160 && n < 256)) o += c; else if (n >= 0x300 && n < 0x370) continue; else o += '?'; } return o; }
  /** Apakah semua teks bisa ditulis PDF ini? (Aksara Arab dan sejenisnya memakai jalur cetak peramban.) */
  function bisaPdf(d) { return !/[\u0590-\u08FF\u0900-\u1FFF\u2E80-\uD7FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(JSON.stringify([d.isi, d.judul, d.sub, d.identitas])); }
  function lebar(s, fs, b) { var t = 0, W = b ? LT : LB; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); t += c < 127 ? W[c - 32] || 0 : LW[c] || 556; } return t * fs / 1000; }
  function bungkus(s, w, fs, b) {
    var o = [], k = ''; s.split(' ').forEach(function (q, i) {
      var c = i ? k + ' ' + q : q; if (lebar(c, fs, b) <= w || !k && lebar(q, fs, b) <= w) { k = c; return; } if (k) o.push(k); k = q;
      while (lebar(k, fs, b) > w && k.length > 1) { var n = k.length - 1; while (n > 1 && lebar(k.slice(0, n), fs, b) > w) n--; o.push(k.slice(0, n)); k = k.slice(n); }
    }); o.push(k); return o;
  }
  function pdf(d) {
    var P = d.orientasi === 'L' ? { w: 841.89, h: 595.28, m: 42 } : { w: 595.28, h: 841.89, m: 54 }, W = P.w - P.m * 2, hal = [], c = null, y = 0, bawah = P.m + 14, img = {};
    function f(n) { return (Math.round(n * 100) / 100).toString(); } function rgb(h) { h = (h || '000000').replace('#', ''); return [0, 2, 4].map(function (i) { return f(parseInt(h.substr(i, 2), 16) / 255); }).join(' '); }
    function baru() { c = []; hal.push(c); y = P.h - P.m; } function perlu(h) { if (y - h < bawah) baru(); }
    function teks(s, xx, yy, fs, b, i, warna, rata) { if (!s) return; var sp = ''; if (rata) sp = f(rata) + ' Tw '; c.push('BT /' + (b ? 'F2' : i ? 'F3' : 'F1') + ' ' + f(fs) + ' Tf ' + rgb(warna) + ' rg ' + sp + f(xx) + ' ' + f(yy) + ' Td (' + s.replace(/([\\()])/g, '\\$1') + ') Tj' + (rata ? ' 0 Tw' : '') + ' ET'); }
    function kotak(xx, yy, w, h, isi, garis) { if (isi) c.push(rgb(isi) + ' rg ' + f(xx) + ' ' + f(yy) + ' ' + f(w) + ' ' + f(h) + ' re f'); if (garis) c.push('0.5 w ' + rgb('7F8BA3') + ' RG ' + f(xx) + ' ' + f(yy) + ' ' + f(w) + ' ' + f(h) + ' re S'); }
    function paragraf(s, o) {
      o = o || {}; var fs = o.fs || 10.5, lh = fs * 1.36, ind = o.ind || 0, w = (o.w || W) - ind, x0 = (o.x || P.m) + ind, ls = []; barisTeks(s).forEach(function (l) { ls = ls.concat(bungkus(wa(l), w, fs, o.b).map(function (q, i, a) { return { s: q, akhir: i === a.length - 1 }; })); }); y -= o.sb || 0; if (o.keep) perlu(lh * ls.length + o.keep);
      ls.forEach(function (l, i) { perlu(lh); y -= lh; if (o.tanda && !i) teks(wa(o.tanda), x0 - ind + (o.geserTanda || 0), y + fs * .28, fs, false, false, o.warna); var lw = lebar(l.s, fs, o.b), sp = l.s.split(' ').length - 1, rt = o.al === 'j' && !l.akhir && sp > 0 && lw > w * .7 ? (w - lw) / sp : 0; teks(l.s, x0 + (o.al === 'c' ? (w - lw) / 2 : o.al === 'r' ? w - lw : 0), y + fs * .28, fs, o.b, o.i, o.warna, rt); }); y -= o.sa == null ? 4 : o.sa;
    }
    function tabel(b) {
      var tot = b.kolom.reduce(function (a, k) { return a + k; }, 0), w = b.kolom.map(function (k) { return W * k / tot; }), fs0 = b.fs || 8.8, px = b.rapat ? 2.2 : 4.2, py = b.rapat ? 1.6 : 3, grs = b.garis !== false, n = w.length;
      function susun(rows, kepala) {
        var pg = [], isi = rows.map(function (r, ri) { pg[ri] = pg[ri] || []; var ci = 0; return r.map(function (c0) { while (pg[ri][ci]) ci++; var q = sel(c0), cs = q.cs || 1, rs = Math.min(q.rs || 1, rows.length - ri), lw = 0, x0 = 0, i, j; for (i = 0; i < ci; i++) x0 += w[i]; for (i = 0; i < cs; i++) lw += w[ci + i] || 0; for (i = 0; i < rs; i++) { pg[ri + i] = pg[ri + i] || []; for (j = 0; j < cs; j++) pg[ri + i][ci + j] = 1; } ci += cs;
          var fs = q.fs || fs0, bold = q.b || kepala, ls = []; barisTeks(q.x).forEach(function (l) { l = wa(l); var poin = l.charCodeAt(0) === 149; bungkus(poin ? l.slice(2) : l, lw - px * 2 - (poin ? 8 : 0), fs, bold).forEach(function (s, i) { ls.push({ s: s, poin: poin, awal: !i }); }); });
          return { q: q, x: x0, w: lw, rs: rs, ls: ls, fs: fs, b: bold, lh: fs * 1.28, tg: ls.length * fs * 1.28 + py * 2 }; }); });
        var tg = isi.map(function (r) { return Math.max.apply(null, [fs0 * 1.28 + py * 2].concat(r.filter(function (z) { return z.rs === 1; }).map(function (z) { return z.tg; }))); });
        isi.forEach(function (r, ri) { r.forEach(function (z) { if (z.rs > 1) { var s = 0; for (var i = 0; i < z.rs; i++) s += tg[ri + i]; if (z.tg > s) tg[ri + z.rs - 1] += z.tg - s; } }); }); return { isi: isi, tg: tg };
      }
      function gambarSel(z, atas, h, kepala, dari, sampai) {
        var bg = z.q.bg || (kepala ? b.bgKepala || 'E8EEF9' : ''); kotak(P.m + z.x, atas - h, z.w, h, bg, grs); var ls = z.ls.slice(dari || 0, sampai == null ? undefined : sampai), tinggi = ls.length * z.lh, yy = (z.q.v === 'm' || (kepala && z.q.v !== 't')) && dari == null ? atas - (h - tinggi) / 2 : atas - py, al = z.q.al || (kepala ? 'c' : 'l');
        ls.forEach(function (l) { yy -= z.lh; var lw = lebar(l.s, z.fs, z.b), xx = P.m + z.x + px + (l.poin ? 8 : 0); if (al === 'c') xx = P.m + z.x + (z.w - lw) / 2; if (al === 'r') xx = P.m + z.x + z.w - px - lw; if (l.poin && l.awal) teks(String.fromCharCode(149), P.m + z.x + px, yy + z.fs * .27, z.fs); teks(l.s, xx, yy + z.fs * .27, z.fs, z.b, z.q.i, z.q.warna); });
      }
      var K = susun(b.kepala || [], true), B = susun(b.baris || [], false), hk = K.tg.reduce(function (a, q) { return a + q; }, 0);
      function kepalaTabel() { K.isi.forEach(function (r, ri) { r.forEach(function (z) { var h = 0; for (var i = 0; i < z.rs; i++) h += K.tg[ri + i]; gambarSel(z, y, h, true); }); y -= K.tg[ri]; }); }
      if (y - hk - Math.min(B.tg[0] || 0, 60) < bawah) baru(); if (K.isi.length) kepalaTabel();
      for (var ri = 0; ri < B.isi.length;) {
        var grup = 1; for (var k = 0; k < grup; k++) B.isi[ri + k].forEach(function (z) { grup = Math.max(grup, k + z.rs); }); var hg = 0; for (k = 0; k < grup; k++) hg += B.tg[ri + k];
        var penuh = P.h - P.m - bawah - hk;
        if (y - hg < bawah && (grup > 1 || hg <= penuh * .45)) { baru(); if (K.isi.length) kepalaTabel(); }
        if (grup === 1 && y - hg < bawah) {                                   // baris panjang: dipotong per baris teks antarhalaman
          var pos = B.isi[ri].map(function () { return 0; }), sisa = true;
          while (sisa) { sisa = false; var ruang = y - bawah, bag = B.isi[ri].map(function (z, i) { return Math.min(z.ls.length, pos[i] + Math.max(0, Math.floor((ruang - py * 2) / z.lh))); }), h1 = Math.max.apply(null, B.isi[ri].map(function (z, i) { return (bag[i] - pos[i]) * z.lh + py * 2; }));
            if (h1 > py * 2 + 1) { B.isi[ri].forEach(function (z, i) { gambarSel(z, y, h1, false, pos[i], bag[i]); }); y -= h1; pos = bag; } if (B.isi[ri].some(function (z, i) { return pos[i] < z.ls.length; })) { sisa = true; baru(); if (K.isi.length) kepalaTabel(); } }
          ri++; continue;
        }
        for (k = 0; k < grup; k++) { B.isi[ri + k].forEach(function (z) { var h = 0; for (var i = 0; i < z.rs; i++) h += B.tg[ri + k + i]; gambarSel(z, y, h, false); }); y -= B.tg[ri + k]; } ri += grup;
      }
      y -= 8;
    }
    function jpg(nm, b64, xx, yy, s) { var u = dariB64(b64), i = 2, lw = 0, lh = 0, ch = 3; while (i < u.length) { if (u[i] !== 255) { i++; continue; } var mk = u[i + 1]; if (mk >= 0xC0 && mk <= 0xC3) { lh = u[i + 5] << 8 | u[i + 6]; lw = u[i + 7] << 8 | u[i + 8]; ch = u[i + 9]; break; } i += 2 + (u[i + 2] << 8 | u[i + 3]); } if (!lw) return; img[nm] = { u: u, w: lw, h: lh, ch: ch }; c.push('q ' + f(s) + ' 0 0 ' + f(s * lh / lw) + ' ' + f(xx) + ' ' + f(yy) + ' cm /' + nm + ' Do Q'); }
    function blok(isi) { isi.forEach(function (b) { if (b.t === 'h1') paragraf(b.x, { b: 1, fs: 11.5, sb: 8, sa: 3, warna: '02255B', keep: 74 }); else if (b.t === 'h2') paragraf(b.x, { b: 1, fs: 10.5, sb: 4, sa: 2, keep: 28 }); else if (b.t === 'p') paragraf(b.x, { b: b.b, i: b.i, al: b.al || 'j', fs: b.fs, warna: b.warna }); else if (b.t === 'li') b.items.forEach(function (s, i) { paragraf(s, { ind: 17, tanda: b.no ? (b.awal || 1) + i + '.' : '•', geserTanda: 3, sa: 2, al: 'j' }); }); else if (b.t === 'tabel') tabel(b); else if (b.t === 'jeda') baru(); else if (b.t === 'spasi') y -= b.h || 6; }); }
    baru(); var k = d.kop || {}, g = d.gambar || {}, y0 = y;
    if (g.logoPemda) jpg('L1', g.logoPemda, P.m + 4, y - 58, 52); if (g.logo) jpg('L2', g.logo, P.w - P.m - 56, y - 58, 52);
    paragraf(String(k.pemda || '').toUpperCase(), { al: 'c', b: 1, fs: 12, sa: 0 }); paragraf(String(k.dinas || '').toUpperCase(), { al: 'c', b: 1, fs: 12, sa: 0 }); paragraf(String(k.sekolah || '').toUpperCase(), { al: 'c', b: 1, fs: 14.5, sa: 0 }); paragraf(k.alamat || '', { al: 'c', fs: 9, sa: 0 }); y = Math.min(y, y0 - 62) - 4;
    c.push('0 0 0 RG 2 w ' + f(P.m) + ' ' + f(y) + ' m ' + f(P.w - P.m) + ' ' + f(y) + ' l S 0.6 w ' + f(P.m) + ' ' + f(y - 3) + ' m ' + f(P.w - P.m) + ' ' + f(y - 3) + ' l S'); y -= 14;
    paragraf(String(d.judul).toUpperCase(), { al: 'c', b: 1, fs: 13, sa: 1 }); if (d.sub) paragraf(d.sub, { al: 'c', fs: 10.5, sa: 8 }); else y -= 6;
    if (d.identitas && d.identitas.length) tabel(Object.assign(tabelIdentitas(d.identitas, d.orientasi), { fs: 10 }));
    // bagian penutup (judul terakhir + isinya) dijaga satu halaman dengan tanda tangan
    var ekor = d.isi.length; if (d.ttd) { var i0 = ekor - 1, tg = 0; while (i0 >= 0 && /^(p|li|h2|h1)$/.test(d.isi[i0].t)) { var q0 = d.isi[i0], ls0 = q0.t === 'li' ? q0.items : [q0.x]; ls0.forEach(function (l) { barisTeks(l).forEach(function (z) { tg += bungkus(wa(z), W - 17, q0.fs || 10.5, false).length * 14.3; }); tg += 5; }); if (/^h/.test(q0.t)) { if (tg < 200) ekor = i0; break; } i0--; } }
    blok(d.isi.slice(0, ekor)); if (ekor < d.isi.length) { perlu(tg + 26 + (d.sah ? 68 : 52) + 46); blok(d.isi.slice(ekor)); }
    if (d.ttd) {
      var t = d.ttd, s = d.sah, sz = 62, tinggi = 26 + (s ? sz + 6 : 52) + 26, hw = W / 2; perlu(tinggi + 10); y -= 10; var ya = y;
      var kol = function (x0, ls, nama, nip, qr) { y = ya; ls.forEach(function (l) { paragraf(l, { x: x0, w: hw, al: 'c', fs: 10.5, sa: 0 }); }); if (qr) { var m = QR(s.url), u = sz / m.length, bx = x0 + (hw - sz) / 2, by = y - 4; c.push('0 0 0 rg'); m.forEach(function (r, ri) { for (var a = 0; a < r.length; a++) if (r[a]) { var e = a; while (e < r.length && r[e]) e++; c.push(f(bx + a * u) + ' ' + f(by - (ri + 1) * u) + ' ' + f((e - a) * u) + ' ' + f(u + .05) + ' re f'); a = e; } }); } y = ya - 28 - (s ? sz + 6 : 50); paragraf(nama || '....................................', { x: x0, w: hw, al: 'c', b: 1, fs: 10.5, sa: 0 }); paragraf('NIP ' + (nip || '-'), { x: x0, w: hw, al: 'c', fs: 10.5, sa: 0 }); };
      var kp = t.kepsek || {}, gr = t.guru || {}; kol(P.m, ['Mengetahui,', 'Kepala ' + (k.sekolah || 'Sekolah')], kp.nama, kp.nip, !!s); kol(P.m + hw, [(t.kota ? t.kota + ', ' : '') + (t.tanggal || ''), gr.jabatan || 'Guru'], gr.nama, gr.nip, false);
      if (s) { y -= 8; paragraf(nilaiDok(d).KETERANGAN_VERIFIKASI, { fs: 7.5, warna: '64748B' }); }
    }
    hal.forEach(function (h, i) { c = h; var s0 = wa(d.judul + ' · ' + (k.sekolah || '') + ' · Halaman ' + (i + 1) + ' dari ' + hal.length); teks(s0, (P.w - lebar(s0, 7.5)) / 2, P.m - 14, 7.5, false, false, '64748B'); });
    // susun berkas
    var obj = [], tambah = function (s) { obj.push(s); return obj.length; }, kat = tambah(''), pg = tambah(''), F = ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique'].map(function (n) { return tambah('<< /Type /Font /Subtype /Type1 /BaseFont /' + n + ' /Encoding /WinAnsiEncoding >>'); }), xo = Object.keys(img).map(function (n) { var m = img[n]; return '/' + n + ' ' + tambah([latin('<< /Type /XObject /Subtype /Image /Width ' + m.w + ' /Height ' + m.h + ' /ColorSpace /' + (m.ch === 1 ? 'DeviceGray' : 'DeviceRGB') + ' /BitsPerComponent 8 /Filter /DCTDecode /Length ' + m.u.length + ' >>\nstream\n'), m.u, latin('\nendstream')]) + ' 0 R'; }).join(' '), kids = [];
    hal.forEach(function (h) { var s = h.join('\n'), i = tambah('<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream'); kids.push(tambah('<< /Type /Page /Parent ' + pg + ' 0 R /MediaBox [0 0 ' + f(P.w) + ' ' + f(P.h) + '] /Resources << /Font << /F1 ' + F[0] + ' 0 R /F2 ' + F[1] + ' 0 R /F3 ' + F[2] + ' 0 R >>' + (xo ? ' /XObject << ' + xo + ' >>' : '') + ' >> /Contents ' + i + ' 0 R >>') + ' 0 R'); });
    obj[kat - 1] = '<< /Type /Catalog /Pages ' + pg + ' 0 R /Lang (id-ID) >>'; obj[pg - 1] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>'; var info = tambah('<< /Title (' + wa(d.judul + (d.sub ? ' - ' + d.sub : '')).replace(/([\\()])/g, '\\$1') + ') /Producer (SIMADALA-SD) >>');
    var out = [latin('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')], off = [], n = out[0].length; obj.forEach(function (o, i) { off.push(n); var u = gabung([latin((i + 1) + ' 0 obj\n')].concat(typeof o === 'string' ? [latin(o)] : o, [latin('\nendobj\n')])); out.push(u); n += u.length; });
    out.push(latin('xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + off.map(function (o) { return ('0000000000' + o).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (obj.length + 1) + ' /Root ' + kat + ' 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + n + '\n%%EOF')); return gabung(out);
  }

  /* ================= XLSX ================= */
  function kolHuruf(n) { var s = ''; n++; while (n) { var r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = (n - 1 - r) / 26; } return s; }
  /** sheets: [{ nama, lebar[], baris[[sel]], gabung[], beku:{r,c}, lanskap }] ; sel: nilai atau {v,f,b,bg,warna,al,garis,fmt,wrap,cs,rs,fs} */
  function xlsx(sheets) {
    var gaya = ['0|0|0|0||'], fonts = ['<font><sz val="11"/><name val="Arial"/></font>'], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], xf = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'], FM = { '0.0': 164, '0': 1, '0%': 9 };
    function daftar(a, s) { var i = a.indexOf(s); if (i < 0) { a.push(s); i = a.length - 1; } return i; }
    function idGaya(c) {
      var fo = daftar(fonts, '<font>' + (c.b ? '<b/>' : '') + (c.i ? '<i/>' : '') + '<sz val="' + (c.fs || 10) + '"/>' + (c.warna ? '<color rgb="FF' + c.warna.replace('#', '') + '"/>' : '') + '<name val="Arial"/></font>'), fi = c.bg ? daftar(fills, '<fill><patternFill patternType="solid"><fgColor rgb="FF' + c.bg.replace('#', '') + '"/><bgColor indexed="64"/></patternFill></fill>') : 0, bo = c.garis === false ? 0 : 1, nf = FM[c.fmt] || 0;
      var k = [fo, fi, bo, nf, c.al || '', c.wrap === false ? 0 : 1].join('|'), i = gaya.indexOf(k); if (i >= 0) return i; gaya.push(k);
      xf.push('<xf numFmtId="' + nf + '" fontId="' + fo + '" fillId="' + fi + '" borderId="' + bo + '" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" wrapText="' + (c.wrap === false ? 0 : 1) + '"' + ({ c: ' horizontal="center"', r: ' horizontal="right"' }[c.al] || '') + '/></xf>'); return xf.length - 1;
    }
    var isi = sheets.map(function (s, si) {
      var gb = [], tutup = {}, rows = s.baris.map(function (r, ri) {
        var ci = 0, o = ''; (r || []).forEach(function (c0) {
          while (tutup[ri + '_' + ci] !== undefined) { o += '<c r="' + kolHuruf(ci) + (ri + 1) + '" s="' + tutup[ri + '_' + ci] + '"/>'; ci++; }
          if (c0 === null || c0 === undefined) { ci++; return; } var c = typeof c0 === 'object' ? c0 : { v: c0 }, g = idGaya(c), ref = kolHuruf(ci) + (ri + 1), cs = c.cs || 1, rs = c.rs || 1;
          if (cs > 1 || rs > 1) { gb.push(ref + ':' + kolHuruf(ci + cs - 1) + (ri + rs)); for (var a = 0; a < rs; a++) for (var b = 0; b < cs; b++) if (a || b) tutup[(ri + a) + '_' + (ci + b)] = g; }
          var v = c.v; o += c.f ? '<c r="' + ref + '" s="' + g + '"><f>' + x(c.f) + '</f><v>' + x(v) + '</v></c>' : typeof v === 'number' && isFinite(v) ? '<c r="' + ref + '" s="' + g + '"><v>' + v + '</v></c>' : '<c r="' + ref + '" s="' + g + '" t="inlineStr"><is><t xml:space="preserve">' + x(v) + '</t></is></c>'; ci++;
        }); while (tutup[ri + '_' + ci] !== undefined) { o += '<c r="' + kolHuruf(ci) + (ri + 1) + '" s="' + tutup[ri + '_' + ci] + '"/>'; ci++; }
        return '<row r="' + (ri + 1) + '"' + (s.tinggi && s.tinggi[ri] ? ' ht="' + s.tinggi[ri] + '" customHeight="1"' : '') + '>' + o + '</row>';
      }).join('');
      var bk = s.beku ? '<pane' + (s.beku.c ? ' xSplit="' + s.beku.c + '"' : '') + (s.beku.r ? ' ySplit="' + s.beku.r + '"' : '') + ' topLeftCell="' + kolHuruf(s.beku.c || 0) + ((s.beku.r || 0) + 1) + '" activePane="' + (s.beku.c && s.beku.r ? 'bottomRight' : s.beku.r ? 'bottomLeft' : 'topRight') + '" state="frozen"/>' : '';
      return XML + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"' + (si ? '' : ' tabSelected="1"') + '>' + bk + '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' + (s.lebar || [12]).map(function (l, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + l + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + rows + '</sheetData>' + (gb.length ? '<mergeCells count="' + gb.length + '">' + gb.map(function (q) { return '<mergeCell ref="' + q + '"/>'; }).join('') + '</mergeCells>' : '') + '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="' + (s.lanskap ? 'landscape' : 'portrait') + '" fitToWidth="1" fitToHeight="0"/></worksheet>';
    });
    function nm(s) { return x(String(s).replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31)); } var bd = ['left', 'right', 'top', 'bottom'].map(function (g) { return '<' + g + ' style="thin"><color rgb="FF9AA5B8"/></' + g + '>'; }).join('');
    return zip([{ n: '[Content_Types].xml', d: XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + isi.map(function (q, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' },
      { n: '_rels/.rels', d: XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { n: 'xl/workbook.xml', d: XML + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + nm(s.nama) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' },
      { n: 'xl/_rels/workbook.xml.rels', d: XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { n: 'xl/styles.xml', d: XML + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0"/></numFmts><fonts count="' + fonts.length + '">' + fonts.join('') + '</fonts><fills count="' + fills.length + '">' + fills.join('') + '</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>' + bd + '<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + xf.length + '">' + xf.join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' }
    ].concat(isi.map(function (d, i) { return { n: 'xl/worksheets/sheet' + (i + 1) + '.xml', d: d }; })));
  }

  return { utf8: utf8, dariB64: dariB64, zip: zip, QR: QR, png: png, docx: docx, templateBawaan: templateBawaan, pindaiTanda: pindaiTanda, isiTemplate: isiTemplate, pdf: pdf, bisaPdf: bisaPdf, xlsx: xlsx, sel: sel, barisTeks: barisTeks, teksKeBlok: teksKeBlok, kolHuruf: kolHuruf, tabelIdentitas: tabelIdentitas };
})();
