const fs = require('fs');
const path = require('path');
const pptxgen = require('pptxgenjs');

const DOCS_DIR = __dirname;
const PROJECT_DIR = path.resolve(DOCS_DIR, '..');
const BEFORE_DIR = path.join(PROJECT_DIR, 'source_code', 'before');
const AFTER_DIR = path.join(PROJECT_DIR, 'source_code', 'after');
const OUTPUT = path.join(DOCS_DIR, 'UAS_Code_Review_POS_Minimart.pptx');

const pptx = new pptxgen();
pptx.layout = 'LAYOUT_WIDE';
pptx.author = '[Nama Mahasiswa]';
pptx.subject = 'Software Testing dan Code Review aplikasi POS Minimart';
pptx.title = 'UAS Code Review - POS Minimart';
pptx.company = 'Pemrograman Web';
pptx.lang = 'id-ID';
pptx.theme = {
  headFontFace: 'Aptos Display',
  bodyFontFace: 'Aptos',
  lang: 'id-ID'
};
pptx.defineSlideMaster({
  title: 'MASTER',
  background: { color: '081426' },
  objects: [
    { rect: { x: 0, y: 0, w: 13.333, h: 0.08, line: { color: '46B8FF', transparency: 100 }, fill: { color: '46B8FF' } } },
    { line: { x: 0.55, y: 7.08, w: 12.23, h: 0, line: { color: '24344D', width: 0.8 } } },
    { text: { text: 'UAS PEMROGRAMAN WEB  •  POS MINIMART', options: { x: 0.58, y: 7.15, w: 7.8, h: 0.18, fontFace: 'Aptos', fontSize: 8, color: '8FA4BF', margin: 0 } } },
    { text: { text: 'SOFTWARE TESTING & CODE REVIEW', options: { x: 9.0, y: 7.15, w: 3.75, h: 0.18, fontFace: 'Aptos', fontSize: 8, color: '8FA4BF', align: 'right', margin: 0 } } }
  ],
  slideNumber: { x: 12.82, y: 7.12, w: 0.34, h: 0.22, color: 'FFFFFF', fontFace: 'Aptos', fontSize: 9, align: 'right' }
});

const C = {
  bg: '081426',
  panel: '101F35',
  panel2: '142640',
  white: 'F5F8FC',
  muted: 'A8B8CC',
  cyan: '46B8FF',
  teal: '48D6C1',
  red: 'FF737A',
  green: '67D9A2',
  line: '29405D',
  code: 'DCE8F7',
  gold: 'F3C969'
};

function addSlide() {
  return pptx.addSlide('MASTER');
}

function addText(slide, text, x, y, w, h, opts = {}) {
  slide.addText(text, {
    x, y, w, h,
    margin: 0,
    fontFace: 'Aptos',
    fontSize: 16,
    color: C.white,
    breakLine: false,
    valign: 'mid',
    ...opts
  });
}

function addHeader(slide, eyebrow, title, subtitle) {
  addText(slide, eyebrow.toUpperCase(), 0.62, 0.34, 11.8, 0.22, {
    fontSize: 9, bold: true, color: C.cyan, charSpacing: 1.6
  });
  addText(slide, title, 0.62, 0.70, 12.1, 0.54, {
    fontFace: 'Aptos Display', fontSize: 26, bold: true
  });
  if (subtitle) {
    addText(slide, subtitle, 0.64, 1.29, 12.0, 0.34, {
      fontSize: 12, color: C.muted
    });
  }
}

function addCard(slide, x, y, w, h, fill = C.panel) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x, y, w, h, rectRadius: 0.08,
    line: { color: C.line, width: 0.8 },
    fill: { color: fill }
  });
}

function addPill(slide, label, x, y, w, color) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x, y, w, h: 0.29,
    line: { color, transparency: 100 },
    fill: { color, transparency: 80 }
  });
  addText(slide, label, x + 0.09, y + 0.045, w - 0.18, 0.18, {
    fontSize: 9, bold: true, color
  });
}

function addBullets(slide, items, x, y, w, fontSize = 15, gap = 0.48) {
  items.forEach((item, index) => {
    const itemY = y + index * gap;
    slide.addShape(pptx.ShapeType.ellipse, {
      x, y: itemY + 0.085, w: 0.09, h: 0.09,
      line: { color: C.cyan, transparency: 100 },
      fill: { color: C.cyan }
    });
    addText(slide, item, x + 0.2, itemY, w - 0.2, gap - 0.04, {
      fontSize, color: C.white, valign: 'top'
    });
  });
}

