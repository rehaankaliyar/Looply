<?php
require_once __DIR__ . '/includes/session.php';
require_once __DIR__ . '/config/constants.php';
require_once __DIR__ . '/config/db.php';

$latestItems = $pdo->query(
    "SELECT items.*, users.name AS seller_name, users.is_verified AS seller_verified
     FROM items JOIN users ON users.id = items.user_id
     WHERE items.status = 'Tersedia'
     ORDER BY items.created_at DESC
     LIMIT 4"
)->fetchAll();

$pageTitle = 'Home';
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <?php include __DIR__ . '/includes/head.php'; ?>
</head>
<body class="bg-looply-cream text-looply-black flex flex-col min-h-screen">
    <?php include __DIR__ . '/includes/navbar.php'; ?>

    <main class="flex-1">
        <section class="bg-looply-dark text-white">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
                <i class="fa-solid fa-infinity text-looply-light text-5xl"></i>
                <h1 class="text-4xl sm:text-5xl font-extrabold mt-4">Looply</h1>
                <p class="text-lg sm:text-xl text-white/80 mt-3 font-medium">Buy. Sell. Swap. Repeat.</p>
                <p class="max-w-xl mx-auto text-white/70 mt-4">
                    Marketplace tempat kamu jual, beli, dan tukar barang bekas berkualitas dengan mudah dan terpercaya.
                </p>
                <div class="flex items-center justify-center gap-4 mt-8">
                    <a href="<?= BASE_URL ?>/pages/catalog.php"
                       class="bg-looply-light hover:bg-white hover:text-looply-dark text-white font-semibold px-8 py-3 rounded-full transition-colors">
                        Jelajahi Catalog
                    </a>
                    <a href="<?= BASE_URL ?>/pages/post-item.php"
                       class="bg-white/10 hover:bg-white hover:text-looply-dark border border-white/30 text-white font-semibold px-8 py-3 rounded-full transition-colors">
                        Post Item
                    </a>
                </div>
            </div>
        </section>

        <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div class="flex items-center justify-between mb-8">
                <h2 class="text-2xl font-extrabold text-looply-dark">Baru Ditambahkan</h2>
                <a href="<?= BASE_URL ?>/pages/catalog.php" class="text-sm font-semibold text-looply-dark hover:underline">
                    Lihat Semua &rarr;
                </a>
            </div>

            <?php if (empty($latestItems)): ?>
                <p class="text-looply-black/50">Belum ada barang yang tersedia.</p>
            <?php else: ?>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    <?php foreach ($latestItems as $item): ?>
                        <a href="<?= BASE_URL ?>/pages/item-detail.php?id=<?= $item['id'] ?>"
                           class="bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow overflow-hidden group">
                            <div class="aspect-[4/3] overflow-hidden bg-looply-cream">
                                <img src="<?= htmlspecialchars($item['image'] ?: 'https://placehold.co/400x300') ?>"
                                     alt="<?= htmlspecialchars($item['title']) ?>"
                                     class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
                            </div>
                            <div class="p-4">
                                <h3 class="font-semibold text-looply-black line-clamp-1"><?= htmlspecialchars($item['title']) ?></h3>
                                <p class="text-looply-dark font-bold mt-1">
                                    Rp <?= number_format((float) $item['price'], 0, ',', '.') ?>
                                </p>
                            </div>
                        </a>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>
        </section>

        <section class="bg-white border-t border-black/5">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 sm:grid-cols-3 gap-8 text-center">
                <div>
                    <i class="fa-solid fa-cart-shopping text-looply-dark text-3xl mb-3"></i>
                    <h3 class="font-bold text-lg">Buy</h3>
                    <p class="text-looply-black/60 text-sm mt-1">Temukan barang bekas berkualitas dengan harga terbaik.</p>
                </div>
                <div>
                    <i class="fa-solid fa-tag text-looply-dark text-3xl mb-3"></i>
                    <h3 class="font-bold text-lg">Sell</h3>
                    <p class="text-looply-black/60 text-sm mt-1">Jual barangmu yang sudah tidak terpakai dengan cepat.</p>
                </div>
                <div>
                    <i class="fa-solid fa-arrows-rotate text-looply-dark text-3xl mb-3"></i>
                    <h3 class="font-bold text-lg">Swap</h3>
                    <p class="text-looply-black/60 text-sm mt-1">Tukar barang dengan sesama pengguna Looply.</p>
                </div>
            </div>
        </section>
    </main>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
