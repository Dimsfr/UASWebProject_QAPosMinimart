<?php
class Barang_keluar {
    private $conn;
    private $table_name = "barang_keluar";

    public $id;
    public $no_transaksi;
    public $user_id;
    public $total_jumlah;
    public $note;
    public $tanggal_barang_keluar;

    public function __construct($db) {
        $this->conn = $db;
    }

    public function create() {
        $query = "INSERT INTO " . $this->table_name . "
                  SET no_transaksi=:no_transaksi, user_id=:user_id, customer_id=:customer_id, 
                      diskon=:diskon, ppn=:ppn, total_jumlah=:total_jumlah, 
                      total_bayar=:total_bayar, kembalian=:kembalian, note=:note";

        $stmt = $this->conn->prepare($query);

        $this->no_transaksi = htmlspecialchars(strip_tags($this->no_transaksi));
        $this->user_id = htmlspecialchars(strip_tags($this->user_id));
        $this->total_jumlah = htmlspecialchars(strip_tags($this->total_jumlah));
        $this->note = !empty($this->note) ? htmlspecialchars(strip_tags($this->note)) : null;

        $stmt->bindParam(':no_transaksi', $this->no_transaksi);
        $stmt->bindParam(':user_id', $this->user_id);
        $stmt->bindParam(':total_jumlah', $this->total_jumlah);
        $stmt->bindParam(':note', $this->note);

        if ($stmt->execute()) {
            return true;
        }
        return false;
    }

    public function readAll() {
        $query = "SELECT p.*, u.nama_lengkap as kasir
                  FROM " . $this->table_name . " p
                  LEFT JOIN users u ON p.user_id = u.id
                  ORDER BY p.tanggal_barang_keluar DESC";

        $stmt = $this->conn->prepare($query);
        $stmt->execute();

        return $stmt;
    }

    public function readOne() {
        $query = "SELECT p.*, u.nama_lengkap as kasir
                  FROM " . $this->table_name . " p
                  LEFT JOIN users u ON p.user_id = u.id
                  WHERE p.id = :id";

        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(':id', $this->id);
        $stmt->execute();

        if ($stmt->rowCount() > 0) {
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            $this->no_transaksi = $row['no_transaksi'];
            $this->user_id = $row['user_id'];
            $this->total_jumlah = $row['total_jumlah'];
            $this->note = $row['note'];
            $this->tanggal_barang_keluar = $row['tanggal_barang_keluar'];
            return true;
        }
        return false;
    }

    public function readRecent($limit = 10) {
        $query = "SELECT p.*, u.nama_lengkap as kasir
                  FROM " . $this->table_name . " p
                  LEFT JOIN users u ON p.user_id = u.id
                  ORDER BY p.tanggal_barang_keluar DESC
                  LIMIT :limit";

        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();

        return $stmt;
    }

    public function getDetailbarang_keluar($barang_keluar_id) {
        $query = "SELECT dp.*, o.nama_barang, o.kode_barang
                  FROM detail_barang_keluar dp
                  LEFT JOIN barang o ON dp.barang_id = o.id
                  WHERE dp.barang_keluar_id = :barang_keluar_id";

        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(':barang_keluar_id', $barang_keluar_id);
        $stmt->execute();

        return $stmt;
    }

    public function getTotalbarang_keluarHari() {
        $query = "SELECT COALESCE(SUM(total_jumlah), 0) as total 
                  FROM " . $this->table_name . " 
                  WHERE DATE(tanggal_barang_keluar) = CURDATE()";
        $stmt = $this->conn->prepare($query);
        $stmt->execute();
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row['total'];
    }

    public function getTotalbarang_keluarBulan() {
        $query = "SELECT COALESCE(SUM(total_jumlah), 0) as total 
                  FROM " . $this->table_name . " 
                  WHERE MONTH(tanggal_barang_keluar) = MONTH(CURDATE()) 
                  AND YEAR(tanggal_barang_keluar) = YEAR(CURDATE())";
        $stmt = $this->conn->prepare($query);
        $stmt->execute();
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row['total'];
    }

    public function getTotalTransaksiHari() {
        $query = "SELECT COUNT(*) as total 
                  FROM " . $this->table_name . " 
                  WHERE DATE(tanggal_barang_keluar) = CURDATE()";
        $stmt = $this->conn->prepare($query);
        $stmt->execute();
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row['total'];
    }

    public function getLaporanbarang_keluar($start_date, $end_date) {
        $query = "SELECT p.*, u.nama_lengkap as kasir
                  FROM " . $this->table_name . " p
                  LEFT JOIN users u ON p.user_id = u.id
                  WHERE DATE(p.tanggal_barang_keluar) BETWEEN :start_date AND :end_date
                  ORDER BY p.tanggal_barang_keluar DESC";

        $stmt = $this->conn->prepare($query);
        $stmt->bindParam(':start_date', $start_date);
        $stmt->bindParam(':end_date', $end_date);
        $stmt->execute();

        return $stmt;
    }

    public function generateNoTransaksi() {
        $query = "SELECT COUNT(*) as count FROM " . $this->table_name . " 
                  WHERE DATE(tanggal_barang_keluar) = CURDATE()";
        $stmt = $this->conn->prepare($query);
        $stmt->execute();
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        
        $count = $row['count'] + 1;
        $no_transaksi = 'TRX' . date('Ymd') . str_pad($count, 4, '0', STR_PAD_LEFT);
        
        return $no_transaksi;
    }
}
?>
