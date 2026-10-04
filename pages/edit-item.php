<?php
require_once __DIR__ . '/../includes/session.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../config/db.php';

if (empty($_SESSION['user_id'])) {
    $_SESSION['flash_success'] = 'Please log in to edit your listing.';
    header('Location: ' . BASE_URL . '/auth/login.php');
    exit;
}

$id = (int) ($_GET['id'] ?? 0);
$stmt = $pdo->prepare('SELECT * FROM items WHERE id = ? AND user_id = ?');
$stmt->execute([$id, $_SESSION['user_id']]);
$item = $stmt->fetch();

if (!$item) {
    header('Location: ' . BASE_URL . '/pages/my-listings.php');
    exit;
}

if ($item['status'] !== 'Tersedia') {
    $_SESSION['flash_error'] = 'This item can no longer be edited.';
    header('Location: ' . BASE_URL . '/pages/my-listings.php');
    exit;
}

$errors = [];
$title = $item['title'];
$description = $item['description'];
$price = $item['price'];
$category = $item['category'];
$conditionStatus = $item['condition_status'];
$listingType = $item['listing_type'];

$categoryOptions = [
    'Fashion' => 'Fashion',
    'Elektronik' => 'Electronics',
    'Olahraga' => 'Sports',
    'Furnitur' => 'Furniture',
    'Lainnya' => 'Other',
];
$conditionOptions = ['Baru' => 'New', 'Bekas' => 'Used'];
$listingOptions = ['Jual' => 'Sell', 'Tukar' => 'Swap', 'Jual & Tukar' => 'Sell & Swap'];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $title = trim($_POST['title'] ?? '');
    $description = trim($_POST['description'] ?? '');
    $price = trim($_POST['price'] ?? '');
    $category = trim($_POST['category'] ?? '');
    $conditionStatus = $_POST['condition_status'] ?? 'Bekas';
    $listingType = $_POST['listing_type'] ?? 'Jual';

    if ($title === '') {
        $errors[] = 'Item name is required.';
    }
    if ($description === '') {
        $errors[] = 'Item description is required.';
    }
    if ($price === '' || !is_numeric($price) || (float) $price < 0) {
        $errors[] = 'Price must be a valid number.';
    }
    if (!array_key_exists($category, $categoryOptions)) {
        $errors[] = 'Please select a category.';
    }
    if (!array_key_exists($conditionStatus, $conditionOptions)) {
        $errors[] = 'Invalid item condition.';
    }
    if (!array_key_exists($listingType, $listingOptions)) {
        $errors[] = 'Invalid listing type.';
    }

    $imagePath = $item['image'];

    if (!empty($_FILES['image']['name'])) {
        $allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        $maxSize = 5 * 1024 * 1024; // 5MB

        if ($_FILES['image']['error'] !== UPLOAD_ERR_OK) {
            $errors[] = 'Failed to upload the item photo.';
        } elseif (!in_array($_FILES['image']['type'], $allowedTypes, true)) {
            $errors[] = 'Photo must be JPG, PNG, or WEBP.';
        } elseif ($_FILES['image']['size'] > $maxSize) {
            $errors[] = 'Photo size must be under 5MB.';
        } else {
            $ext = pathinfo($_FILES['image']['name'], PATHINFO_EXTENSION);
            $filename = uniqid('item_', true) . '.' . $ext;
            $destination = __DIR__ . '/../assets/uploads/' . $filename;

            if (move_uploaded_file($_FILES['image']['tmp_name'], $destination)) {
                $imagePath = BASE_URL . '/assets/uploads/' . $filename;
            } else {
                $errors[] = 'Failed to save the item photo.';
            }
        }
    }

    if (empty($errors)) {
        $update = $pdo->prepare(
            'UPDATE items SET title = ?, description = ?, price = ?, category = ?, condition_status = ?, listing_type = ?, image = ?
             WHERE id = ? AND user_id = ?'
        );
        $update->execute([
            $title, $description, $price, $category, $conditionStatus, $listingType, $imagePath,
            $item['id'], $_SESSION['user_id'],
        ]);

        $_SESSION['flash_success'] = 'Listing updated successfully!';
        header('Location: ' . BASE_URL . '/pages/my-listings.php');
        exit;
    }
}

