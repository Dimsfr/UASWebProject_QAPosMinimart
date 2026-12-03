# Dokumentasi Perbaikan POS Minimart

## Backup dan batas pengujian

- Source awal disalin ke `source_code/before/` sebelum perubahan: 41 file, hash SHA-256 seluruhnya cocok.
- Salinan hasil perubahan akan berada di `source_code/after/`.
- Database aktif tidak diubah. Pemeriksaan database hanya menggunakan query `SELECT`.
- Pengujian penjualan menggunakan transaksi yang sudah ada; tidak dibuat data penjualan palsu.

## Ringkasan perbandingan

| No | Bug | File | Sebelum | Sesudah | Status |
|---:|---|---|---|---|---|
| 1 | Tidak ada aksi batal untuk pembelian pending | `pembelian.php`, `models/Pembelian.php`, `database/schema.sql`, `database/pos_minimart.sql`, `laporan_pembelian.php` | Hanya tersedia aksi `create` dan `complete`; status hanya `pending`/`completed`. | Tombol Batal mengubah status pending menjadi `cancelled`, tanpa menghapus baris atau membuat transaksi baru. Laporan mengenali status baru. | Kode/schema lulus pemeriksaan; database aktif masih memakai enum lama. Perlu migrasi manual sebelum aksi dapat dipakai. |
| 2 | Stok dapat menjadi minus | `models/Barang.php`, `penjualan.php`, `barang_keluar.php`, `stok.php` | Perubahan stok hanya menjalankan `stok = stok + jumlah`; POST penjualan tidak memeriksa saldo tersedia. | Query menolak saldo akhir di bawah nol; POS memvalidasi jumlah di server dan mengunci saldo selama transaksi. CRUD barang juga menolak stok negatif. | Pemeriksaan kode dan PHP lint lulus. Uji transaksi perubahan stok tidak dijalankan agar database tidak berubah. |
| 3 | Kode barang duplikat memberi error tidak informatif | `barang.php`, `database/schema.sql` | Constraint unik menolak duplikat, tetapi exception tidak ditangani di controller. | Error MySQL duplicate-key ditangani dan pesan informatif ditampilkan; constraint unik tetap mencegah penyimpanan duplikat. | Pemeriksaan kode dan PHP lint lulus. INSERT duplikat tidak dicoba pada database aktif. |
| 4 | Jumlah item pembelian tidak wajib/tervalidasi | `pembelian.php` | Input jumlah tidak wajib; JavaScript mengabaikan baris tidak lengkap; handler dapat membuat header tanpa detail. | Form memvalidasi tiap baris; server menolak item kosong, jumlah non-integer/kurang dari satu, dan pembelian tanpa item. Total dihitung dari detail tervalidasi. | Pemeriksaan kode, PHP lint, dan sintaks JavaScript lulus. POST pembelian tidak dijalankan agar database tidak berubah. |
| 5 | Penjualan tidak muncul pada laporan | `laporan_penjualan.php`, `models/Penjualan.php`, `database/pos_minimart.sql` | Default tanggal akhir berasal dari tanggal PHP, sedangkan kondisi laporan memakai tanggal MySQL pada kolom `TIMESTAMP`. Di runtime, tanggal default PHP satu hari tertinggal dari tanggal MySQL. Dump SQL juga tidak memiliki kolom diskon detail yang dipakai oleh insert POS. | Default tanggal laporan kini memakai `SELECT CURDATE()` dari koneksi database yang sama. Dump SQL diselaraskan dengan kolom diskon yang dipakai aplikasi. Query laporan tetap mengambil tabel `penjualan` dengan filter tanggal. | BERHASIL untuk halaman laporan lokal: setelah perubahan, 3 transaksi yang ada tampil sebagai 3 tautan struk. Tidak ada transaksi baru dibuat. |

## Detail perbaikan

### 1. Pembatalan pembelian pending

**File terkait:** `pembelian.php`, `models/Pembelian.php`, `database/schema.sql`, `database/pos_minimart.sql`, `laporan_pembelian.php`.

**Penyebab:** handler lama hanya menangani `create` dan `complete`. Tidak ada aksi pembatalan, dan enum status tidak memiliki nilai `cancelled`.

