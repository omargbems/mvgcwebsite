# Online giving

1. Run `supabase/gifts.sql` once in the Supabase SQL editor.
2. In Netlify > Project configuration > Environment variables, add (mark the keys as secret):
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY` (the sb_secret_ or service_role key)
   - `PAYSTACK_SECRET_KEY` (start with sk_test_)
3. Redeploy.
4. In Paystack > Settings > API Keys & Webhooks, set the webhook URL to
   `https://YOUR-SITE/api/paystack-webhook` (test and live are set separately).
5. Test with Paystack test cards, check the row turns `paid`, then switch to the live key.

Never put a secret key in `public/` or in Git.

Monthly totals:

    select date_trunc('month', paid_at) as month, fund, sum(amount_kobo)/100 as naira, count(*)
    from gifts where status = 'paid' group by 1, 2 order by 1 desc, 2;
