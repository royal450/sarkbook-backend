// GET /api/products — product catalog (id, title, price).
// Download links are NEVER returned here. They live in the DOWNLOAD_LINKS
// env var and only verify-payment returns one, after a verified payment.
const { cors } = require('../lib/cors');
const products = require('../products.json').products;

module.exports = (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  return res.status(200).json({
    products: products.map((p) => ({ id: p.id, title: p.title, price: p.price })),
  });
};
