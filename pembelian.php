<?php
require_once 'config/config.php';
requireRole(['admin', 'gudang']);

require_once 'models/Pembelian.php';
require_once 'models/Vendor.php';
require_once 'models/Barang.php';

$database = new Database();
$db = $database->getConnection();

$pembelian = new Pembelian($db);
$vendor = new Vendor($db);
$barang = new Barang($db);

$message = '';
$message_type = '';

// Handle form submission
if ($_POST) {
    if (isset($_POST['action'])) {
        switch ($_POST['action']) {
            case 'create':
                try {
                    $db->beginTransaction();

                    $submitted_items = json_decode($_POST['items'] ?? '', true);
                    if (!is_array($submitted_items) || $submitted_items === []) {
                        throw new InvalidArgumentException('Pembelian harus memiliki minimal satu barang.');
                    }

                    $items = [];
                    $total_harga = 0;
                    foreach ($submitted_items as $item) {
                        if (!is_array($item)) {
                            throw new InvalidArgumentException('Format barang dalam pembelian tidak valid.');
                        }
                        $barang_id = filter_var($item['id'] ?? null, FILTER_VALIDATE_INT);
                        $quantity = filter_var($item['quantity'] ?? null, FILTER_VALIDATE_INT);
                        $price = $item['price'] ?? null;
                        if ($barang_id === false || $barang_id < 1 ||
                            $quantity === false || $quantity < 1 ||
                            !is_numeric($price) || (float) $price <= 0) {
                            throw new InvalidArgumentException('Barang, jumlah, dan harga harus valid; jumlah harus lebih dari nol.');
                        }

                        $subtotal = $quantity * (float) $price;
                        $items[] = [
                            'id' => $barang_id,
                            'quantity' => $quantity,
                            'price' => (float) $price,
                            'subtotal' => $subtotal
                        ];
                        $total_harga += $subtotal;
                    }
                    
                    // Create pembelian record
                    $pembelian->no_faktur = $pembelian->generateNoFaktur();
                    $pembelian->vendor_id = sanitizeInput($_POST['vendor_id']);
                    $pembelian->user_id = $_SESSION['user_id'];
                    $pembelian->total_harga = $total_harga;
                    $pembelian->tanggal_pembelian = sanitizeInput($_POST['tanggal_pembelian']);
                    $pembelian->status = 'pending';
                    
                    $pembelian_id = $pembelian->create();
                    
                    if (!$pembelian_id) {
                        throw new Exception('Gagal membuat pembelian');
                    }
                    
                    // Process detail pembelian
                    foreach ($items as $item) {
                        // Insert detail pembelian
                        $detail_query = "INSERT INTO detail_pembelian (pembelian_id, barang_id, jumlah, harga_satuan, subtotal) 
                                         VALUES (:pembelian_id, :barang_id, :jumlah, :harga_satuan, :subtotal)";
                        $detail_stmt = $db->prepare($detail_query);
                        $detail_stmt->bindParam(':pembelian_id', $pembelian_id);
                        $detail_stmt->bindParam(':barang_id', $item['id']);
                        $detail_stmt->bindParam(':jumlah', $item['quantity']);
                        $detail_stmt->bindParam(':harga_satuan', $item['price']);
                        $detail_stmt->bindParam(':subtotal', $item['subtotal']);
                        
                        if (!$detail_stmt->execute()) {
                            throw new Exception('Gagal menyimpan detail pembelian');
                        }
                    }
                    
                    $db->commit();
                    $message = 'Pembelian berhasil ditambahkan!';
                    $message_type = 'success';
                    
                } catch (Exception $e) {
                    $db->rollBack();
                    $message = 'Error: ' . $e->getMessage();
                    $message_type = 'error';
                }
                break;
                
            case 'complete':
                $pembelian_id = sanitizeInput($_POST['id']);
                
                try {
                    $db->beginTransaction();
                    
                    // Update status to completed
                    if (!$pembelian->updateStatus($pembelian_id, 'completed')) {
                        throw new InvalidArgumentException('Pembelian tidak ditemukan atau bukan berstatus pending.');
                    }
                    
                    // Update stock
                    $detail_stmt = $pembelian->getDetailPembelian($pembelian_id);
                    while ($row = $detail_stmt->fetch(PDO::FETCH_ASSOC)) {
                        if (!$barang->updateStok($row['barang_id'], $row['jumlah'])) {
                            throw new RuntimeException('Stok barang gagal diperbarui.');
                        }
                    }
                    
                    $db->commit();
                    $message = 'Pembelian berhasil diselesaikan!';
                    $message_type = 'success';
                    
                } catch (Exception $e) {
                    $db->rollBack();
                    $message = 'Error: ' . $e->getMessage();
                    $message_type = 'error';
                }
                break;

            case 'cancel':
                $pembelian_id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
                try {
                    if ($pembelian_id !== false && $pembelian_id > 0 && $pembelian->cancelPending($pembelian_id)) {
                        $message = 'Pembelian pending berhasil dibatalkan.';
                        $message_type = 'success';
                    } else {
                        $message = 'Pembelian tidak ditemukan atau tidak lagi berstatus pending.';
                        $message_type = 'error';
                    }
                } catch (PDOException $e) {
                    error_log('Cancel pembelian failed: ' . $e->getMessage());
                    $message = 'Pembatalan gagal. Pastikan schema database mendukung status cancelled.';
                    $message_type = 'error';
                }
                break;
        }
    }
}

