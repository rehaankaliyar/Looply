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
<html lang="en">
<head>
    <?php include __DIR__ . '/includes/head.php'; ?>
</head>
<body class="bg-looply-cream text-looply-black flex flex-col min-h-screen">
    <?php include __DIR__ . '/includes/navbar.php'; ?>

    <style>
        .ribbon-track { animation: looply-scroll 22s linear infinite; }
        @keyframes looply-scroll { to { transform: translateX(-50%); } }
        @media (prefers-reduced-motion: reduce) { .ribbon-track { animation: none; } }

        .loop-pattern {
            background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='48' viewBox='0 0 72 48'%3E%3Ccircle cx='27' cy='24' r='11' fill='none' stroke='%23F7F6EF' stroke-width='2'/%3E%3Ccircle cx='45' cy='24' r='11' fill='none' stroke='%23F7F6EF' stroke-width='2'/%3E%3C/svg%3E");
            background-repeat: repeat;
            background-size: 190px 128px;
            transform: rotate(-14deg) scale(1.3);
            transform-origin: center;
            -webkit-mask-image: radial-gradient(ellipse at center, transparent 20%, black 75%);
            mask-image: radial-gradient(ellipse at center, transparent 20%, black 75%);
        }
    </style>

    <main class="flex-1">
        <div class="bg-looply-dark/90 overflow-hidden whitespace-nowrap py-2 border-t border-white/10">
            <div class="ribbon-track flex w-max">
                <div class="flex shrink-0">
                    <?php for ($i = 0; $i < 10; $i++): ?>
                        <span class="text-xs font-bold tracking-wide text-white px-5">BUY &#8635; SELL &#8635; SWAP &#8635; REPEAT</span>
                    <?php endfor; ?>
                </div>
                <div class="flex shrink-0" aria-hidden="true">
                    <?php for ($i = 0; $i < 10; $i++): ?>
                        <span class="text-xs font-bold tracking-wide text-white px-5">BUY &#8635; SELL &#8635; SWAP &#8635; REPEAT</span>
                    <?php endfor; ?>
                </div>
            </div>
        </div>

        <section class="bg-looply-dark text-white relative overflow-hidden">
            <div class="loop-pattern absolute -inset-16 opacity-[0.12] pointer-events-none"></div>
            <div class="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                <div>
                    <h1 class="text-4xl sm:text-5xl font-extrabold leading-[1.05]">Your stuff deserves<br>another story.</h1>
                    <p class="max-w-md text-white/70 mt-5">
                        Looply is the marketplace where you can buy, sell, and swap quality pre-loved items &mdash; easily, and reliably.
                    </p>
                    <div class="flex items-center gap-4 mt-8">
                        <a href="<?= BASE_URL ?>/pages/catalog.php"
                           class="bg-looply-light hover:bg-white hover:text-looply-dark text-white font-semibold px-8 py-3 rounded-full transition-colors">
                            Explore Catalog
                        </a>
                        <a href="<?= BASE_URL ?>/pages/post-item.php"
                           class="bg-white/10 hover:bg-white hover:text-looply-dark border border-white/30 text-white font-semibold px-8 py-3 rounded-full transition-colors">
                            Sell an Item
                        </a>
                    </div>
                </div>

                <div class="relative mx-auto w-full max-w-sm aspect-square">
                    <svg viewBox="0 0 300 300" class="w-full h-full">
                        <circle cx="150" cy="150" r="118" fill="none" stroke="#5FA37A" stroke-width="1.5" stroke-dasharray="1 10" stroke-linecap="round" opacity="0.4"/>
                        <path d="M150 32 A118 118 0 0 1 252 195" fill="none" stroke="#F7F6EF" stroke-width="2.5" stroke-linecap="round"/>
                        <path d="M252 195 A118 118 0 0 1 48 195" fill="none" stroke="#5FA37A" stroke-width="2.5" stroke-linecap="round"/>
                        <path d="M48 195 A118 118 0 0 1 150 32" fill="none" stroke="#F7F6EF" stroke-width="2.5" stroke-linecap="round" opacity="0.4"/>
                    </svg>
                    <div class="absolute flex flex-col items-center gap-1" style="top:8%; left:50%; transform:translate(-50%,-50%);">
                        <div class="w-11 h-11 rounded-full bg-looply-light flex items-center justify-center font-bold text-sm">A</div>
                        <span class="text-xs font-semibold text-white/80">User A</span>
                    </div>
                    <div class="absolute flex flex-col items-center gap-1" style="top:65%; left:85%; transform:translate(-50%,-50%);">
                        <div class="w-11 h-11 rounded-full bg-white text-looply-dark flex items-center justify-center font-bold text-sm">B</div>
                        <span class="text-xs font-semibold text-white/80">User B</span>
                    </div>
                    <div class="absolute flex flex-col items-center gap-1" style="top:65%; left:15%; transform:translate(-50%,-50%);">
                        <div class="w-11 h-11 rounded-full bg-white/20 border border-white/40 flex items-center justify-center font-bold text-sm">C</div>
                        <span class="text-xs font-semibold text-white/80">User C</span>
                    </div>
                </div>
            </div>
        </section>

        <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div class="flex items-center justify-between mb-8">
                <h2 class="text-2xl font-extrabold text-looply-dark">Newly Added</h2>
                <a href="<?= BASE_URL ?>/pages/catalog.php" class="text-sm font-semibold text-looply-dark hover:underline">
                    View All &rarr;
                </a>
            </div>

            <?php if (empty($latestItems)): ?>
                <p class="text-looply-black/50">No items available yet.</p>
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
                    <p class="text-looply-black/60 text-sm mt-1">Find quality pre-loved items at the best prices.</p>
                </div>
                <div>
                    <i class="fa-solid fa-tag text-looply-dark text-3xl mb-3"></i>
                    <h3 class="font-bold text-lg">Sell</h3>
                    <p class="text-looply-black/60 text-sm mt-1">Sell the items you no longer use, quickly and easily.</p>
                </div>
                <div>
                    <i class="fa-solid fa-arrows-rotate text-looply-dark text-3xl mb-3"></i>
                    <h3 class="font-bold text-lg">Swap</h3>
                    <p class="text-looply-black/60 text-sm mt-1">Trade items with other Looply users.</p>
                </div>
            </div>
        </section>
    </main>

    <?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>