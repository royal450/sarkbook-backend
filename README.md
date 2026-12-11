# SarkBookMedia backend — Razorpay + auto-delivery (Vercel, free tier)

Payment lega, verify karega, email bhejega, aur website par Download button dikhayega.

## Kya banata hai

- `POST /api/create-order` — Razorpay order banata hai (amount paise me)
- `POST /api/verify-payment` — Razorpay signature verify karta hai (HMAC-SHA256),
  phir Resend se customer ko download link email karta hai, aur download URL
  wapas deta hai taaki site par Download button dikh sake
- `GET /api/products` — product list (id, title, price)
- `public/checkout.js` — site par lagane wala snippet (Buy button -> Razorpay popup -> verify -> Download button)

## Products (site se liye gaye)

| id | title | price |
| --- | --- | --- |
| freelance-blueprint | The Freelance Blueprint | ₹499 |
| zero-to-funded | Zero To Funded | ₹799 |
| no-code-playbook | The No-Code Playbook | ₹599 |
| wealth-architecture | Wealth Architecture | ₹399 |
| client-closing-framework | Client Closing Framework | ₹299 |
| digital-monopoly | Digital Monopoly | ₹699 |
| notion-life-os | Notion Life OS System | ₹199 |
| solopreneur-manual | The Solopreneur Manual | ₹449 |

## Kya har website ke liye alag JSON/backend chahiye? Nahi.

Ek hi backend sab websites par chalega. `products.json` sirf SharkBookMedia ke
8 fixed-price products ke liye hai — price lock karne ke liye. Kisi bhi dusri
website par bas wahi checkout.js link karo aur button me price/title/download
daal do, JSON banane ki zarurat nahi:

```html
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script src="https://sarkbook-backend.vercel.app/checkout.js"></script>

<button data-buy="kuch-bhi-id" data-price="299" data-title="Mera Product"
  data-download="https://drive.google.com/...">Buy — ₹299</button>
```

Bas `SITE_URL` env var me dusri website ka domain comma se add kar do:

```
SITE_URL=https://sharkbookmedia.web.app,https://dusri-site.web.app
```

## Setup (pehle test keys se, phir live keys)

1. **Vercel**: vercel.com par `royal450/sarkbook-backend` repo import karo (Add New Project -> Import Git Repository). Framework: Other. Deploy.
2. **Env vars** (Vercel dashboard -> Project -> Settings -> Environment Variables) — **kabhi code me mat dalna**:
   - `RAZORPAY_KEY_ID` — Razorpay Dashboard -> Settings -> API Keys (pehle Test mode keys)
   - `RAZORPAY_KEY_SECRET` — wahi se (secret — sirf yahin)
   - `RESEND_API_KEY` — resend.com se free API key (100 emails/day free)
   - `FROM_EMAIL` — `SharkBookMedia <onboarding@resend.dev>` (test ke liye; apna domain verify karne ke baad apna email daalo)
   - `SITE_URL` — `https://sharkbookmedia.web.app`
3. **Download links — ek env var me** (repo me kabhi mat daalna):
   Vercel me ek aur variable add karo — `DOWNLOAD_LINKS` — value me saare links ka JSON:
   ```json
   {"freelance-blueprint":"https://...","zero-to-funded":"https://...","no-code-playbook":"https://...","wealth-architecture":"https://...","client-closing-framework":"https://...","digital-monopoly":"https://...","notion-life-os":"https://...","solopreneur-manual":"https://..."}
   ```
   Link sirf verified payment ke baad milega — `/api/products` links kabhi nahi dikhata, aur repo me links hain hi nahi.
4. **Redeploy** karo Vercel se (env vars change ke baad).

## Site par lagana — SINGLE FILE, bas ek line (backend dobara dekhna nahi padega)

Har website me bas ye **ek line** daalo — Razorpay ki script bhi ye file khud load kar leti hai:

```html
<script src="https://cdn.jsdelivr.net/gh/royal450/sarkbook-backend@main/public/checkout.js"></script>
```

Phir button me price, title, description, download link likh do — sab apne aap set:

```html
<button data-buy data-price="499" data-title="The Freelance Blueprint"
  data-description="Zero to freelance guide" data-download="https://drive.google.com/...">Buy Now</button>
```

Auto rules:
- **price** — `data-price` se; nahi ho to button ke text me `₹499` likha ho to wahi uth jayega; button par price apne aap likh bhi jayega
- **title** — `data-title` se; nahi ho to button ke paas wali heading ya button ka text
- **description** — `data-description` se, Razorpay popup me dikhega
- **download link** — `data-download` se
- **product id** — `data-buy` ki value; nahi di to title se auto-slug
- **email** — `[data-buyer-email]` input ho to usse, warna prompt puchega

Purane products ke liye `data-buy="freelance-blueprint"` (id) bhi chalta hai — unka price
server se lock rahega.

### Price button me hi pass karo (backend change nahi karna padega)

```html
<button data-buy="freelance-blueprint" data-price="499">Buy — ₹499</button>
```

Naya product bhi button se hi becho — `products.json` chhede bina:

```html
<button data-buy="my-new-guide" data-price="299" data-title="My New Guide"
  data-download="https://drive.google.com/...">Buy — ₹299</button>
```

> Security note: product `products.json` me hai to **server ka price** lagega, button wala price ignore hoga — taaki koi browser me price badal ke kam pay na kar sake. Button wala price sirf naye (custom) product ke liye chalta hai. Fixed price lock karna ho to product ko `products.json` me daal do.

Optional (bina extra code ke):
- Price apne aap bharne ke liye: `<span data-price-for="freelance-blueprint"></span>` -> `₹499` likh dega
- Email input ho to: `<input data-buyer-email type="email">` — uski value use hogi, warna prompt puchega

## Test karna

1. Razorpay **Test mode** keys use karo, test card `4111 1111 1111 1111` se pay karo.
2. Payment ke baad Download button dikhna chahiye + email aana chahiye.
3. Sab sahi ho to Razorpay **Live mode** keys daal ke redeploy karo.

## Note

- WhatsApp delivery is site par likha hai, par is backend me sirf Email + on-site Download button hai — WhatsApp Business API alag setup mangta hai (Meta approval + paid), wo baad me add hoga.
- Secret key kabhi frontend/site code me mat dalna.
