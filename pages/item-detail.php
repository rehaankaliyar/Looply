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

$isLoggedIn = !empty($_SESSION['user_id']);
$isOwnItem = $isLoggedIn && (int) $item['user_id'] === (int) $_SESSION['user_id'];
$isAvailable = $item['status'] === 'Tersedia';

$errors = [];

// Handle Buy / Offer / Swap submissions
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!$isLoggedIn) {
        $_SESSION['flash_success'] = 'Please log in to buy, offer, or swap.';
        header('Location: ' . BASE_URL . '/auth/login.php');
        exit;
    }

    if ($isOwnItem) {
        $errors[] = 'You cannot buy, offer, or swap your own listing.';
    } elseif (!$isAvailable) {
        $errors[] = 'This item is no longer available.';
    } else {
        $action = $_POST['action'] ?? '';

        if ($action === 'buy') {
            $pdo->beginTransaction();
            $update = $pdo->prepare("UPDATE items SET status = 'Terjual' WHERE id = ? AND status = 'Tersedia'");
            $update->execute([$item['id']]);

            if ($update->rowCount() > 0) {
                $insert = $pdo->prepare(
                    'INSERT INTO transactions (item_id, buyer_id, price) VALUES (?, ?, ?)'
                );
                $insert->execute([$item['id'], $_SESSION['user_id'], $item['price']]);
                $pdo->commit();

                $_SESSION['flash_success'] = 'Purchase confirmed! This item just started a new loop with you.';
                header('Location: ' . BASE_URL . '/pages/item-detail.php?id=' . $item['id']);
                exit;
            }

            $pdo->rollBack();
            $errors[] = 'Sorry, someone else just bought this item.';
        } elseif ($action === 'offer') {
            $offeredPrice = trim($_POST['offered_price'] ?? '');
            $message = trim($_POST['offer_message'] ?? '');

            if ($offeredPrice === '' || !is_numeric($offeredPrice) || (float) $offeredPrice <= 0) {
                $errors[] = 'Please enter a valid offer amount.';
            } else {
                $insert = $pdo->prepare(
                    'INSERT INTO offers (item_id, buyer_id, offered_price, message) VALUES (?, ?, ?, ?)'
                );
                $insert->execute([$item['id'], $_SESSION['user_id'], $offeredPrice, $message]);

                $_SESSION['flash_success'] = 'Offer sent! The seller will review it and respond soon.';
                header('Location: ' . BASE_URL . '/pages/item-detail.php?id=' . $item['id']);
                exit;
            }
        } elseif ($action === 'swap') {
            $offeredItemId = (int) ($_POST['offered_item_id'] ?? 0);
            $cashAdjustment = trim($_POST['cash_adjustment'] ?? '0');
            $message = trim($_POST['swap_message'] ?? '');

            if ($offeredItemId <= 0) {
                $errors[] = 'Please choose one of your items to offer in the swap.';
            } elseif ($cashAdjustment !== '' && (!is_numeric($cashAdjustment) || (float) $cashAdjustment < 0)) {
                $errors[] = 'Cash adjustment must be a valid amount.';
            } else {
                $ownCheck = $pdo->prepare(
                    "SELECT id FROM items WHERE id = ? AND user_id = ? AND status = 'Tersedia'"
                );
                $ownCheck->execute([$offeredItemId, $_SESSION['user_id']]);

                if (!$ownCheck->fetch()) {
                    $errors[] = 'That item is not available to offer for a swap.';
                } else {
                    $insert = $pdo->prepare(
                        'INSERT INTO swap_requests (item_id, requester_id, offered_item_id, cash_adjustment, message)
                         VALUES (?, ?, ?, ?, ?)'
                    );
                    $insert->execute([
                        $item['id'],
                        $_SESSION['user_id'],
                        $offeredItemId,
                        $cashAdjustment === '' ? 0 : $cashAdjustment,
                        $message,
                    ]);

                    $_SESSION['flash_success'] = 'Swap request sent — let\'s keep the loop going.';
                    header('Location: ' . BASE_URL . '/pages/item-detail.php?id=' . $item['id']);
                    exit;
                }
            }
        }
    }
}

