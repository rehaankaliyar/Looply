<?php
require_once __DIR__ . '/../includes/session.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../config/db.php';

if (!empty($_SESSION['user_id'])) {
    header('Location: ' . BASE_URL . '/pages/catalog.php');
    exit;
}

$errors = [];
$email = '';

if (!empty($_SESSION['flash_success'])) {
    $successMessage = $_SESSION['flash_success'];
    unset($_SESSION['flash_success']);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = trim($_POST['email'] ?? '');
    $password = $_POST['password'] ?? '';

    if ($email === '' || $password === '') {
        $errors[] = 'Email dan password wajib diisi.';
    } else {
        $stmt = $pdo->prepare('SELECT id, name, password, is_verified FROM users WHERE email = ?');
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, $user['password'])) {
            $errors[] = 'Email atau password salah.';
        } else {
            $_SESSION['user_id'] = $user['id'];
            $_SESSION['user_name'] = $user['name'];
            $_SESSION['is_verified'] = (bool) $user['is_verified'];

            header('Location: ' . BASE_URL . '/pages/catalog.php');
            exit;
        }
    }
}

$pageTitle = 'Login';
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
                <h1 class="text-2xl font-extrabold text-looply-dark mt-2">Masuk ke Looply</h1>
                <p class="text-sm text-looply-black/60 mt-1">Buy. Sell. Swap. Repeat.</p>
            </div>

            <?php if (!empty($successMessage)): ?>
                <div class="mb-6 rounded-xl bg-looply-light/10 border border-looply-light text-looply-dark text-sm px-4 py-3">
                    <?= htmlspecialchars($successMessage) ?>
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

            <form method="POST" class="space-y-4">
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
                        placeholder="Password kamu" required>
                </div>

                <button type="submit"
                    class="w-full bg-looply-dark hover:bg-looply-light text-white font-semibold py-2.5 rounded-full transition-colors">
                    Login
                </button>
            </form>

            <p class="text-center text-sm text-looply-black/60 mt-6">
                Belum punya akun?
                <a href="<?= BASE_URL ?>/auth/register.php" class="text-looply-dark font-semibold hover:underline">Daftar sekarang</a>
            </p>
        </div>
    </main>

    <?php include __DIR__ . '/../includes/footer.php'; ?>
</body>
</html>
