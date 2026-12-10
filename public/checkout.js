// SharkBookMedia checkout — ZERO-CONFIG. Bas website me link karo, button me
// product assign karo, sab set. Baar-baar code likhne ki zarurat nahi.
//
// 1. Site ke <head> ya </body> se pehle ye 2 lines daalo:
//      <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
//      <script src="https://<tumhara-vercel-domain>/checkout.js"></script>
//    (API base script ki apni URL se auto-detect hota hai — data-api dena optional hai.
//     Alag domain ho to data-api="https://<tumhara-vercel-domain>" add kar do.)
//
// 2. Har Buy button par bas ye attribute laga do — onclick likhne ki zarurat nahi:
//      <button data-buy="freelance-blueprint">Buy Now</button>
//    Product ids (products.json wale):
//      freelance-blueprint, zero-to-funded, no-code-playbook, wealth-architecture,
//      client-closing-framework, digital-monopoly, notion-life-os, solopreneur-manual
//
//    Price button me hi pass karo — backend change nahi karna padega:
//      <button data-buy="freelance-blueprint" data-price="499">Buy — ₹499</button>
//    Naya product bhi button se hi becho (bina products.json chhede):
//      <button data-buy="my-new-guide" data-price="299" data-title="My New Guide"
//        data-download="https://drive.google.com/...">Buy — ₹299</button>
//    NOTE: products.json wala product ho to server ka price lagega (button wala
//    ignore hoga — taaki koi browser me price badal ke kam pay na kar sake).
//    Button wala price sirf naye (custom) product ke liye chalta hai.
//
// 3. (Optional) Price apne aap bharne ke liye:
//      <span data-price-for="freelance-blueprint"></span>  ->  "₹499" likh dega
//
// 4. (Optional) Email input ho to uski value use hogi, warna prompt puchega:
//      <input data-buyer-email type="email" placeholder="Your email">
//
// Flow: button click -> create-order -> Razorpay popup -> verify-payment
//       -> Download button popup me + download link email par.
(function () {
  var script = document.currentScript;
  var API = (script && script.dataset && script.dataset.api) || '';
  if (!API && script && script.src) {
    try { API = new URL(script.src).origin; } catch (e) { /* ignore */ }
  }
  if (!API) API = 'https://<your-vercel-domain>';

  function buyerEmail() {
    var input = document.querySelector('[data-buyer-email]') || document.getElementById('buyer-email');
    if (input && input.value && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value)) return input.value;
    var email = prompt('Apna email daalo — download link isi par aayega:');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    return email;
  }

  async function buy(productId, btn) {
    var email = buyerEmail();
    if (!email) { alert('Sahi email daalo, download link usi par jayega.'); return; }

    // Price button se bhi pass ho sakta hai: data-price="499"
    // data-title + data-download ke saath naya product bhi button se hi bech sakte ho.
    var extra = {};
    if (btn) {
      if (btn.dataset.price) extra.price = btn.dataset.price;
      if (btn.dataset.title) extra.title = btn.dataset.title;
      if (btn.dataset.download) extra.downloadUrl = btn.dataset.download;
    }

    var orderRes = await fetch(API + '/api/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: productId, email: email, ...extra }),
    });
    var order = await orderRes.json();
    if (!orderRes.ok) { alert(order.error || 'Order nahi ban paya, phir try karo.'); return; }

    var rzp = new Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: 'SharkBookMedia',
      description: order.product.title,
      order_id: order.orderId,
      prefill: { email: email },
      theme: { color: '#111111' },
      handler: async function (resp) {
        var verifyRes = await fetch(API + '/api/verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ razorpay_order_id: resp.razorpay_order_id, razorpay_payment_id: resp.razorpay_payment_id, razorpay_signature: resp.razorpay_signature, productId: productId, email: email }),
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
      if (btn.dataset.sbBound) return;
      btn.dataset.sbBound = '1';
      btn.addEventListener('click', function (e) { e.preventDefault(); buy(btn.dataset.buy, btn); });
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

  window.SharkBookCheckout = { buy: buy };
})();
