import { confirm, json } from '../lib/gifts.mjs';

export default async (req) => {
  const reference = new URL(req.url).searchParams.get('reference') ?? '';
  if (!/^mvgc-[0-9a-f-]{36}$/.test(reference)) return json({ paid: false }, 400);
  try { return json({ paid: await confirm(reference) }); }
  catch (err) { console.error(err); return json({ paid: false }, 502); }
};

export const config = { path: '/api/verify' };