if (!empty($_SESSION['flash_success'])) {
    $successMessage = $_SESSION['flash_success'];
    unset($_SESSION['flash_success']);
}

// Items this user could offer in a swap (their own, still available, not this one)
$myItems = [];
if ($isLoggedIn && !$isOwnItem && $isAvailable) {
    $myItemsStmt = $pdo->prepare(
        "SELECT id, title, price FROM items WHERE user_id = ? AND status = 'Tersedia' AND id != ? ORDER BY created_at DESC"
    );
    $myItemsStmt->execute([$_SESSION['user_id'], $item['id']]);
    $myItems = $myItemsStmt->fetchAll();
}

// English display labels for values that stay in Indonesian in the database
$conditionLabels = ['Baru' => 'New', 'Bekas' => 'Used'];
$listingLabels = ['Jual' => 'Sell', 'Tukar' => 'Swap', 'Jual & Tukar' => 'Sell & Swap'];
$statusLabels = ['Tersedia' => 'Available', 'Terjual' => 'Sold', 'Ditukar' => 'Swapped'];

$canBuy = in_array($item['listing_type'], ['Jual', 'Jual & Tukar'], true);
$canSwap = in_array($item['listing_type'], ['Tukar', 'Jual & Tukar'], true);

$pageTitle = $item['title'];
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include __DIR__ . '/../includes/head.php'; ?>
</head>
<body class="bg-looply-cream text-looply-black flex flex-col min-h-screen">
    <?php include __DIR__ . '/../includes/navbar.php'; ?>

    <style>
        dialog#modal-buy::backdrop,
        dialog#modal-offer::backdrop,
        dialog#modal-swap::backdrop {
            background: rgba(30, 30, 30, 0.55);
        }
        dialog {
            border: none;
            padding: 0;
            border-radius: 1.25rem;
            width: 100%;
            max-width: 28rem;
        }
    </style>

    <main class="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <a href="<?= BASE_URL ?>/pages/catalog.php" class="inline-flex items-center gap-2 text-sm text-looply-dark/70 hover:text-looply-dark mb-6">
            <i class="fa-solid fa-arrow-left"></i> Back to Catalog
        </a>

        <?php if (!empty($successMessage)): ?>
            <div class="mb-6 rounded-xl bg-looply-light/10 border border-looply-light text-looply-dark text-sm px-4 py-3 flex items-center gap-2">
                <i class="fa-solid fa-circle-check"></i> <?= htmlspecialchars($successMessage) ?>
            </div>
        <?php endif; ?>

        <?php if (!empty($errors)): ?>
            <div class="mb-6 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">
                <ul class="list-disc list-inside space-y-1">
                    <?php foreach ($errors as $error): ?>
                        <li><?= htmlspecialchars($error) ?></li>
                    <?php endforeach; ?>
                </ul>
            </div>
        <?php endif; ?>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-10">
            <div class="rounded-2xl overflow-hidden bg-white shadow-sm aspect-[4/3] relative">
                <img src="<?= htmlspecialchars($item['image'] ?: 'https://placehold.co/600x450') ?>"
                     alt="<?= htmlspecialchars($item['title']) ?>"
                     class="w-full h-full object-cover <?= !$isAvailable ? 'opacity-50' : '' ?>">
                <?php if (!$isAvailable): ?>
                    <span class="absolute top-4 left-4 bg-looply-black text-white text-xs font-bold uppercase tracking-wide px-3 py-1.5 rounded-full">
                        <?= htmlspecialchars($statusLabels[$item['status']] ?? $item['status']) ?>
                    </span>
                <?php endif; ?>
            </div>

            <div>
                <div class="flex items-center gap-2 mb-3">
                    <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-looply-light/15 text-looply-dark">
                        <?= htmlspecialchars($listingLabels[$item['listing_type']] ?? $item['listing_type']) ?>
                    </span>
                    <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-black/5 text-looply-black/70">
                        <?= htmlspecialchars($conditionLabels[$item['condition_status']] ?? $item['condition_status']) ?>
                    </span>
                </div>

                <h1 class="text-3xl font-extrabold text-looply-dark"><?= htmlspecialchars($item['title']) ?></h1>
                <p class="text-2xl font-bold text-looply-black mt-2">
                    Rp <?= number_format((float) $item['price'], 0, ',', '.') ?>
                </p>

                <div class="flex items-center gap-2 mt-4 text-sm text-looply-black/70">
                    <i class="fa-solid fa-user-circle text-looply-dark"></i>
                    <span>Sold by <strong><?= htmlspecialchars($item['seller_name']) ?></strong></span>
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

                <div class="mt-8">
                    <?php if (!$isAvailable): ?>
                        <div class="rounded-xl bg-black/5 text-looply-black/60 text-sm px-4 py-3">
                            <i class="fa-solid fa-circle-xmark mr-2"></i> This item is no longer available.
                        </div>
                    <?php elseif ($isOwnItem): ?>
                        <div class="rounded-xl bg-black/5 text-looply-black/60 text-sm px-4 py-3">
                            <i class="fa-solid fa-circle-info mr-2"></i> This is your own listing.
                        </div>
                    <?php elseif (!$isLoggedIn): ?>
                        <a href="<?= BASE_URL ?>/auth/login.php"
                           class="inline-flex items-center justify-center w-full bg-looply-dark hover:bg-looply-light text-white font-semibold px-6 py-3 rounded-full transition-colors">
                            Log in to Buy, Offer, or Swap
                        </a>
                    <?php else: ?>
                        <div class="flex flex-wrap gap-3">
                            <?php if ($canBuy): ?>
                                <button type="button" onclick="document.getElementById('modal-buy').showModal()"
                                    class="flex-1 min-w-[140px] bg-looply-dark hover:bg-looply-light text-white font-semibold px-6 py-3 rounded-full transition-colors">
                                    <i class="fa-solid fa-bag-shopping mr-2"></i> Buy
                                </button>
                                <button type="button" onclick="document.getElementById('modal-offer').showModal()"
                                    class="flex-1 min-w-[140px] bg-white border border-looply-dark text-looply-dark hover:bg-looply-cream font-semibold px-6 py-3 rounded-full transition-colors">
                                    <i class="fa-solid fa-handshake mr-2"></i> Offer
                                </button>
                            <?php endif; ?>
                            <?php if ($canSwap): ?>
                                <button type="button" onclick="document.getElementById('modal-swap').showModal()"
                                    class="flex-1 min-w-[140px] bg-white border border-looply-dark text-looply-dark hover:bg-looply-cream font-semibold px-6 py-3 rounded-full transition-colors">
                                    <i class="fa-solid fa-arrows-rotate mr-2"></i> Swap
                                </button>
                            <?php endif; ?>
                        </div>
                    <?php endif; ?>
                </div>
            </div>
        </div>
    </main>

    <?php include __DIR__ . '/../includes/footer.php'; ?>

    <!-- Buy modal -->
    <dialog id="modal-buy">
        <form method="POST" class="p-7">
            <input type="hidden" name="action" value="buy">
            <div class="text-center mb-5">
                <i class="fa-solid fa-infinity text-looply-dark text-2xl"></i>
                <h2 class="text-xl font-extrabold text-looply-dark mt-2">Confirm Purchase</h2>
            </div>
            <div class="bg-looply-cream rounded-xl px-4 py-3 mb-5">
                <p class="font-semibold text-looply-black"><?= htmlspecialchars($item['title']) ?></p>
                <p class="text-looply-dark font-bold text-lg mt-1">Rp <?= number_format((float) $item['price'], 0, ',', '.') ?></p>
            </div>
            <p class="text-xs text-looply-black/50 mb-5">
                This marks the item as sold to you. Arrange payment and pickup/delivery directly with the seller.
            </p>
            <div class="flex gap-3">
                <button type="button" onclick="document.getElementById('modal-buy').close()"
                    class="flex-1 bg-white border border-black/10 text-looply-black font-semibold py-2.5 rounded-full transition-colors hover:bg-black/5">
                    Cancel
                </button>
                <button type="submit"
                    class="flex-1 bg-looply-dark hover:bg-looply-light text-white font-semibold py-2.5 rounded-full transition-colors">
                    Confirm Buy
                </button>
            </div>
        </form>
    </dialog>

    <!-- Offer modal -->
    <dialog id="modal-offer">
        <form method="POST" class="p-7">
            <input type="hidden" name="action" value="offer">
            <div class="text-center mb-5">
                <i class="fa-solid fa-handshake text-looply-dark text-2xl"></i>
                <h2 class="text-xl font-extrabold text-looply-dark mt-2">Make an Offer</h2>
                <p class="text-sm text-looply-black/60 mt-1">Listed at Rp <?= number_format((float) $item['price'], 0, ',', '.') ?></p>
            </div>
            <div class="space-y-4">
                <div>
                    <label class="block text-sm font-medium mb-1">Your Offer (Rp)</label>
                    <input type="number" name="offered_price" min="0" step="1" required
                        class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                        placeholder="e.g. 1700000">
                </div>
                <div>
                    <label class="block text-sm font-medium mb-1">Message <span class="text-looply-black/40">(optional)</span></label>
                    <textarea name="offer_message" rows="3"
                        class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                        placeholder="Tell the seller why this offer works for you..."></textarea>
                </div>
            </div>
            <div class="flex gap-3 mt-6">
                <button type="button" onclick="document.getElementById('modal-offer').close()"
                    class="flex-1 bg-white border border-black/10 text-looply-black font-semibold py-2.5 rounded-full transition-colors hover:bg-black/5">
                    Cancel
                </button>
                <button type="submit"
                    class="flex-1 bg-looply-dark hover:bg-looply-light text-white font-semibold py-2.5 rounded-full transition-colors">
                    Send Offer
                </button>
            </div>
        </form>
    </dialog>

    <!-- Swap modal -->
    <dialog id="modal-swap">
        <form method="POST" class="p-7">
            <input type="hidden" name="action" value="swap">
            <div class="text-center mb-5">
                <i class="fa-solid fa-arrows-rotate text-looply-dark text-2xl"></i>
                <h2 class="text-xl font-extrabold text-looply-dark mt-2">Propose a Swap</h2>
                <p class="text-sm text-looply-black/60 mt-1">For <?= htmlspecialchars($item['title']) ?></p>
            </div>

            <?php if (empty($myItems)): ?>
                <div class="rounded-xl bg-black/5 text-looply-black/60 text-sm px-4 py-3">
                    You don't have any available items to offer yet.
                    <a href="<?= BASE_URL ?>/pages/post-item.php" class="text-looply-dark font-semibold hover:underline">Post one first &rarr;</a>
                </div>
            <?php else: ?>
                <div class="space-y-4">
                    <div>
                        <label class="block text-sm font-medium mb-1">Your Item to Offer</label>
                        <select name="offered_item_id" required
                            class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light">
                            <option value="" disabled selected>Choose an item</option>
                            <?php foreach ($myItems as $myItem): ?>
                                <option value="<?= $myItem['id'] ?>">
                                    <?= htmlspecialchars($myItem['title']) ?> &mdash; Rp <?= number_format((float) $myItem['price'], 0, ',', '.') ?>
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1">Add Cash <span class="text-looply-black/40">(optional, if values differ)</span></label>
                        <input type="number" name="cash_adjustment" min="0" step="1" value="0"
                            class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                            placeholder="0">
                        <p class="text-xs text-looply-black/50 mt-1">E.g. your item + Rp200.000 to balance the trade.</p>
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1">Message <span class="text-looply-black/40">(optional)</span></label>
                        <textarea name="swap_message" rows="2"
                            class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                            placeholder="Anything the seller should know?"></textarea>
                    </div>
                </div>
            <?php endif; ?>

            <div class="flex gap-3 mt-6">
                <button type="button" onclick="document.getElementById('modal-swap').close()"
                    class="flex-1 bg-white border border-black/10 text-looply-black font-semibold py-2.5 rounded-full transition-colors hover:bg-black/5">
                    Cancel
                </button>
                <?php if (!empty($myItems)): ?>
                    <button type="submit"
                        class="flex-1 bg-looply-dark hover:bg-looply-light text-white font-semibold py-2.5 rounded-full transition-colors">
                        Send Swap Request
                    </button>
                <?php endif; ?>
            </div>
        </form>
    </dialog>
</body>
</html>