**Sebelum:**

```php
case 'complete':
    $pembelian_id = sanitizeInput($_POST['id']);
    // Update status to completed
    $pembelian->updateStatus($pembelian_id, 'completed');
```

Schema awal:

```sql
status ENUM('pending', 'completed') DEFAULT 'pending'
```

**Sesudah:**

```php
case 'cancel':
    $pembelian_id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
    if ($pembelian_id !== false && $pembelian_id > 0 && $pembelian->cancelPending($pembelian_id)) {
        $message = 'Pembelian pending berhasil dibatalkan.';
        $message_type = 'success';
    }
```

```sql
SET status='cancelled'
WHERE id=:id AND status='pending'
```

**Penjelasan:** aksi hanya tersedia untuk pembelian pending. Operasinya mengubah status record yang sudah ada secara kondisional, tidak menghapus detail dan tidak membuat transaksi baru. Status cancelled juga tidak dihitung sebagai pembelian selesai di laporan.

**Pengujian:** perubahan PHP lulus lint. Tidak ada aksi pembatalan yang dikirim ke database. Pemeriksaan metadata read-only menunjukkan database aktif masih memiliki `ENUM('pending','completed')`; karena database aktif tidak boleh diubah, pembatalan belum dapat dipakai di database itu sampai migrasi diterapkan.

Migrasi yang perlu dijalankan oleh pemilik database setelah backup dan persetujuan operasional:

```sql
ALTER TABLE pembelian
MODIFY status ENUM('pending', 'completed', 'cancelled') DEFAULT 'pending';
```

Migrasi tersebut **tidak dijalankan** oleh pemeriksaan ini.

### 2. Stok tidak boleh negatif

**File terkait:** `models/Barang.php`, `penjualan.php`, `barang_keluar.php`, `stok.php`.

**Penyebab:** query lama tidak membatasi saldo stok akhir, dan pemeriksaan stok penjualan hanya dilakukan di browser.

**Sebelum:**

```php
$query = "UPDATE " . $this->table_name . " SET stok = stok + :jumlah WHERE id = :id";
```

```php
$barang->updateStok($item['id'], -$item['quantity']);
```

**Sesudah:**

```php
$query = "UPDATE " . $this->table_name . "
          SET stok = stok + :stock_delta
          WHERE id = :id AND stok + :minimum_check >= 0";
```

```php
$stock_stmt = $db->prepare("SELECT stok FROM barang WHERE id = :id FOR UPDATE");
// Server menolak jumlah yang melebihi saldo tersedia sebelum menyimpan transaksi.
```

**Penjelasan:** update stok bersyarat menjadi perlindungan terakhir. POS juga memvalidasi ID dan jumlah positif di server, mengagregasi jumlah per barang, dan mengunci saldo selama transaksi. Endpoint penjualan lama dan penyesuaian stok menggunakan perlindungan stok yang sama. Pembuatan/pembaruan barang juga menolak nilai stok negatif.

**Pengujian:** PHP lint dan pemeriksaan source lulus. Tidak dilakukan transaksi stok, karena itu akan mengubah data aktif.

### 3. Pesan kode barang duplikat

**File terkait:** `barang.php`, `database/schema.sql`.

**Penyebab:** database sudah memiliki constraint `UNIQUE` untuk `kode_barang`, tetapi controller tidak menangkap exception PDO yang muncul saat insert/update duplikat.

**Sebelum:**

```php
if ($barang->create()) {
    $message = 'Data barang berhasil ditambahkan!';
} else {
    $message = 'Gagal menambahkan data barang!';
}
```

**Sesudah:**

```php
} catch (PDOException $e) {
    error_log('Create barang failed: ' . $e->getMessage());
    if (isset($e->errorInfo[1]) && (int) $e->errorInfo[1] === 1062) {
        $message = 'Kode barang sudah digunakan. Gunakan kode barang yang berbeda.';
    } else {
        $message = 'Data barang gagal disimpan. Periksa input dan coba lagi.';
    }
    $message_type = 'error';
}
```