function sourceLines(folder, relativePath, startLine, endLine) {
  const file = path.join(folder, relativePath);
  if (!fs.existsSync(file)) {
    throw new Error(`Source file not found: ${file}`);
  }
  const lines = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
  if (startLine < 1 || endLine > lines.length || endLine < startLine) {
    throw new Error(`Invalid source range ${relativePath}:${startLine}-${endLine}`);
  }
  return lines.slice(startLine - 1, endLine);
}

function assertSnippet(lines, expected, label) {
  const text = lines.join('\n');
  if (!text.includes(expected)) {
    throw new Error(`Expected code not found in selected snippet: ${label}`);
  }
}

function addCodePanel(slide, cfg) {
  const { x, y, w, h, label, file, start, end, folder, accent, expected, fontSize = 9.2 } = cfg;
  const lines = sourceLines(folder, file, start, end);
  if (expected) assertSnippet(lines, expected, `${file}:${start}-${end}`);
  addCard(slide, x, y, w, h);
  addPill(slide, label, x + 0.18, y + 0.16, 1.0, accent);
  addText(slide, `${file}  ·  baris ${start}–${end}`, x + 1.30, y + 0.19, w - 1.48, 0.18, {
    fontSize: 8.7, color: C.muted, fontFace: 'Aptos'
  });
  const code = lines.join('\n');
  addText(slide, code, x + 0.18, y + 0.62, w - 0.36, h - 0.78, {
    fontFace: 'Consolas',
    fontSize,
    color: C.code,
    valign: 'top',
    breakLine: false,
    lineSpacingMultiple: 0.92,
    margin: 0
  });
}

function addCodeComparison(slide, bug, before, after, note) {
  addHeader(slide, `CODE REVIEW  ·  BUG ${bug}`, `Perbandingan kode · Bug ${bug}`, 'Cuplikan dan nomor baris diambil dari snapshot source project.');
  const top = 1.83;
  const panelH = 4.63;
  const gap = 0.24;
  const panelW = 5.97;
  addCodePanel(slide, { ...before, x: 0.62, y: top, w: panelW, h: panelH, label: 'BEFORE', accent: C.red });
  addCodePanel(slide, { ...after, x: 0.62 + panelW + gap, y: top, w: panelW, h: panelH, label: 'AFTER', accent: C.green });
  addText(slide, note, 0.67, 6.57, 12.0, 0.34, {
    fontSize: 11.5, color: C.muted, valign: 'mid'
  });
}

function addIssueCard(slide, x, y, number, title, body, tag) {
  addCard(slide, x, y, 3.88, 3.45);
  addPill(slide, `BUG 0${number}`, x + 0.22, y + 0.23, 1.0, C.cyan);
  addPill(slide, tag, x + 2.35, y + 0.23, 1.28, C.gold);
  addText(slide, title, x + 0.23, y + 0.83, 3.4, 0.82, {
    fontFace: 'Aptos Display', fontSize: 19, bold: true, valign: 'top'
  });
  addText(slide, body, x + 0.23, y + 1.85, 3.34, 1.2, {
    fontSize: 12, color: C.muted, valign: 'top', breakLine: false
  });
}

