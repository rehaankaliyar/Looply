<?php
require_once __DIR__ . '/../includes/session.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../config/db.php';

// Must be logged in to post an item
if (empty($_SESSION['user_id'])) {
    $_SESSION['flash_success'] = 'Please log in to post an item.';
    header('Location: ' . BASE_URL . '/auth/login.php');
    exit;
}

$errors = [];
$title = '';
$description = '';
$price = '';
$category = '';
$conditionStatus = 'Bekas';
$listingType = 'Jual';

// value = what's stored in the database (must stay consistent with existing items), label = shown in English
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

    $imagePath = null;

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
    } else {
        $errors[] = 'An item photo is required.';
    }

    if (empty($errors)) {
        $stmt = $pdo->prepare(
            'INSERT INTO items (user_id, title, description, price, category, condition_status, listing_type, image, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $_SESSION['user_id'],
            $title,
            $description,
            $price,
            $category,
            $conditionStatus,
            $listingType,
            $imagePath,
            'Tersedia',
        ]);

        $newItemId = $pdo->lastInsertId();
        $_SESSION['flash_success'] = 'Item posted successfully!';
        header('Location: ' . BASE_URL . '/pages/item-detail.php?id=' . $newItemId);
        exit;
    }
}

$pageTitle = 'Post Item';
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
                <i class="fa-solid fa-infinity text-looply-dark text-3xl"></i>
                <h1 class="text-2xl font-extrabold text-looply-dark mt-2">Post Your Item</h1>
                <p class="text-sm text-looply-black/60 mt-1">Buy. Sell. Swap. Repeat.</p>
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
                        placeholder="e.g. Nike Dunk Low Panda" required>
                </div>

                <div>
                    <label class="block text-sm font-medium mb-1">Description</label>
                    <textarea name="description" rows="4"
                        class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                        placeholder="Describe the condition, size, and other details..." required><?= htmlspecialchars($description) ?></textarea>
                </div>

                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label class="block text-sm font-medium mb-1">Price (Rp)</label>
                        <input type="number" name="price" value="<?= htmlspecialchars($price) ?>" min="0" step="1"
                            class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                            placeholder="1500000" required>
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1">Category</label>
                        <select name="category"
                            class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                            required>
                            <option value="" disabled <?= $category === '' ? 'selected' : '' ?>>Select a category</option>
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
                    <input type="file" name="image" accept="image/jpeg,image/png,image/webp"
                        class="w-full rounded-xl border border-black/10 px-4 py-2.5 text-sm file:mr-4 file:py-1.5 file:px-4 file:rounded-full file:border-0 file:bg-looply-light/15 file:text-looply-dark file:font-semibold focus:outline-none focus:ring-2 focus:ring-looply-light"
                        required>
                    <p class="text-xs text-looply-black/50 mt-1">JPG, PNG, or WEBP. Max 5MB.</p>
                </div>

                <button type="submit"
                    class="w-full bg-looply-dark hover:bg-looply-light text-white font-semibold py-2.5 rounded-full transition-colors">
                    Post Item
                </button>
            </form>
        </div>
    </main>

    <?php include __DIR__ . '/../includes/footer.php'; ?>
</body>
</html>