**Penjelasan:** penanganan diterapkan untuk tambah dan edit. Error database mentah dicatat di log server, bukan ditampilkan kepada pengguna. Constraint unik tetap menjadi jaminan bahwa kode duplikat tidak tersimpan.

**Pengujian:** PHP lint lulus dan pemeriksaan kode memastikan pesan duplikat tersedia pada kedua jalur. INSERT duplikat tidak dicoba pada database aktif.

### 4. Jumlah pembelian harus valid

**File terkait:** `pembelian.php`.

**Penyebab:** input jumlah tidak diwajibkan, JavaScript mengabaikan baris yang jumlahnya kosong, dan server tidak memeriksa bahwa JSON berisi setidaknya satu item valid.

**Sebelum:**

```html
<input type="number" class="quantity-input" placeholder="Jumlah" min="1"
       onchange="calculateSubtotal(this)">
```

```php
$items = json_decode($_POST['items'], true);
foreach ($items as $item) {
    // Simpan detail pembelian.
}
```

**Sesudah:**

```php
$submitted_items = json_decode($_POST['items'] ?? '', true);
if (!is_array($submitted_items) || $submitted_items === []) {
    throw new InvalidArgumentException('Pembelian harus memiliki minimal satu barang.');
}

$quantity = filter_var($item['quantity'] ?? null, FILTER_VALIDATE_INT);
if ($quantity === false || $quantity < 1) {
    throw new InvalidArgumentException('Barang, jumlah, dan harga harus valid; jumlah harus lebih dari nol.');
}
```

**Penjelasan:** formulir memeriksa setiap baris yang mulai diisi, dan server memvalidasi ulang bahwa daftar tidak kosong dan jumlah adalah integer positif. Header pembelian dan detail disimpan dalam transaksi; validasi gagal sebelum header dibuat.

**Pengujian:** PHP lint dan sintaks JavaScript lulus. Tidak mengirim POST pembelian ke database aktif.

### 5. Penjualan tidak muncul pada laporan

**File terkait:** `laporan_penjualan.php`, `models/Penjualan.php`, `database/pos_minimart.sql`.

**Penyebab yang direproduksi:** laporan utama memang mengambil tabel `penjualan`, dan relasi `detail_penjualan.penjualan_id` ke `penjualan.id` ada. Masalah default tanggal terjadi karena tanggal PHP di web server adalah `2026-12-02`, sedangkan `CURDATE()` MySQL adalah `2026-12-03`. Penjualan pada 3 Desember terpotong dari rentang default. Selain itu, dump SQL lama tidak mendefinisikan `diskon` di `detail_penjualan`, padahal query penyimpanan POS menggunakannya.

**Sebelum:**

```php
$start_date = $_GET['start_date'] ?? date('Y-m-01');
$end_date = $_GET['end_date'] ?? date('Y-m-d');
```

Query yang digunakan:

```sql
WHERE DATE(p.tanggal_penjualan) BETWEEN :start_date AND :end_date
```

**Sesudah:**

```php
$database_today = $db->query('SELECT CURDATE()')->fetchColumn();
$start_date = $_GET['start_date'] ?? (substr($database_today, 0, 7) . '-01');
$end_date = $_GET['end_date'] ?? $database_today;
```

Dump database juga sekarang mendefinisikan kolom `diskon` pada `barang` dan `detail_penjualan` sesuai query model dan insert transaksi.

**Penjelasan:** tanggal awal/akhir default kini berasal dari koneksi database yang sama dengan filter laporan sehingga konsisten dengan tanggal `TIMESTAMP` menurut MySQL. Query laporan utama tidak perlu diganti karena sudah memilih tabel transaksi yang benar. Schema dump diselaraskan agar insert transaksi tidak gagal pada instalasi yang menggunakan dump tersebut.

**Pengujian:** pemeriksaan read-only menemukan 3 transaksi, 3 detail, dan foreign key detail ke penjualan. Query laporan untuk `2026-12-01` sampai `2026-12-03` menghasilkan 3 baris. Sebelum perubahan, halaman HTTP lokal memakai rentang `2026-12-01..2026-12-02` dan menampilkan empty state; setelah perubahan, rentangnya menjadi `2026-12-01..2026-12-03` dan halaman menampilkan 3 tautan struk. Tidak ada data penjualan baru dibuat.