// 1. Cover
{
  const slide = addSlide();
  slide.addShape(pptx.ShapeType.rect, {
    x: 8.55, y: 0.08, w: 4.78, h: 6.98,
    line: { color: '0D213A', transparency: 100 },
    fill: { color: '0D213A' }
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 0.72, y: 1.12, w: 0.08, h: 3.08,
    line: { color: C.cyan, transparency: 100 },
    fill: { color: C.cyan }
  });
  addPill(slide, 'PRESENTASI UAS INDIVIDU', 1.02, 1.15, 2.55, C.cyan);
  addText(slide, 'SOFTWARE TESTING\n& CODE REVIEW', 1.02, 1.77, 7.1, 1.65, {
    fontFace: 'Aptos Display', fontSize: 32, bold: true, valign: 'top',
    breakLine: false, lineSpacingMultiple: 0.88
  });
  addText(slide, 'Aplikasi POS Minimart', 1.05, 3.72, 6.2, 0.44, {
    fontSize: 20, color: C.cyan, bold: true
  });
  addText(slide, 'Mata kuliah Pemrograman Web', 1.05, 4.27, 6.1, 0.35, {
    fontSize: 14, color: C.muted
  });
  addCard(slide, 8.9, 1.45, 3.65, 3.85, C.panel2);
  addText(slide, 'FOKUS REVIEW', 9.22, 1.82, 2.95, 0.28, {
    fontSize: 10, bold: true, color: C.cyan, charSpacing: 1.1
  });
  addBullets(slide, [
    'Validasi stok',
    'Penanganan kode duplikat',
    'Validasi jumlah pembelian'
  ], 9.22, 2.45, 2.95, 13, 0.72);
  addText(slide, 'Nama  : [Lengkapi manual]\nNIM     : [Lengkapi manual]\nDosen : [Lengkapi manual]', 1.05, 5.55, 6.5, 0.92, {
    fontSize: 12, color: C.muted, breakLine: false, lineSpacingMultiple: 1.15
  });
  addText(slide, 'Disusun untuk Ujian Akhir Semester', 9.18, 5.75, 3.0, 0.42, {
    fontSize: 11, color: C.muted, align: 'center'
  });
}

// 2. Application overview
{
  const slide = addSlide();
  addHeader(slide, '01  ·  Konteks', 'Gambaran umum POS Minimart', 'Aplikasi web untuk mendukung operasional penjualan dan pengelolaan minimarket.');
  const modules = [
    ['Penjualan', 'Pencatatan transaksi kasir'],
    ['Barang & kategori', 'Data produk dan klasifikasi'],
    ['Stok', 'Penyesuaian dan pergerakan barang'],
    ['Pembelian', 'Pencatatan penerimaan dari vendor'],
    ['Laporan', 'Ringkasan transaksi dan aktivitas'],
    ['Pengguna', 'Akses berdasarkan peran']
  ];
  modules.forEach((m, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.66 + col * 4.17;
    const y = 1.93 + row * 1.64;
    addCard(slide, x, y, 3.83, 1.33);
    addText(slide, `0${i + 1}`, x + 0.22, y + 0.18, 0.5, 0.25, {
      fontSize: 10, bold: true, color: C.cyan
    });
    addText(slide, m[0], x + 0.82, y + 0.16, 2.7, 0.32, {
      fontSize: 17, bold: true
    });
    addText(slide, m[1], x + 0.82, y + 0.62, 2.8, 0.38, {
      fontSize: 11, color: C.muted
    });
  });
  addText(slide, 'Fokus presentasi: validasi data dan ketahanan proses pada tiga alur inti.', 0.72, 5.65, 11.8, 0.4, {
    fontSize: 14, color: C.teal, bold: true, align: 'center'
  });
}

// 3. Testing and code review goals
{
  const slide = addSlide();
  addHeader(slide, '02  ·  Metode', 'Tujuan software testing & code review', 'Menghubungkan gejala saat penggunaan dengan bukti implementasi di source code.');
  addCard(slide, 0.7, 1.92, 5.85, 3.95);
  addPill(slide, 'SOFTWARE TESTING', 1.0, 2.2, 1.82, C.cyan);
  addText(slide, 'Memastikan perilaku sesuai kebutuhan', 1.0, 2.75, 5.1, 0.65, {
    fontFace: 'Aptos Display', fontSize: 21, bold: true, valign: 'top'
  });
  addBullets(slide, [
    'Menemukan input dan kondisi yang menghasilkan kegagalan.',
    'Memeriksa validasi, pesan, dan konsistensi hasil.',
    'Uji ulang perubahan tanpa merusak data.'
  ], 1.0, 3.7, 5.0, 13, 0.6);
  addCard(slide, 6.78, 1.92, 5.85, 3.95);
  addPill(slide, 'CODE REVIEW', 7.08, 2.2, 1.42, C.teal);
  addText(slide, 'Menelusuri penyebab pada kode', 7.08, 2.75, 5.1, 0.65, {
    fontFace: 'Aptos Display', fontSize: 21, bold: true, valign: 'top'
  });
  addBullets(slide, [
    'Membandingkan source sebelum dan sesudah.',
    'Memastikan validasi berada di sisi server.',
    'Menilai dampak dan menjelaskan bukti baris kode.'
  ], 7.08, 3.7, 5.0, 13, 0.6);
  addText(slide, 'Sumber perbandingan: source_code/before/ dan source_code/after/.', 0.78, 6.25, 11.8, 0.3, {
    fontSize: 11, color: C.muted, align: 'center'
  });
}

