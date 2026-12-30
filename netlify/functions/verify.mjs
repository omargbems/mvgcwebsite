import { confirm, json } from '../lib/gifts.mjs';
import { notify } from '../lib/email.mjs';

export default async (req) => {
  const reference = new URL(req.url).searchParams.get('reference') ?? '';
  if (!/^mvgc-[0-9a-f-]{36}$/.test(reference)) return json({ paid: false }, 400);
  let paid;
  try { paid = await confirm(reference); }
  catch (err) { console.error(err); return json({ paid: false }, 502); }
  // A mail problem must not tell the giver that a successful payment failed.
  if (paid) await notify(reference).catch(console.error);
  return json({ paid });
};

export const config = { path: '/api/verify' };
