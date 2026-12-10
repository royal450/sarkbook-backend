// CORS — ek backend, kayi websites.
// SITE_URL me comma se alag domains daal do, jaise:
//   SITE_URL=https://sharkbookmedia.web.app,https://dusri-site.web.app
// Khali chhodo to '*' (koi bhi website use kar sakti hai).
function cors(req, res) {
  const allowed = (process.env.SITE_URL || '*')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const origin = req.headers && req.headers.origin;
  if (allowed.includes('*')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (origin && allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

module.exports = { cors };
