// Shared product lookup.
// Catalog (products.json) hamesha jeetta hai — uska price + download link
// server-side locked hota hai, button se badla nahi ja sakta.
// Catalog me na ho to Razorpay order notes se custom product resolve hota hai
// (button se pass kiya gaya price/title/download link).
const catalog = require('../products.json').products;

function getCatalogProduct(id) {
  return catalog.find((p) => p.id === id) || null;
}

function resolveProduct(productId, notes) {
  const cat = getCatalogProduct(productId);
  if (cat && cat.downloadUrl) {
    return { id: cat.id, title: cat.title, price: cat.price, downloadUrl: cat.downloadUrl };
  }
  if (notes && notes.custom === '1' && notes.downloadUrl) {
    return {
      id: productId,
      title: notes.title || productId,
      price: Number(notes.price) || 0,
      downloadUrl: notes.downloadUrl,
    };
  }
  // Catalog product hai par download link abhi khaali hai.
  if (cat) return { id: cat.id, title: cat.title, price: cat.price, downloadUrl: '' };
  return null;
}

module.exports = { getCatalogProduct, resolveProduct };