// 4. Three findings
{
  const slide = addSlide();
  addHeader(slide, '03  ·  Temuan', 'Tiga bug yang dibahas', 'Temuan berasal dari pengujian aplikasi dan ditelusuri ke implementasi terkait.');
  addIssueCard(slide, 0.67, 2.0, 1, 'Stok barang\nbisa minus', 'Pengurangan stok tidak membatasi saldo akhir pada nol.', 'INVENTORI');
  addIssueCard(slide, 4.73, 2.0, 2, 'Kode barang\nduplikat', 'Pengguna tidak mendapat penjelasan yang mudah dipahami saat kode sudah dipakai.', 'INPUT');
  addIssueCard(slide, 8.79, 2.0, 3, 'Jumlah pembelian\ntidak wajib', 'Payload pembelian awal dapat diproses tanpa validasi jumlah yang memadai.', 'VALIDASI');
  addText(slide, 'Cakupan presentasi dibatasi pada tiga temuan dan perbaikannya.', 0.76, 6.05, 11.8, 0.45, {
    fontSize: 11, color: C.muted, align: 'center'
  });
}

// 5. Bug 1 explanation
{
  const slide = addSlide();
  addHeader(slide, '04  ·  Bug 1', 'Stok barang dapat menjadi minus', 'Lokasi utama: models/Barang.php · metode updateStok().');
  addCard(slide, 0.72, 1.95, 7.5, 3.96);
  addPill(slide, 'KONDISI AWAL', 1.02, 2.25, 1.35, C.red);
  addText(slide, 'UPDATE stok = stok + jumlah', 1.02, 2.88, 6.6, 0.47, {
    fontFace: 'Consolas', fontSize: 19, color: C.code, bold: true
  });
  addText(slide, 'Tidak ada syarat untuk memastikan saldo akhir tetap ≥ 0.', 1.02, 3.57, 6.45, 0.7, {
    fontSize: 16, color: C.white, valign: 'top'
  });
  addText(slide, 'DAMPAK', 1.02, 4.63, 1.0, 0.25, {
    fontSize: 10, color: C.gold, bold: true, charSpacing: 1
  });
  addText(slide, 'Stok negatif dapat membuat ketersediaan barang dan hasil transaksi tidak konsisten.', 1.02, 4.98, 6.45, 0.57, {
    fontSize: 13, color: C.muted, valign: 'top'
  });
  addCard(slide, 8.52, 1.95, 4.05, 3.96, C.panel2);
  addPill(slide, 'PENYEBAB', 8.82, 2.25, 1.1, C.cyan);
  addBullets(slide, [
    'Model stok menjalankan aritmetika tanpa batas bawah.',
    'Nilai balik lama hanya melihat execute(), bukan apakah stok benar-benar berhasil diubah.'
  ], 8.82, 2.92, 3.25, 13, 1.0);
  addText(slide, 'Bukti: before/models/Barang.php · baris 157–165', 0.78, 6.31, 11.7, 0.28, {
    fontSize: 10, color: C.muted
  });
}

// 6. Bug 1 code comparison
{
  const slide = addSlide();
  addCodeComparison(slide, 1,
    {
      folder: BEFORE_DIR, file: 'models/Barang.php', start: 157, end: 158,
      expected: 'stok = stok + :jumlah WHERE id = :id'
    },
    {
      folder: AFTER_DIR, file: 'models/Barang.php', start: 165, end: 168,
      expected: 'stok + :minimum_check >= 0'
    },
    'Perbaikan menambahkan syarat saldo akhir nonnegatif dan memastikan ada baris yang benar-benar diperbarui.'
  );
}