// Get all pembelian
$stmt = $pembelian->readAll();

// Get all vendor for dropdown
$vendor_stmt = $vendor->readAll();
?>

<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pembelian - <?php echo APP_NAME; ?></title>
    <link rel="stylesheet" href="assets/css/style.css">
    <link rel="stylesheet" href="assets/css/dynamic.php">
</head>
<body>
    <div class="main-container">
        <!-- Sidebar -->
       <?php 
        $role = $_SESSION['user_role'];
        require_once 'sidebar.php'; ?>

        <!-- Main Content -->
        <main class="main-content">
            <!-- Top Navigation -->
            <header class="top-nav">
                <h1>Pembelian barang</h1>
                <div class="user-info">
                    <div class="user-avatar">
                        <?php echo strtoupper(substr($_SESSION['nama_lengkap'], 0, 1)); ?>
                    </div>
                    <div class="user-details">
                        <div class="user-name"><?php echo $_SESSION['nama_lengkap']; ?></div>
                        <div class="user-role"><?php echo ucfirst($_SESSION['user_role']); ?></div>
                    </div>
                </div>
            </header>

            <!-- Content -->
            <div class="content">
                <?php if ($message): ?>
                    <div class="alert alert-<?php echo $message_type; ?>">
                        <?php echo $message; ?>
                    </div>
                <?php endif; ?>

                <!-- Add Pembelian Form -->
                <div class="form-container">
                    <h2>Tambah Pembelian Baru</h2>
                    <form method="POST" id="pembelianForm">
                        <input type="hidden" name="action" value="create">
                        <input type="hidden" name="items" id="itemsInput">
                        <input type="hidden" name="total_harga" id="totalHargaInput">
                        
                        <div class="form-row">
                            <div class="form-group">
                                <label for="vendor_id">vendor</label>
                                <select id="vendor_id" name="vendor_id" required>
                                    <option value="">Pilih vendor</option>
                                    <?php while ($row = $vendor_stmt->fetch(PDO::FETCH_ASSOC)): ?>
                                        <option value="<?php echo $row['id']; ?>"><?php echo $row['nama_vendor']; ?></option>
                                    <?php endwhile; ?>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="tanggal_pembelian">Tanggal Pembelian</label>
                                <input type="date" id="tanggal_pembelian" name="tanggal_pembelian" 
                                       value="<?php echo date('Y-m-d'); ?>" required>
                            </div>
                        </div>

                        <!-- Items Section -->
                        <div class="form-group">
                            <label>Items Pembelian</label>
                            <div id="itemsContainer">
                                <div class="item-row" style="display: grid; grid-template-columns: 2fr 1fr 1fr 1fr 1fr; gap: 10px; margin-bottom: 10px; padding: 10px; border: 1px solid #ddd; border-radius: 5px;">
                                    <select class="barang-select" onchange="loadbarangInfo(this)">
                                        <option value="">Pilih barang</option>
                                        <?php 
                                        $barang_stmt = $barang->readAll();
                                        while ($row = $barang_stmt->fetch(PDO::FETCH_ASSOC)): 
                                        ?>
                                            <option value="<?php echo $row['id']; ?>" 
                                                    data-harga="<?php echo $row['harga_beli']; ?>"
                                                    data-nama="<?php echo $row['nama_barang']; ?>">
                                                <?php echo $row['nama_barang']; ?>
                                            </option>
                                        <?php endwhile; ?>
                                    </select>
                                    <input type="number" class="quantity-input" placeholder="Jumlah" min="1" step="1" onchange="calculateSubtotal(this)">
                                    <input type="number" class="price-input" placeholder="Harga" min="0" step="100" onchange="calculateSubtotal(this)">
                                    <input type="number" class="subtotal-input" placeholder="Subtotal" readonly>
                                    <button type="button" onclick="removeItem(this)" class="btn btn-danger btn-sm">Hapus</button>
                                </div>
                            </div>
                            <button type="button" onclick="addItem()" class="btn btn-success">Tambah Item</button>
                        </div>

                        <div class="form-row">
                            <div class="form-group">
                                <label>Total Harga:</label>
                                <input type="text" id="totalDisplay" value="Rp 0" readonly style="font-weight: bold; font-size: 16px;">
                            </div>
                        </div>

                        <button type="submit" class="btn btn-primary">Simpan Pembelian</button>
                    </form>
                </div>

                <!-- Data Pembelian Table -->
                <div class="table-container">
                    <div class="table-header">
                        <h3 class="table-title">Daftar Pembelian</h3>
                    </div>
                    <table class="table">
                        <thead>
                            <tr>
                                <th>No. Faktur</th>
                                <th>vendor</th>
                                <th>Total Harga</th>
                                <th>Tanggal</th>
                                <th>Status</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            <?php while ($row = $stmt->fetch(PDO::FETCH_ASSOC)): ?>
                            <tr>
                                <td><?php echo $row['no_faktur']; ?></td>
                                <td><?php echo $row['nama_vendor']; ?></td>
                                <td><?php echo formatCurrency($row['total_harga']); ?></td>
                                <td><?php echo date('d/m/Y', strtotime($row['tanggal_pembelian'])); ?></td>
                                <td>
                                    <span class="badge <?php echo $row['status'] === 'completed' ? 'badge-success' : ($row['status'] === 'cancelled' ? 'badge-danger' : 'badge-warning'); ?>">
                                        <?php echo ucfirst($row['status']); ?>
                                    </span>
                                </td>
                                <td>
                                    <?php if ($row['status'] === 'pending'): ?>
                                        <form method="POST" style="display: inline;">
                                            <input type="hidden" name="action" value="complete">
                                            <input type="hidden" name="id" value="<?php echo $row['id']; ?>">
                                            <button type="submit" class="btn btn-success btn-sm" 
                                                    onclick="return confirm('Konfirmasi penerimaan barang?')">
                                                Terima
                                            </button>
                                        </form>
                                        <form method="POST" style="display: inline;" onsubmit="return confirm('Batalkan pembelian pending ini?');">
                                            <input type="hidden" name="action" value="cancel">
                                            <input type="hidden" name="id" value="<?php echo $row['id']; ?>">
                                            <button type="submit" class="btn btn-danger btn-sm">Batal Pembelian</button>
                                        </form>
                                    <?php endif; ?>
                                    <button onclick="viewDetail(<?php echo $row['id']; ?>)" 
                                            class="btn btn-info btn-sm">Detail</button>
                                </td>
                            </tr>
                            <?php endwhile; ?>
                        </tbody>
                    </table>
                </div>
            </div>
        </main>
    </div>

    <script>
        let itemCount = 1;

        function addItem() {
            const container = document.getElementById('itemsContainer');
            const newItem = document.createElement('div');
            newItem.className = 'item-row';
            newItem.style.cssText = 'display: grid; grid-template-columns: 2fr 1fr 1fr 1fr 1fr; gap: 10px; margin-bottom: 10px; padding: 10px; border: 1px solid #ddd; border-radius: 5px;';
            
            newItem.innerHTML = `
                <select class="barang-select" onchange="loadbarangInfo(this)">
                    <option value="">Pilih barang</option>
                    ${document.querySelector('.barang-select').innerHTML}
                </select>
                <input type="number" class="quantity-input" placeholder="Jumlah" min="1" step="1" onchange="calculateSubtotal(this)">
                <input type="number" class="price-input" placeholder="Harga" min="0" step="100" onchange="calculateSubtotal(this)">
                <input type="number" class="subtotal-input" placeholder="Subtotal" readonly>
                <button type="button" onclick="removeItem(this)" class="btn btn-danger btn-sm">Hapus</button>
            `;
            
            container.appendChild(newItem);
            itemCount++;
        }

        function removeItem(button) {
            if (document.querySelectorAll('.item-row').length > 1) {
                button.parentElement.remove();
                calculateTotal();
            } else {
                alert('Minimal harus ada 1 item');
            }
        }

        function loadbarangInfo(select) {
            const option = select.options[select.selectedIndex];
            if (option.value) {
                const priceInput = select.parentElement.querySelector('.price-input');
                priceInput.value = option.dataset.harga;
                calculateSubtotal(select);
            }
        }

        function calculateSubtotal(element) {
            const row = element.parentElement;
            const quantity = parseFloat(row.querySelector('.quantity-input').value) || 0;
            const price = parseFloat(row.querySelector('.price-input').value) || 0;
            const subtotal = quantity * price;
            
            row.querySelector('.subtotal-input').value = subtotal;
            calculateTotal();
        }

        function calculateTotal() {
            let total = 0;
            const items = [];
            
            document.querySelectorAll('.item-row').forEach(row => {
                const select = row.querySelector('.barang-select');
                const quantity = parseFloat(row.querySelector('.quantity-input').value) || 0;
                const price = parseFloat(row.querySelector('.price-input').value) || 0;
                const subtotal = quantity * price;
                
                if (select.value && quantity > 0 && price > 0) {
                    total += subtotal;
                    items.push({
                        id: select.value,
                        quantity: quantity,
                        price: price,
                        subtotal: subtotal
                    });
                }
            });
            
            document.getElementById('totalDisplay').value = 'Rp ' + total.toLocaleString('id-ID');
            document.getElementById('totalHargaInput').value = total;
            document.getElementById('itemsInput').value = JSON.stringify(items);
        }

        function viewDetail(id) {
            // Implement detail view modal or redirect
            alert('Detail pembelian ID: ' + id);
        }

        // Initialize
        document.addEventListener('DOMContentLoaded', function() {
            calculateTotal();
        });

        document.getElementById('pembelianForm').addEventListener('submit', function(event) {
            calculateTotal();

            let hasItem = false;
            for (const row of document.querySelectorAll('.item-row')) {
                const barangId = row.querySelector('.barang-select').value;
                const quantityValue = row.querySelector('.quantity-input').value;
                const priceValue = row.querySelector('.price-input').value;
                if (!barangId && !quantityValue && !priceValue) {
                    continue;
                }

                const quantity = Number(quantityValue);
                const price = Number(priceValue);
                if (!barangId || !Number.isInteger(quantity) || quantity <= 0 ||
                    !Number.isFinite(price) || price <= 0) {
                    event.preventDefault();
                    alert('Pilih barang dan masukkan jumlah bilangan bulat lebih dari nol serta harga yang valid.');
                    return;
                }
                hasItem = true;
            }

            if (!hasItem) {
                event.preventDefault();
                alert('Tambahkan minimal satu barang dengan jumlah pembelian yang valid.');
            }
        });
    </script>
</body>
</html>
