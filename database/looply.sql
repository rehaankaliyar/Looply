-- Looply Database Schema
-- Import file ini ke MySQL (phpMyAdmin / CLI) sebelum menjalankan aplikasi.

CREATE DATABASE IF NOT EXISTS looply_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE looply_db;

-- =========================
-- Tabel users
-- =========================
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    is_verified TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- =========================
-- Tabel items (barang di catalog)
-- =========================
CREATE TABLE IF NOT EXISTS items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    price DECIMAL(12,2) NOT NULL DEFAULT 0,
    category VARCHAR(50) DEFAULT 'Lainnya',
    condition_status ENUM('Baru', 'Bekas') NOT NULL DEFAULT 'Bekas',
    listing_type ENUM('Jual', 'Tukar', 'Jual & Tukar') NOT NULL DEFAULT 'Jual',
    image VARCHAR(255) DEFAULT NULL,
    status ENUM('Tersedia', 'Terjual', 'Ditukar') NOT NULL DEFAULT 'Tersedia',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- =========================
-- Seed data (contoh)
-- password untuk semua akun contoh di bawah: password123
-- =========================
INSERT INTO users (name, email, password, is_verified) VALUES
('Rizal Wahyudi', 'rizal@example.com', '$2y$10$AR5fWZ4Q8W6l1V4OanDykOzpLoTD.sp8J2Xy5X0aNs2qNUW0KJrGK', 1),
('Siti Amelia', 'siti@example.com', '$2y$10$AR5fWZ4Q8W6l1V4OanDykOzpLoTD.sp8J2Xy5X0aNs2qNUW0KJrGK', 0);

INSERT INTO items (user_id, title, description, price, category, condition_status, listing_type, image, status) VALUES
(1, 'Sepeda Lipat Element', 'Sepeda lipat kondisi 90%, jarang dipakai, siap gowes.', 1500000, 'Olahraga', 'Bekas', 'Jual & Tukar', 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=600', 'Tersedia'),
(1, 'Kamera Mirrorless Fujifilm', 'Body only, lengkap dus dan charger original.', 4500000, 'Elektronik', 'Bekas', 'Jual', 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=600', 'Tersedia'),
(2, 'Jaket Denim Vintage', 'Ukuran L, bahan tebal, motif klasik.', 250000, 'Fashion', 'Bekas', 'Tukar', 'https://images.unsplash.com/photo-1544022613-e87ca75a784a?w=600', 'Tersedia'),
(2, 'Rak Buku Kayu Jati', 'Rak 4 tingkat, kokoh, cocok untuk ruang baca.', 600000, 'Furnitur', 'Bekas', 'Jual & Tukar', 'https://images.unsplash.com/photo-1594620302200-9a762244a156?w=600', 'Tersedia');
