ALTER TABLE users ADD COLUMN deleted_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN preferences JSONB NOT NULL DEFAULT '{"default_listing_type":"Jual & Tukar"}';
ALTER TABLE items ADD COLUMN brand VARCHAR(80) NOT NULL DEFAULT '';
ALTER TABLE items ADD COLUMN size VARCHAR(40) NOT NULL DEFAULT '';
ALTER TABLE items ADD COLUMN subcategory VARCHAR(40) NOT NULL DEFAULT '';
ALTER TABLE items ADD COLUMN audience VARCHAR(20) NOT NULL DEFAULT '';
ALTER TABLE items ADD COLUMN style VARCHAR(40) NOT NULL DEFAULT '';
CREATE TABLE discovery_sellers (
 slug VARCHAR(60) PRIMARY KEY, name VARCHAR(100) NOT NULL, username VARCHAR(40) NOT NULL,
 bio TEXT NOT NULL, avatar TEXT, location VARCHAR(80) NOT NULL
);
CREATE TABLE discovery_items (
 slug VARCHAR(80) PRIMARY KEY, seller_slug VARCHAR(60) NOT NULL REFERENCES discovery_sellers(slug),
 title VARCHAR(150) NOT NULL, description TEXT NOT NULL, price NUMERIC(12,2) NOT NULL CHECK(price>=0),
 category VARCHAR(50) NOT NULL, condition_status VARCHAR(10) NOT NULL CHECK(condition_status IN ('Baru','Bekas')),
 listing_type VARCHAR(20) NOT NULL CHECK(listing_type IN ('Jual','Tukar','Jual & Tukar')),
 image TEXT NOT NULL, images JSONB NOT NULL, brand VARCHAR(80) NOT NULL, size VARCHAR(40) NOT NULL,
 subcategory VARCHAR(40) NOT NULL, audience VARCHAR(20) NOT NULL, style VARCHAR(40) NOT NULL,
 collection VARCHAR(40) NOT NULL, featured_rank INTEGER NOT NULL, created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE discovery_likes (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 item_slug VARCHAR(80) NOT NULL REFERENCES discovery_items(slug) ON DELETE CASCADE,
 PRIMARY KEY(user_id,item_slug)
);
CREATE TABLE discovery_saves (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 item_slug VARCHAR(80) NOT NULL REFERENCES discovery_items(slug) ON DELETE CASCADE,
 PRIMARY KEY(user_id,item_slug)
);
CREATE INDEX discovery_category ON discovery_items(subcategory,featured_rank);
