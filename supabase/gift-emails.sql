alter table public.gifts
  add column receipt_sent_at timestamptz,
  add column church_notified_at timestamptz;
