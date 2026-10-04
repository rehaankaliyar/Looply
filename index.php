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
    <meta name="description" content="Beli, jual, dan tukar barang pre-loved di Looply. Beri barang favoritmu cerita baru.">
    <link rel="stylesheet" href="<?= BASE_URL ?>/assets/homepage.css">
    <script type="module" src="<?= BASE_URL ?>/assets/home/home.js"></script>
</head>
<body class="looply-home bg-looply-cream text-looply-black flex flex-col min-h-screen">
    <?php include __DIR__ . '/includes/navbar.php'; ?>

    <main class="flex-1">
        <section class="home-hero" aria-labelledby="home-headline">
            <div class="home-hero-inner">
                <div class="home-copy">
                    <p class="home-eyebrow">Pre-loved. Re-loved.</p>
                    <h1 id="home-headline" class="home-headline">Gaya baru.<br><span>Cerita berlanjut.</span></h1>
                    <p class="home-description">Temukan barang yang kamu suka. Jual yang tak lagi dipakai. Atau tukar untuk cerita baru.</p>
                    <div class="home-actions">
                        <a href="<?= BASE_URL ?>/pages/catalog.php" class="home-button home-button-primary">Jelajahi Catalog <span aria-hidden="true">&rarr;</span></a>
                        <a href="<?= BASE_URL ?>/pages/post-item.php" class="home-button home-button-secondary">Post Item</a>
                    </div>
                    <p class="home-signature">Buy. Sell. Swap. Repeat.</p>
                </div>
                <figure>
                    <div class="fashion-visual">
                        <img class="fashion-still" src="<?= BASE_URL ?>/assets/fashion-still.svg" width="640" height="640" fetchpriority="high" alt="Ilustrasi jaket hijau, kaus, dan tas yang melayang dalam komposisi fashion.">
                        <div class="fashion-renderer" data-fashion-scene></div>
                    </div>
                    <figcaption class="home-art-caption">Barang lama, kemungkinan baru.</figcaption>
                </figure>
            </div>
        </section>

        <section class="home-latest max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div class="flex items-center justify-between mb-8">
                <h2 class="text-2xl font-extrabold text-looply-dark">Baru Ditambahkan</h2>
                <a href="<?= BASE_URL ?>/pages/catalog.php" class="text-sm font-semibold text-looply-dark hover:underline">
                    Lihat Semua &rarr;
                </a>
            </div>

            <?php if (empty($latestItems)): ?>
                <p class="home-empty text-looply-black/50">Belum ada barang yang tersedia.</p>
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

        <section class="home-values bg-white border-t border-black/5">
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
