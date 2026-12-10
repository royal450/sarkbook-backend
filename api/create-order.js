// POST /api/create-order — creates a Razorpay order for one product.
// Body: { productId, email, name? }
// Returns: { orderId, amount, currency, keyId, product }
const Razorpay = require('razorpay');
const products = require('../products.json').products;

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', process.env.SITE_URL || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

module.exports = async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { productId, email } = req.body || {};
  const product = products.find((p) => p.id === productId);
  if (!product) return res.status(400).json({ error: 'Invalid product' });
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Valid email required' });
  }

  try {
    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    const order = await razorpay.orders.create({
      amount: product.price * 100, // paise
      currency: 'INR',
      receipt: `sb_${productId}_${Date.now()}`,
      notes: { productId: product.id, email },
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
