-- Optional display name for promo codes (code stays the redeemable string).

alter table public.promo_codes
  add column if not exists name text;
