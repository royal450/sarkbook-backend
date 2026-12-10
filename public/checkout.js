// SharkBookMedia checkout helper — include on sharkbookmedia.web.app.
// 1. Add Razorpay checkout.js in <head>: <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
// 2. Add this file: <script src="https://<your-vercel-domain>/checkout.js"></script>
// 3. On each Buy button call: SharkBookCheckout.buy('freelance-blueprint')
//    (product ids are in products.json; email is asked in the prompt —
//    replace with your own email input field if the site already collects it.)
//
// Flow: create-order -> Razorpay popup -> verify-payment -> Download button appears.
(function () {
  const API = document.currentScript.dataset.api || 'https://<your-vercel-domain>';

  async function buy(productId) {
    const email = prompt('Apna email daalo — download link isi par aayega:');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      alert('Sahi email daalo, download link usi par jayega.');
      return;
    }

    const orderRes = await fetch(`${API}/api/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, email }),
    });
    const order = await orderRes.json();
    if (!orderRes.ok) {
      alert(order.error || 'Order nahi ban paya, phir try karo.');
      return;
    }

    const rzp = new Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: 'SharkBookMedia',
      description: order.product.title,
      order_id: order.orderId,
      prefill: { email },
      theme: { color: '#111111' },
      handler: async function (resp) {
        const verifyRes = await fetch(`${API}/api/verify-payment`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...resp, productId, email }),
        });
        const result = await verifyRes.json();
        if (!verifyRes.ok || !result.success) {
          alert(result.error || 'Payment verify nahi hua. Support se contact karo.');
          return;
        }
        showDownload(result);
      },
      modal: { ondismiss: function () { /* user closed checkout */ } },
    });
    rzp.open();
  }

  function showDownload(result) {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;z-index:9999;';
    box.innerHTML = `
      <div style="background:#fff;color:#111;padding:28px;border-radius:14px;max-width:380px;text-align:center;font-family:sans-serif;">
        <h2 style="margin:0 0 8px;">Payment successful ✅</h2>
        <p style="margin:0 0 16px;">${result.productTitle} — download link aapke email par bhej diya hai.</p>
        <a href="${result.downloadUrl}" style="display:inline-block;padding:12px 24px;background:#111;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">Download Now</a>
        <br><br>
        <button onclick="this.closest('div').parentElement.remove()" style="background:none;border:none;color:#666;cursor:pointer;">Close</button>
      </div>`;
    document.body.appendChild(box);
  }

  window.SharkBookCheckout = { buy };
})();