$pageTitle = 'Edit Item';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include __DIR__ . '/../includes/head.php'; ?>
</head>
<body class="bg-looply-cream text-looply-black flex flex-col min-h-screen">
    <?php include __DIR__ . '/../includes/navbar.php'; ?>

    <main class="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-10">
        <div class="bg-white rounded-2xl shadow-sm p-8">
            <div class="text-center mb-8">
                <i class="fa-solid fa-pen-to-square text-looply-dark text-3xl"></i>
                <h1 class="text-2xl font-extrabold text-looply-dark mt-2">Edit Your Listing</h1>
            </div>

            <?php if (!empty($errors)): ?>
                <div class="mb-6 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">
                    <ul class="list-disc list-inside space-y-1">
                        <?php foreach ($errors as $error): ?>
                            <li><?= htmlspecialchars($error) ?></li>
                        <?php endforeach; ?>
                    </ul>
                </div>
            <?php endif; ?>

            <form method="POST" enctype="multipart/form-data" class="space-y-4">
                <div>
                    <label class="block text-sm font-medium mb-1">Item Name</label>
                    <input type="text" name="title" value="<?= htmlspecialchars($title) ?>"
                        class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                        required>
                </div>

                <div>
                    <label class="block text-sm font-medium mb-1">Description</label>
                    <textarea name="description" rows="4"
                        class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                        required><?= htmlspecialchars($description) ?></textarea>
                </div>

                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label class="block text-sm font-medium mb-1">Price (Rp)</label>
                        <input type="number" name="price" value="<?= htmlspecialchars($price) ?>" min="0" step="1"
                            class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                            required>
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1">Category</label>
                        <select name="category"
                            class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                            required>
                            <?php foreach ($categoryOptions as $value => $label): ?>
                                <option value="<?= $value ?>" <?= $category === $value ? 'selected' : '' ?>><?= $label ?></option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label class="block text-sm font-medium mb-1">Condition</label>
                        <select name="condition_status"
                            class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light">
                            <?php foreach ($conditionOptions as $value => $label): ?>
                                <option value="<?= $value ?>" <?= $conditionStatus === $value ? 'selected' : '' ?>><?= $label ?></option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1">Listing Type</label>
                        <select name="listing_type"
                            class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light">
                            <?php foreach ($listingOptions as $value => $label): ?>
                                <option value="<?= $value ?>" <?= $listingType === $value ? 'selected' : '' ?>><?= $label ?></option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                </div>

                <div>
                    <label class="block text-sm font-medium mb-1">Item Photo</label>
                    <div class="flex items-center gap-3 mb-2">
                        <img src="<?= htmlspecialchars($item['image'] ?: 'https://placehold.co/80x80') ?>"
                             class="w-16 h-16 rounded-lg object-cover" alt="Current photo">
                        <span class="text-xs text-looply-black/50">Current photo</span>
                    </div>
                    <input type="file" name="image" accept="image/jpeg,image/png,image/webp"
                        class="w-full rounded-xl border border-black/10 px-4 py-2.5 text-sm file:mr-4 file:py-1.5 file:px-4 file:rounded-full file:border-0 file:bg-looply-light/15 file:text-looply-dark file:font-semibold focus:outline-none focus:ring-2 focus:ring-looply-light">
                    <p class="text-xs text-looply-black/50 mt-1">Leave empty to keep the current photo. JPG, PNG, or WEBP. Max 5MB.</p>
                </div>

                <div class="flex gap-3">
                    <a href="<?= BASE_URL ?>/pages/my-listings.php"
                       class="flex-1 text-center bg-white border border-black/10 text-looply-black font-semibold py-2.5 rounded-full transition-colors hover:bg-black/5">
                        Cancel
                    </a>
                    <button type="submit"
                        class="flex-1 bg-looply-dark hover:bg-looply-light text-white font-semibold py-2.5 rounded-full transition-colors">
                        Save Changes
                    </button>
                </div>
            </form>
        </div>
    </main>

    <script>
        // Prevent Enter from auto-submitting the form in text/number inputs
        // (textarea is excluded so Enter can still be used to add a new line)
        document.querySelectorAll('form input[type="text"], form input[type="number"]').forEach(function (input) {
            input.addEventListener('keydown', function (event) {
                if (event.key === 'Enter') {
                    event.preventDefault();
                }
            });
        });
    </script>

    <?php include __DIR__ . '/../includes/footer.php'; ?>
</body>
</html>