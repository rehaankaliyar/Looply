ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','moderator','admin'));
ALTER TABLE users ADD COLUMN suspended_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN location VARCHAR(80) NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN swap_preferences JSONB NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN mfa_secret TEXT;
ALTER TABLE users ADD COLUMN mfa_pending TEXT;
ALTER TABLE users ADD COLUMN mfa_pending_expires TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN mfa_last_counter BIGINT NOT NULL DEFAULT -1;
ALTER TABLE users ADD COLUMN recovery_codes JSONB NOT NULL DEFAULT '[]';
ALTER TABLE sessions ADD COLUMN id UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE sessions ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE sessions ADD COLUMN last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE sessions ADD COLUMN agent VARCHAR(200) NOT NULL DEFAULT '';
CREATE UNIQUE INDEX sessions_public_id ON sessions(id);
ALTER TABLE items ADD COLUMN hidden_at TIMESTAMPTZ;
ALTER TABLE discovery_saves ADD COLUMN created_at TIMESTAMPTZ;
ALTER TABLE discovery_saves ALTER COLUMN created_at SET DEFAULT NOW();
CREATE INDEX items_search ON items USING GIN(to_tsvector('simple',title || ' ' || description || ' ' || brand));
CREATE INDEX items_facets ON items(subcategory,style,size,status);
ALTER TABLE offers ADD COLUMN expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW()+INTERVAL '14 days';
ALTER TABLE orders ADD COLUMN reservation_expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW()+INTERVAL '30 minutes';
ALTER TABLE orders ADD COLUMN refunded_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK(refunded_amount>=0 AND refunded_amount<=amount);
ALTER TABLE orders ADD COLUMN reconcile_after TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE orders ADD COLUMN reconcile_lease_until TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN reconcile_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders DROP CONSTRAINT orders_payment_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_payment_status_check CHECK(payment_status IN ('not_required','unconfigured','pending','paid','failed','refunded','partially_refunded'));

CREATE TABLE account_tokens (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id INTEGER NOT NULL REFERENCES users(id),
 token_hash CHAR(64) UNIQUE NOT NULL,purpose TEXT NOT NULL CHECK(purpose IN ('reset','verify','email')),
 payload TEXT,expires_at TIMESTAMPTZ NOT NULL,consumed_at TIMESTAMPTZ,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX account_tokens_expiry ON account_tokens(expires_at);
CREATE TABLE notifications (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id INTEGER NOT NULL REFERENCES users(id),
 kind TEXT NOT NULL,title VARCHAR(150) NOT NULL,href TEXT NOT NULL CHECK(href LIKE '/%' AND href NOT LIKE '//%'),
 dedupe_key TEXT NOT NULL,read_at TIMESTAMPTZ,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),UNIQUE(user_id,dedupe_key)
);
CREATE INDEX notifications_feed ON notifications(user_id,created_at DESC,id DESC);
CREATE TABLE mail_outbox (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id INTEGER REFERENCES users(id),kind TEXT NOT NULL,
 payload JSONB NOT NULL,dedupe_key TEXT UNIQUE NOT NULL,status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','working','sent','failed')),
 attempts INTEGER NOT NULL DEFAULT 0,available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),lease_until TIMESTAMPTZ,
 error_code TEXT,sent_at TIMESTAMPTZ,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX mail_outbox_pending ON mail_outbox(available_at) WHERE status IN ('queued','working');
