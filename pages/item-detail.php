<?php
require_once __DIR__ . '/../includes/session.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../config/db.php';

$id = (int) ($_GET['id'] ?? 0);

$stmt = $pdo->prepare(
    "SELECT items.*, users.name AS seller_name, users.is_verified AS seller_verified
     FROM items JOIN users ON users.id = items.user_id
     WHERE items.id = ?"
);
$stmt->execute([$id]);
$item = $stmt->fetch();

if (!$item) {
    header('Location: ' . BASE_URL . '/pages/catalog.php');
    exit;
}

$pageTitle = $item['title'];
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <?php include __DIR__ . '/../includes/head.php'; ?>
</head>
<body class="bg-looply-cream text-looply-black flex flex-col min-h-screen">
    <?php include __DIR__ . '/../includes/navbar.php'; ?>

    <main class="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <a href="<?= BASE_URL ?>/pages/catalog.php" class="inline-flex items-center gap-2 text-sm text-looply-dark/70 hover:text-looply-dark mb-6">
            <i class="fa-solid fa-arrow-left"></i> Kembali ke Catalog
        </a>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-10">
            <div class="rounded-2xl overflow-hidden bg-white shadow-sm aspect-[4/3]">
                <img src="<?= htmlspecialchars($item['image'] ?: 'https://placehold.co/600x450') ?>"
                     alt="<?= htmlspecialchars($item['title']) ?>"
                     class="w-full h-full object-cover">
            </div>

            <div>
                <div class="flex items-center gap-2 mb-3">
                    <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-looply-light/15 text-looply-dark">
                        <?= htmlspecialchars($item['listing_type']) ?>
                    </span>
                    <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-black/5 text-looply-black/70">
                        <?= htmlspecialchars($item['condition_status']) ?>
                    </span>
                </div>

                <h1 class="text-3xl font-extrabold text-looply-dark"><?= htmlspecialchars($item['title']) ?></h1>
                <p class="text-2xl font-bold text-looply-black mt-2">
                    Rp <?= number_format((float) $item['price'], 0, ',', '.') ?>
                </p>

                <div class="flex items-center gap-2 mt-4 text-sm text-looply-black/70">
                    <i class="fa-solid fa-user-circle text-looply-dark"></i>
                    <span>Dijual oleh <strong><?= htmlspecialchars($item['seller_name']) ?></strong></span>
                    <?php if ($item['seller_verified']): ?>
                        <span class="inline-flex items-center gap-1 text-looply-dark font-semibold">
                            <i class="fa-solid fa-circle-check text-looply-light"></i> Verified
                        </span>
                    <?php else: ?>
                        <span class="inline-flex items-center gap-1 text-black/40">
                            <i class="fa-regular fa-circle"></i> Unverified
                        </span>
                    <?php endif; ?>
                </div>

                <p class="text-looply-black/70 leading-relaxed mt-6">
                    <?= nl2br(htmlspecialchars($item['description'])) ?>
                </p>

                <div class="flex flex-wrap gap-3 mt-8">
                    <button type="button"
                        class="flex-1 min-w-[140px] bg-looply-dark hover:bg-looply-light text-white font-semibold px-6 py-3 rounded-full transition-colors">
                        <i class="fa-solid fa-bag-shopping mr-2"></i> Buy
                    </button>
                    <button type="button"
                        class="flex-1 min-w-[140px] bg-white border border-looply-dark text-looply-dark hover:bg-looply-cream font-semibold px-6 py-3 rounded-full transition-colors">
                        <i class="fa-solid fa-handshake mr-2"></i> Offer
                    </button>
                    <button type="button"
                        class="flex-1 min-w-[140px] bg-white border border-looply-dark text-looply-dark hover:bg-looply-cream font-semibold px-6 py-3 rounded-full transition-colors">
                        <i class="fa-solid fa-arrows-rotate mr-2"></i> Swap
                    </button>
                </div>
                <p class="text-xs text-looply-black/40 mt-3">
                    * Fitur transaksi Buy/Offer/Swap masih dalam pengembangan.
                </p>
            </div>
        </div>
    </main>

    <?php include __DIR__ . '/../includes/footer.php'; ?>
</body>
</html>