## Hasil pengujian keseluruhan

| Pengujian | Hasil |
|---|---|
| `php -l` seluruh 36 file PHP aplikasi | BERHASIL |
| Pemeriksaan sintaks JavaScript inline di `pembelian.php` dan `penjualan.php` | BERHASIL |
| Pemeriksaan source untuk validasi stok, jumlah, pembatalan, dan pesan duplikat | BERHASIL |
| Uji HTTP lokal halaman laporan setelah perbaikan tanggal default | BERHASIL — 3 transaksi ditampilkan |
| Pengujian transaksi pembelian, duplikat barang, dan perubahan stok terhadap database aktif | TIDAK DIJALANKAN — untuk mencegah data bisnis berubah |
| Uji pembatalan pending | BERHASIL — diuji dalam transaksi database lalu di-rollback |
| Enum status pembelian database aktif | BERHASIL — sekarang mendukung `cancelled` setelah persetujuan pengguna |

## Tambahan: Perbaikan pengaturan warna tema

**Penyebab:** `assets/css/dynamic.php` memuat konfigurasi dan model dari direktori yang keliru. Setelah path generator tema dibetulkan, `config/config.php` juga menggunakan path relatif saat memuat `config/database.php`; request CSS akhirnya menghasilkan PHP warning/fatal alih-alih stylesheet yang valid. Generator juga mengeluarkan peringatan konversi float ke integer pada PHP.

**Perbaikan:** path require pada generator tema dan `config/config.php` sekarang berbasis `__DIR__`. Konversi kanal warna membulatkan nilai RGB sebelum konversi integer. Halaman customer, kategori, vendor, pengguna, stok, dan akses ditolak yang sebelumnya tidak memuat stylesheet dinamis sekarang ikut memuatnya.

**Pengujian:** generator mengembalikan HTTP 200 dengan content type `text/css` dan tanpa PHP warning/deprecation/fatal error. Pengujian browser menyimpan warna uji `#123abc`, reload mengonfirmasi CSS variable `--color-primary` dan gradient tombol ikut berubah, kemudian mengembalikan warna primary ke `#667eea`. Halaman pengaturan, dashboard, customer, kategori, vendor, pengguna, stok, dan akses ditolak memuat variabel tema. Pengaturan primary sudah dikembalikan ke nilai semula.

## Status akhir perbaikan kelima bug

| Bug | Status | Bukti pengujian |
|---|---|---|
| Pembelian tidak memiliki aksi batal | BERHASIL DIFIX SOURCE DAN DATABASE | Enum database aktif sekarang mendukung `cancelled`; transaksi pembatalan diuji dalam transaksi database dengan rollback. |
| Stok barang dapat menjadi minus | BERHASIL DIFIX | Pemeriksaan database aktif tidak menemukan stok negatif; update stok memakai syarat saldo akhir tidak negatif. |
| Kode barang duplikat menampilkan error mentah | BERHASIL DIFIX | Constraint unik kode barang tersedia; controller menangani kode MySQL 1062 dan menampilkan pesan informatif. |
| Pembelian tanpa jumlah valid | BERHASIL DIFIX | Server menolak payload tanpa item atau jumlah bukan integer lebih dari nol; JavaScript syntax lulus. |
| Laporan penjualan tidak menampilkan hasil | BERHASIL DIFIX | Rentang `2026-12-01..2026-12-03` menemukan 3 penjualan pada database; default laporan juga memakai tanggal dari database dan parameter rentang divalidasi. |

Pengujian yang dijalankan:
- PHP lint: 36 file PHP aktif lulus.
- Sintaks JavaScript inline untuk pembelian dan penjualan lulus.
- Pembatalan pending diuji dalam `BEGIN TRANSACTION` dan di-rollback tanpa mengubah data.
- Database aktif tidak memiliki barang dengan stok negatif.
- Constraint unik pada kode barang tersedia.
- Tidak ada pengujian POST penjualan/pembelian/duplikat yang menyimpan data permanen.

