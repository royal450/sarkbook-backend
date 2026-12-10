// GET /api/products — product catalog (id, title, price). No download links here.
const { cors } = require('../lib/cors');
const products = require('../products.json').products;


module.exports = (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  return res.status(200).json({ products });
};