// 7. Bug 2 explanation
{
  const slide = addSlide();
  addHeader(slide, '05  ·  Bug 2', 'Kode barang duplikat memberi error', 'Lokasi utama: barang.php · handler create dan update.');
  addCard(slide, 0.72, 1.95, 7.5, 3.96);
  addPill(slide, 'KONDISI AWAL', 1.02, 2.25, 1.35, C.red);
  addText(slide, 'Constraint unik menolak kode yang sama, tetapi exception PDO tidak ditangani.', 1.02, 2.88, 6.55, 0.9, {
    fontSize: 17, bold: true, valign: 'top'
  });
  addText(slide, 'PENGALAMAN PENGGUNA', 1.02, 4.12, 2.2, 0.25, {
    fontSize: 10, color: C.gold, bold: true, charSpacing: 0.7
  });
  addText(slide, 'Pesan database/error teknis tidak membantu pengguna memilih kode lain.', 1.02, 4.48, 6.45, 0.58, {
    fontSize: 13, color: C.muted, valign: 'top'
  });
  addCard(slide, 8.52, 1.95, 4.05, 3.96, C.panel2);
  addPill(slide, 'PENYEBAB', 8.82, 2.25, 1.1, C.cyan);
  addBullets(slide, [
    'Insert/update dapat memunculkan duplicate-key error.',
    'Controller lama hanya menangani nilai balik create(), tanpa catch PDOException.'
  ], 8.82, 2.92, 3.25, 13, 1.0);
  addText(slide, 'Constraint unik tetap penting untuk mencegah data duplikat tersimpan.', 0.78, 6.31, 11.7, 0.28, {
    fontSize: 10, color: C.muted
  });
}

// 8. Bug 2 code comparison
{
  const slide = addSlide();
  addCodeComparison(slide, 2,
    {
      folder: BEFORE_DIR, file: 'barang.php', start: 34, end: 41,
      expected: "if ($barang->create())"
    },
    {
      folder: AFTER_DIR, file: 'barang.php', start: 42, end: 49,
      expected: 'Kode barang sudah digunakan.'
    },
    'Kode MySQL 1062 dipetakan ke pesan yang jelas; error teknis dicatat di log server, bukan ditampilkan.'
  );
}

// 9. Bug 3 explanation
{
  const slide = addSlide();
  addHeader(slide, '06  ·  Bug 3', 'Pembelian dapat dikirim tanpa jumlah valid', 'Lokasi utama: pembelian.php · handler POST action=create.');
  addCard(slide, 0.72, 1.95, 7.5, 3.96);
  addPill(slide, 'KONDISI AWAL', 1.02, 2.25, 1.35, C.red);
  addText(slide, 'Server mendekode daftar item lalu langsung melakukan iterasi.', 1.02, 2.88, 6.55, 0.72, {
    fontSize: 17, bold: true, valign: 'top'
  });
  addText(slide, 'Tidak ada pemeriksaan eksplisit bahwa daftar berisi item atau jumlah merupakan integer > 0.', 1.02, 3.83, 6.45, 0.76, {
    fontSize: 14, color: C.muted, valign: 'top'
  });
  addText(slide, 'DAMPAK', 1.02, 4.83, 1.0, 0.25, {
    fontSize: 10, color: C.gold, bold: true, charSpacing: 1
  });
  addText(slide, 'Detail pembelian tidak lengkap atau jumlah tidak valid berisiko masuk ke proses transaksi.', 1.02, 5.16, 6.45, 0.45, {
    fontSize: 12, color: C.muted, valign: 'top'
  });
  addCard(slide, 8.52, 1.95, 4.05, 3.96, C.panel2);
  addPill(slide, 'PENYEBAB', 8.82, 2.25, 1.1, C.cyan);
  addBullets(slide, [
    'HTML min=1 bukan validasi server.',
    'Payload POST dapat dikirim tanpa mengikuti aturan antarmuka.'
  ], 8.82, 2.92, 3.25, 13, 1.0);
  addText(slide, 'Bukti: before/pembelian.php · baris 42–49', 0.78, 6.31, 11.7, 0.28, {
    fontSize: 10, color: C.muted
  });
}

// 10. Bug 3 code comparison
{
  const slide = addSlide();
  addCodeComparison(slide, 3,
    {
      folder: BEFORE_DIR, file: 'pembelian.php', start: 42, end: 43,
      expected: "$items = json_decode($_POST['items'], true);"
    },
    {
      folder: AFTER_DIR, file: 'pembelian.php', start: 39, end: 45,
      expected: '$quantity === false || $quantity < 1'
    },
    'Validasi server kini menolak daftar kosong, format item tidak valid, serta jumlah yang bukan integer positif.'
  );
}

