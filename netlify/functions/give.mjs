import { randomUUID } from 'node:crypto';
import { db, paystack, json } from '../lib/gifts.mjs';

const FUNDS = ['development', 'growth', 'tithe', 'offering'];

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const b = await req.json().catch(() => null);
  const amount = Number(b?.amount);
  const name = String(b?.name ?? '').trim().slice(0, 120);
  const email = String(b?.email ?? '').trim().slice(0, 160);
  const phone = String(b?.phone ?? '').trim().slice(0, 20);
  if (!FUNDS.includes(b?.fund) || !Number.isInteger(amount) || amount < 100 || amount > 5000000
      || !name || !/^\S+@\S+\.\S+$/.test(email)) {
    return json({ error: 'Check the amount (₦100 to ₦5,000,000), your name and your email.' }, 400);
  }
  try {
    const reference = `mvgc-${randomUUID()}`;
    await db('gifts', { method: 'POST', body: JSON.stringify({
      reference, fund: b.fund, amount_kobo: amount * 100, name, email, phone: phone || null,
    }) });
    const data = await paystack('/transaction/initialize', { method: 'POST', body: JSON.stringify({
      reference, email, amount: amount * 100, currency: 'NGN',
      callback_url: `${new URL(req.url).origin}/give.html`,
      metadata: { fund: b.fund, name },
    }) });
    return json({ url: data.authorization_url });
  } catch (err) {
    console.error(err);
    return json({ error: 'Payment could not start. Try again shortly.' }, 502);
  }
};

export const config = { path: '/api/give' };
