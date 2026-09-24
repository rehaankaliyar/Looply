<?php
require_once __DIR__ . '/../includes/session.php';
require_once __DIR__ . '/../config/constants.php';

$pageTitle = 'Post Item';
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <?php include __DIR__ . '/../includes/head.php'; ?>
</head>
<body class="bg-looply-cream text-looply-black flex flex-col min-h-screen">
    <?php include __DIR__ . '/../includes/navbar.php'; ?>

    <main class="flex-1 flex items-center justify-center px-4">
        <h1 class="text-3xl font-extrabold text-looply-dark">Post Item</h1>
    </main>

    <?php include __DIR__ . '/../includes/footer.php'; ?>
</body>
</html>
