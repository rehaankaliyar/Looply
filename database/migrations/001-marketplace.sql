CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  username VARCHAR(40) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  bio VARCHAR(500) NOT NULL DEFAULT '',
  avatar TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX users_email_lower ON users (LOWER(email));
CREATE TABLE items (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  title VARCHAR(150) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  category VARCHAR(50) NOT NULL,
  condition_status VARCHAR(10) NOT NULL CHECK (condition_status IN ('Baru','Bekas')),
  listing_type VARCHAR(20) NOT NULL CHECK (listing_type IN ('Jual','Tukar','Jual & Tukar')),
  image TEXT,
  images JSONB NOT NULL DEFAULT '[]',
  status VARCHAR(20) NOT NULL DEFAULT 'Tersedia' CHECK (status IN ('Draft','Tersedia','Dipesan','Terjual','Ditukar','Diarsipkan')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX items_owner ON items (user_id, created_at DESC);
CREATE INDEX items_available ON items (created_at DESC, id DESC) WHERE status='Tersedia';
CREATE INDEX items_category ON items (category, status);
CREATE TABLE sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE likes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id INTEGER NOT NULL REFERENCES items(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id,item_id)
);
CREATE INDEX likes_item ON likes(item_id);
CREATE TABLE saves (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id INTEGER NOT NULL REFERENCES items(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id,item_id)
);
CREATE INDEX saves_item ON saves(item_id);
CREATE TABLE offers (
  id UUID PRIMARY KEY,
  offerer_id INTEGER NOT NULL REFERENCES users(id),
  recipient_id INTEGER NOT NULL REFERENCES users(id),
  offered_item_id INTEGER NOT NULL REFERENCES items(id),
  requested_item_id INTEGER NOT NULL REFERENCES items(id),
  cash_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cash_amount >= 0 AND cash_amount=TRUNC(cash_amount)),
  message VARCHAR(1000) NOT NULL DEFAULT '',
  status VARCHAR(15) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','cancelled','completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (offerer_id<>recipient_id), CHECK (offered_item_id<>requested_item_id)
);
CREATE INDEX offers_offerER ON offers(offerer_id, created_at DESC);
CREATE INDEX offers_recipient ON offers(recipient_id, created_at DESC);
CREATE INDEX offers_offered_item ON offers(offered_item_id);
CREATE INDEX offers_requested_item ON offers(requested_item_id);
CREATE UNIQUE INDEX offers_pending_unique ON offers(offerer_id, offered_item_id, requested_item_id) WHERE status='pending';
CREATE TABLE orders (
  id UUID PRIMARY KEY,
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  seller_id INTEGER NOT NULL REFERENCES users(id),
  item_id INTEGER NOT NULL REFERENCES items(id),
  offered_item_id INTEGER REFERENCES items(id),
  offer_id UUID UNIQUE REFERENCES offers(id),
  transaction_type VARCHAR(15) NOT NULL CHECK (transaction_type IN ('buy','swap','swap_cash')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0 AND amount=TRUNC(amount)),
  status VARCHAR(20) NOT NULL CHECK (status IN ('awaiting_payment','processing','completed','cancelled','failed','refunded')),
  payment_status VARCHAR(20) NOT NULL CHECK (payment_status IN ('not_required','unconfigured','pending','paid','failed','refunded')),
  buyer_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  seller_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  payment_url TEXT,
  payment_token TEXT,
  payment_creating BOOLEAN NOT NULL DEFAULT FALSE,
  payment_started_at TIMESTAMPTZ,
  provider_transaction_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (buyer_id<>seller_id),
  CHECK ((transaction_type='buy' AND offered_item_id IS NULL AND offer_id IS NULL AND amount>0) OR (transaction_type='swap' AND offered_item_id IS NOT NULL AND offer_id IS NOT NULL AND amount=0) OR (transaction_type='swap_cash' AND offered_item_id IS NOT NULL AND offer_id IS NOT NULL AND amount>0))
);
CREATE INDEX orders_buyer ON orders(buyer_id,created_at DESC);
CREATE INDEX orders_seller ON orders(seller_id,created_at DESC);
CREATE INDEX orders_item ON orders(item_id);
CREATE INDEX orders_offered_item ON orders(offered_item_id);
CREATE TABLE reservations (
  item_id INTEGER PRIMARY KEY REFERENCES items(id),
  order_id UUID NOT NULL REFERENCES orders(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX reservations_order ON reservations(order_id);
CREATE TABLE payment_events (
  id TEXT PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(id),
  provider_status VARCHAR(40) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX payment_events_order ON payment_events(order_id);
