// SharkBookMedia checkout — SINGLE FILE. Bas ye ek file link karo, sab auto-set.
// Backend dobara dekhne ki zarurat nahi — wo Vercel par chal raha hai, ye file
// sirf usse baat karti hai.
//
// LINK (GitHub se, jsDelivr CDN):
//   <script src="https://cdn.jsdelivr.net/gh/royal450/sarkbook-backend@main/public/checkout.js"></script>
//
// BUTTON — price, title, description sab button se hi uth jayega:
//   <button data-buy data-price="499" data-title="The Freelance Blueprint"
//     data-description="Zero to freelance guide" data-download="https://...">Buy Now</button>
//
// AUTO RULES (kuch bhi extra likhne ki zarurat nahi):
// - price: data-price se; nahi ho to button ke text me "₹499" likha ho to wahi uth jayega
// - title: data-title se; nahi ho to button ke paas wali heading ya button ka text
// - description: data-description se — Razorpay popup me dikhega
// - download link: data-download se
// - product id: data-buy ki value; nahi di to title se auto-slug ban jayega
// - button par price apne aap likh jayega agar text me pehle se nahi hai
// - email: [data-buyer-email] input ho to usse, warna prompt puchega
// - Razorpay ki script bhi ye file khud load kar leti hai — dusri line ki zarurat nahi
//
// Flow: button click -> create-order -> Razorpay popup -> verify-payment
//       -> Download button popup me + download link email par.
(function () {
  var script = document.currentScript;
  // API base: data-api se, warna yahi default (Vercel deploy ke baad update hota hai).
  var API = (script && script.dataset && script.dataset.api) || 'https://sarkbook-backend.vercel.app';

  function cleanPrice(v) {
    if (v == null) return null;
    var n = parseInt(String(v).replace(/[^0-9]/g, ''), 10);
    return isNaN(n) || n <= 0 ? null : n;
  }

  function priceFromText(text) {
    if (!text) return null;
    var m = text.match(/(?:₹|Rs\.?|INR)\s*([\d,]+)/i);
    return m ? cleanPrice(m[1]) : null;
  }

  function slugify(s) {
    return String(s || 'product').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'product';
  }

  function closestHeading(btn) {
    var card = btn.closest('[data-product-card], article, .card, .product, li, div');
    if (card) {
      var h = card.querySelector('h1, h2, h3');
      if (h && h.textContent.trim()) return h.textContent.trim();
    }
    return null;
  }

  // Button se sab kuch nikaalo — price, title, description, download, id.
  function readButton(btn) {
    var text = (btn.textContent || '').trim();
    var price = cleanPrice(btn.dataset.price) || priceFromText(text);
    var title = (btn.dataset.title || '').trim() || closestHeading(btn) || text.replace(/(?:₹|Rs\.?|INR)\s*[\d,]+/gi, '').replace(/buy now|buy|order/gi, '').trim() || 'Product';
    var id = (btn.dataset.buy || '').trim() || slugify(title);
    return {
      id: id,
      price: price,
      title: title,
      description: (btn.dataset.description || '').trim(),
      downloadUrl: (btn.dataset.download || '').trim(),
    };
  }

  // Button par price apne aap likh do agar text me nahi hai.
  function autoLabel(btn, info) {
    if (info.price && !/(₹|Rs\.?)/.test(btn.textContent)) {
      btn.textContent = (btn.textContent.trim() || 'Buy Now') + ' — ₹' + info.price;
    }
  }

  function buyerEmail() {
    var input = document.querySelector('[data-buyer-email]') || document.getElementById('buyer-email');
    if (input && input.value && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value)) return input.value;
    var email = prompt('Apna email daalo — download link isi par aayega:');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    return email;
  }

  function loadRazorpay() {
    if (window.Razorpay) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Razorpay load nahi hua')); };
      document.head.appendChild(s);
    });
  }

  async function buy(btn) {
    var info = readButton(btn);
    if (!info.price) { alert('Is button par price nahi mila — data-price="499" ya text me ₹499 likho.'); return; }
    if (!info.downloadUrl && !info.id) { alert('Download link nahi mila.'); return; }

    var email = buyerEmail();
    if (!email) { alert('Sahi email daalo, download link usi par jayega.'); return; }

    var orderRes = await fetch(API + '/api/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: info.id, email: email, price: info.price, title: info.title, description: info.description, downloadUrl: info.downloadUrl }),
    });
    var order = await orderRes.json();
    if (!orderRes.ok) { alert(order.error || 'Order nahi ban paya, phir try karo.'); return; }

    try { await loadRazorpay(); } catch (e) { alert('Razorpay load nahi hua, net check karke phir try karo.'); return; }

    var rzp = new Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: 'SharkBookMedia',
      description: info.description || order.product.title,
      order_id: order.orderId,
      prefill: { email: email },
      theme: { color: '#111111' },
      handler: async function (resp) {
        var verifyRes = await fetch(API + '/api/verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ razorpay_order_id: resp.razorpay_order_id, razorpay_payment_id: resp.razorpay_payment_id, razorpay_signature: resp.razorpay_signature, productId: info.id, email: email }),
        });
        var result = await verifyRes.json();
        if (!verifyRes.ok || !result.success) {
          alert(result.error || 'Payment verify nahi hua. Support se contact karo.');
          return;
        }
        showDownload(result);
      },
    });
    rzp.open();
  }

  function showDownload(result) {
    var box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;z-index:9999;';
    box.innerHTML =
      '<div style="background:#fff;color:#111;padding:28px;border-radius:14px;max-width:380px;text-align:center;font-family:sans-serif;">' +
      '<h2 style="margin:0 0 8px;">Payment successful ✅</h2>' +
      '<p style="margin:0 0 16px;">' + result.productTitle + ' — download link aapke email par bhej diya hai.</p>' +
      '<a href="' + result.downloadUrl + '" style="display:inline-block;padding:12px 24px;background:#111;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">Download Now</a>' +
      '<br><br><button id="sb-close" style="background:none;border:none;color:#666;cursor:pointer;">Close</button></div>';
    box.querySelector('#sb-close').addEventListener('click', function () { box.remove(); });
    document.body.appendChild(box);
  }

  // Auto-bind: har [data-buy] button khud Buy button ban jata hai.
  function bindButtons() {
    document.querySelectorAll('[data-buy]').forEach(function (btn) {
      var info = readButton(btn);
      autoLabel(btn, info);
      if (btn.dataset.sbBound) return;
      btn.dataset.sbBound = '1';
      btn.addEventListener('click', function (e) { e.preventDefault(); buy(btn); });
    });
  }

  // Auto-fill prices: [data-price-for="id"] me ₹price likh deta hai.
  async function fillPrices() {
    var els = document.querySelectorAll('[data-price-for]');
    if (!els.length) return;
    try {
      var res = await fetch(API + '/api/products');
      var data = await res.json();
      var byId = {};
      data.products.forEach(function (p) { byId[p.id] = p; });
      els.forEach(function (el) {
        var p = byId[el.dataset.priceFor];
        if (p) el.textContent = '₹' + p.price;
      });
    } catch (e) { /* prices nahi bhare — button phir bhi kaam karega */ }
  }

  function init() { bindButtons(); fillPrices(); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  // Baad me add hone wale buttons bhi auto-bind ho jayein.
  if (window.MutationObserver) {
    new MutationObserver(function () { bindButtons(); }).observe(document.documentElement, { childList: true, subtree: true });
  }

  window.SharkBookCheckout = { buy: function (btn) { buy(btn); } };
})();