CREATE TABLE user_blocks (
 user_id INTEGER NOT NULL REFERENCES users(id),blocked_id INTEGER NOT NULL REFERENCES users(id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),PRIMARY KEY(user_id,blocked_id),CHECK(user_id<>blocked_id)
);
CREATE TABLE conversations (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),item_id INTEGER NOT NULL REFERENCES items(id),order_id UUID REFERENCES orders(id),
 low_user_id INTEGER NOT NULL REFERENCES users(id),high_user_id INTEGER NOT NULL REFERENCES users(id),
 low_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),high_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK(low_user_id<high_user_id),UNIQUE(item_id,low_user_id,high_user_id)
);
CREATE INDEX conversations_low ON conversations(low_user_id,updated_at DESC);
CREATE INDEX conversations_high ON conversations(high_user_id,updated_at DESC);
CREATE TABLE messages (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),conversation_id UUID NOT NULL REFERENCES conversations(id),
 sender_id INTEGER NOT NULL REFERENCES users(id),body VARCHAR(4000) NOT NULL DEFAULT '',client_id UUID NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),UNIQUE(conversation_id,sender_id,client_id)
);
CREATE INDEX messages_thread ON messages(conversation_id,created_at DESC,id DESC);
CREATE TABLE support_tickets (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id INTEGER NOT NULL REFERENCES users(id),
 subject VARCHAR(150) NOT NULL,body VARCHAR(4000) NOT NULL,status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','resolved')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX tickets_user ON support_tickets(user_id,created_at DESC);
CREATE TABLE support_replies (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),ticket_id UUID NOT NULL REFERENCES support_tickets(id),user_id INTEGER NOT NULL REFERENCES users(id),
 body VARCHAR(4000) NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE disputes (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),order_id UUID NOT NULL REFERENCES orders(id),opened_by INTEGER NOT NULL REFERENCES users(id),
 reason TEXT NOT NULL CHECK(reason IN ('not_received','not_as_described','payment','other')),body VARCHAR(4000) NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','investigating','resolved','closed')),resolution TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX disputes_active_order ON disputes(order_id) WHERE status IN ('open','investigating');
CREATE TABLE dispute_notes (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),dispute_id UUID NOT NULL REFERENCES disputes(id),user_id INTEGER NOT NULL REFERENCES users(id),
 body VARCHAR(4000) NOT NULL,internal BOOLEAN NOT NULL DEFAULT FALSE,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE private_files (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id INTEGER NOT NULL REFERENCES users(id),conversation_id UUID REFERENCES conversations(id),
 dispute_id UUID REFERENCES disputes(id),ticket_id UUID REFERENCES support_tickets(id),message_id UUID REFERENCES messages(id),
 data BYTEA NOT NULL,mime TEXT NOT NULL DEFAULT 'image/webp',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK(num_nonnulls(conversation_id,dispute_id,ticket_id)=1)
);
CREATE TABLE reviews (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),order_id UUID NOT NULL REFERENCES orders(id),reviewer_id INTEGER NOT NULL REFERENCES users(id),
 target_id INTEGER NOT NULL REFERENCES users(id),rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),body VARCHAR(1000) NOT NULL,
 reply VARCHAR(1000) NOT NULL DEFAULT '',hidden_at TIMESTAMPTZ,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(order_id,reviewer_id),CHECK(reviewer_id<>target_id)
);
CREATE INDEX reviews_target ON reviews(target_id,created_at DESC) WHERE hidden_at IS NULL;
CREATE TABLE reports (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),reporter_id INTEGER NOT NULL REFERENCES users(id),
 target_type TEXT NOT NULL CHECK(target_type IN ('item','user','message','review')),target_id TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(reason IN ('fraud','prohibited','harassment','privacy','other')),detail VARCHAR(2000) NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewing','resolved','dismissed')),resolution VARCHAR(2000) NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX reports_queue ON reports(status,created_at);
