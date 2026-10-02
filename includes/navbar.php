<nav class="bg-looply-dark text-white sticky top-0 z-50 shadow-sm">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex items-center justify-between h-16">
            <a href="<?= BASE_URL ?>/index.php" class="flex items-center gap-2">
                <i class="fa-solid fa-infinity text-looply-light text-2xl"></i>
                <span class="text-xl font-extrabold tracking-tight">Looply</span>
            </a>

            <div class="hidden md:flex items-center gap-8 text-sm font-medium">
                <a href="<?= BASE_URL ?>/index.php" class="hover:text-looply-light transition-colors">Home</a>
                <a href="<?= BASE_URL ?>/pages/catalog.php" class="hover:text-looply-light transition-colors">Catalog</a>
                <a href="<?= BASE_URL ?>/pages/post-item.php" class="hover:text-looply-light transition-colors">Post Item</a>
            </div>

            <div class="flex items-center gap-3">
                <?php if (!empty($_SESSION['user_id'])): ?>
                    <span class="hidden sm:inline text-sm text-white/80">
                        Hai, <?= htmlspecialchars($_SESSION['user_name']) ?>
                    </span>
                    <a href="<?= BASE_URL ?>/auth/logout.php"
                       class="bg-looply-light hover:bg-white hover:text-looply-dark text-white text-sm font-semibold px-4 py-2 rounded-full transition-colors">
                        Logout
                    </a>
                <?php else: ?>
                    <a href="<?= BASE_URL ?>/auth/login.php"
                       class="text-sm font-medium hover:text-looply-light transition-colors">
                        Login
                    </a>
                    <a href="<?= BASE_URL ?>/auth/register.php"
                       class="bg-looply-light hover:bg-white hover:text-looply-dark text-white text-sm font-semibold px-4 py-2 rounded-full transition-colors">
                        Register
                    </a>
                <?php endif; ?>
            </div>
        </div>
    </div>
</nav>
