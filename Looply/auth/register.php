<?php
require_once __DIR__ . '/../includes/session.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../config/db.php';

if (!empty($_SESSION['user_id'])) {
    header('Location: ' . BASE_URL . '/pages/catalog.php');
    exit;
}

$errors = [];
$name = '';
$email = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $name = trim($_POST['name'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $password = $_POST['password'] ?? '';
    $confirmPassword = $_POST['confirm_password'] ?? '';

    if ($name === '') {
        $errors[] = 'Nama lengkap wajib diisi.';
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors[] = 'Format email tidak valid.';
    }
    if (strlen($password) < 6) {
        $errors[] = 'Password minimal 6 karakter.';
    }
    if ($password !== $confirmPassword) {
        $errors[] = 'Konfirmasi password tidak cocok.';
    }

    if (empty($errors)) {
        $stmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');
        $stmt->execute([$email]);
        if ($stmt->fetch()) {
            $errors[] = 'Email sudah terdaftar, silakan login.';
        }
    }

    if (empty($errors)) {
        $hashedPassword = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare('INSERT INTO users (name, email, password, is_verified) VALUES (?, ?, ?, 0)');
        $stmt->execute([$name, $email, $hashedPassword]);

        $_SESSION['flash_success'] = 'Registrasi berhasil! Silakan login.';
        header('Location: ' . BASE_URL . '/auth/login.php');
        exit;
    }
}

$pageTitle = 'Register';
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <?php include __DIR__ . '/../includes/head.php'; ?>
</head>
<body class="bg-looply-cream text-looply-black flex flex-col min-h-screen">
    <?php include __DIR__ . '/../includes/navbar.php'; ?>

    <main class="flex-1 flex items-center justify-center px-4 py-12">
        <div class="w-full max-w-md bg-white rounded-2xl shadow-sm p-8">
            <div class="text-center mb-8">
                <i class="fa-solid fa-infinity text-looply-dark text-3xl"></i>
                <h1 class="text-2xl font-extrabold text-looply-dark mt-2">Buat Akun Looply</h1>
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

            <form method="POST" class="space-y-4">
                <div>
                    <label class="block text-sm font-medium mb-1">Nama Lengkap</label>
                    <input type="text" name="name" value="<?= htmlspecialchars($name) ?>"
                        class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                        placeholder="Nama kamu" required>
                </div>
                <div>
                    <label class="block text-sm font-medium mb-1">Email</label>
                    <input type="email" name="email" value="<?= htmlspecialchars($email) ?>"
                        class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                        placeholder="nama@email.com" required>
                </div>
                <div>
                    <label class="block text-sm font-medium mb-1">Password</label>
                    <input type="password" name="password"
                        class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                        placeholder="Minimal 6 karakter" required>
                </div>
                <div>
                    <label class="block text-sm font-medium mb-1">Konfirmasi Password</label>
                    <input type="password" name="confirm_password"
                        class="w-full rounded-xl border border-black/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-looply-light"
                        placeholder="Ulangi password" required>
                </div>

                <button type="submit"
                    class="w-full bg-looply-dark hover:bg-looply-light text-white font-semibold py-2.5 rounded-full transition-colors">
                    Daftar
                </button>
            </form>

            <p class="text-center text-sm text-looply-black/60 mt-6">
                Sudah punya akun?
                <a href="<?= BASE_URL ?>/auth/login.php" class="text-looply-dark font-semibold hover:underline">Login di sini</a>
            </p>
        </div>
    </main>

    <?php include __DIR__ . '/../includes/footer.php'; ?>
</body>
</html>