CREATE TABLE audit_log (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),actor_id INTEGER REFERENCES users(id),action TEXT NOT NULL,
 resource_type TEXT NOT NULL,resource_id TEXT NOT NULL,detail JSONB NOT NULL DEFAULT '{}',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE operational_issues (
 key TEXT PRIMARY KEY,kind TEXT NOT NULL,resource_id TEXT,code TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved')),
 attempts INTEGER NOT NULL DEFAULT 1,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE order_deliveries (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),order_id UUID NOT NULL REFERENCES orders(id),sender_id INTEGER NOT NULL REFERENCES users(id),
 recipient_id INTEGER NOT NULL REFERENCES users(id),method TEXT NOT NULL DEFAULT 'pickup' CHECK(method IN ('pickup','manual_carrier')),
 encrypted_address TEXT,carrier VARCHAR(80) NOT NULL DEFAULT '',tracking VARCHAR(120) NOT NULL DEFAULT '',
 dispatched_at TIMESTAMPTZ,received_at TIMESTAMPTZ,sender_agreed_at TIMESTAMPTZ,recipient_agreed_at TIMESTAMPTZ,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),UNIQUE(order_id,sender_id),CHECK(sender_id<>recipient_id)
);
CREATE TABLE shipping_quotes (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id INTEGER NOT NULL REFERENCES users(id),item_id INTEGER NOT NULL REFERENCES items(id),
 method TEXT NOT NULL CHECK(method='pickup'),cost NUMERIC(12,2) NOT NULL CHECK(cost=0),item_price NUMERIC(12,2) NOT NULL,
 expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW()+INTERVAL '30 minutes',order_id UUID REFERENCES orders(id)
);
CREATE TABLE refund_requests (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),order_id UUID NOT NULL UNIQUE REFERENCES orders(id),dispute_id UUID NOT NULL REFERENCES disputes(id),
 requested_by INTEGER NOT NULL REFERENCES users(id),amount NUMERIC(12,2) NOT NULL CHECK(amount>0),reason VARCHAR(255) NOT NULL,
 status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','working','submitted','confirmed','uncertain','failed')),
 attempts INTEGER NOT NULL DEFAULT 0,lease_until TIMESTAMPTZ,error_code TEXT,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE settlement_entries (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id INTEGER NOT NULL REFERENCES users(id),order_id UUID NOT NULL REFERENCES orders(id),
 kind TEXT NOT NULL CHECK(kind IN ('sale','refund')),amount NUMERIC(12,2) NOT NULL CHECK(amount<>0),dedupe_key TEXT NOT NULL UNIQUE,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK((kind='sale' AND amount>0) OR (kind='refund' AND amount<0))
);
CREATE INDEX settlement_user ON settlement_entries(user_id,created_at DESC);
CREATE TABLE payout_requests (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id INTEGER NOT NULL REFERENCES users(id),amount NUMERIC(12,2) NOT NULL CHECK(amount>0),
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','cancelled')),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE wishlist_folders (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id INTEGER NOT NULL REFERENCES users(id),name VARCHAR(80) NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),UNIQUE(user_id,name)
);
CREATE TABLE wishlist_members (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),folder_id UUID NOT NULL REFERENCES wishlist_folders(id) ON DELETE CASCADE,
 user_id INTEGER NOT NULL REFERENCES users(id),item_id INTEGER,demo_slug VARCHAR(80),
 FOREIGN KEY(user_id,item_id) REFERENCES saves(user_id,item_id) ON DELETE CASCADE,
 FOREIGN KEY(user_id,demo_slug) REFERENCES discovery_saves(user_id,item_slug) ON DELETE CASCADE,
 CHECK(num_nonnulls(item_id,demo_slug)=1),UNIQUE(folder_id,item_id),UNIQUE(folder_id,demo_slug)
);
CREATE TABLE collections (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),slug VARCHAR(60) NOT NULL UNIQUE,name VARCHAR(80) NOT NULL,description VARCHAR(500) NOT NULL DEFAULT '',
 created_by INTEGER NOT NULL REFERENCES users(id),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE collection_items (
 collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,item_id INTEGER NOT NULL REFERENCES items(id),
 rank INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(collection_id,item_id)
);
CREATE TABLE analytics_events (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
 kind TEXT NOT NULL CHECK(kind IN ('catalog_search','item_view','checkout_start')),item_id INTEGER REFERENCES items(id),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX analytics_time ON analytics_events(created_at,kind);
CREATE TABLE worker_runs (name TEXT PRIMARY KEY,last_started TIMESTAMPTZ,last_finished TIMESTAMPTZ,error_code TEXT);

CREATE FUNCTION looply_notify(uid INTEGER,k TEXT,t TEXT,h TEXT,d TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO notifications(user_id,kind,title,href,dedupe_key) SELECT uid,k,t,h,d FROM users WHERE id=uid AND deleted_at IS NULL ON CONFLICT DO NOTHING;
END $$;
CREATE FUNCTION looply_marketplace_events() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE uid INTEGER; suffix TEXT;
BEGIN
 IF TG_TABLE_NAME='offers' THEN
  IF TG_OP='INSERT' THEN
   PERFORM looply_notify(NEW.recipient_id,'offer','Penawaran baru untuk barangmu','/offers?direction=received','offer:'||NEW.id||':new');
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
   PERFORM looply_notify(NEW.offerer_id,'offer','Status penawaran diperbarui','/offers?direction=sent','offer:'||NEW.id||':'||NEW.status);
   PERFORM looply_notify(NEW.recipient_id,'offer','Status penawaran diperbarui','/offers?direction=received','offer:'||NEW.id||':'||NEW.status);
  END IF;
 ELSIF TG_TABLE_NAME='orders' THEN
  IF TG_OP='INSERT' THEN
   INSERT INTO order_deliveries(order_id,sender_id,recipient_id) VALUES(NEW.id,NEW.seller_id,NEW.buyer_id);
   IF NEW.offered_item_id IS NOT NULL THEN INSERT INTO order_deliveries(order_id,sender_id,recipient_id) VALUES(NEW.id,NEW.buyer_id,NEW.seller_id); END IF;
  END IF;
  IF TG_OP='INSERT' OR (NEW.status,NEW.payment_status,NEW.buyer_confirmed,NEW.seller_confirmed) IS DISTINCT FROM (OLD.status,OLD.payment_status,OLD.buyer_confirmed,OLD.seller_confirmed) THEN
   suffix:=NEW.status||':'||NEW.payment_status||':'||NEW.buyer_confirmed||':'||NEW.seller_confirmed;
   PERFORM looply_notify(NEW.buyer_id,'order','Transaksimu diperbarui','/orders/'||NEW.id,'order:'||NEW.id||':'||suffix);
   PERFORM looply_notify(NEW.seller_id,'order','Transaksimu diperbarui','/orders/'||NEW.id,'order:'||NEW.id||':'||suffix);
  END IF;
  IF NEW.status='completed' AND NEW.payment_status IN ('paid','partially_refunded') THEN
   INSERT INTO settlement_entries(user_id,order_id,kind,amount,dedupe_key) VALUES(NEW.seller_id,NEW.id,'sale',NEW.amount,'sale:'||NEW.id) ON CONFLICT DO NOTHING;
  END IF;
  IF NEW.refunded_amount>0 THEN
   INSERT INTO settlement_entries(user_id,order_id,kind,amount,dedupe_key)
   SELECT NEW.seller_id,NEW.id,'refund',-(NEW.refunded_amount-COALESCE((SELECT -SUM(amount) FROM settlement_entries WHERE order_id=NEW.id AND kind='refund'),0)),'refund:'||NEW.id||':'||NEW.refunded_amount
   WHERE EXISTS(SELECT 1 FROM settlement_entries WHERE order_id=NEW.id AND kind='sale')
   AND NEW.refunded_amount>COALESCE((SELECT -SUM(amount) FROM settlement_entries WHERE order_id=NEW.id AND kind='refund'),0) ON CONFLICT DO NOTHING;
  END IF;
 ELSIF TG_TABLE_NAME='messages' THEN
  UPDATE conversations SET updated_at=NOW() WHERE id=NEW.conversation_id;
  SELECT CASE WHEN low_user_id=NEW.sender_id THEN high_user_id ELSE low_user_id END INTO uid FROM conversations WHERE id=NEW.conversation_id;
  PERFORM looply_notify(uid,'message','Pesan baru di Looply','/me/messages/'||NEW.conversation_id,'message:'||NEW.id);
 ELSIF TG_TABLE_NAME='items' THEN
  IF NEW.status='Tersedia' AND OLD.status IS DISTINCT FROM NEW.status THEN
   FOR uid IN SELECT s.user_id FROM saves s JOIN users u ON u.id=s.user_id WHERE s.item_id=NEW.id AND COALESCE((u.preferences->>'saved_updates')::BOOLEAN,FALSE) LOOP
    PERFORM looply_notify(uid,'saved','Barang simpananmu tersedia kembali','/items/'||NEW.id,'saved:'||NEW.id||':'||NEW.updated_at);
   END LOOP;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER offers_notify AFTER INSERT OR UPDATE ON offers FOR EACH ROW EXECUTE FUNCTION looply_marketplace_events();
CREATE TRIGGER orders_notify AFTER INSERT OR UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION looply_marketplace_events();
CREATE TRIGGER messages_notify AFTER INSERT ON messages FOR EACH ROW EXECUTE FUNCTION looply_marketplace_events();
CREATE TRIGGER saved_notify AFTER UPDATE ON items FOR EACH ROW EXECUTE FUNCTION looply_marketplace_events();
CREATE FUNCTION looply_mail_event() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO mail_outbox(user_id,kind,payload,dedupe_key)
 SELECT NEW.user_id,'notification',jsonb_build_object('notification_id',NEW.id),'notification:'||NEW.id
 FROM users WHERE id=NEW.user_id AND email_verified_at IS NOT NULL AND COALESCE((preferences->>'email_notifications')::BOOLEAN,FALSE)
 ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER notification_mail AFTER INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION looply_mail_event();
