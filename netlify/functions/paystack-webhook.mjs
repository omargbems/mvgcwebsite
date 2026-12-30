import { createHmac, timingSafeEqual } from 'node:crypto';
import { confirm } from '../lib/gifts.mjs';
import { notify } from '../lib/email.mjs';

export default async (req) => {
  const raw = await req.text();
  const expected = Buffer.from(createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(raw).digest('hex'));
  const given = Buffer.from(req.headers.get('x-paystack-signature') ?? '');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response('Bad signature', { status: 401 });
  const event = JSON.parse(raw);
  // An error here returns 500, so Paystack retries.
  if (event.event === 'charge.success' && event.data.reference.startsWith('mvgc-')) {
    if (await confirm(event.data.reference)) await notify(event.data.reference);
  }
  return new Response('ok');
};

export const config = { path: '/api/paystack-webhook' };
