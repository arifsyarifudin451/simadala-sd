/* DIBUAT OTOMATIS oleh alat/bangun.js dari backend/*.gs — jangan disunting langsung. */
/**
 * Kaldik.gs — Logika murni Kalender Pendidikan & Analisis Kaldik (tanpa layanan Google).
 * Berkas ini juga disalin ke frontend/js/logika.js agar hitungan di layar sama persis dengan server.
 * Semua tanggal berupa teks 'YYYY-MM-DD'.
 */
var KALDIK = (function () {
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var HR = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  /* kol = kolom di format 21 kolom Dinas; pr = urutan prioritas (kecil menang) */
  var KAT = {
    NAS: { nama: 'Libur Nasional', kol: 6, pr: 1, libur: true },
    KHS: { nama: 'Libur Ramadan/Idulfitri', kol: 7, pr: 2, libur: true },
    SEM: { nama: 'Libur Semester', kol: 8, pr: 3, libur: true },
    AKH: { nama: 'Libur Akhir Tahun Pelajaran', kol: 9, pr: 3, libur: true },
    LKH: { nama: 'Libur Khusus Lainnya', kol: 10, pr: 4, libur: true },
    MPLS: { nama: 'MPLS', kol: 13, pr: 5 },
    ASM: { nama: 'Penilaian Formatif/Sumatif', kol: 14, pr: 6 },
    RPT: { nama: 'Pembagian Raport', kol: 15, pr: 7 },
    TKA: { nama: 'TKA', kol: 16, pr: 8 },
    LLN: { nama: 'Kegiatan Lain-lain', kol: 16, pr: 9 },
    AWL: { nama: 'Awal Masuk Sekolah', kol: 12, pr: 10 },
    INFO: { nama: 'Agenda (tetap efektif)', kol: 0, pr: 99 }
  };
  var KOLOM = { 3: 'Jumlah hari', 4: 'Sabtu', 5: 'Minggu', 6: 'Umum/Nasional', 7: 'Puasa/Idul Fitri', 8: 'Semester', 9: 'Akhir Tahun Pelajaran', 10: 'Khusus',
    11: 'Jumlah hari libur', 12: 'Awal Masuk Sekolah', 13: 'MPLS', 14: 'Formatif/Sumatif', 15: 'Pembagian Raport', 16: 'Lain-lain', 17: 'Jumlah HETB',
    18: 'Hari efektif sekolah', 19: 'Hari efektif belajar', 20: 'Minggu efektif sekolah', 21: 'Minggu efektif' };
  var KOL_ISI = [3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16];     // kolom yang boleh ditimpa; sisanya rumus

  /* ---------- tanggal ---------- */
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { var t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() + '-' + p2(t.getUTCMonth() + 1) + '-' + p2(t.getUTCDate()); }
  function pecah(s) { return { y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) }; }
  function utc(s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); }
  function hari(s) { return new Date(utc(s)).getUTCDay(); }
  function tambah(s, n) { var t = new Date(utc(s) + n * 864e5); return t.getUTCFullYear() + '-' + p2(t.getUTCMonth() + 1) + '-' + p2(t.getUTCDate()); }
  function selisihHari(a, b) { return Math.round((utc(b) - utc(a)) / 864e5); }
  function rentang(a, b) { var o = [], n = selisihHari(a, b); for (var i = 0; i <= n && i < 800; i++) o.push(tambah(a, i)); return o; }
  function jmlHari(bulan) { return new Date(Date.UTC(+bulan.slice(0, 4), +bulan.slice(5, 7), 0)).getUTCDate(); }
  function namaBulan(bulan, pendek) { return (pendek ? BLN : BULAN)[+bulan.slice(5, 7) - 1] + (pendek === 2 ? '' : ' ' + bulan.slice(0, 4)); }
  function senin(s) { var h = hari(s); return tambah(s, h === 0 ? -6 : 1 - h); }
  function fmt(s, gaya) {
    if (!s) return ''; var t = pecah(s);
    if (gaya === 'pendek') return t.d + ' ' + BLN[t.m - 1] + ' ' + t.y;
    if (gaya === 'mini') return t.d + ' ' + BLN[t.m - 1];
    if (gaya === 'hari') return HARI[hari(s)] + ', ' + t.d + ' ' + BULAN[t.m - 1] + ' ' + t.y;
    return t.d + ' ' + BULAN[t.m - 1] + ' ' + t.y;
  }
  function fmtRentang(a, b) {
    if (!a) return ''; if (!b || a === b) return fmt(a);
    var x = pecah(a), y = pecah(b);
    if (x.y === y.y && x.m === y.m) return x.d + ' - ' + fmt(b);
    if (x.y === y.y) return x.d + ' ' + BULAN[x.m - 1] + ' - ' + fmt(b);
    return fmt(a, 'pendek') + ' - ' + fmt(b, 'pendek');
  }
  function koma(n, d) { d = d == null ? 1 : d; return (Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d).replace('.', ','); }

  /* ---------- pengurai tanggal berkas Dinas ---------- */
  var POLA_BLN = [[/^jan/, 1], [/^(feb|peb)/, 2], [/^mar/, 3], [/^apr/, 4], [/^(mei|may)/, 5], [/^jun/, 6], [/^jul/, 7], [/^(ag|aug)/, 8], [/^sep/, 9], [/^(okt|oct)/, 10], [/^(nov|nop)/, 11], [/^(des|dec)/, 12]];
  function noBulan(w) { w = String(w).toLowerCase(); for (var i = 0; i < POLA_BLN.length; i++) if (POLA_BLN[i][0].test(w)) return POLA_BLN[i][1]; return 0; }
  function sahTgl(y, m, d) { return m >= 1 && m <= 12 && d >= 1 && d <= jmlHari(y + '-' + p2(m)); }
  /** Hasil: { mulai, selesai, pasti, bulan } atau null bila tidak terbaca. awalTA = 'YYYY-MM-DD' untuk menebak tahun yang tidak ditulis. */
  function uraiTanggal(teks, awalTA) {
    if (teks === null || teks === undefined || teks === '') return null;
    if (typeof teks === 'number' || /^\d{5}(\.\d+)?$/.test(String(teks).trim())) {       // nomor seri tanggal Excel
      var n = Math.floor(Number(teks)); if (n < 30000 || n > 80000) return null;
      var s0 = tambah('1899-12-30', n); return { mulai: s0, selesai: s0, pasti: true, bulan: s0.slice(0, 7) };
    }
    var t = String(teks).replace(/\u00a0/g, ' ').replace(/[–—−]/g, '-').replace(/\b(s\.?\s?\/?\s?d\.?|sampai( dengan)?|hingga|s\/d)\b/gi, '-')
      .replace(/\b(senin|selasa|rabu|kamis|jum'?at|sabtu|minggu|ahad)\b\s*,?/gi, ' ').replace(/\s+/g, ' ').trim();
    var m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); if (m && sahTgl(+m[1], +m[2], +m[3])) { var s1 = iso(+m[1], +m[2], +m[3]); return { mulai: s1, selesai: s1, pasti: true, bulan: s1.slice(0, 7) }; }
    t = t.replace(/(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/g, function (a, d, b, y) { return +b <= 12 && +b >= 1 ? d + ' ' + BULAN[+b - 1] + ' ' + y : a; });
    var mulaiTA = awalTA ? pecah(awalTA) : null;
    function tebakTahun(bl) { return mulaiTA ? (bl >= mulaiTA.m ? mulaiTA.y : mulaiTA.y + 1) : 0; }
    var kep = t.split(/\s*-\s*/).filter(Boolean), bag = [];
    // potongan dari kanan: bulan & tahun yang tidak ditulis di kiri mengikuti potongan kanan
    var blKanan = 0, thKanan = 0;
    for (var i = kep.length - 1; i >= 0; i--) {
      var w = kep[i].match(/[A-Za-z]+/g) || [], bl = 0, j;
      for (j = 0; j < w.length; j++) { bl = noBulan(w[j]); if (bl) break; }
      var th = (kep[i].match(/\b(20\d{2})\b/) || [])[1]; th = th ? +th : 0;
      var angka = (kep[i].replace(/\b20\d{2}\b/g, ' ').match(/\b\d{1,2}\b/g) || []).map(Number);
      if (!bl) bl = blKanan;
      if (!th) th = thKanan ? (bl && blKanan && bl > blKanan ? thKanan - 1 : thKanan) : (bl ? tebakTahun(bl) : 0);
      if (bl) blKanan = bl; if (th) thKanan = th;
      bag.unshift({ d: angka, m: bl, y: th });
    }
    if (!bag.length || !bag[0].m || !bag[0].y) return null;
    var semua = [];
    bag.forEach(function (b) { b.d.forEach(function (d) { if (b.m && b.y && sahTgl(b.y, b.m, d)) semua.push(iso(b.y, b.m, d)); }); });
    if (!semua.length) return { mulai: '', selesai: '', pasti: false, bulan: bag[0].y + '-' + p2(bag[0].m) };
    semua.sort(); return { mulai: semua[0], selesai: semua[semua.length - 1], pasti: true, bulan: semua[0].slice(0, 7) };
  }
  /** Tebak kategori dari uraian kegiatan. Operator tetap meninjau. */
  function tebakKategori(uraian, mulai) {
    var u = String(uraian || '').toLowerCase(), b = mulai ? +mulai.slice(5, 7) : 0;
    if (/\btka\b|kemampuan akademik/.test(u)) return 'TKA';
    if (/mpls|pengenalan lingkungan/.test(u)) return 'MPLS';
    if (/hari pertama|awal (masuk|tahun (ajaran|pelajaran))/.test(u) && !/libur/.test(u)) return 'AWL';
    if (/(rapor|raport)/.test(u)) return 'RPT';
    if (/libur/.test(u) && /(ramadh?an|puasa|idul ?fitri|lebaran)/.test(u)) return 'KHS';
    if (/awal ramadh?an/.test(u)) return 'KHS';
    if (/libur/.test(u) && /(akhir tahun|kenaikan kelas)/.test(u)) return 'AKH';
    if (/libur/.test(u) && /semester/.test(u)) return b === 6 || b === 7 || /genap|semester (2|ii)\b/.test(u) ? 'AKH' : 'SEM';
    if (/(sumatif|formatif|asesmen|penilaian|ulangan|\bpts\b|\bpas\b|\bsts\b|\bsas\b|ujian)/.test(u)) return 'ASM';
    if (/(sumpah pemuda|pahlawan|pendidikan nasional|hari guru|kartini|hut kab|hari jadi|spmb|ppdb|kesaktian)/.test(u)) return 'INFO';
    if (/(tahun baru|maulid|isra|imlek|nyepi|jumat agung|wafat|paskah|kebangkitan (yesus|isa)|buruh|kenaikan (isa|yesus)|idul ?(adha|fitri)|waisak|lahir pancasila|kemerdekaan|proklamasi|natal|kelahiran (yesus|isa)|muharr?am|hijri)/.test(u)) return 'NAS';
    if (/libur/.test(u)) return 'LKH';
    return 'INFO';
  }

  /* ---------- peta hari ---------- */
  function bulanTA(ta) { var a = pecah(ta.tglMulai), o = []; for (var i = 0; i < 12; i++) o.push(iso(a.y, a.m + i, 1).slice(0, 7)); return o; }
  function untukKelas(k, kelas) { var s = String(k.kelasTerdampak || '').trim(); if (!s) return true; if (!kelas) return false; return s.split(/[,\s]+/).indexOf(String(kelas)) >= 0; }
  /** Peta { tanggal: { kat, keg[], awal, rapor } } untuk 13 bulan. kat '' = hari efektif belajar. */
  function petaHari(ta, kegiatan, kelas) {
    var bl = bulanTA(ta), awal = bl[0] + '-01', akhirBl = iso(+bl[11].slice(0, 4), +bl[11].slice(5, 7) + 1, 1).slice(0, 7), akhir = akhirBl + '-' + p2(jmlHari(akhirBl)), P = {};
    rentang(awal, akhir).forEach(function (s) {
      var h = hari(s); P[s] = { kat: h === 6 ? 'SAB' : h === 0 ? 'MIN' : '', pr: h === 6 || h === 0 ? 0 : 98, keg: [] };
      if (P[s].kat === '' && s < ta.tglMulai) { P[s].kat = 'SEM'; P[s].pr = 3; }           // sebelum hari pertama = masih libur
    });
    (kegiatan || []).forEach(function (k) {
      if (!k.tglMulai || !untukKelas(k, kelas)) return; var info = KAT[k.kategori] || KAT.INFO;
      rentang(k.tglMulai, k.tglSelesai || k.tglMulai).forEach(function (s) {
        var x = P[s]; if (!x) return; x.keg.push(k);
        if (k.kategori === 'AWL') x.awal = true; if (k.kategori === 'RPT') x.rapor = true; if (k.kategori === 'NAS') x.nas = true;
        if (k.kategori !== 'INFO' && info.pr < x.pr) { x.kat = k.kategori; x.pr = info.pr; }
      });
    });
    return P;
  }
  function efektif(P, s) { return !!P[s] && P[s].kat === ''; }

  /* ---------- analisis 21 kolom ---------- */
  function turunan(c) {
    c[11] = c[4] + c[5] + c[6] + c[7] + c[8] + c[9] + c[10];
    c[17] = c[12] + c[13] + c[14] + c[15] + c[16];
    c[18] = c[3] - c[11]; c[19] = c[18] - c[17]; c[20] = c[18] / 5; c[21] = c[19] / 5; return c;
  }
  function kosong() { var c = {}; for (var i = 3; i <= 21; i++) c[i] = 0; return c; }
  function jumlahkan(daftar) { var c = kosong(); daftar.forEach(function (r) { KOL_ISI.forEach(function (k) { c[k] += Number(r.c[k]) || 0; }); }); return turunan(c); }
  function rekap(baris) {
    var s1 = jumlahkan(baris.slice(0, 6)), s2 = jumlahkan(baris.slice(6, 12)), t = jumlahkan(baris);
    return { baris: baris, s1: s1, s2: s2, total: t };
  }
  /** Analisis dihitung dari tanggal. timpa: { 'YYYY-MM': { kolom: { v, alasan } } } */
  function analisis(ta, kegiatan, timpa, kelas, peta) {
    var P = peta || petaHari(ta, kegiatan, kelas);
    var baris = bulanTA(ta).map(function (b, i) {
      var c = kosong(), n = jmlHari(b), ditimpa = {}; c[3] = n;
      for (var d = 1; d <= n; d++) { var x = P[b + '-' + p2(d)]; if (x.kat === 'SAB') c[4]++; else if (x.kat === 'MIN') c[5]++; else if (x.kat) c[KAT[x.kat].kol]++; }
      (kegiatan || []).forEach(function (k) {                          // kegiatan tanpa tanggal pasti tetap memotong jumlah hari bulan itu
        if (k.tglMulai || !k.bulan || k.bulan !== b || !untukKelas(k, kelas)) return; var f = KAT[k.kategori]; if (f && f.kol) c[f.kol] += Number(k.jumlahHari) || 0;
      });
      var tm = timpa && timpa[b]; if (tm) Object.keys(tm).forEach(function (k) { if (KOL_ISI.indexOf(+k) >= 0) { ditimpa[k] = { asli: c[k], v: Number(tm[k].v) || 0, alasan: tm[k].alasan || '' }; c[k] = Number(tm[k].v) || 0; } });
      return { no: i + 1, bulan: b, c: turunan(c), ditimpa: ditimpa };
    });
    return rekap(baris);
  }
  /** Analisis dari angka berkas Dinas. dinas: { 'YYYY-MM': { 3:..,4:.. } } */
  function analisisDinas(ta, dinas) {
    if (!dinas || !Object.keys(dinas).length) return null;
    return rekap(bulanTA(ta).map(function (b, i) { var c = kosong(), s = dinas[b] || {}; KOL_ISI.forEach(function (k) { c[k] = Number(s[k]) || 0; }); if (!c[3]) c[3] = jmlHari(b); return { no: i + 1, bulan: b, c: turunan(c), ditimpa: {}, ada: !!dinas[b] }; }));
  }
  function selisih(ta, dinas, hitung, kegiatan) {
    var o = []; if (!dinas || !hitung) return o;
    dinas.baris.forEach(function (d, i) {
      var h = hitung.baris[i], b = d.bulan;
      KOL_ISI.forEach(function (k) {
        if (d.c[k] === h.c[k]) return; var ket = '', dd;
        if (k === 4 || k === 5) { dd = rentang(b + '-01', b + '-' + p2(jmlHari(b))).filter(function (s) { return hari(s) === (k === 4 ? 6 : 0); }).map(function (s) { return +s.slice(8); }); ket = 'Di kalender ada ' + dd.length + ' hari ' + KOLOM[k] + ' (' + dd.join(', ') + ').'; }
        else {
          var nm = (kegiatan || []).filter(function (g) { return KAT[g.kategori] && KAT[g.kategori].kol === k && (g.tglMulai ? g.tglMulai.slice(0, 7) <= b && (g.tglSelesai || g.tglMulai).slice(0, 7) >= b : g.bulan === b); });
          ket = k === 12 && d.c[k] > h.c[k] ? 'Hari pertama masuk sudah termasuk dalam MPLS, jadi dihitung satu kali.' : nm.length ? nm.map(function (g) { return g.uraian + (g.tglMulai ? ' (' + fmtRentang(g.tglMulai, g.tglSelesai) + (hari(g.tglMulai) === 0 && g.tglMulai === (g.tglSelesai || g.tglMulai) ? ', jatuh hari Minggu' : '') + ')' : ' (belum bertanggal)'); }).join('; ') : 'Tidak ada kegiatan kategori ini di rincian.';
        }
        o.push({ bulan: b, kolom: k, dinas: d.c[k], hitung: h.c[k], hebDinas: d.c[19], hebHitung: h.c[19], ket: ket });
      });
    });
    return o;
  }

  /* ---------- minggu belajar (Senin–Jumat) ---------- */
  /** Minggu milik semester; bulan minggu = bulan hari Rabu-nya (mayoritas hari Senin–Jumat). */
  function mingguSemester(ta, P, sem) {
    var bl = bulanTA(ta).slice(sem === 2 ? 6 : 0, sem === 2 ? 12 : 6), o = [], ke = {}, s = senin(bl[0] + '-01'), stop = bl[5] + '-31';
    for (; s <= stop; s = tambah(s, 7)) {
      var b = tambah(s, 2).slice(0, 7); if (bl.indexOf(b) < 0) continue; ke[b] = (ke[b] || 0) + 1;
      var hr = [0, 1, 2, 3, 4].map(function (i) { return tambah(s, i); }), n = hr.filter(function (x) { return efektif(P, x); }).length, sebab = {};
      hr.forEach(function (x) { var y = P[x]; if (y && y.kat && KAT[y.kat]) sebab[KAT[y.kat].nama] = 1; });
      o.push({ key: s, bulan: b, ke: ke[b], hari: hr, heb: n, ket: Object.keys(sebab).join(', ') });
    }
    return o;
  }
  function semesterDari(ta, tgl) { return bulanTA(ta).indexOf(tgl.slice(0, 7)) >= 6 || tgl > bulanTA(ta)[11] + '-31' ? 2 : 1; }

  /* ---------- SKB 3 Menteri 2027 (libur nasional & cuti bersama; No. 1205, 3, dan 2 Tahun 2026) ---------- */
  var SKB = [
    ['2027-01-01', 'Tahun Baru 2027 Masehi'], ['2027-01-05', 'Isra Mikraj Nabi Muhammad SAW'], ['2027-02-06', 'Tahun Baru Imlek 2578 Kongzili'], ['2027-03-08', 'Hari Suci Nyepi'],
    ['2027-03-10', 'Hari Raya Idulfitri 1448 H'], ['2027-03-11', 'Hari Raya Idulfitri 1448 H'], ['2027-03-26', 'Wafat Yesus Kristus (Jumat Agung)'], ['2027-03-28', 'Kebangkitan Yesus Kristus (Paskah)'],
    ['2027-05-01', 'Hari Buruh Internasional'], ['2027-05-06', 'Kenaikan Yesus Kristus'], ['2027-05-17', 'Hari Raya Iduladha 1448 H'], ['2027-05-20', 'Hari Raya Waisak 2571 BE'],
    ['2027-06-01', 'Hari Lahir Pancasila'], ['2027-06-06', 'Tahun Baru Islam 1449 H'],
    ['2027-02-05', 'Cuti bersama Imlek', 1], ['2027-03-09', 'Cuti bersama Idulfitri', 1], ['2027-03-12', 'Cuti bersama Idulfitri', 1], ['2027-03-15', 'Cuti bersama Idulfitri', 1],
    ['2027-03-25', 'Cuti bersama Wafat Yesus Kristus', 1], ['2027-05-18', 'Cuti bersama Iduladha', 1], ['2027-05-19', 'Cuti bersama Waisak', 1]
  ];
  /** Tanggal SKB pada hari kerja yang belum tercatat libur di Kaldik. */
  function cekSKB(ta, P) {
    return SKB.filter(function (x) { var y = P[x[0]]; return y && y.kat !== 'SAB' && y.kat !== 'MIN' && !(KAT[y.kat] && KAT[y.kat].libur); })
      .map(function (x) { return { tgl: x[0], uraian: x[1], cuti: !!x[2] }; });
  }

  return { BULAN: BULAN, BLN: BLN, HARI: HARI, HR: HR, KAT: KAT, KOLOM: KOLOM, KOL_ISI: KOL_ISI, iso: iso, pecah: pecah, hari: hari, tambah: tambah, selisihHari: selisihHari, rentang: rentang, jmlHari: jmlHari,
    namaBulan: namaBulan, senin: senin, fmt: fmt, fmtRentang: fmtRentang, koma: koma, uraiTanggal: uraiTanggal, tebakKategori: tebakKategori, bulanTA: bulanTA, petaHari: petaHari, efektif: efektif,
    analisis: analisis, analisisDinas: analisisDinas, selisih: selisih, turunan: turunan, mingguSemester: mingguSemester, semesterDari: semesterDari, cekSKB: cekSKB, untukKelas: untukKelas };
})();

