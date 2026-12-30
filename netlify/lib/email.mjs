''
import nodemailer from 'nodemailer';
import { db, env } from './gifts.mjs';

const FUNDS = { development: 'Church development', growth: 'Evangelism and church growth', tithe: 'Tithe', offering: 'Offering' };

async function send(to, subject, text) {
  const mail = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: env('GMAIL_USER'), pass: env('GMAIL_APP_PASSWORD') },
  });
  await mail.sendMail({
    from: { name: 'Mountain of Victory Gospel Church', address: env('GMAIL_USER') },
    replyTo: env('CHURCH_EMAIL'),
    to, subject, text,
  });
}

// Claims the column first so the webhook and the thank-you page cannot both send.
// If sending fails the claim is released, so a later attempt sends it.
async function once(reference, column, deliver) {
  const filter = `gifts?reference=eq.${encodeURIComponent(reference)}`;
  const [gift] = await db(`${filter}&status=eq.paid&${column}=is.null`, {
    method: 'PATCH', prefer: 'return=representation',
    body: JSON.stringify({ [column]: new Date().toISOString() }),
  });
  if (!gift) return;
  try { await deliver(gift); }
  catch (err) {
    await db(filter, { method: 'PATCH', body: JSON.stringify({ [column]: null }) });
    throw err;
  }
}

export async function notify(reference) {
  const details = (g) => `Amount: ₦${(g.amount_kobo / 100).toLocaleString('en-NG')}
For: ${FUNDS[g.fund]}
Reference: ${g.reference}
Date: ${new Date(g.paid_at).toLocaleString('en-GB', { timeZone: 'Africa/Lagos' })}`;

  const results = await Promise.allSettled([
    once(reference, 'receipt_sent_at', (g) => send(g.email, 'Your gift receipt',
      `Dear ${g.name},\n\nThank you. We have received your gift.\n\n${details(g)}\n\nGod bless you.\nMountain of Victory Gospel Church`)),
    once(reference, 'church_notified_at', (g) => send(env('CHURCH_EMAIL'), `New gift: ${FUNDS[g.fund]}`,
      `${details(g)}\n\nFrom: ${g.name}\nEmail: ${g.email}\nPhone: ${g.phone ?? 'not given'}`)),
  ]);
  const failed = results.find((r) => r.status === 'rejected');
  if (failed) throw failed.reason;
}
