<?php
require_once __DIR__ . '/../includes/session.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../config/db.php';

if (empty($_SESSION['user_id'])) {
    $_SESSION['flash_success'] = 'Please log in to view your listings.';
    header('Location: ' . BASE_URL . '/auth/login.php');
    exit;
}

$errors = [];

// Handle delete
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'delete') {
    $itemId = (int) ($_POST['item_id'] ?? 0);
    $check = $pdo->prepare("SELECT id FROM items WHERE id = ? AND user_id = ? AND status = 'Tersedia'");
    $check->execute([$itemId, $_SESSION['user_id']]);

    if ($check->fetch()) {
        $delete = $pdo->prepare('DELETE FROM items WHERE id = ? AND user_id = ?');
        $delete->execute([$itemId, $_SESSION['user_id']]);
        $_SESSION['flash_success'] = 'Listing deleted.';
    } else {
        $_SESSION['flash_error'] = 'That listing can no longer be deleted.';
    }

    header('Location: ' . BASE_URL . '/pages/my-listings.php');
    exit;
}

if (!empty($_SESSION['flash_success'])) {
    $successMessage = $_SESSION['flash_success'];
    unset($_SESSION['flash_success']);
}
if (!empty($_SESSION['flash_error'])) {
    $errors[] = $_SESSION['flash_error'];
    unset($_SESSION['flash_error']);
}

$stmt = $pdo->prepare('SELECT * FROM items WHERE user_id = ? ORDER BY created_at DESC');
$stmt->execute([$_SESSION['user_id']]);
$myItems = $stmt->fetchAll();

$statusLabels = ['Tersedia' => 'Available', 'Terjual' => 'Sold', 'Ditukar' => 'Swapped'];
$statusClasses = [
    'Tersedia' => 'bg-looply-light/15 text-looply-dark',
    'Terjual' => 'bg-black/5 text-looply-black/60',
    'Ditukar' => 'bg-black/5 text-looply-black/60',
];

