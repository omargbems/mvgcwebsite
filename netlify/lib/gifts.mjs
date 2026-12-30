const env = (name) => {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
};

export const json = (body, status = 200) => Response.json(body, { status });

export async function db(path, options = {}) {
  const key = env('SUPABASE_SECRET_KEY');
  const headers = { apikey: key, 'content-type': 'application/json' };
  if (key.startsWith('eyJ')) headers.authorization = `Bearer ${key}`;
  const res = await fetch(`${env('SUPABASE_URL')}/rest/v1/${path}`, { ...options, headers });
  if (!res.ok) throw new Error(`Database error ${res.status}: ${await res.text()}`);
}

export async function paystack(path, options = {}) {
  const res = await fetch(`https://api.paystack.co${path}`, {
    ...options,
    headers: { authorization: `Bearer ${env('PAYSTACK_SECRET_KEY')}`, 'content-type': 'application/json' },
  });
  const body = await res.json();
  if (!res.ok || !body.status) throw new Error(`Paystack: ${body.message}`);
  return body.data;
}

// Asks Paystack directly, then marks the gift paid only if the amount matches.
export async function confirm(reference) {
  const t = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (t.status !== 'success' || t.currency !== 'NGN') return false;
  await db(`gifts?reference=eq.${encodeURIComponent(reference)}&amount_kobo=eq.${Number(t.amount)}&status=eq.pending`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'paid', paid_at: t.paid_at, channel: t.channel }),
  });
  return true;
}