// 11. Retest results
{
  const slide = addSlide();
  addHeader(slide, '07  ·  Verifikasi', 'Hasil pengujian ulang', 'Bedakan pemeriksaan source/sintaks dari uji end-to-end yang menulis ke database.');
  const rows = [
    ['Bug 1 · stok', 'Kondisi stok akhir dibatasi oleh query update.', 'LULUS · pemeriksaan kode'],
    ['Bug 2 · duplikat', 'Duplicate-key 1062 dipetakan ke pesan yang informatif.', 'LULUS · pemeriksaan kode'],
    ['Bug 3 · jumlah', 'Server menolak daftar kosong dan jumlah non-integer / ≤ 0.', 'LULUS · kode + sintaks JS'],
    ['PHP aplikasi', 'php -l untuk 36 file aplikasi.', 'LULUS'],
    ['Uji transaksi DB', 'POST pembelian/perubahan stok/duplikat tidak dijalankan.', 'BELUM · menjaga data aktif']
  ];
  const x = 0.72, y = 2.0, widths = [2.28, 6.15, 3.25];
  const headers = ['AREA', 'HASIL PEMERIKSAAN', 'STATUS'];
  let xx = x;
  headers.forEach((h, i) => {
    addText(slide, h, xx + 0.15, y, widths[i] - 0.2, 0.3, { fontSize: 9, bold: true, color: C.cyan });
    xx += widths[i];
  });
  rows.forEach((row, ri) => {
    const yy = y + 0.48 + ri * 0.78;
    addCard(slide, x, yy, 11.68, 0.65, ri % 2 ? C.panel2 : C.panel);
    let cx = x;
    row.forEach((text, ci) => {
      addText(slide, text, cx + 0.15, yy + 0.12, widths[ci] - 0.28, 0.39, {
        fontSize: ci === 2 ? 10 : 11,
        bold: ci === 0 || ci === 2,
        color: ci === 2 && text.startsWith('BELUM') ? C.gold : (ci === 2 ? C.green : (ci === 0 ? C.white : C.muted)),
        valign: 'mid'
      });
      cx += widths[ci];
    });
  });
  addText(slide, 'Uji manual lanjutan: gunakan database uji/salinan; coba stok tidak cukup, kode duplikat, jumlah kosong, dan jumlah 0.', 0.78, 6.57, 11.75, 0.34, {
    fontSize: 10.5, color: C.muted
  });
}

// 12. Conclusion
{
  const slide = addSlide();
  addHeader(slide, '08  ·  Penutup', 'Kesimpulan', 'Review menghubungkan tiga gejala dengan titik validasi yang perlu diperkuat.');
  addCard(slide, 0.76, 1.95, 7.45, 3.96);
  addBullets(slide, [
    'Stok dijaga agar tidak berubah ke nilai negatif.',
    'Kode barang duplikat mendapat pesan yang dapat ditindaklanjuti.',
    'Jumlah pembelian divalidasi kembali oleh server.'
  ], 1.18, 2.48, 6.55, 15, 0.84);
  addText(slide, 'Pesan utama', 8.65, 2.13, 3.1, 0.35, {
    fontSize: 11, bold: true, color: C.cyan, charSpacing: 0.8
  });
  addText(slide, 'Validasi UI membantu.', 8.65, 2.72, 3.9, 0.4, {
    fontFace: 'Aptos Display', fontSize: 18, bold: true, valign: 'top'
  });
  addText(slide, 'Server memvalidasi data.', 8.65, 3.26, 3.9, 0.4, {
    fontFace: 'Aptos Display', fontSize: 18, bold: true, valign: 'top'
  });
  addText(slide, 'Uji transaksi pada database uji.', 8.65, 4.55, 3.55, 0.32, {
    fontSize: 12, color: C.muted, valign: 'top'
  });
  addText(slide, 'Lakukan sebelum rilis.', 8.65, 4.95, 3.55, 0.32, {
    fontSize: 12, color: C.muted, valign: 'top'
  });
  addText(slide, 'Terima kasih', 0.84, 6.25, 11.6, 0.4, {
    fontFace: 'Aptos Display', fontSize: 19, bold: true, color: C.teal, align: 'center'
  });
}

pptx.writeFile({ fileName: OUTPUT });
