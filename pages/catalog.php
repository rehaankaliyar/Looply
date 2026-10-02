<?php
require_once __DIR__ . '/../includes/session.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../config/db.php';

$search = trim($_GET['search'] ?? '');
$category = trim($_GET['category'] ?? '');

$sql = "SELECT items.*, users.name AS seller_name, users.is_verified AS seller_verified
        FROM items
        JOIN users ON users.id = items.user_id
        WHERE items.status = 'Tersedia'";
$params = [];

if ($search !== '') {
    $sql .= ' AND items.title LIKE ?';
    $params[] = '%' . $search . '%';
}
if ($category !== '') {
    $sql .= ' AND items.category = ?';
    $params[] = $category;
}

$sql .= ' ORDER BY items.created_at DESC';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$items = $stmt->fetchAll();

$categories = $pdo->query('SELECT DISTINCT category FROM items ORDER BY category')->fetchAll(PDO::FETCH_COLUMN);

$pageTitle = 'Catalog';
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <?php include __DIR__ . '/../includes/head.php'; ?>
</head>
<body class="bg-looply-cream text-looply-black flex flex-col min-h-screen">
    <?php include __DIR__ . '/../includes/navbar.php'; ?>

    <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div class="mb-8">
            <h1 class="text-3xl font-extrabold text-looply-dark">Catalog</h1>
            <p class="text-looply-black/60 mt-1">Temukan barang bekas berkualitas dari komunitas Looply.</p>
        </div>

        <form method="GET" class="flex flex-col sm:flex-row gap-3 mb-8">
            <div class="relative flex-1">
                <i class="fa-solid fa-magnifying-glass absolute left-4 top-1/2 -translate-y-1/2 text-black/30"></i>
                <input type="text" name="search" value="<?= htmlspecialchars($search) ?>"
                    placeholder="Cari nama barang..."
                    class="w-full rounded-full border border-black/10 bg-white pl-11 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light">
            </div>
            <select name="category" onchange="this.form.submit()"
                class="rounded-full border border-black/10 bg-white px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light">
                <option value="">Semua Kategori</option>
                <?php foreach ($categories as $cat): ?>
                    <option value="<?= htmlspecialchars($cat) ?>" <?= $category === $cat ? 'selected' : '' ?>>
                        <?= htmlspecialchars($cat) ?>
                    </option>
                <?php endforeach; ?>
            </select>
            <button type="submit"
                class="bg-looply-dark hover:bg-looply-light text-white font-semibold px-6 py-2.5 rounded-full transition-colors">
                Cari
            </button>
        </form>

        <?php if (empty($items)): ?>
            <div class="text-center py-20 text-looply-black/50">
                <i class="fa-solid fa-box-open text-4xl mb-3"></i>
                <p>Belum ada barang yang cocok.</p>
            </div>
        <?php else: ?>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                <?php foreach ($items as $item): ?>
                    <a href="<?= BASE_URL ?>/pages/item-detail.php?id=<?= $item['id'] ?>"
                       class="bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow overflow-hidden group">
                        <div class="aspect-[4/3] overflow-hidden bg-looply-cream">
                            <img src="<?= htmlspecialchars($item['image'] ?: 'https://placehold.co/400x300') ?>"
                                 alt="<?= htmlspecialchars($item['title']) ?>"
                                 class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
                        </div>
                        <div class="p-4">
                            <div class="flex items-center justify-between mb-2">
                                <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-looply-light/15 text-looply-dark">
                                    <?= htmlspecialchars($item['listing_type']) ?>
                                </span>
                                <?php if ($item['seller_verified']): ?>
                                    <span class="text-xs font-semibold text-looply-dark flex items-center gap-1">
                                        <i class="fa-solid fa-circle-check text-looply-light"></i> Verified
                                    </span>
                                <?php else: ?>
                                    <span class="text-xs font-medium text-black/40 flex items-center gap-1">
                                        <i class="fa-regular fa-circle"></i> Unverified
                                    </span>
                                <?php endif; ?>
                            </div>
                            <h3 class="font-semibold text-looply-black line-clamp-1"><?= htmlspecialchars($item['title']) ?></h3>
                            <p class="text-looply-dark font-bold mt-1">
                                Rp <?= number_format((float) $item['price'], 0, ',', '.') ?>
                            </p>
                            <p class="text-xs text-looply-black/50 mt-1">
                                <?= htmlspecialchars($item['condition_status']) ?> &middot; oleh <?= htmlspecialchars($item['seller_name']) ?>
                            </p>
                        </div>
                    </a>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>
    </main>

    <?php include __DIR__ . '/../includes/footer.php'; ?>
</body>
</html>