/**
 * Kurikulum.gs — Logika murni Prota, Prosem, jadwal Jurnal, kelengkapan perangkat, dan hak akses.
 * Disalin juga ke frontend/js/logika.js. Bergantung pada KALDIK.
 */
var KUR = (function () {
  var PERAN = { ADMIN: 'Admin/Operator', GURU_KELAS: 'Guru Kelas', GURU_MAPEL: 'Guru Mapel', KEPSEK: 'Kepala Sekolah', PENGAWAS: 'Pengawas' };
  var STATUS = { DRAF: 'Draf', DIAJUKAN: 'Diajukan', DISETUJUI: 'Disetujui', DIKEMBALIKAN: 'Dikembalikan' };
  /* satuan: F = per fase–mapel, K = per kelas–mapel, S = per kelas–semester–mapel, T = per TP (dihitung per kelas–semester–mapel) */
  var JENIS = {
    CP: { nama: 'Capaian Pembelajaran', pendek: 'CP', satuan: 'F' }, TP: { nama: 'Tujuan Pembelajaran', pendek: 'TP', satuan: 'S' },
    ATP: { nama: 'Alur Tujuan Pembelajaran', pendek: 'ATP', satuan: 'F' }, KKTP: { nama: 'Kriteria Ketercapaian Tujuan Pembelajaran', pendek: 'KKTP', satuan: 'S' },
    PROTA: { nama: 'Program Tahunan', pendek: 'Prota', satuan: 'K' }, PROSEM: { nama: 'Program Semester', pendek: 'Prosem', satuan: 'S' },
    JURNAL: { nama: 'Jurnal Mengajar', pendek: 'Jurnal', satuan: 'S' }, BAHAN: { nama: 'Bahan Ajar', pendek: 'Bahan Ajar', satuan: 'T' },
    MODUL: { nama: 'Modul Ajar', pendek: 'Modul Ajar', satuan: 'T' }
  };
  var URUT_JENIS = ['CP', 'TP', 'ATP', 'KKTP', 'PROTA', 'PROSEM', 'JURNAL', 'BAHAN', 'MODUL'];
  var FASE = { A: [1, 2], B: [3, 4], C: [5, 6] };
  var DIMENSI = ['Keimanan dan Ketakwaan terhadap Tuhan YME', 'Kewargaan', 'Penalaran Kritis', 'Kreativitas', 'Kolaborasi', 'Kemandirian', 'Kesehatan', 'Komunikasi'];
  var PRINSIP = ['Berkesadaran', 'Bermakna', 'Menggembirakan'];
  function faseDari(kelas) { return +kelas <= 2 ? 'A' : +kelas <= 4 ? 'B' : 'C'; }

  /* ---------- identitas dokumen ---------- */
  function idDok(idTA, jenis, kelas, sem, kode) {
    var s = JENIS[jenis].satuan;
    return [idTA, jenis, s === 'F' ? faseDari(kelas) : kelas, s === 'S' || s === 'T' ? sem : 0, kode].join('|');
  }

  /* ---------- hak akses ---------- */
  function ampu(me, kelas, kode) { return (me.tugas || []).some(function (t) { return String(t.kelas) === String(kelas) && t.kode === kode; }); }
  function ampuFase(me, fase, kode) { return (me.tugas || []).some(function (t) { return faseDari(t.kelas) === fase && t.kode === kode; }); }
  function guru(me) { return me.peran === 'GURU_KELAS' || me.peran === 'GURU_MAPEL'; }
  function bolehLihat(me, kelas, kode) { return !guru(me) || ampuFase(me, faseDari(kelas), kode); }
  /** Menyusun dokumen. TP/ATP/KKTP boleh dikelola Admin; Prota dst. hanya guru pengampu. ATP disunting bersama satu fase. */
  function bolehSusun(me, jenis, kelas, kode) {
    if (jenis === 'CP') return me.peran === 'ADMIN';
    if (me.peran === 'ADMIN') return jenis === 'TP' || jenis === 'ATP' || jenis === 'KKTP';
    if (!guru(me)) return false;
    return jenis === 'ATP' ? ampuFase(me, faseDari(kelas), kode) : ampu(me, kelas, kode);
  }

  /* ---------- TP ---------- */
  function urutTP(a, b) { return a.kelas - b.kelas || a.semester - b.semester || a.urutan - b.urutan || (a.id < b.id ? -1 : 1); }
  /** Beri nomor tampil "5.2" (kelas.urutan sepanjang tahun). */
  function nomoriTP(tp) { var n = {}; return tp.slice().sort(urutTP).map(function (t) { n[t.kelas] = (n[t.kelas] || 0) + 1; t.no = t.kelas + '.' + n[t.kelas]; return t; }); }
  function judulTP(t) { return String(t.materi || t.kompetensi || '').split(/[\n;]/)[0]; }

  /* ---------- Kaldik per kelas (dengan memo) ---------- */
  function siapkan(D) {
    if (D._k) return D._k; var memo = {};
    D._k = function (kelas) {
      var k = String(kelas || ''); if (memo[k]) return memo[k];
      var P = KALDIK.petaHari(D.ta, D.kegiatan, kelas), h = KALDIK.analisis(D.ta, D.kegiatan, D.timpa, kelas, P), d = KALDIK.analisisDinas(D.ta, D.dinas);
      var acuan = D.ta.acuan === 'hitung' || !d ? 'hitung' : 'dinas', A = acuan === 'dinas' ? d : h;
      memo[k] = { peta: P, hitung: h, dinas: d, acuan: acuan, analisis: A, minggu: { 1: KALDIK.mingguSemester(D.ta, P, 1), 2: KALDIK.mingguSemester(D.ta, P, 2) } };
      return memo[k];
    };
    return D._k;
  }
  function mingguUtuh(heb) { return Math.floor(heb / 5 + 1e-9); }
  function jpEfektif(heb, jp) { return mingguUtuh(heb) * jp; }

  /**
   * Bagi JP satu semester ke beberapa TP menurut bobot. Totalnya selalu = utuh × jp (JP efektif).
   * Dibagi per minggu penuh agar Prosem rapi; bila TP lebih banyak daripada minggu, dibagi per JP.
   */
  function bagiJP(bobot, utuh, jp) {
    var n = bobot.length, total = utuh * jp; if (!n || !total) return bobot.map(function () { return 0; });
    var sat = utuh >= n ? jp : 1, unit = total / sat, jml = bobot.reduce(function (a, b) { return a + (Number(b) || 0); }, 0) || 1, ideal = bobot.map(function (b) { return unit * (Number(b) || 0) / jml; });
    var o = ideal.map(function (x) { return Math.max(1, Math.floor(x + 1e-9)); }), sisa = unit - o.reduce(function (a, b) { return a + b; }, 0);
    while (sisa !== 0) { var p = -1; o.forEach(function (x, i) { if (sisa < 0 && x <= (unit < n ? 0 : 1)) return; if (p < 0 || (sisa > 0 ? ideal[i] - x > ideal[p] - o[p] + 1e-9 : ideal[i] - x < ideal[p] - o[p] - 1e-9)) p = i; }); if (p < 0) break; o[p] += sisa > 0 ? 1 : -1; sisa += sisa > 0 ? -1 : 1; }
    return o.map(function (x) { return x * sat; });
  }

  /* ---------- Prosem: sebaran otomatis ---------- */
  /**
   * o: { minggu[], tp[{id,jp}], jp (per minggu), jadwal {hari:JP}, target, peta }
   * Kapasitas tiap minggu = JP terjadwal pada hari efektif. Bila totalnya kurang dari target,
   * kekurangannya ditambahkan pada minggu efektif yang terpotong libur (JP pengganti).
   */
  function sebar(o) {
    var adaJadwal = o.jadwal && Object.keys(o.jadwal).length > 0, butuh = o.tp.reduce(function (a, t) { return a + (Number(t.jp) || 0); }, 0);
    var kap = o.minggu.map(function (w) {
      if (!w.heb) return 0; if (!adaJadwal) return Math.min(o.jp, Math.round(o.jp * w.heb / 5));
      return w.hari.reduce(function (a, s) { return a + (KALDIK.efektif(o.peta, s) ? Number(o.jadwal[KALDIK.hari(s)]) || 0 : 0); }, 0);
    });
    var perlu = Math.max(butuh, o.target), jml = kap.reduce(function (a, b) { return a + b; }, 0), ganti = {};
    for (var i = 0; i < kap.length && jml < perlu; i++) if (o.minggu[i].heb && kap[i] < o.jp) { var x = Math.min(o.jp - kap[i], perlu - jml); kap[i] += x; jml += x; ganti[o.minggu[i].key] = x; }
    var sel = {}, w = 0, sisaW = kap[0] || 0, tidakMuat = 0;
    o.tp.forEach(function (t) {
      var n = Number(t.jp) || 0; sel[t.id] = {};
      while (n > 0) {
        while (w < kap.length && sisaW <= 0) { w++; sisaW = kap[w] || 0; }
        if (w >= kap.length) { tidakMuat += n; break; }
        var y = Math.min(n, sisaW), k = o.minggu[w].key; sel[t.id][k] = (sel[t.id][k] || 0) + y; n -= y; sisaW -= y;
      }
    });
    var kapM = {}; o.minggu.forEach(function (m, i) { kapM[m.key] = kap[i]; });
    return { sel: sel, kap: kapM, ganti: ganti, tidakMuat: tidakMuat };
  }

  /** Jadwal pertemuan (tanggal → TP) dari Prosem dan Jadwal Pelajaran. */
  function pertemuan(o) {
    var out = [], terakhir = null, n = 0;
    o.minggu.forEach(function (w) {
      var antre = []; o.tp.forEach(function (t) { var j = o.sel[t.id] && o.sel[t.id][w.key]; if (j) antre.push({ id: t.id, jp: j }); });
      var tm = w.hari.filter(function (s) { return KALDIK.efektif(o.peta, s) && o.jadwal[KALDIK.hari(s)]; }).map(function (s) { return { tgl: s, jp: Number(o.jadwal[KALDIK.hari(s)]) }; });
      tm.forEach(function (p, i) {
        var sisa = i === tm.length - 1 ? 1e9 : p.jp, isi = {};
        while (sisa > 0 && antre.length) { var y = Math.min(sisa, antre[0].jp); isi[antre[0].id] = (isi[antre[0].id] || 0) + y; antre[0].jp -= y; sisa -= y; if (antre[0].jp <= 0) antre.shift(); }
        var ids = Object.keys(isi).sort(function (a, b) { return isi[b] - isi[a]; });
        if (ids.length) terakhir = ids[0];
        if (terakhir) out.push({ tgl: p.tgl, jp: p.jp, idTP: ids[0] || terakhir, ids: ids.length ? ids : [terakhir], cadangan: !ids.length, ke: ++n });
      });
    });
    return out;
  }

  /** Hitung seluruh turunan satu kelas–mapel. P: { tp[], prosem{1,2} } ; tp memuat TP satu fase. */
  function paket(D, P, kelas, kode) {
    kelas = +kelas; var K = siapkan(D)(kelas), mp = (D.mapel || []).filter(function (m) { return m.kode === kode && +m.kelas === kelas; })[0] || { jp: 0, kode: kode, nama: kode, kelas: kelas };
    var jadwal = {}; (D.jadwal || []).forEach(function (j) { if (+j.kelas === kelas && j.kode === kode && +j.jumlahJP > 0) jadwal[+j.hari] = (jadwal[+j.hari] || 0) + Number(j.jumlahJP); });
    var tp = nomoriTP((P.tp || []).filter(function (t) { return +t.kelas === kelas && t.kode === kode; })), jp = Number(mp.jp) || 0;
    var H = { kelas: kelas, kode: kode, mapel: mp, jp: jp, jadwal: jadwal, adaJadwal: Object.keys(jadwal).length > 0, tp: tp, sem: {}, K: K };
    [1, 2].forEach(function (s) {
      var heb = K.analisis['s' + s][19], target = jpEfektif(heb, jp), t = tp.filter(function (x) { return +x.semester === s; });
      var total = t.reduce(function (a, x) { return a + (Number(x.jp) || 0); }, 0), ot = sebar({ minggu: K.minggu[s], tp: t, jp: jp, jadwal: jadwal, target: target, peta: K.peta });
      var man = P.prosem && P.prosem[s], sel = ot.sel, manual = false, salah = [];
      if (man && man.sel) {
        manual = true; sel = {}; t.forEach(function (x) { sel[x.id] = man.sel[x.id] || {}; });
        K.minggu[s].forEach(function (w) { if (!w.heb) t.forEach(function (x) { if (sel[x.id][w.key]) salah.push(w.key); }); });
      }
      var perMinggu = {}, perTP = {}; t.forEach(function (x) { perTP[x.id] = 0; Object.keys(sel[x.id] || {}).forEach(function (k) { var v = Number(sel[x.id][k]) || 0; perMinggu[k] = (perMinggu[k] || 0) + v; perTP[x.id] += v; }); });
      H.sem[s] = { heb: heb, me: heb / 5, utuh: mingguUtuh(heb), target: target, tp: t, total: total, sisa: target - total, minggu: K.minggu[s], sel: sel, kap: ot.kap, ganti: ot.ganti, tidakMuat: ot.tidakMuat, manual: manual, salah: salah,
        perMinggu: perMinggu, perTP: perTP, cocok: t.length > 0 && t.every(function (x) { return perTP[x.id] === Number(x.jp); }),
        pertemuan: H.adaJadwal && t.length ? pertemuan({ minggu: K.minggu[s], tp: t, sel: sel, jadwal: jadwal, peta: K.peta }) : [] };
    });
    return H;
  }

  /* ---------- sidik kaldik: mendeteksi dokumen yang perlu diperbarui ---------- */
  function sidik(jenis, H, sem, idTP) {
    var o = {};
    if (jenis === 'PROTA') { o.s1 = H.sem[1].target; o.s2 = H.sem[2].target; return o; }
    if (jenis !== 'PROSEM' && jenis !== 'JURNAL' && jenis !== 'MODUL') return null;
    H.sem[sem].minggu.forEach(function (w) { if (jenis === 'MODUL' && !(H.sem[sem].sel[idTP] && H.sem[sem].sel[idTP][w.key])) return; o[w.key] = w.heb; });
    return o;
  }
  /** Daftar bagian yang berubah: [{ label, lama, baru }] */
  function bandingSidik(lama, H, sem, jenis) {
    if (!lama) return []; var o = [];
    if (jenis === 'PROTA') { [1, 2].forEach(function (s) { if (lama['s' + s] !== H.sem[s].target) o.push({ label: 'JP efektif semester ' + s, lama: lama['s' + s], baru: H.sem[s].target }); }); return o; }
    var kini = {}; H.sem[sem].minggu.forEach(function (w) { kini[w.key] = w; });
    Object.keys(lama).forEach(function (k) { var w = kini[k], n = w ? w.heb : 0; if (n !== lama[k]) o.push({ key: k, label: w ? 'Minggu ke-' + w.ke + ' ' + KALDIK.namaBulan(w.bulan) : 'Pekan ' + KALDIK.fmt(k, 'pendek'), lama: lama[k] + ' hari efektif', baru: n + ' hari efektif' }); });
    return o;
  }

  /* ---------- kelengkapan ---------- */
  function kktpLengkap(k) {
    if (!k || !k.kriteria) return false; var r = k.kriteria;
    if (k.jenis === 'rubrik') return (r.baris || []).length > 0 && r.baris.every(function (b) { return b.aspek && (b.sel || []).length === 4 && b.sel.every(function (x) { return String(x || '').trim(); }); });
    if (k.jenis === 'interval') return (r.baris || []).length > 0 && r.baris.every(function (b) { return b.rentang && b.ket; });
    return (r.baris || []).length > 0 && r.baris.every(function (b) { return String(b.kriteria || '').trim(); });
  }
  /** Komponen wajib Modul Ajar. Hasil: [{ langkah, nama, ok, kurang[] }] */
  function cekModul(m) {
    m = m || {}; function ada(v) { return String(v || '').trim().length > 2; }
    var b = m.belajar || {}, a = m.asesmen || {}, l = m.lampiran || {};
    function bagian(n, nama, d) { var k = d.filter(function (x) { return !x[1]; }).map(function (x) { return x[0]; }); return { langkah: n, nama: nama, ok: !k.length, kurang: k }; }
    function tahap(k, nama) { var t = b[k] || {}; return [[nama + ': kegiatan', ada(t.kegiatan)], [nama + ': durasi', Number(t.menit) > 0], [nama + ': prinsip pembelajaran', (t.prinsip || []).length > 0]]; }
    return [
      bagian(1, 'Identifikasi modul & profil', [['Kesiapan dan karakteristik murid', ada(m.murid)], ['Karakteristik materi', ada(m.karakterMateri)], ['Dimensi Profil Lulusan', (m.dimensi || []).length > 0]]),
      bagian(2, 'Desain pembelajaran & TP', [['Lintas disiplin ilmu', ada(m.lintas)], ['Praktik pedagogis', ada(m.pedagogis)], ['Kemitraan pembelajaran', ada(m.kemitraan)], ['Lingkungan pembelajaran', ada(m.lingkungan)], ['Pemanfaatan digital', ada(m.digital)]]),
      bagian(3, 'Pengalaman belajar', tahap('memahami', 'Memahami').concat(tahap('mengaplikasi', 'Mengaplikasi'), tahap('merefleksi', 'Merefleksi'))),
      bagian(4, 'Asesmen & lampiran', [['Asesmen awal', ada(a.awal)], ['Asesmen proses', ada(a.proses)], ['Asesmen akhir', ada(a.akhir)], ['LKPD', ada(l.lkpd)], ['Glosarium', ada(l.glosarium)], ['Daftar pustaka', ada(l.pustaka)]])
    ];
  }
  function modulLengkap(m) { return cekModul(m).every(function (x) { return x.ok; }); }
  function cekBahan(b) { b = b || {}; var k = []; if (!(String(b.ringkasan || '').trim().length > 20)) k.push('Ringkasan materi'); if (!(String(b.lkpdLangkah || '').trim().length > 5)) k.push('Langkah kegiatan LKPD'); if (!(String(b.lkpdTujuan || '').trim().length > 2)) k.push('Tujuan LKPD'); return k; }

  /**
   * Kelengkapan 9 perangkat untuk satu kelas–mapel.
   * E: { cp[] (fase), tp[] (fase), kktp{idTP}, bahan{idTP:true}, modul{idTP:true}, jurnal{tgl:true} } ; H = hasil paket()
   * Hasil: { CP:{0:bool}, TP:{1,2}, ... } — nilai true/false; satuan fase disimpan di kunci 0.
   */
  function kelengkapan(E, H, hariIni) {
    var k = H.kelas, kode = H.kode, o = {}, cp = (E.cp || []), tpF = (E.tp || []).filter(function (t) { return t.kode === kode; }), kelasF = FASE[faseDari(k)];
    o.CP = { 0: cp.length > 0 && cp.every(function (c) { return String(c.teksCP || '').trim() && String(c.nomorKeputusan || '').trim(); }) };
    o.ATP = { 0: tpF.length > 0 && tpF.every(function (t) { return Number(t.jp) > 0; }) && kelasF.every(function (kl) { return !(E.kelasAda && !E.kelasAda[kl]) ? [1, 2].every(function (s) { return tpF.some(function (t) { return +t.kelas === kl && +t.semester === s; }); }) : true; }) };
    o.PROTA = { 0: [1, 2].every(function (s) { return H.sem[s].total > 0 && H.sem[s].sisa === 0; }) };
    ['TP', 'KKTP', 'PROSEM', 'JURNAL', 'BAHAN', 'MODUL'].forEach(function (j) { o[j] = {}; });
    [1, 2].forEach(function (s) {
      var S = H.sem[s], t = S.tp, ada = t.length > 0;
      o.TP[s] = ada && t.every(function (x) { return x.idCP && String(x.kompetensi || '').trim() && String(x.materi || '').trim(); });
      o.KKTP[s] = ada && t.every(function (x) { return kktpLengkap(E.kktp && E.kktp[x.id]); });
      o.PROSEM[s] = ada && S.cocok && !S.salah.length && !S.tidakMuat;
      var lewat = S.pertemuan.filter(function (p) { return p.tgl <= hariIni; });
      o.JURNAL[s] = lewat.length > 0 && lewat.every(function (p) { return E.jurnal && E.jurnal[p.tgl]; });
      o.BAHAN[s] = ada && t.every(function (x) { return E.bahan && E.bahan[x.id]; });
      o.MODUL[s] = ada && t.every(function (x) { return E.modul && E.modul[x.id]; });
    });
    return o;
  }
  /** Persentase dari hasil kelengkapan; sem 0 = setahun. */
  function persen(L, sem) {
    var n = 0, ok = 0; URUT_JENIS.forEach(function (j) { var x = L[j]; Object.keys(x).forEach(function (s) { if (+s !== 0 && sem && +s !== +sem) return; n++; if (x[s]) ok++; }); });
    return { ok: ok, n: n, p: n ? Math.round(ok / n * 100) : 0 };
  }

  return { PERAN: PERAN, STATUS: STATUS, JENIS: JENIS, URUT_JENIS: URUT_JENIS, FASE: FASE, DIMENSI: DIMENSI, PRINSIP: PRINSIP, faseDari: faseDari, idDok: idDok, ampu: ampu, ampuFase: ampuFase, guru: guru, bolehLihat: bolehLihat, bolehSusun: bolehSusun,
    urutTP: urutTP, nomoriTP: nomoriTP, judulTP: judulTP, siapkan: siapkan, mingguUtuh: mingguUtuh, jpEfektif: jpEfektif, bagiJP: bagiJP, sebar: sebar, pertemuan: pertemuan, paket: paket, sidik: sidik, bandingSidik: bandingSidik,
    kktpLengkap: kktpLengkap, cekModul: cekModul, modulLengkap: modulLengkap, cekBahan: cekBahan, kelengkapan: kelengkapan, persen: persen };
})();

