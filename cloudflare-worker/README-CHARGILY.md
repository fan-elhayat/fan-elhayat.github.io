# تفعيل الدفع بالبطاقة الذهبية (Chargily Pay + Cloudflare Worker)

## 1. نشر الـ Worker مجاناً على Cloudflare
1. ادخل إلى [dash.cloudflare.com](https://dash.cloudflare.com) وأنشئ حساباً مجانياً.
2. من القائمة الجانبية اختر **Workers & Pages** ← **Create** ← **Create Worker**.
3. سمِّه مثلاً `fan-elhayat-pay` واضغط **Deploy**، ثم اضغط **Edit code** والصق محتوى الملف [worker.js](file:///c:/Users/khaled/Desktop/1/fan-elhayat-tickets/cloudflare-worker/worker.js) واضغط **Deploy**.

## 2. إضافة المفتاح السري (Secret Key) بأمان
1. داخل صفحة الـ Worker، اذهب إلى **Settings** ← **Variables and Secrets** ← **Add**.
2. اختر نوع **Secret**:
   - **Variable name:** `CHARGILY_SECRET_KEY`
   - **Value:** انسخ `Secret Key` (`live_sk_...`) من **ركن المبرمجين** في لوحة Chargily Pay.
3. اضغط **Save / Deploy**.

## 3. ربط رابط الـ Worker بالموقع
1. انسخ رابط الـ Worker (مثلاً: `https://fan-elhayat-pay.USERNAME.workers.dev`).
2. ضعه في المتغير `CHARGILY_WORKER_URL` في أعلى ملف [app.js](file:///c:/Users/khaled/Desktop/1/fan-elhayat-tickets/app.js) ثم ارفع التحديث إلى GitHub.
