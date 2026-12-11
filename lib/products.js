// Shared product lookup.
//
// Download links NEVER live in the public repo, the API response, or the
// button HTML. They live in ONE env var:
//
//   DOWNLOAD_LINKS = {"freelance-blueprint":"https://...","zero-to-funded":"https://...", ...}
//
// Only verify-payment (after a paid, verified payment) ever returns a link.
const catalog = require('../products.json').products;

function getCatalogProduct(id) {
  return catalog.find((p) => p.id === id) || null;
}

function getDownloadLinks() {
  try {
    const parsed = JSON.parse(process.env.DOWNLOAD_LINKS || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    console.error('DOWNLOAD_LINKS is not valid JSON');
    return {};
  }
}

function resolveProduct(productId, notes) {
  const cat = getCatalogProduct(productId);
  if (cat) {
    // Catalog product: price locked server-side, link from env var only.
    const links = getDownloadLinks();
    const downloadUrl = links[productId] || cat.downloadUrl || '';
    return { id: cat.id, title: cat.title, price: cat.price, downloadUrl };
  }
  if (notes && notes.custom === '1' && notes.downloadUrl) {
    return {
      id: productId,
      title: notes.title || productId,
      price: Number(notes.price) || 0,
      downloadUrl: notes.downloadUrl,
    };
  }
  return null;
}

module.exports = { getCatalogProduct, resolveProduct, getDownloadLinks };