/**
 * Dokumen.gs — Menyusun isi 9 perangkat ajar, Kaldik, Analisis, dan laporan menjadi model dokumen.
 * Logika murni; hasilnya dirender BERKAS (Word/PDF/Excel) atau pratinjau HTML. Disalin ke frontend/js/logika.js.
 */
var DOK = (function () {
  var W = { kepala: 'DBEAFE', sub: 'C5E0B3', total: 'DEEAF6', isi: 'DBEAFE', mati: 'D9DEE7', nav: '02255B' };
  function kop(p) {
    p = p || {}; var al = [p.alamat, p.kecamatan ? 'Kec. ' + p.kecamatan : '', p.kabupaten].filter(Boolean).join(', ');
    return { pemda: p.pemda || ('Pemerintah ' + (p.kabupaten || 'Kabupaten/Kota')), dinas: p.dinas || 'Dinas Pendidikan', sekolah: p.nama || 'Nama Sekolah', alamat: [al, p.npsn ? 'NPSN ' + p.npsn : '', p.email].filter(Boolean).join(' · ') };
  }
  function namaMapel(H) { return H.mapel.nama + (H.mapel.varian ? ' (' + H.mapel.varian + ')' : ''); }
  function romawi(n) { return ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][n]; }
  function dasar(K, jenis, judul, or) {
    var J = KUR.JENIS[jenis], fase = KUR.faseDari(K.kelas), F = J.satuan === 'F', nm = namaMapel(K.H), sub = F ? 'Fase ' + fase + ' (Kelas ' + KUR.FASE[fase].join(' dan ') + ')' : 'Kelas ' + K.kelas + (J.satuan === 'K' ? '' : ' · Semester ' + K.sem);
    return { jenis: jenis, judul: judul || J.nama, sub: nm + ' · ' + sub + ' · Tahun Ajaran ' + K.ta.nama, ta: K.ta.nama, orientasi: or || 'P', kop: kop(K.profil), gambar: K.gambar || {}, isi: [],
      identitas: [['Satuan Pendidikan', (K.profil || {}).nama || '-'], ['Mata Pelajaran', nm], ['Fase / Kelas', 'Fase ' + fase + ' / ' + (F ? KUR.FASE[fase].join(' dan ') : K.kelas)]].concat(J.satuan === 'F' || J.satuan === 'K' ? [] : [['Semester', K.sem === 1 ? '1 (Ganjil)' : '2 (Genap)']], [['Tahun Ajaran', K.ta.nama]]),
      ttd: { kota: (K.profil || {}).kota || '', tanggal: K.tanggal ? KALDIK.fmt(K.tanggal) : '', kepsek: { nama: (K.profil || {}).kepalaSekolah, nip: (K.profil || {}).nipKepsek }, guru: K.guru || {} }, sah: K.sah || null,
      namaBerkas: [J.pendek, nm.replace(/[^\w\s-]/g, ''), F ? 'Fase ' + fase : 'Kelas ' + K.kelas].concat(J.satuan === 'S' || J.satuan === 'T' ? ['Smt ' + K.sem] : [], K.tp && J.satuan === 'T' ? ['TP ' + K.tp.no] : []).join('_') };
  }
  function elemen(K, idCP) { var c = (K.cp || []).filter(function (x) { return x.id === idCP; })[0]; return c ? c.elemen : '-'; }
  function kosongP(s) { return { t: 'p', x: s, i: true, warna: '64748B' }; }

  var S = {};
  S.CP = function (K) {
    var d = dasar(K, 'CP'), no = []; (K.cp || []).forEach(function (c) { if (c.nomorKeputusan && no.indexOf(c.nomorKeputusan) < 0) no.push(c.nomorKeputusan); });
    d.identitas.push(['Dasar', no.join('; ') || '-']);
    d.isi = [{ t: 'tabel', kolom: [6, 24, 70], kepala: [['No', 'Elemen', 'Capaian Pembelajaran']], baris: (K.cp || []).map(function (c, i) { return [{ x: i + 1, al: 'c' }, { x: c.elemen, b: true }, c.teksCP || '(belum diisi)']; }) }]; return d;
  };
  S.TP = function (K) {
    var d = dasar(K, 'TP'); d.isi = [{ t: 'tabel', kolom: [9, 21, 42, 28], kepala: [['Kode', 'Elemen CP', 'Tujuan Pembelajaran', 'Lingkup Materi']], baris: K.H.sem[K.sem].tp.map(function (t) { return [{ x: 'TP ' + t.no, al: 'c', b: true }, elemen(K, t.idCP), t.kompetensi, t.materi]; }) }]; return d;
  };
  S.ATP = function (K) {
    var d = dasar(K, 'ATP'), baris = [], tot = 0; KUR.FASE[KUR.faseDari(K.kelas)].forEach(function (kl) {
      var tp = KUR.nomoriTP((K.tpFase || []).filter(function (t) { return +t.kelas === kl && t.kode === K.kode; }));
      [1, 2].forEach(function (s) { var t = tp.filter(function (x) { return +x.semester === s; }), j = t.reduce(function (a, x) { return a + (Number(x.jp) || 0); }, 0); tot += j; if (!t.length) return;
        baris.push([{ x: 'Kelas ' + kl + ' · Semester ' + s, cs: 4, b: true, bg: 'F1F5F9' }, { x: j, al: 'c', b: true, bg: 'F1F5F9' }]); t.forEach(function (x, i) { baris.push([{ x: i + 1, al: 'c' }, { x: 'TP ' + x.no, al: 'c', b: true }, x.kompetensi, x.materi, { x: x.jp || 0, al: 'c' }]); }); }); });
    baris.push([{ x: 'Jumlah JP satu fase', cs: 4, b: true, al: 'r', bg: W.total }, { x: tot, al: 'c', b: true, bg: W.total }]);
    d.isi = [{ t: 'tabel', kolom: [8, 10, 44, 28, 10], kepala: [['Urutan', 'Kode', 'Tujuan Pembelajaran', 'Lingkup Materi', 'JP']], baris: baris }]; return d;
  };
  function blokKKTP(k) {
    if (!k || !k.kriteria) return [kosongP('Kriteria belum diisi.')]; var r = k.kriteria.baris || [];
    if (k.jenis === 'rubrik') return [{ t: 'tabel', kolom: [20, 20, 20, 20, 20], kepala: [['Aspek', { x: 'Baru Berkembang', bg: 'FEE2E2' }, { x: 'Layak', bg: 'FEF9C3' }, { x: 'Cakap', bg: 'DBEAFE' }, { x: 'Mahir', bg: 'DCFCE7' }]], baris: r.map(function (b) { return [{ x: b.aspek, b: true }].concat([0, 1, 2, 3].map(function (i) { return (b.sel || [])[i] || ''; })); }) }];
    if (k.jenis === 'interval') return [{ t: 'tabel', kolom: [18, 30, 52], kepala: [['Interval nilai', 'Keterangan', 'Tindak lanjut']], baris: r.map(function (b) { return [{ x: b.rentang, al: 'c', b: true }, b.ket, b.lanjut || '']; }) }];
    return [{ t: 'tabel', kolom: [7, 63, 15, 15], kepala: [['No', 'Kriteria', 'Tercapai', 'Belum tercapai']], baris: r.map(function (b, i) { return [{ x: i + 1, al: 'c' }, b.kriteria, '', '']; }) }, { t: 'p', x: 'Tujuan pembelajaran dinyatakan tercapai bila murid memenuhi minimal ' + (k.kriteria.minimal || Math.ceil(r.length * .75)) + ' dari ' + r.length + ' kriteria.', fs: 9.5 }];
  }
  S.KKTP = function (K) { var d = dasar(K, 'KKTP'), nm = { rubrik: 'Rubrik', interval: 'Interval nilai', deskripsi: 'Deskripsi kriteria' }; K.H.sem[K.sem].tp.forEach(function (t) { var k = (K.kktp || {})[t.id]; d.isi.push({ t: 'h1', x: 'TP ' + t.no + ' · ' + KUR.judulTP(t) }, { t: 'p', x: t.kompetensi }); if (k) d.isi.push({ t: 'p', x: 'Pendekatan: ' + (nm[k.jenis] || k.jenis), fs: 9.5, i: true }); d.isi = d.isi.concat(blokKKTP(k)); }); return d; };
  S.PROTA = function (K) {
    var d = dasar(K, 'PROTA'), H = K.H, b = []; d.identitas.push(['Alokasi waktu', H.jp + ' JP per minggu']);
    [1, 2].forEach(function (s) { var Q = H.sem[s]; Q.tp.forEach(function (t, i) { b.push((i ? [] : [{ x: s === 1 ? 'Ganjil' : 'Genap', rs: Q.tp.length, al: 'c', b: true, v: 'm' }]).concat([{ x: 'TP ' + t.no, al: 'c' }, t.kompetensi, t.materi, { x: Number(t.jp) || 0, al: 'c' }])); }); b.push([{ x: 'Jumlah JP semester ' + s, cs: 4, b: true, al: 'r', bg: W.sub }, { x: Q.total, al: 'c', b: true, bg: W.sub }]); });
    b.push([{ x: 'Jumlah JP satu tahun', cs: 4, b: true, al: 'r', bg: W.total }, { x: H.sem[1].total + H.sem[2].total, al: 'c', b: true, bg: W.total }]);
    d.isi = [{ t: 'h1', x: 'A. Dasar perhitungan' }, { t: 'tabel', kolom: [28, 18, 18, 18, 18], kepala: [['Semester', 'Hari efektif belajar', 'Minggu efektif', 'JP per minggu', 'JP efektif']], baris: [1, 2].map(function (s) { var Q = H.sem[s]; return [s === 1 ? 'Ganjil' : 'Genap', { x: Q.heb, al: 'c' }, { x: KALDIK.koma(Q.me) + ' (' + Q.utuh + ' utuh)', al: 'c' }, { x: H.jp, al: 'c' }, { x: Q.target, al: 'c', b: true }]; }) },
      { t: 'p', x: 'Acuan: ' + (H.K.acuan === 'dinas' ? 'angka Analisis Kalender Pendidikan Dinas.' : 'hasil hitung tanggal Kalender Pendidikan.'), fs: 9, i: true }, { t: 'h1', x: 'B. Sebaran tujuan pembelajaran' }, { t: 'tabel', kolom: [11, 9, 43, 27, 10], kepala: [['Semester', 'Kode', 'Tujuan Pembelajaran', 'Lingkup Materi', 'JP']], baris: b }]; return d;
  };
  S.PROSEM = function (K) {
    var d = dasar(K, 'PROSEM', null, 'L'), Q = K.H.sem[K.sem], bl = [], mg = Q.minggu; d.identitas.push(['Alokasi waktu', K.H.jp + ' JP per minggu · ' + Q.target + ' JP efektif']);
    mg.forEach(function (w) { var a = bl[bl.length - 1]; if (a && a.b === w.bulan) a.n++; else bl.push({ b: w.bulan, n: 1 }); });
    var kepala = [[{ x: 'Kode', rs: 2 }, { x: 'Tujuan Pembelajaran', rs: 2 }, { x: 'JP', rs: 2 }].concat(bl.map(function (q) { return { x: KALDIK.namaBulan(q.b), cs: q.n }; })), mg.map(function (w) { return { x: w.ke, bg: w.heb ? '' : W.mati }; })];
    var baris = Q.tp.map(function (t) { return [{ x: t.no, al: 'c', b: true }, t.kompetensi, { x: Number(t.jp) || 0, al: 'c', b: true }].concat(mg.map(function (w) { var v = Q.sel[t.id] && Q.sel[t.id][w.key]; return { x: v || '', al: 'c', bg: v ? W.isi : w.heb ? '' : W.mati, v: 'm' }; })); });
    baris.push([{ x: 'Jumlah JP', cs: 2, b: true, al: 'r', bg: W.total }, { x: Q.total, al: 'c', b: true, bg: W.total }].concat(mg.map(function (w) { return { x: Q.perMinggu[w.key] || '', al: 'c', b: true, bg: W.total }; })));
    var mati = mg.filter(function (w) { return !w.heb; }); d.isi = [{ t: 'tabel', rapat: true, fs: 7.6, kolom: [5, 25, 4].concat(mg.map(function () { return 66 / mg.length; })), kepala: kepala, baris: baris }];
    if (mati.length) d.isi.push({ t: 'p', x: 'Minggu tidak efektif (abu-abu): ' + mati.map(function (w) { return 'minggu ke-' + w.ke + ' ' + KALDIK.namaBulan(w.bulan) + (w.ket ? ' (' + w.ket + ')' : ''); }).join('; ') + '.', fs: 8.5 }); return d;
  };
  S.JURNAL = function (K) {
    var d = dasar(K, 'JURNAL', null, 'L'), E = {}, tp = {}; (K.jurnal || []).forEach(function (j) { if (j.kode === K.kode && +j.kelas === +K.kelas) E[j.tanggal] = j; }); K.H.tp.forEach(function (t) { tp[t.id] = t; });
    d.isi = [{ t: 'tabel', fs: 8.4, kolom: [4, 14, 5, 22, 18, 8, 15, 14], kepala: [['No', 'Hari, tanggal', 'JP', 'Tujuan Pembelajaran', 'Materi yang dibahas', 'Hadir', 'Refleksi', 'Tindak lanjut']], baris: K.H.sem[K.sem].pertemuan.map(function (p, i) { var j = E[p.tgl] || {}, t = tp[j.idTP || p.idTP] || {}; return [{ x: i + 1, al: 'c' }, KALDIK.fmt(p.tgl, 'hari'), { x: p.jp, al: 'c' }, t.no ? 'TP ' + t.no + ' · ' + KUR.judulTP(t) : '', j.materi || '', { x: j.hadir !== undefined && j.hadir !== '' ? j.hadir + (j.jumlahMurid ? '/' + j.jumlahMurid : '') : '', al: 'c' }, j.refleksi || '', j.tindakLanjut || '']; }) }]; return d;
  };
  function bag(o, judul, teks) { if (!String(teks || '').trim()) return; o.push({ t: 'h1', x: judul }); BERKAS.teksKeBlok(teks).forEach(function (b) { o.push(b); }); }
  S.BAHAN = function (K) {
    var b = K.isi || {}, t = K.tp || {}, d = dasar(K, 'BAHAN', 'Bahan Ajar'); d.identitas.push(['Tujuan Pembelajaran', 'TP ' + (t.no || '') + ' · ' + (t.kompetensi || '')], ['Lingkup Materi', t.materi || '-']); if (b.judul) d.identitas.unshift(['Judul', b.judul]);
    bag(d.isi, 'A. Ringkasan materi', b.ringkasan); bag(d.isi, 'B. Contoh dan ilustrasi', b.contoh);
    d.isi.push({ t: 'jeda' }, { t: 'h1', x: 'LEMBAR KERJA PESERTA DIDIK (LKPD)' }, { t: 'tabel', garis: false, kolom: [22, 78], baris: [['Nama / Kelompok', ': ............................................................'], ['Kelas', ': ' + K.kelas], ['Hari, tanggal', ': ............................................................']] });
    bag(d.isi, 'Tujuan', b.lkpdTujuan); bag(d.isi, 'Alat dan bahan', b.lkpdAlat); bag(d.isi, 'Langkah kegiatan', b.lkpdLangkah); bag(d.isi, 'Pertanyaan diskusi / latihan', b.lkpdSoal); bag(d.isi, 'Kunci dan pedoman penilaian (untuk guru)', b.kunci); bag(d.isi, 'Daftar pustaka', b.pustaka); return d;
  };
  S.MODUL = function (K) {
    var m = K.isi || {}, t = K.tp || {}, d = dasar(K, 'MODUL', 'Modul Ajar'), a = m.asesmen || {}, l = m.lampiran || {}, b = m.belajar || {}, tot = ['memahami', 'mengaplikasi', 'merefleksi'].reduce(function (q, k) { return q + (Number((b[k] || {}).menit) || 0); }, 0), pt = K.H.sem[K.sem].pertemuan.filter(function (p) { return p.idTP === t.id && !p.cadangan; });
    if (m.judul) d.identitas.unshift(['Judul modul', m.judul]); d.identitas.push(['Penyusun', (K.guru || {}).nama || '-'], ['Alokasi waktu', (t.jp || 0) + ' JP × 35 menit' + (pt.length ? ' (' + pt.length + ' pertemuan, ' + KALDIK.fmtRentang(pt[0].tgl, pt[pt.length - 1].tgl) + ')' : '')]);
    var o = d.isi; o.push({ t: 'h1', x: 'A. IDENTIFIKASI' }); function sub(j, x) { o.push({ t: 'h2', x: j }); var q = BERKAS.teksKeBlok(x); if (!q.length) o.push(kosongP('Belum diisi.')); q.forEach(function (z) { o.push(z); }); }
    sub('Kesiapan dan karakteristik murid', m.murid); sub('Karakteristik materi pelajaran', m.karakterMateri); o.push({ t: 'h2', x: 'Dimensi Profil Lulusan' }, { t: 'tabel', kolom: [7, 43, 7, 43], baris: [0, 1, 2, 3].map(function (i) { return [i, i + 4].reduce(function (r, k) { var ya = (m.dimensi || []).indexOf(KUR.DIMENSI[k]) >= 0; return r.concat([{ x: ya ? 'X' : '', al: 'c', b: true, bg: ya ? W.isi : '' }, { x: KUR.DIMENSI[k], b: ya }]); }, []); }) });
    o.push({ t: 'h1', x: 'B. DESAIN PEMBELAJARAN' }, { t: 'h2', x: 'Capaian Pembelajaran' }); var cp = (K.cp || []).filter(function (c) { return c.id === t.idCP; })[0]; o.push({ t: 'p', x: cp ? 'Elemen ' + cp.elemen + ': ' + (cp.teksCP || '(teks CP belum diisi)') : '-' }, { t: 'h2', x: 'Tujuan Pembelajaran' }, { t: 'p', x: 'TP ' + (t.no || '') + ' · ' + (t.kompetensi || '') });
    sub('Lintas disiplin ilmu', m.lintas); o.push({ t: 'h2', x: 'Kerangka pembelajaran' }, { t: 'tabel', kolom: [28, 72], baris: [['Praktik pedagogis', m.pedagogis], ['Kemitraan pembelajaran', m.kemitraan], ['Lingkungan pembelajaran', m.lingkungan], ['Pemanfaatan digital', m.digital]].map(function (r) { return [{ x: r[0], b: true, bg: 'F1F5F9' }, r[1] || '']; }) });
    o.push({ t: 'h1', x: 'C. PENGALAMAN BELAJAR' }, { t: 'tabel', kolom: [19, 54, 17, 10], kepala: [['Tahap', 'Kegiatan', 'Prinsip', 'Menit']], baris: [['memahami', 'Memahami'], ['mengaplikasi', 'Mengaplikasi'], ['merefleksi', 'Merefleksi']].map(function (r) { var q = b[r[0]] || {}; return [{ x: r[1], b: true }, q.kegiatan || '', (q.prinsip || []).join('\n'), { x: q.menit || '', al: 'c' }]; }).concat([[{ x: 'Jumlah', cs: 3, al: 'r', b: true, bg: W.total }, { x: tot, al: 'c', b: true, bg: W.total }]]) });
    o.push({ t: 'h1', x: 'D. ASESMEN' }, { t: 'tabel', kolom: [25, 75], kepala: [['Jenis asesmen', 'Teknik dan instrumen']], baris: [['Asesmen awal', a.awal], ['Asesmen proses', a.proses], ['Asesmen akhir', a.akhir]].map(function (r) { return [{ x: r[0], b: true }, r[1] || '']; }) });
    o.push({ t: 'h1', x: 'E. LAMPIRAN' }); sub('1. Lembar Kerja Peserta Didik (LKPD)', l.lkpd); o.push({ t: 'h2', x: '2. Kriteria Ketercapaian Tujuan Pembelajaran' }); blokKKTP((K.kktp || {})[t.id]).forEach(function (z) { o.push(z); }); if (String(l.rubrik || '').trim()) BERKAS.teksKeBlok(l.rubrik).forEach(function (z) { o.push(z); }); sub('3. Glosarium', l.glosarium); sub('4. Daftar pustaka', l.pustaka); return d;
  };
  function susun(jenis, K) { return S[jenis](K); }

  /* ---------- Kaldik & Analisis ---------- */
  var WARNA = { SAB: 'FF0000', MIN: 'FF0000', KHS: 'A5A5A5', SEM: 'DA9EA8', AKH: 'DA9EA8', LKH: 'A5A5A5', MPLS: '4A86E8', ASM: 'FFC000', TKA: '92D050', LLN: '92D050' };
  /** Kisi 13 bulan: hari ke bawah, minggu ke samping. → [{ bulan, kol, sel[7][n] = null|{d,tgl,bg,merah,awal,rapor} }] */
  function kisi(ta, P) {
    var bl = KALDIK.bulanTA(ta), a = KALDIK.pecah(bl[11] + '-01'); bl = bl.concat([KALDIK.iso(a.y, a.m + 1, 1).slice(0, 7)]);
    return bl.map(function (b) { var n = KALDIK.jmlHari(b), geser = KALDIK.hari(b + '-01'), kol = Math.ceil((n + geser) / 7), s = []; for (var r = 0; r < 7; r++) { s.push([]); for (var c = 0; c < kol; c++) { var d = c * 7 + r - geser + 1; if (d < 1 || d > n) { s[r].push(null); continue; } var t = b + '-' + (d < 10 ? '0' : '') + d, x = P[t] || {}; s[r].push({ d: d, tgl: t, kat: x.kat || '', bg: WARNA[x.kat] || '', merah: x.kat === 'NAS' || (x.nas && !WARNA[x.kat]), awal: x.awal, rapor: x.rapor }); } } return { bulan: b, kol: kol, sel: s }; });
  }
  function dokKaldik(D, P, profil, A) {
    var g = kisi(D.ta, P), isi = [], C = 7, kolom = []; for (var i = 0; i < 3; i++) { kolom.push(5); for (var j = 0; j < 6; j++) kolom.push(4.3); }
    var baris = []; for (var r = 0; r < g.length; r += 3) { var trio = [g[r], g[r + 1], g[r + 2]]; baris.push(trio.map(function (m) { return { x: m ? KALDIK.namaBulan(m.bulan) : '', cs: C, b: true, al: 'c', bg: m ? '002060' : '', warna: 'FFFFFF' }; })); for (var h = 0; h < 7; h++) baris.push([].concat.apply([], trio.map(function (m) { if (!m) return [{ x: '', cs: C }]; var o = [{ x: KALDIK.HR[h], warna: h % 6 ? '' : 'DC2626' }]; for (var c = 0; c < 6; c++) { var s = m.sel[h][c]; o.push(s ? { x: s.d + (s.awal ? '*' : s.rapor ? '°' : ''), al: 'c', bg: s.bg, warna: s.merah ? 'DC2626' : '', b: s.merah || s.awal || s.rapor } : ''); } return o; }))); }
    isi.push({ t: 'tabel', rapat: true, fs: 7.4, kolom: kolom, baris: baris }, { t: 'p', fs: 8, x: 'Merah: akhir pekan · angka merah: libur nasional · abu-abu: libur Ramadan/Idulfitri · merah muda: libur semester · biru: MPLS · kuning: penilaian · hijau: TKA · * hari pertama masuk · ° pembagian raport' });
    if (A) isi.push({ t: 'tabel', fs: 8.2, kolom: [16].concat(A.baris.map(function () { return 7; })), kepala: [['Bulan'].concat(A.baris.map(function (q) { return KALDIK.namaBulan(q.bulan, 2); }))], baris: [['Minggu efektif'].concat(A.baris.map(function (q) { return { x: KALDIK.koma(q.c[21]), al: 'c' }; }))] }, { t: 'p', fs: 9, b: true, x: 'Minggu efektif semester 1: ' + KALDIK.koma(A.s1[21]) + ' · semester 2: ' + KALDIK.koma(A.s2[21]) + ' · jumlah: ' + KALDIK.koma(A.total[21]) });
    isi.push({ t: 'jeda' }, { t: 'h1', x: 'Rincian kegiatan' }, { t: 'tabel', kolom: [6, 28, 50, 16], kepala: [['No', 'Tanggal', 'Uraian Kegiatan', 'Keterangan']], baris: urutKeg(D.kegiatan).map(function (k, i) { return [{ x: i + 1, al: 'c' }, k.tglMulai ? KALDIK.fmtRentang(k.tglMulai, k.tglSelesai) : k.bulan ? KALDIK.namaBulan(k.bulan) : '-', k.uraian, !k.tglMulai ? 'Perlu tanggal' : k.statusTanggal === 'perkiraan' ? 'Perkiraan' : '']; }) }, { t: 'p', fs: 8.5, i: true, x: 'Hari libur nasional menyesuaikan Keputusan Bersama (SKB) 3 Menteri yang berlaku.' });
    return { judul: 'Kalender Pendidikan', sub: 'Tahun Ajaran ' + D.ta.nama, orientasi: 'P', kop: kop(profil), identitas: [], isi: isi, namaBerkas: 'Kalender Pendidikan ' + D.ta.nama.replace('/', '-') };
  }
  function urutKeg(k) { return (k || []).slice().sort(function (a, b) { var x = a.tglMulai || (a.bulan || '9999-99') + '-32', y = b.tglMulai || (b.bulan || '9999-99') + '-32'; return x < y ? -1 : x > y ? 1 : (a.tglSelesai || '') < (b.tglSelesai || '') ? -1 : 1; }); }
  var KEPALA_ANALISIS = [[{ x: 'No', rs: 2 }, { x: 'Bulan', rs: 2 }, { x: 'Jml Hari', rs: 2 }, { x: 'Hari Libur', cs: 8 }, { x: 'Kegiatan Khusus Sekolah (HETB)', cs: 6 }, { x: 'Hari Efektif Sekolah', rs: 2 }, { x: 'Hari Efektif Belajar', rs: 2 }, { x: 'Minggu Efektif Sekolah', rs: 2 }, { x: 'Minggu Efektif', rs: 2 }], ['Sabtu', 'Minggu', 'Umum/ Nas', 'Puasa/ Idul Fitri', 'Semes- ter', 'Akhir TP', 'Khusus', 'Jumlah', 'Awal Masuk', 'MPLS', 'Form/ Sum', 'Raport', 'Lain- lain', 'Jumlah']];
  function dokAnalisis(ta, A, profil, acuan) {
    function r(c, bg) { var o = []; for (var k = 3; k <= 21; k++) o.push({ x: k > 19 ? KALDIK.koma(c[k]) : c[k], al: 'c', bg: bg || '', b: !!bg || k === 11 || k > 16 }); return o; }
    var b = []; A.baris.forEach(function (q, i) { b.push([{ x: q.no, al: 'c' }, KALDIK.namaBulan(q.bulan)].concat(r(q.c))); if (i === 5) b.push([{ x: 'Jumlah Semester Ganjil', cs: 2, b: true, bg: W.sub }].concat(r(A.s1, W.sub))); if (i === 11) b.push([{ x: 'Jumlah Semester Genap', cs: 2, b: true, bg: W.sub }].concat(r(A.s2, W.sub))); }); b.push([{ x: 'Jumlah', cs: 2, b: true, bg: W.total }].concat(r(A.total, W.total)));
    var no = []; for (var i = 1; i <= 21; i++) no.push('(' + i + ')'); return { judul: 'Analisis Kalender Pendidikan', sub: 'Tahun Ajaran ' + ta.nama + ' · ' + acuan, orientasi: 'L', kop: kop(profil), identitas: [], isi: [{ t: 'tabel', rapat: true, fs: 7.3, kolom: [3, 10.5].concat(Array(19).fill(4.55)), kepala: KEPALA_ANALISIS.concat([no.map(function (x) { return { x: x, fs: 6.5 }; })]), baris: b }],
      ttd: { kota: (profil || {}).kota || '', tanggal: '', kepsek: { nama: (profil || {}).kepalaSekolah, nip: (profil || {}).nipKepsek }, guru: { jabatan: 'Operator Sekolah' } }, namaBerkas: 'Analisis Kaldik ' + ta.nama.replace('/', '-') };
  }
  function xlsxAnalisis(ta, A, profil, acuan) {
    var hk = function (x, o) { return Object.assign({ v: x, b: true, al: 'c', bg: W.kepala, fs: 9 }, o || {}); }, rows = [[{ v: 'ANALISIS KALENDER PENDIDIKAN', b: true, fs: 14, al: 'c', cs: 21, garis: false }], [{ v: (profil || {}).nama + ' · Tahun Ajaran ' + ta.nama + ' · ' + acuan, al: 'c', cs: 21, garis: false }], []];
    KEPALA_ANALISIS.forEach(function (r) { rows.push(r.map(function (c) { return typeof c === 'object' ? hk(c.x, { cs: c.cs, rs: c.rs }) : hk(c); })); }); rows.push(Array.from({ length: 21 }, function (_, i) { return hk('(' + (i + 1) + ')', { b: false }); }));
    var L = BERKAS.kolHuruf, baris1 = {}; function rumus(n, k) { return k === 11 ? 'SUM(D' + n + ':J' + n + ')' : k === 17 ? 'SUM(L' + n + ':P' + n + ')' : k === 18 ? 'C' + n + '-K' + n : k === 19 ? 'R' + n + '-Q' + n : k === 20 ? 'R' + n + '/5' : k === 21 ? 'S' + n + '/5' : ''; }
    function tulis(kepala, c, bg, jml) { var n = rows.length + 1, o = kepala.slice(); for (var k = 3; k <= 21; k++) { var f = rumus(n, k), q = { v: c[k], al: 'c', bg: bg, b: !!bg }; if (f) q.f = f; else if (jml) q.f = jml.map(function (a) { return a.length > 1 ? 'SUM(' + L(k - 1) + a[0] + ':' + L(k - 1) + a[1] + ')' : L(k - 1) + a[0]; }).join('+'); if (k > 19) q.fmt = '0.0'; o.push(q); } rows.push(o); return n; }
    var a0 = rows.length + 1, s1, s2; A.baris.forEach(function (q, i) { tulis([{ v: q.no, al: 'c' }, { v: KALDIK.namaBulan(q.bulan) }], q.c); if (i === 5) s1 = tulis([{ v: 'Jumlah Semester Ganjil', cs: 2, b: true, bg: W.sub }], A.s1, W.sub, [[a0, a0 + 5]]); if (i === 11) s2 = tulis([{ v: 'Jumlah Semester Genap', cs: 2, b: true, bg: W.sub }], A.s2, W.sub, [[a0 + 7, a0 + 12]]); }); tulis([{ v: 'Jumlah', cs: 2, b: true, bg: W.total }], A.total, W.total, [[s1], [s2]]);
    return [{ nama: 'Analisis Kaldik', lebar: [5, 18].concat(Array(19).fill(9)), baris: rows, lanskap: true, beku: { r: 6, c: 2 } }];
  }
  function xlsxKaldik(D, P, profil) {
    var g = kisi(D.ta, P), rows = [[{ v: 'KALENDER PENDIDIKAN TAHUN AJARAN ' + D.ta.nama, b: true, fs: 14, al: 'c', cs: 23, garis: false }], [{ v: (profil || {}).nama || '', al: 'c', cs: 23, garis: false }], []];
    for (var r = 0; r < g.length; r += 3) { rows.push([].concat.apply([], [0, 1, 2].map(function (i) { var m = g[r + i], o = m ? [{ v: KALDIK.namaBulan(m.bulan), b: true, al: 'c', bg: '002060', warna: 'FFFFFF', cs: 7 }] : [{ v: '', cs: 7, garis: false }]; return i < 2 ? o.concat([null]) : o; }))); for (var h = 0; h < 7; h++) rows.push([].concat.apply([], [0, 1, 2].map(function (i) { var m = g[r + i], o = [{ v: m ? KALDIK.HARI[h] : '', warna: h % 6 ? '' : 'DC2626', garis: !!m, wrap: false }]; for (var c = 0; c < 6; c++) { var s = m && m.sel[h][c]; o.push(s ? { v: s.d, al: 'c', bg: s.bg, warna: s.merah ? 'DC2626' : '', b: s.merah || s.awal || s.rapor } : { v: '', garis: !!m }); } return i < 2 ? o.concat([null]) : o; }))); rows.push([]); }
    var k = [['No', 'Tanggal', 'Uraian Kegiatan', 'Kategori', 'Kelas', 'Status'].map(function (x) { return { v: x, b: true, bg: W.kepala, al: 'c' }; })].concat(urutKeg(D.kegiatan).map(function (q, i) { return [{ v: i + 1, al: 'c' }, { v: q.tglMulai ? KALDIK.fmtRentang(q.tglMulai, q.tglSelesai) : KALDIK.namaBulan(q.bulan || D.ta.tglMulai) }, { v: q.uraian }, { v: (KALDIK.KAT[q.kategori] || {}).nama || '' }, { v: q.kelasTerdampak || 'Semua' }, { v: q.tglMulai ? (q.statusTanggal === 'perkiraan' ? 'Perkiraan' : 'Pasti') : 'Perlu tanggal' }]; }));
    var lb = []; for (var i = 0; i < 3; i++) lb = lb.concat([9, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5], i < 2 ? [2] : []); return [{ nama: 'Kalender', lebar: lb, baris: rows, lanskap: false }, { nama: 'Rincian Kegiatan', lebar: [6, 28, 60, 28, 10, 14], baris: k, beku: { r: 1 } }];
  }
  /* ---------- laporan umum ---------- */
  /** kolom: [{ n:'Judul', l:lebar, al }] ; baris: [[nilai]] */
  function dokLaporan(o) { return { judul: o.judul, sub: o.sub || '', orientasi: o.orientasi || 'L', kop: kop(o.profil), gambar: o.gambar || {}, identitas: o.filter || [], isi: (o.pembuka || []).concat([{ t: 'tabel', fs: 8.6, kolom: o.kolom.map(function (k) { return k.l || 10; }), kepala: [o.kolom.map(function (k) { return k.n; })], baris: o.baris.map(function (r) { return r.map(function (v, i) { return typeof v === 'object' && v ? v : { x: v, al: o.kolom[i].al || '' }; }); }) }], o.penutup || []), ttd: o.ttd, namaBerkas: o.namaBerkas || o.judul }; }
  function xlsxLaporan(o) { return [{ nama: o.sheet || 'Laporan', lebar: o.kolom.map(function (k) { return Math.max(8, (k.l || 10) * 1.6); }), baris: [[{ v: o.judul, b: true, fs: 13, cs: o.kolom.length, garis: false }], [{ v: o.sub || '', cs: o.kolom.length, garis: false }], [], o.kolom.map(function (k) { return { v: k.n, b: true, al: 'c', bg: W.kepala }; })].concat(o.baris.map(function (r) { return r.map(function (v, i) { var q = v && typeof v === 'object' ? v.x : v; return { v: q === undefined || q === null ? '' : q, al: o.kolom[i].al || '' }; }); })), beku: { r: 4 }, lanskap: true }]; }

  return { susun: susun, kisi: kisi, WARNA: WARNA, dokKaldik: dokKaldik, dokAnalisis: dokAnalisis, xlsxAnalisis: xlsxAnalisis, xlsxKaldik: xlsxKaldik, dokLaporan: dokLaporan, xlsxLaporan: xlsxLaporan, urutKeg: urutKeg, namaMapel: namaMapel, kop: kop, elemen: elemen };
})();
