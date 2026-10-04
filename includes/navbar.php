<nav class="bg-looply-dark text-white sticky top-0 z-50 shadow-sm">
    <div class="w-full px-6 lg:px-10">
        <div class="grid grid-cols-2 md:grid-cols-3 items-center h-16">
            <a href="<?= BASE_URL ?>/index.php" class="flex items-center gap-2">
                <i class="fa-solid fa-infinity text-looply-light text-2xl"></i>
                <span class="text-xl font-extrabold tracking-tight">Looply</span>
            </a>

            <div class="hidden md:flex items-center justify-center gap-8 text-sm font-medium">
                <a href="<?= BASE_URL ?>/index.php" class="hover:text-looply-light transition-colors">Home</a>
                <a href="<?= BASE_URL ?>/pages/catalog.php" class="hover:text-looply-light transition-colors">Catalog</a>
                <a href="<?= BASE_URL ?>/pages/post-item.php" class="hover:text-looply-light transition-colors">Post Item</a>
            </div>

            <div class="flex items-center justify-end gap-3">
                <?php if (!empty($_SESSION['user_id'])): ?>
                    <details class="relative">
                        <summary class="list-none cursor-pointer flex items-center gap-2 bg-white/10 hover:bg-white/20 text-sm font-semibold px-4 py-2 rounded-full transition-colors select-none">
                            <i class="fa-solid fa-circle-user"></i>
                            <span class="hidden sm:inline max-w-[140px] truncate"><?= htmlspecialchars($_SESSION['user_name']) ?></span>
                            <i class="fa-solid fa-chevron-down text-[10px] opacity-70"></i>
                        </summary>
                        <div class="absolute right-0 mt-2 w-52 bg-white text-looply-black rounded-xl shadow-lg overflow-hidden py-1 z-50">
                            <a href="<?= BASE_URL ?>/pages/my-listings.php"
                               class="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-looply-cream transition-colors">
                                <i class="fa-solid fa-tags text-looply-dark/70 w-4"></i> My Listings
                            </a>
                            <div class="border-t border-black/5"></div>
                            <a href="<?= BASE_URL ?>/auth/logout.php"
                               class="flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors">
                                <i class="fa-solid fa-arrow-right-from-bracket w-4"></i> Logout
                            </a>
                        </div>
                    </details>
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

<script>
    // Close the account dropdown when clicking outside of it
    document.addEventListener('click', function (event) {
        document.querySelectorAll('nav details[open]').forEach(function (details) {
            if (!details.contains(event.target)) {
                details.removeAttribute('open');
            }
        });
    });
</script>