$pageTitle = 'My Listings';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include __DIR__ . '/../includes/head.php'; ?>
</head>
<body class="bg-looply-cream text-looply-black flex flex-col min-h-screen">
    <?php include __DIR__ . '/../includes/navbar.php'; ?>

    <style>
        dialog#modal-delete::backdrop {
            background: rgba(30, 30, 30, 0.55);
        }
        dialog {
            border: none;
            padding: 0;
            border-radius: 1.25rem;
            width: 100%;
            max-width: 26rem;
        }
    </style>

    <main class="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div class="mb-8">
            <h1 class="text-3xl font-extrabold text-looply-dark">My Listings</h1>
            <p class="text-looply-black/60 mt-1">Manage the items you've posted on Looply.</p>
        </div>

        <?php if (!empty($successMessage)): ?>
            <div class="mb-6 rounded-xl bg-looply-light/10 border border-looply-light text-looply-dark text-sm px-4 py-3 flex items-center gap-2">
                <i class="fa-solid fa-circle-check"></i> <?= htmlspecialchars($successMessage) ?>
            </div>
        <?php endif; ?>

        <?php if (!empty($errors)): ?>
            <div class="mb-6 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">
                <?php foreach ($errors as $error): ?>
                    <p><?= htmlspecialchars($error) ?></p>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>

        <?php if (empty($myItems)): ?>
            <div class="text-center py-20 text-looply-black/50 bg-white rounded-2xl shadow-sm">
                <i class="fa-solid fa-box-open text-4xl mb-3"></i>
                <p>You haven't posted anything yet.</p>
                <a href="<?= BASE_URL ?>/pages/post-item.php"
                   class="inline-block mt-4 bg-looply-dark hover:bg-looply-light text-white font-semibold px-6 py-2.5 rounded-full transition-colors">
                    Post Your First Item
                </a>
            </div>
        <?php else: ?>
            <div class="space-y-4">
                <?php foreach ($myItems as $myItem): ?>
                    <div class="bg-white rounded-2xl shadow-sm p-4 flex flex-wrap sm:flex-nowrap items-center gap-4">
                        <div class="w-20 h-20 rounded-xl overflow-hidden bg-looply-cream flex-shrink-0">
                            <img src="<?= htmlspecialchars($myItem['image'] ?: 'https://placehold.co/200x200') ?>"
                                 alt="<?= htmlspecialchars($myItem['title']) ?>" class="w-full h-full object-cover">
                        </div>

                        <div class="flex-1 min-w-0">
                            <span class="inline-block text-xs font-semibold px-2.5 py-1 rounded-full mb-1 <?= $statusClasses[$myItem['status']] ?? 'bg-black/5 text-looply-black/60' ?>">
                                <?= htmlspecialchars($statusLabels[$myItem['status']] ?? $myItem['status']) ?>
                            </span>
                            <a href="<?= BASE_URL ?>/pages/item-detail.php?id=<?= $myItem['id'] ?>"
                               class="block font-semibold text-looply-black hover:text-looply-dark line-clamp-1">
                                <?= htmlspecialchars($myItem['title']) ?>
                            </a>
                            <p class="text-looply-dark font-bold text-sm mt-0.5">
                                Rp <?= number_format((float) $myItem['price'], 0, ',', '.') ?>
                            </p>
                        </div>

                        <div class="flex items-center gap-2 flex-shrink-0 w-full sm:w-auto justify-end">
                            <?php if ($myItem['status'] === 'Tersedia'): ?>
                                <a href="<?= BASE_URL ?>/pages/edit-item.php?id=<?= $myItem['id'] ?>"
                                   class="text-sm font-semibold text-looply-dark border border-looply-dark hover:bg-looply-cream px-4 py-2 rounded-full transition-colors">
                                    Edit
                                </a>
                                <button type="button"
                                    onclick="openDeleteModal(<?= $myItem['id'] ?>, '<?= htmlspecialchars(addslashes($myItem['title'])) ?>', '<?= htmlspecialchars(addslashes($myItem['image'] ?: 'https://placehold.co/200x200')) ?>', '<?= htmlspecialchars(addslashes(number_format((float) $myItem['price'], 0, ',', '.'))) ?>')"
                                    class="text-sm font-semibold text-red-600 border border-red-200 hover:bg-red-50 px-4 py-2 rounded-full transition-colors">
                                    Delete
                                </button>
                            <?php else: ?>
                                <span class="text-xs text-looply-black/40 italic">No longer editable</span>
                            <?php endif; ?>
                        </div>
                    </div>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>
    </main>

    <?php include __DIR__ . '/../includes/footer.php'; ?>

    <!-- Delete confirmation modal -->
    <dialog id="modal-delete">
        <form method="POST" class="p-7">
            <input type="hidden" name="action" value="delete">
            <input type="hidden" name="item_id" id="delete-item-id" value="">

            <div class="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
                <i class="fa-solid fa-trash-can text-red-500"></i>
            </div>

            <h2 class="text-lg font-extrabold text-looply-black text-center">Delete this listing?</h2>
            <p class="text-sm text-looply-black/50 text-center mt-1 mb-5">This action can't be undone.</p>

            <div class="flex items-center gap-3 bg-looply-cream rounded-xl px-3 py-3 mb-6">
                <img id="delete-item-image" src="" alt=""
                     class="w-12 h-12 rounded-lg object-cover flex-shrink-0">
                <div class="min-w-0">
                    <p class="font-semibold text-looply-black text-sm truncate" id="delete-item-title"></p>
                    <p class="text-looply-dark font-bold text-sm" id="delete-item-price"></p>
                </div>
            </div>

            <div class="flex justify-end gap-2">
                <button type="button" onclick="document.getElementById('modal-delete').close()"
                    class="text-looply-black/60 hover:text-looply-black font-semibold text-sm px-5 py-2.5 rounded-full transition-colors hover:bg-black/5">
                    Cancel
                </button>
                <button type="submit"
                    class="bg-red-600 hover:bg-red-700 text-white font-semibold text-sm px-5 py-2.5 rounded-full transition-colors inline-flex items-center gap-2">
                    <i class="fa-solid fa-trash-can"></i> Delete listing
                </button>
            </div>
        </form>
    </dialog>

    <script>
        function openDeleteModal(itemId, itemTitle, itemImage, itemPrice) {
            document.getElementById('delete-item-id').value = itemId;
            document.getElementById('delete-item-title').textContent = itemTitle;
            document.getElementById('delete-item-image').src = itemImage;
            document.getElementById('delete-item-price').textContent = 'Rp ' + itemPrice;
            document.getElementById('modal-delete').showModal();
        }
    </script>
</body>
</html>