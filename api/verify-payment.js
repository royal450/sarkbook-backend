// POST /api/verify-payment — verifies Razorpay payment signature, then
// emails the download link and returns it so the site can show a Download button.
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature, productId, email, name? }
// Product resolve: pehle Razorpay order ke notes se (create-order ne wahi likha
// tha — catalog price ya button wala custom price), phir products.json.
// Returns: { success: true, downloadUrl, productTitle } on verified payment.
const crypto = require('crypto');
const Razorpay = require('razorpay');
const { Resend } = require('resend');
const { resolveProduct } = require('../lib/products');

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', process.env.SITE_URL || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

module.exports = async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, productId, email, name } = req.body || {};

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: 'Missing payment details' });
  }

  // Verify Razorpay signature: HMAC-SHA256(order_id + "|" + payment_id) with key secret.
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (expected !== razorpay_signature) {
    return res.status(400).json({ error: 'Payment verification failed' });
  }

  // Order fetch karo — notes me product ka price/title/download link hai.
  let product = null;
  try {
    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
    const order = await razorpay.orders.fetch(razorpay_order_id);
    product = resolveProduct(productId, order.notes || {});
  } catch (err) {
    console.error('order fetch failed:', err);
    return res.status(500).json({ error: 'Could not fetch order details' });
  }

  if (!product || !product.downloadUrl) {
    return res.status(500).json({ error: 'Download link not configured for this product yet' });
  }

  // Payment verified — email the download link.
  let emailSent = false;
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: process.env.FROM_EMAIL || 'SharkBookMedia <onboarding@resend.dev>',
      to: email,
      subject: `Your download: ${product.title} — SharkBookMedia`,
      html: `
        <p>Hi${name ? ` ${name}` : ''},</p>
        <p>Thanks for buying <b>${product.title}</b> from SharkBookMedia. Payment confirmed.</p>
        <p><a href="${product.downloadUrl}" style="display:inline-block;padding:12px 24px;background:#111;color:#fff;text-decoration:none;border-radius:8px;">Download ${product.title}</a></p>
        <p>Or copy this link: ${product.downloadUrl}</p>
        <p>Order: ${razorpay_order_id}<br>Payment: ${razorpay_payment_id}</p>
        <p>Keep this email safe — your download link lives here.</p>
        <p>— SharkBookMedia</p>
      `,
    });
    emailSent = true;
  } catch (err) {
    console.error('email failed:', err);
    // Payment is verified, so still return the download link — email can be re-sent.
  }

  return res.status(200).json({
    success: true,
    downloadUrl: product.downloadUrl,
    productTitle: product.title,
    emailSent,
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
  });
};
