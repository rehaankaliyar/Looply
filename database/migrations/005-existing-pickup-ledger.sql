-- Backfill only deterministic records from existing persisted orders. No users/activity are invented.
INSERT INTO order_deliveries(order_id,sender_id,recipient_id,updated_at)
SELECT id,seller_id,buyer_id,updated_at FROM orders ON CONFLICT(order_id,sender_id) DO NOTHING;
INSERT INTO order_deliveries(order_id,sender_id,recipient_id,updated_at)
SELECT id,buyer_id,seller_id,updated_at FROM orders WHERE offered_item_id IS NOT NULL ON CONFLICT(order_id,sender_id) DO NOTHING;
INSERT INTO settlement_entries(user_id,order_id,kind,amount,dedupe_key)
SELECT seller_id,id,'sale',amount,'sale:'||id FROM orders WHERE status='completed' AND payment_status='paid' AND amount>0 ON CONFLICT(dedupe_key) DO NOTHING;
