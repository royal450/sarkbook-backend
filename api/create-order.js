// POST /api/create-order — creates a Razorpay order for one product.
// Body: { productId, email, price?, title?, downloadUrl? }
// Price button se bhi pass ho sakta hai (data-price), par:
//  - product products.json me hai to SERVER ka price/title/download link lagega
//    (button wala price ignore hoga — taaki koi browser me price na badal sake)
//  - product catalog me nahi hai to button wala price/title/download link chalega
//    (custom product — bina backend change ke naya product becho)
// Returns: { orderId, amount, currency, keyId, product }
const Razorpay = require('razorpay');
const { cors } = require('../lib/cors');
const { resolveProduct } = require('../lib/products');


module.exports = async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { productId, email } = req.body || {};
  if (!productId || typeof productId !== 'string') {
    return res.status(400).json({ error: 'Invalid product' });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Valid email required' });
  }

  const cat = resolveProduct(productId, {});
  let product;
  let custom = '0';
  if (cat) {
    // Catalog product: price + download link locked server-side
    // (link comes from the DOWNLOAD_LINKS env var, never from the button).
    product = { id: cat.id, title: cat.title, price: cat.price, downloadUrl: cat.downloadUrl };
  } else {
    // Custom product — sab kuch button se aata hai.
    const price = Number(req.body.price);
    const title = (req.body.title || '').trim();
    const downloadUrl = (req.body.downloadUrl || '').trim();
    if (!Number.isFinite(price) || price <= 0 || !title || !/^https?:\/\//.test(downloadUrl)) {
      return res.status(400).json({
        error: 'New product needs price, title and download link in the button (data-price, data-title, data-download) or add it to products.json',
      });
    }
    product = { id: productId, title, price, downloadUrl };
    custom = '1';
  }
  const description = (req.body.description || '').trim();

  try {
    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    const order = await razorpay.orders.create({
      amount: Math.round(product.price * 100), // paise
      currency: 'INR',
      receipt: `sb_${productId}_${Date.now()}`,
      notes: {
        productId: product.id,
        email,
        title: product.title,
        price: String(product.price),
        downloadUrl: product.downloadUrl || '',
        description,
        custom,
      },
    });

    return res.status(200).json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      product: { id: product.id, title: product.title, price: product.price },
    });
  } catch (err) {
    console.error('create-order failed:', err);
    return res.status(500).json({ error: 'Could not create order' });
  }
};
