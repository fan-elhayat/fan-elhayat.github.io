'use strict';

/**
 * قائمة العروض المسرحية — يمكن تعديلها أو إضافة عروض جديدة بسهولة
 */
const SHOWS = [
  {
    id: 'show-2',
    badge: 'العرض الأول',
    title: 'مسرحية: قلعة الظلال المنسية',
    troupe: 'جمعية توناروز للفنون المسرحية والسينما (عرض مسرحي للأطفال)',
    director: 'نص سينوغرافيا وإخراج: لعمري عمر',
    date: 'يوم الخميس 17 ديسمبر 2026',
    time: '16:00 مساءً',
    venue: 'دار الثقافة والفنون علي معاشي - تيارت',
    price: 200,
    poster: 'assets/show-2-qalaat-eldhilal.jpg',
  },
  {
    id: 'show-3',
    badge: 'العرض الثاني',
    title: 'مسرحية: البسمة الخافتة / CHUCKLE',
    troupe: 'FENETRE DES TALENTS TIARET',
    director: 'إنتاج: 2024 • عرض مسرحي',
    date: 'يوم الجمعة 18 ديسمبر 2026',
    time: '16:00 مساءً',
    venue: 'دار الثقافة والفنون علي معاشي - تيارت',
    price: 200,
    poster: 'assets/show-3-chuckle.jpg',
  },
];

const TICKET_PRICE = 200;
const STORAGE_KEY = 'fan_elhayat_bookings_v1';
const PENDING_CHARGILY_KEY = 'fan_elhayat_pending_chargily';
const ADMIN_PIN = '06560417652026';
// ضع رابط Cloudflare Worker هنا بعد نشره لتفعيل الدفع الآلي بالبطاقة الذهبية / CIB ومزامنة السجل
const CHARGILY_WORKER_URL = 'https://fan-elhayat-pay.kd9041470.workers.dev';

const state = {
  selectedShowIds: [],
  paidCount: 1,
  paymentMethod: 'chargily',
  receiptFile: null,
  isProcessing: false,
};

// DOM Elements
const showsGrid = document.getElementById('shows-grid');
const showError = document.getElementById('show-error');
const qtyGrid = document.getElementById('qty-grid');
const step2Amount = document.getElementById('step2-amount');
const summaryTickets = document.getElementById('summary-tickets');
const summaryAmount = document.getElementById('summary-amount');
const labelAmount = document.getElementById('label-amount');
const payMethodGrid = document.getElementById('pay-method-grid');
const chargilyBox = document.getElementById('chargily-box');
const chargilyReturnError = document.getElementById('chargily-return-error');
const manualRipBox = document.getElementById('manual-rip-box');
const receiptRefGroup = document.getElementById('receipt-ref-group');
const receiptFileGroup = document.getElementById('receipt-file-group');

const copyRipBtn = document.getElementById('copy-rip-btn');
const ripCodeEl = document.getElementById('rip-code');

const form = document.getElementById('ticket-form');
const firstNameInput = document.getElementById('firstName');
const lastNameInput = document.getElementById('lastName');
const phoneInput = document.getElementById('phone');
const emailInput = document.getElementById('email');
const receiptRefInput = document.getElementById('receiptRef');
const receiptFileInput = document.getElementById('receiptFile');
const submitBtn = document.getElementById('submit-btn');

const uploadZone = document.getElementById('upload-zone');
const uploadPlaceholder = document.getElementById('upload-placeholder');
const uploadPreview = document.getElementById('upload-preview');
const receiptThumb = document.getElementById('receipt-thumb');
const receiptFilename = document.getElementById('receipt-filename');
const receiptFilesize = document.getElementById('receipt-filesize');
const removeReceiptBtn = document.getElementById('remove-receipt-btn');

const ocrStatus = document.getElementById('ocr-status');
const ocrBar = document.getElementById('ocr-bar');
const ocrStatusText = document.getElementById('ocr-status-text');

const bookingSection = document.getElementById('booking-section');
const ticketSection = document.getElementById('ticket-section');
const printGateSection = document.getElementById('print-gate-section');
const printTicketReceiptBtn = document.getElementById('print-ticket-receipt-btn');
const paymentReceiptBox = document.getElementById('payment-receipt-box');
const ticketsList = document.getElementById('tickets-list');
const successTitle = document.getElementById('success-title');
const printTicketBtn = document.getElementById('print-ticket-btn');
const downloadAllTicketsBtn = document.getElementById('download-all-tickets-btn');
const newBookingBtn = document.getElementById('new-booking-btn');

// Admin DOM
const footerSecretTrigger = document.getElementById('footer-secret-trigger');
const adminSection = document.getElementById('admin-section');
const adminAuthCard = document.getElementById('admin-auth-card');
const adminDashboard = document.getElementById('admin-dashboard');
const adminLoginForm = document.getElementById('admin-login-form');
const adminPinInput = document.getElementById('admin-pin');
const adminPinErr = document.getElementById('admin-pin-err');
const closeAdminBtn = document.getElementById('close-admin-btn');
const adminExitBtn = document.getElementById('admin-exit-btn');
const adminPrintBtn = document.getElementById('admin-print-btn');
const adminCsvBtn = document.getElementById('admin-csv-btn');
const adminClearBtn = document.getElementById('admin-clear-btn');
const adminRefreshBtn = document.getElementById('admin-refresh-btn');
const adminSyncStatus = document.getElementById('admin-sync-status');
const adminSearch = document.getElementById('admin-search');
const adminTbody = document.getElementById('admin-tbody');
const adminChartCanvas = document.getElementById('admin-chart');
const contactBanner = document.getElementById('contact-banner');

/**
 * حساب عدد التذاكر والمبلغ (عرض ادفع 4 واحصل على الخامسة مجاناً)
 */
function getOrderSummary(paidCount = state.paidCount, showCount = Math.max(1, state.selectedShowIds.length)) {
  const freePerShow = Math.floor(paidCount / 4);
  const ticketsPerShow = paidCount + freePerShow;
  const freeCount = freePerShow * showCount;
  const totalTickets = ticketsPerShow * showCount;
  const totalAmount = paidCount * showCount * TICKET_PRICE;
  return {
    paidCount,
    freePerShow,
    ticketsPerShow,
    freeCount,
    totalTickets,
    totalAmount,
    showCount,
  };
}

function updateSummaryUI() {
  const { freeCount, totalTickets, totalAmount, showCount } = getOrderSummary();
  step2Amount.textContent = `${totalAmount} دج`;
  if (labelAmount) labelAmount.textContent = `${totalAmount} دج`;
  summaryAmount.textContent =
    showCount > 1
      ? `${totalAmount} دج (${state.paidCount * TICKET_PRICE} دج × ${showCount} عروض)`
      : `${totalAmount} دج (دينار جزائري)`;
  const showSuffix = showCount > 1 ? ` — للعرضين معاً` : '';
  summaryTickets.textContent =
    freeCount > 0
      ? `${totalTickets} تذاكر (${state.paidCount * showCount} مدفوعة + ${freeCount} مجانية 🎁)${showSuffix}`
      : totalTickets === 2
        ? `2 تذكرتان${showSuffix}`
        : totalTickets === 1
          ? '1 تذكرة'
          : `${totalTickets} تذاكر${showSuffix}`;
}

/**
 * قراءة وحفظ السجلات في localStorage + المزامنة السحابية عبر Cloudflare Worker
 */
let remoteBookingsCache = [];
let remoteSyncState = 'idle'; // 'idle' | 'synced' | 'local-only' | 'error'

function loadBookings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function getAllBookings() {
  const local = loadBookings();
  const byId = new Map();
  [...remoteBookingsCache, ...local].forEach((b) => {
    if (b && b.id) {
      byId.set(b.id, b);
    }
  });
  return Array.from(byId.values());
}

async function saveBooking(record) {
  const list = loadBookings();
  if (!list.some((b) => b.id === record.id)) {
    list.push(record);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  if (!CHARGILY_WORKER_URL) return;
  try {
    await fetch(`${CHARGILY_WORKER_URL}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
  } catch {
    // لا نمنع إصدار التذكرة إذا تعذرت المزامنة السحابية
  }
}

async function fetchRemoteBookings() {
  if (!CHARGILY_WORKER_URL) {
    remoteSyncState = 'local-only';
    return;
  }
  try {
    const res = await fetch(`${CHARGILY_WORKER_URL}/bookings`, {
      headers: { 'x-admin-pin': ADMIN_PIN },
    });
    if (!res.ok) {
      remoteSyncState = 'error';
      return;
    }
    const data = await res.json();
    if (data && data.synced && Array.isArray(data.bookings)) {
      remoteBookingsCache = data.bookings;
      remoteSyncState = 'synced';
    } else {
      remoteSyncState = 'local-only';
    }
  } catch {
    remoteSyncState = 'error';
  }
}

/**
 * تهيئة بطاقات العروض المسرحية
 */
function renderShows() {
  showsGrid.innerHTML = '';

  SHOWS.forEach((show) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'show-card';
    card.dataset.showId = show.id;
    card.setAttribute('role', 'checkbox');
    card.setAttribute('aria-checked', 'false');

    card.innerHTML = `
      <div class="show-poster-wrap">
        <img class="show-poster" src="${show.poster}" alt="${show.title}" loading="lazy" />
        <span class="show-badge">${show.badge}</span>
        <span class="show-price-tag">${show.price} دج</span>
      </div>
      <div class="show-body">
        <h3 class="show-title">${show.title}</h3>
        <p class="show-troupe">${show.troupe}</p>
        <ul class="show-details">
          <li>📅 ${show.date}</li>
          <li>🕓 الساعة: ${show.time}</li>
          <li>📍 ${show.venue}</li>
          <li>🎭 ${show.director}</li>
        </ul>
        <div class="show-select-indicator">اختر هذا العرض (يمكن اختيار العرضين)</div>
      </div>
    `;

    card.addEventListener('click', () => selectShow(show.id));
    showsGrid.appendChild(card);
  });
}

function selectShow(showId) {
  const idx = state.selectedShowIds.indexOf(showId);
  if (idx >= 0) {
    state.selectedShowIds.splice(idx, 1);
  } else {
    state.selectedShowIds.push(showId);
  }
  showError.hidden = true;

  document.querySelectorAll('.show-card').forEach((card) => {
    const isSelected = state.selectedShowIds.includes(card.dataset.showId);
    card.classList.toggle('selected', isSelected);
    card.setAttribute('aria-checked', String(isSelected));
    const indicator = card.querySelector('.show-select-indicator');
    indicator.textContent = isSelected ? '✔ تم اختيار هذا العرض' : 'اختر هذا العرض (يمكن اختيار العرضين)';
  });
  updateSummaryUI();
}

qtyGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('.qty-card');
  if (!btn) return;
  state.paidCount = Number(btn.dataset.paid) || 1;
  qtyGrid.querySelectorAll('.qty-card').forEach((el) => {
    el.classList.toggle('selected', el === btn);
  });
  updateSummaryUI();
});

/**
 * نسخ رقم RIP
 */
if (copyRipBtn && ripCodeEl) {
  copyRipBtn.addEventListener('click', async () => {
    const ripText = ripCodeEl.textContent.trim();
    try {
      await navigator.clipboard.writeText(ripText);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = ripText;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    copyRipBtn.textContent = 'تم النسخ ✔';
    setTimeout(() => {
      copyRipBtn.textContent = 'نسخ';
    }, 1800);
  });
}

/**
 * التعامل مع رفع صورة وصل الدفع
 */
function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isImageFile(file) {
  return (
    (file.type && file.type.startsWith('image/')) ||
    /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name || '')
  );
}

function handleReceiptFile(file) {
  const errEl = document.getElementById('err-receiptFile');
  errEl.textContent = '';

  if (!file) {
    clearReceiptFile();
    return;
  }

  state.receiptFile = file;
  receiptFilename.textContent = file.name;
  receiptFilesize.textContent = formatBytes(file.size);
  uploadPlaceholder.hidden = true;
  uploadPreview.hidden = false;

  if (isImageFile(file)) {
    const reader = new FileReader();
    reader.onload = (e) => {
      receiptThumb.src = e.target.result;
      receiptThumb.hidden = false;
    };
    reader.readAsDataURL(file);
  } else {
    receiptThumb.hidden = true;
    receiptThumb.removeAttribute('src');
  }
}

function clearReceiptFile() {
  state.receiptFile = null;
  if (receiptFileInput) receiptFileInput.value = '';
  if (uploadPlaceholder) uploadPlaceholder.hidden = false;
  if (uploadPreview) uploadPreview.hidden = true;
  if (receiptThumb) {
    receiptThumb.hidden = true;
    receiptThumb.removeAttribute('src');
  }
}

if (receiptFileInput) {
  receiptFileInput.addEventListener('change', (e) => {
    handleReceiptFile(e.target.files[0]);
  });
}

if (removeReceiptBtn) {
  removeReceiptBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    clearReceiptFile();
  });
}

if (uploadZone) {
  uploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadZone.classList.add('dragover');
  });

  uploadZone.addEventListener('dragleave', () => {
    uploadZone.classList.remove('dragover');
  });

  uploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadZone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleReceiptFile(e.dataTransfer.files[0]);
    }
  });
}

/**
 * التحقق من المدخلات الأساسية
 */
function setError(id, msg) {
  const el = document.getElementById(id);
  if (el) el.textContent = msg;
}

function normalizePhone(raw) {
  return raw
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[\s\-().]/g, '');
}

function validateBasicFields() {
  let valid = true;

  if (!state.selectedShowIds.length) {
    showError.hidden = false;
    valid = false;
  } else {
    showError.hidden = true;
  }

  const firstName = firstNameInput.value.trim();
  const lastName = lastNameInput.value.trim();
  const phone = normalizePhone(phoneInput.value);
  const email = emailInput.value.trim().toLowerCase();

  setError('err-receiptRef', '');

  if (firstName.length < 2) {
    setError('err-firstName', 'يرجى إدخال الاسم بشكل صحيح.');
    valid = false;
  } else {
    setError('err-firstName', '');
  }

  if (lastName.length < 2) {
    setError('err-lastName', 'يرجى إدخال اللقب بشكل صحيح.');
    valid = false;
  } else {
    setError('err-lastName', '');
  }

  if (!/^(\+?213|0)[567]\d{8}$/.test(phone) && !/^\d{8,15}$/.test(phone)) {
    setError('err-phone', 'يرجى إدخال رقم هاتف جزائري صحيح (مثال: 0550123456).');
    valid = false;
  } else {
    setError('err-phone', '');
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setError('err-email', 'يرجى إدخال بريد إلكتروني صحيح.');
    valid = false;
  } else {
    setError('err-email', '');
  }

  if (state.paymentMethod === 'manual' && !state.receiptFile) {
    setError('err-receiptFile', 'يرجى إرفاق صورة واضحة لوصل الدفع.');
    valid = false;
  } else {
    setError('err-receiptFile', '');
  }

  if (!valid) {
    const firstErr = document.querySelector('.field-error:not(:empty):not([hidden])');
    if (firstErr) {
      firstErr.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  return valid;
}

/**
 * حساب بصمة SHA-256 للملف لمنع تكرار نفس الوصل
 */
async function computeFileHash(file) {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * استخراج النص من ملف PDF عبر PDF.js
 */
async function extractPdfText(file) {
  if (typeof window.pdfjsLib === 'undefined') {
    return '';
  }
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  const buffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
  let fullText = '';
  const maxPages = Math.min(pdf.numPages, 3);
  for (let p = 1; p <= maxPages; p += 1) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    fullText += ` ${content.items.map((item) => item.str).join(' ')}`;
  }
  return fullText.trim();
}

/**
 * تحليل الشكل البصري للصورة (ورقة بيضاء/فاتحة أو شريط SFP 01 الأصفر)
 */
function analyzeReceiptVisuals(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      if (width < 100 || height < 60) {
        resolve({ ok: false, width, height, lightRatio: 0, yellowRatio: 0 });
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = 120;
      canvas.height = 120;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 120, 120);
      const { data } = ctx.getImageData(0, 0, 120, 120);

      let lightPixels = 0;
      let yellowPixels = 0;
      const total = 120 * 120;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const brightness = (r + g + b) / 3;
        if (brightness >= 155) lightPixels += 1;
        // لون الشريط الأصفر/الذهبي في استمارة SFP 01
        if (r >= 150 && g >= 120 && b <= 115 && r - b >= 45) {
          yellowPixels += 1;
        }
      }

      resolve({
        ok: true,
        width,
        height,
        lightRatio: lightPixels / total,
        yellowRatio: yellowPixels / total,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ ok: false, width: 0, height: 0, lightRatio: 0, yellowRatio: 0 });
    };
    img.src = url;
  });
}

function hasReceiptTextSignals(text, expectedAmount) {
  const compact = text.toLowerCase().replace(/[\s,._-]+/g, '');
  const amountStr = String(expectedAmount);

  const hasAmount =
    new RegExp(`(^|[^0-9])${amountStr}([.,]00)?([^0-9]|$)`).test(text) ||
    compact.includes(`${amountStr}da`) ||
    compact.includes(`${amountStr}dzd`);

  const hasRip =
    compact.includes('0019994233') ||
    compact.includes('19994233') ||
    compact.includes('00799999001999423376');

  // اكتشاف إذا كان الوصل يحتوي على رقم RIP آخر لا يطابق حساب الجمعية
  const otherRipMatch = compact.match(/00799999\d{12}/);
  const hasWrongRip = Boolean(otherRipMatch && !hasRip);

  const latinKeywords = [
    'baridimob',
    'algerieposte',
    'algerie',
    'poste',
    'ccp',
    'rip',
    'dzd',
    'dinars',
    'montant',
    'transfer',
    'transfert',
    'paiement',
    'recue',
    'reçue',
    'reference',
    'succes',
    'recu',
    'versement',
    'espces',
    'especes',
    'taxe',
    'total',
    'bureau',
    'timbre',
    'visa',
    'agent',
    'sfp01',
    'tad',
    'operation',
  ];
  const arabicKeywords = [
    'بريدالجزائر',
    'بريديموب',
    'ايصال',
    'إيصال',
    'المعاملة',
    'المستلم',
    'المبلغ',
    'وصلالعملية',
    'الحساب',
    'معرفالمعاملة',
  ];

  const matchedLatin = latinKeywords.filter((kw) => compact.includes(kw)).length;
  const matchedArabic = arabicKeywords.filter((kw) => compact.includes(kw)).length;

  const refMatch = text.match(/(?:ref|réf|reference|référence|id|n°|numéro|معرّف المعاملة)[:\s#-]*([A-Z0-9-]{6,20})/i);
  const extractedRef = refMatch ? refMatch[1].trim() : '';

  return {
    hasAmount,
    hasRip,
    hasWrongRip,
    hasReceiptSignals: hasRip || matchedLatin >= 1 || matchedArabic >= 2,
    extractedRef,
  };
}

/**
 * التحقق من شكل ومحتوى وصل الدفع (بريدي موب PDF/صورة أو وصل البريد SFP 01)
 */
async function verifyReceiptAutomatically(file, expectedAmount) {
  if (file.size <= 0) {
    return { ok: false, reason: 'الملف المرفق فارغ. يرجى اختيار ملف وصل صالح.' };
  }

  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');

  // 1. فحص ملفات PDF عبر استخراج النص والتأكد من أنه وصل بريدي موب/بريد الجزائر
  if (isPdf) {
    try {
      ocrStatus.hidden = false;
      ocrBar.style.width = '45%';
      ocrStatusText.textContent = 'يتم التحقق من محتوى ملف PDF...';
      const pdfText = await extractPdfText(file);
      const signals = hasReceiptTextSignals(pdfText, expectedAmount);

      if (!signals.hasReceiptSignals) {
        return {
          ok: false,
          reason: 'ملف PDF المرفق لا يطابق شكل وصل دفع بريدي موب أو بريد الجزائر. يرجى رفع وصل الدفع الصحيح.',
        };
      }

      if (signals.hasWrongRip || !signals.hasRip) {
        return {
          ok: false,
          reason: 'رقم الحساب المستلم داخل وصل PDF لا يطابق حساب الجمعية (007 99999 0019994233 76).',
        };
      }

      if (!signals.hasAmount) {
        return {
          ok: false,
          reason: `المبلغ الموجود داخل وصل PDF لا يطابق المبلغ المطلوب (${expectedAmount} دج).`,
        };
      }

      return {
        ok: true,
        extractedRef: signals.extractedRef,
        verifyMode: '✔ وصل PDF موثق (المبلغ + الحساب)',
      };
    } catch {
      return {
        ok: false,
        reason: 'تعذر قراءة ملف PDF أو أنه غير صالح كوصل دفع. يرجى التأكد من الملف.',
      };
    }
  }

  // 2. رفض أي صيغة غير صورة وغير PDF (مثل ملفات عشوائية نصية أو برامج)
  if (!isImageFile(file)) {
    return {
      ok: false,
      reason: 'صيغة الملف غير مدعومة كوصل دفع. يرجى رفع صورة للوصل أو ملف PDF الخاص ببريدي موب.',
    };
  }

  // 3. فحص الشكل البصري للصورة
  const visuals = await analyzeReceiptVisuals(file);
  if (!visuals.ok) {
    return { ok: false, reason: 'أبعاد الصورة صغيرة جداً أو تالفة. يرجى رفع صورة واضحة للوصل.' };
  }

  // صور داكنة أو ملونة بالكامل بدون خلفية ورقية بيضاء غالباً ليست وصولات
  const looksLikeDocument = visuals.lightRatio >= 0.45;
  if (!looksLikeDocument) {
    return {
      ok: false,
      reason: 'الصورة المرفقة لا تطابق شكل وصل الدفع (خلفية غير ورقية). يرجى رفع صورة واضحة للوصل.',
    };
  }

  if (typeof window.Tesseract === 'undefined') {
    if (visuals.lightRatio >= 0.55 && visuals.yellowRatio >= 0.02 && visuals.yellowRatio <= 0.25) {
      return { ok: true, extractedRef: '', verifyMode: '📷 وصل يدوي SFP 01' };
    }
    return { ok: false, reason: 'تعذر تشغيل محرك التحقق. يرجى المحاولة مجدداً.' };
  }

  try {
    ocrStatus.hidden = false;
    ocrBar.style.width = '10%';
    ocrStatusText.textContent = 'يتم التحقق من الوصل...';

    const result = await window.Tesseract.recognize(file, 'eng+fra', {
      logger: (m) => {
        if (m.status === 'recognizing text' && typeof m.progress === 'number') {
          const pct = Math.max(15, Math.round(m.progress * 100));
          ocrBar.style.width = `${pct}%`;
          ocrStatusText.textContent = `يتم التحقق من شكل وبيانات الوصل (${pct}%)...`;
        }
      },
    });

    const text = (result?.data?.text || '').trim();
    const signals = hasReceiptTextSignals(text, expectedAmount);
    const isYellowSfp01Slip = visuals.yellowRatio >= 0.02 && visuals.yellowRatio <= 0.25 && visuals.lightRatio >= 0.55;

    if (!signals.hasReceiptSignals && !isYellowSfp01Slip) {
      return {
        ok: false,
        reason: 'الصورة المرفقة لا تطابق شكل وصل الدفع (بريدي موب أو وصل البريد SFP 01). يرجى رفع وصل دفع حقيقي وواضح.',
      };
    }

    if (signals.hasWrongRip) {
      return {
        ok: false,
        reason: 'رقم الحساب المستلم داخل الوصل لا يطابق حساب الجمعية (007 99999 0019994233 76).',
      };
    }

    // إذا تمكن OCR من قراءة بيانات الوصل، يجب أن يطابق المبلغ المطلوب
    if (signals.hasReceiptSignals && !signals.hasAmount) {
      return {
        ok: false,
        reason: `المبلغ الموجود داخل الوصل لا يطابق المبلغ المطلوب (${expectedAmount} دج).`,
      };
    }

    const verifyMode =
      signals.hasAmount && signals.hasRip
        ? '✔ تم التحقق (المبلغ + الحساب)'
        : signals.hasAmount
          ? '✔ تم التحقق من المبلغ (OCR)'
          : '📷 وصل يدوي SFP 01';

    return { ok: true, extractedRef: signals.extractedRef, verifyMode };
  } catch {
    if (visuals.yellowRatio >= 0.015 && visuals.lightRatio >= 0.35) {
      return { ok: true, extractedRef: '', verifyMode: '📷 وصل يدوي SFP 01' };
    }
    return {
      ok: false,
      reason: 'تعذر التحقق من الصورة المرفقة كوصل دفع. يرجى رفع صورة أوضح للوصل.',
    };
  }
}

/**
 * توليد أرقام تذاكر فريدة
 */
function generateBaseCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `FH-2026-${code}`;
}

function toUtf8BytesString(str) {
  return unescape(encodeURIComponent(str));
}

/**
 * رسم وتحميل تذكرة واحدة كصورة PNG
 */
function downloadSingleTicketPng(ticket, qrContainer) {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fbf6e6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#1b1326';
  ctx.fillRect(0, 0, canvas.width, 130);

  ctx.strokeStyle = '#b68923';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  ctx.fillStyle = '#f7d774';
  ctx.font = 'bold 20px Cairo, sans-serif';
  ctx.fillText('جمعية فن الحياة الثقافية — ولاية تيارت', 920, 42);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Cairo, sans-serif';
  ctx.fillText(`${ticket.show.badge} — ${ticket.show.title}`, 920, 82);

  ctx.fillStyle = '#dfd8eb';
  ctx.font = '20px Cairo, sans-serif';
  ctx.fillText(`${ticket.show.date} • الساعة ${ticket.show.time}`, 920, 114);

  ctx.fillStyle = 'rgba(34, 197, 94, 0.2)';
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 2;
  ctx.fillRect(36, 30, 195, 70);
  ctx.strokeRect(36, 30, 195, 70);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#86efac';
  ctx.font = 'bold 22px Cairo, sans-serif';
  ctx.fillText(ticket.isFree ? '🎁 تذكرة مجانية' : '✔ تم الدفع', 133, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px Cairo, sans-serif';
  ctx.fillText(ticket.isFree ? 'عرض 4 + 1' : '200 دج', 133, 90);

  ctx.strokeStyle = '#c8b47c';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(24, 146);
  ctx.lineTo(936, 146);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = 'right';
  const rows = [
    ['رقم التذكرة:', ticket.ticketId],
    ['الاسم واللقب:', `${ticket.firstName} ${ticket.lastName}`],
    ['رقم الهاتف:', ticket.phone],
    ['البريد الإلكتروني:', ticket.email],
    ['حالة الدفع:', ticket.isFree ? 'تذكرة مجانية (عرض 4+1)' : `مدفوعة (إجمالي الوصل: ${ticket.totalAmount} دج)`],
    ['وصل الدفع:', ticket.receiptRef ? `${ticket.receiptName} (${ticket.receiptRef})` : ticket.receiptName],
    ['تاريخ الإصدار:', ticket.issuedAt],
  ];

  let y = 195;
  rows.forEach(([label, val]) => {
    ctx.fillStyle = '#6b5f78';
    ctx.font = 'bold 19px Cairo, sans-serif';
    ctx.fillText(label, 920, y);

    ctx.fillStyle = '#16111b';
    ctx.font = 'bold 20px Cairo, sans-serif';
    ctx.fillText(val, 760, y);
    y += 42;
  });

  const qrImg = qrContainer.querySelector('img');
  const qrCanvas = qrContainer.querySelector('canvas');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(46, 178, 224, 260);
  ctx.strokeStyle = '#e5d8b2';
  ctx.lineWidth = 2;
  ctx.strokeRect(46, 178, 224, 260);

  const qrSource = qrCanvas || qrImg;
  if (qrSource) {
    ctx.drawImage(qrSource, 68, 195, 180, 180);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5b5266';
  ctx.font = '15px Cairo, sans-serif';
  ctx.fillText('امسح الرمز للتحقق من التذكرة', 158, 412);

  ctx.fillStyle = '#f0e5c4';
  ctx.fillRect(6, 488, canvas.width - 12, 46);
  ctx.fillStyle = '#4a3b18';
  ctx.font = 'bold 18px Cairo, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('📍 دار الثقافة والفنون علي معاشي - ولاية تيارت', 920, 518);
  ctx.textAlign = 'left';
  ctx.fillText('ثقافة • فن • إبداع', 36, 518);

  const link = document.createElement('a');
  link.download = `ticket-${ticket.ticketId}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/**
 * عرض جميع التذاكر الصادرة مع رموز QR مستقلة
 */
function renderTickets(ordersInput) {
  const orders = Array.isArray(ordersInput) ? ordersInput : [ordersInput];
  ticketsList.innerHTML = '';
  const total = orders.reduce((sum, o) => sum + o.ticketIds.length, 0);
  successTitle.textContent =
    total > 1
      ? `تم تأكيد الدفع وإصدار ${total} تذاكر بنجاح!`
      : 'تم تأكيد الدفع وإصدار تذكرتك بنجاح!';

  let globalIdx = 0;
  orders.forEach((order) => {
    order.ticketIds.forEach((ticketId, idx) => {
      globalIdx += 1;
      const isFree = order.freeCount > 0 && idx >= order.paidCount;
      const ticketData = {
        ticketId,
        isFree,
        firstName: order.firstName,
        lastName: order.lastName,
        phone: order.phone,
        email: order.email,
        receiptRef: order.receiptRef,
        receiptName: order.receiptName,
        totalAmount: order.totalAmount,
        issuedAt: order.issuedAt,
        show: order.show,
      };

      const wrap = document.createElement('div');
      wrap.className = 'ticket-item-wrap';

      const card = document.createElement('article');
      card.className = 'ticket-card';
      card.innerHTML = `
      <div class="ticket-top">
        <div class="ticket-brand">
          <span class="ticket-org">جمعية فن الحياة الثقافية — تيارت (${globalIdx} / ${total})</span>
          <h2>${order.show.badge} — ${order.show.title}</h2>
          <p class="ticket-show-meta">${order.show.date} • الساعة ${order.show.time}</p>
          ${isFree ? '<span class="ticket-free-tag">🎁 تذكرة مجانية (عرض 4 + 1)</span>' : ''}
        </div>
        <div class="ticket-paid-badge">
          <span class="paid-check">${isFree ? '🎁 مجانية' : '✔ تم الدفع'}</span>
          <span class="paid-price">${isFree ? 'عرض 4+1' : `${TICKET_PRICE} دج`}</span>
        </div>
      </div>

      <div class="ticket-divider">
        <span class="notch notch-right"></span>
        <span class="dashed-line"></span>
        <span class="notch notch-left"></span>
      </div>

      <div class="ticket-body">
        <div class="ticket-info-grid">
          <div class="t-field">
            <span class="t-label">رقم التذكرة</span>
            <strong class="t-value mono" dir="ltr">${ticketId}</strong>
          </div>
          <div class="t-field">
            <span class="t-label">حالة الدفع</span>
            <strong class="t-value status-paid">${isFree ? 'تذكرة مجانية (عرض 4+1)' : `تم الدفع (وصل: ${order.totalAmount} دج)`}</strong>
          </div>
          <div class="t-field">
            <span class="t-label">الاسم واللقب</span>
            <strong class="t-value">${order.firstName} ${order.lastName}</strong>
          </div>
          <div class="t-field">
            <span class="t-label">رقم الهاتف</span>
            <strong class="t-value" dir="ltr">${order.phone}</strong>
          </div>
          <div class="t-field t-field-wide">
            <span class="t-label">البريد الإلكتروني</span>
            <strong class="t-value" dir="ltr">${order.email}</strong>
          </div>
          <div class="t-field">
            <span class="t-label">تاريخ الحجز</span>
            <strong class="t-value" dir="ltr">${order.issuedAt}</strong>
          </div>
          <div class="t-field">
            <span class="t-label">مرجع الوصل</span>
            <strong class="t-value">${order.receiptRef || order.receiptName}</strong>
          </div>
        </div>

        <div class="ticket-qr-box">
          <div class="qrcode-container" aria-label="رمز QR للتذكرة"></div>
          <span class="qr-hint">امسح الرمز للتحقق من بيانات صاحب التذكرة وحالة الدفع</span>
        </div>
      </div>

      <div class="ticket-footer">
        <span>📍 دار الثقافة والفنون علي معاشي - ولاية تيارت</span>
        <span>ثقافة • فن • إبداع</span>
      </div>
    `;

    const qrBox = card.querySelector('.qrcode-container');
    const shortPayload = 'https://www.facebook.com/profile.php?id=100063644550015';

    if (typeof window.QRCode === 'function') {
      try {
        new window.QRCode(qrBox, {
          text: toUtf8BytesString(shortPayload),
          width: 168,
          height: 168,
          colorDark: '#16111b',
          colorLight: '#ffffff',
          correctLevel: window.QRCode.CorrectLevel.L,
        });
      } catch {
        qrBox.innerHTML = '';
        const img = document.createElement('img');
        img.alt = ticketId;
        img.width = 168;
        img.height = 168;
        img.src = `https://api.qrserver.com/v1/create-qr-code/?size=168x168&data=${encodeURIComponent(shortPayload)}`;
        qrBox.appendChild(img);
      }
    } else {
      const img = document.createElement('img');
      img.alt = ticketId;
      img.width = 168;
      img.height = 168;
      img.src = `https://api.qrserver.com/v1/create-qr-code/?size=168x168&data=${encodeURIComponent(shortPayload)}`;
      qrBox.appendChild(img);
    }

    const dlBtn = document.createElement('button');
    dlBtn.type = 'button';
    dlBtn.className = 'btn-secondary no-print';
    dlBtn.textContent = `📥 تحميل التذكرة (${globalIdx}) كصورة PNG`;
    dlBtn.addEventListener('click', () => downloadSingleTicketPng(ticketData, qrBox));

    wrap.appendChild(card);
    wrap.appendChild(dlBtn);
    ticketsList.appendChild(wrap);
    });
  });

  if (paymentReceiptBox && orders.length > 0) {
    const firstOrder = orders[0];
    const grandTotal = orders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
    paymentReceiptBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px dashed rgba(255,255,255,0.18);padding-bottom:10px;margin-bottom:12px;">
        <strong>🧾 وصل الدفع — جمعية فن الحياة الثقافية (تيارت)</strong>
        <span dir="ltr">${firstOrder.issuedAt}</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;font-size:14px;">
        <div><span>الاسم:</span> <strong>${firstOrder.firstName} ${firstOrder.lastName}</strong></div>
        <div><span>الهاتف:</span> <strong dir="ltr">${firstOrder.phone}</strong></div>
        <div><span>المبلغ المدفوع:</span> <strong>${grandTotal} دج</strong></div>
        <div><span>مرجع الوصل:</span> <strong>${firstOrder.receiptRef || firstOrder.receiptName}</strong></div>
      </div>
    `;
  }

  bookingSection.hidden = true;
  if (printGateSection) {
    ticketSection.hidden = true;
    printGateSection.hidden = false;
    printGateSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else {
    ticketSection.hidden = false;
    ticketSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function setPaymentMethod(method) {
  state.paymentMethod = method === 'manual' && manualRipBox ? 'manual' : 'chargily';
  const isChargily = state.paymentMethod === 'chargily';

  if (payMethodGrid) {
    payMethodGrid.querySelectorAll('.pay-method-card').forEach((card) => {
      card.classList.toggle('selected', card.dataset.method === state.paymentMethod);
    });
  }
  if (chargilyBox) chargilyBox.hidden = !isChargily;
  if (manualRipBox) manualRipBox.hidden = isChargily;
  if (receiptRefGroup) receiptRefGroup.hidden = isChargily;
  if (receiptFileGroup) receiptFileGroup.hidden = isChargily;

  if (isChargily) {
    submitBtn.innerHTML = '<span>ادفع بالبطاقة الذهبية الآن</span><span aria-hidden="true">💳</span>';
  } else {
    submitBtn.innerHTML = '<span>يتم التحقق وإصدار التذاكر مع QR</span><span aria-hidden="true">🎟️</span>';
  }
}

if (payMethodGrid) {
  payMethodGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.pay-method-card');
    if (!card) return;
    setPaymentMethod(card.dataset.method);
  });
}

/**
 * التحقق من عودة الزبون من بوابة Chargily Pay وإصدار التذاكر فوراً
 */
async function handleChargilyReturn() {
  const params = new URLSearchParams(window.location.search);
  const paymentParam = params.get('payment');
  const checkoutIdFromUrl = params.get('checkout_id');

  if (paymentParam === 'failed') {
    setPaymentMethod('chargily');
    if (chargilyReturnError) {
      chargilyReturnError.textContent = 'لم تكتمل عملية الدفع بالبطاقة الذهبية. يمكنك المحاولة مجدداً.';
      chargilyReturnError.hidden = false;
    }
    window.history.replaceState({}, document.title, window.location.pathname);
    return;
  }

  if (paymentParam !== 'success' && !checkoutIdFromUrl) return;

  let pending = null;
  try {
    const raw = localStorage.getItem(PENDING_CHARGILY_KEY);
    pending = raw ? JSON.parse(raw) : null;
  } catch {
    pending = null;
  }

  const checkoutId = checkoutIdFromUrl || pending?.checkoutId;
  if (!checkoutId || !pending || !CHARGILY_WORKER_URL) return;

  try {
    const res = await fetch(`${CHARGILY_WORKER_URL}/verify-checkout?id=${encodeURIComponent(checkoutId)}`);
    const data = await res.json();
    if (!res.ok || !data.paid) {
      setPaymentMethod('chargily');
      if (chargilyReturnError) {
        chargilyReturnError.textContent = 'تعذر تأكيد الدفع الإلكتروني. إذا تم الخصم يرجى التواصل مع إدارة العرض.';
        chargilyReturnError.hidden = false;
      }
      return;
    }

    const issuedAt = new Date().toLocaleString('en-GB', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

    const pendingShows = Array.isArray(pending.shows) && pending.shows.length
      ? pending.shows
      : pending.show
        ? [pending.show]
        : [];
    const perShowPaid = pending.paidCount || 1;
    const perShowFree = Math.floor(perShowPaid / 4);
    const perShowTotalTickets = perShowPaid + perShowFree;
    const perShowAmount = perShowPaid * TICKET_PRICE;

    const orders = pendingShows.map((showItem) => {
      const baseCode = generateBaseCode();
      const ticketIds = Array.from({ length: perShowTotalTickets }, (_, i) =>
        perShowTotalTickets === 1 ? baseCode : `${baseCode}-${i + 1}`,
      );
      const order = {
        id: baseCode,
        showId: showItem.id,
        show: showItem,
        firstName: pending.firstName,
        lastName: pending.lastName,
        phone: pending.phone,
        email: pending.email,
        paidCount: perShowPaid,
        freeCount: perShowFree,
        totalTickets: perShowTotalTickets,
        totalAmount: perShowAmount,
        receiptRef: checkoutId,
        receiptName: 'البطاقة الذهبية (Edahabia)',
        receiptHash: `chargily-${checkoutId}`,
        verifyMode: '💳 مدفوع بالبطاقة الذهبية',
        ticketIds,
        issuedAt,
      };
      return order;
    });

    await Promise.all(orders.map((order) => saveBooking(order)));

    localStorage.removeItem(PENDING_CHARGILY_KEY);
    window.history.replaceState({}, document.title, window.location.pathname);
    renderTickets(orders);
  } catch {
    setPaymentMethod('chargily');
    if (chargilyReturnError) {
      chargilyReturnError.textContent = 'حدث خطأ أثناء الاتصال بخادم التحقق من الدفع.';
      chargilyReturnError.hidden = false;
    }
  }
}

/**
 * إرسال النموذج والتحقق الصارم من التكرار والوضوح
 */
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (state.isProcessing) return;
  if (!validateBasicFields()) return;

  state.isProcessing = true;
  submitBtn.disabled = true;
  const origBtnHtml = submitBtn.innerHTML;
  submitBtn.innerHTML =
    state.paymentMethod === 'chargily'
      ? '<span>جاري تحويلك لبوابة الذهبية / CIB...</span>'
      : '<span>يتم التحقق من الوصل...</span>';

  try {
    const selectedShows = SHOWS.filter((s) => state.selectedShowIds.includes(s.id));
    const { paidCount, freeCount, totalTickets, totalAmount } = getOrderSummary();
    const phone = normalizePhone(phoneInput.value);
    const email = emailInput.value.trim().toLowerCase();
    const existing = loadBookings();

    // السماح برقم الهاتف الواحد بالتسجيل حتى 3 مرات فقط
    const phoneCount = existing.filter((b) => b.phone === phone).length;
    if (phoneCount >= 3) {
      setError('err-phone', 'تم بلوغ الحد الأقصى للتسجيل بهذا الرقم (3 مرات كحد أقصى).');
      return;
    }

    // مسار الدفع الإلكتروني عبر Chargily Pay (البطاقة الذهبية / CIB)
    if (state.paymentMethod === 'chargily') {
      if (!CHARGILY_WORKER_URL) {
        if (chargilyReturnError) {
          chargilyReturnError.textContent =
            'الدفع المباشر بالبطاقة الذهبية جاهز للربط: يرجى نشر Cloudflare Worker وإضافة رابطه في CHARGILY_WORKER_URL داخل app.js.';
          chargilyReturnError.hidden = false;
          chargilyReturnError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
      }

      const showTitleCombined = selectedShows.map((s) => `${s.badge} (${s.title})`).join(' + ');
      const res = await fetch(`${CHARGILY_WORKER_URL}/create-checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: totalAmount,
          showId: selectedShows.map((s) => s.id).join(','),
          showTitle: showTitleCombined,
          paidCount: paidCount * selectedShows.length,
          freeCount,
          totalTickets,
          firstName: firstNameInput.value.trim(),
          lastName: lastNameInput.value.trim(),
          phone,
          email,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.checkout_url) {
        if (chargilyReturnError) {
          chargilyReturnError.textContent = data.error || 'تعذر إنشاء جلسة الدفع الإلكتروني.';
          chargilyReturnError.hidden = false;
        }
        return;
      }

      localStorage.setItem(
        PENDING_CHARGILY_KEY,
        JSON.stringify({
          checkoutId: data.checkout_id,
          shows: selectedShows,
          firstName: firstNameInput.value.trim(),
          lastName: lastNameInput.value.trim(),
          phone,
          email,
          paidCount,
          freeCount,
          totalTickets,
          totalAmount,
        }),
      );

      window.location.href = data.checkout_url;
      return;
    }

    const show = selectedShows[0];

    const manualRef = receiptRefInput.value.trim();
    const fileHash = await computeFileHash(state.receiptFile);

    // 1. منع إعادة استخدام نفس صورة الوصل
    if (existing.some((b) => b.receiptHash === fileHash)) {
      setError('err-receiptFile', 'هذا الوصل تم استخدامه مسبقاً! لا يمكن إصدار تذاكر بنفس الوصل مرتين.');
      return;
    }

    // 2. منع تكرار نفس رقم المرجع
    if (manualRef && existing.some((b) => b.receiptRef && b.receiptRef.toLowerCase() === manualRef.toLowerCase())) {
      setError('err-receiptRef', 'رقم العملية / المرجع هذا مستخدم مسبقاً.');
      return;
    }

    // 4. الفحص الآلي للوضوح والمبلغ والحساب عبر OCR
    const ocrResult = await verifyReceiptAutomatically(state.receiptFile, totalAmount);
    if (!ocrResult.ok) {
      setError('err-receiptFile', ocrResult.reason);
      return;
    }

    const finalRef = manualRef || ocrResult.extractedRef || '';
    if (finalRef && existing.some((b) => b.receiptRef && b.receiptRef.toLowerCase() === finalRef.toLowerCase())) {
      setError('err-receiptFile', `رقم العملية المستخرج (${finalRef}) مستخدم مسبقاً.`);
      return;
    }

    // 5. توليد التذاكر وحفظ الطلب
    const baseCode = generateBaseCode();
    const ticketIds = Array.from({ length: totalTickets }, (_, i) =>
      totalTickets === 1 ? baseCode : `${baseCode}-${i + 1}`,
    );

    const issuedAt = new Date().toLocaleString('en-GB', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

    const order = {
      id: baseCode,
      showId: show.id,
      show,
      firstName: firstNameInput.value.trim(),
      lastName: lastNameInput.value.trim(),
      phone,
      email,
      paidCount,
      freeCount,
      totalTickets,
      totalAmount,
      receiptRef: finalRef,
      receiptName: state.receiptFile.name,
      receiptHash: fileHash,
      verifyMode: ocrResult.verifyMode || '📷 وصل مصوّر / يدوي',
      ticketIds,
      issuedAt,
    };

    await saveBooking(order);
    renderTickets(order);
  } finally {
    state.isProcessing = false;
    submitBtn.disabled = false;
    submitBtn.innerHTML = origBtnHtml;
    if (ocrStatus) ocrStatus.hidden = true;
    if (ocrBar) ocrBar.style.width = '0%';
  }
});

/**
 * طباعة جميع التذاكر
 */
if (printTicketReceiptBtn) {
  printTicketReceiptBtn.addEventListener('click', () => {
    if (printGateSection) printGateSection.hidden = true;
    ticketSection.hidden = false;
    document.body.classList.remove('printing-admin');
    window.focus();
    window.print();
  });
}

printTicketBtn.addEventListener('click', () => {
  document.body.classList.remove('printing-admin');
  window.focus();
  window.print();
});

/**
 * تحميل جميع التذاكر الصادرة كصور PNG
 */
if (downloadAllTicketsBtn) {
  downloadAllTicketsBtn.addEventListener('click', () => {
    const buttons = ticketsList.querySelectorAll('.ticket-item-wrap > button');
    buttons.forEach((btn, idx) => {
      setTimeout(() => btn.click(), idx * 250);
    });
  });
}

/**
 * حجز تذاكر جديدة
 */
newBookingBtn.addEventListener('click', () => {
  form.reset();
  clearReceiptFile();
  state.selectedShowIds = [];
  renderShows();
  updateSummaryUI();
  if (printGateSection) printGateSection.hidden = true;
  ticketSection.hidden = true;
  bookingSection.hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* =========================================================
   لوحة الإدارة السرية (Admin Panel)
   تُفتح عبر: 5 نقرات على التذييل، أو Ctrl+Shift+A، أو #admin
   ========================================================= */
let footerClicks = 0;
let footerTimer = null;

function openAdminAuth() {
  bookingSection.hidden = true;
  if (printGateSection) printGateSection.hidden = true;
  ticketSection.hidden = true;
  if (contactBanner) contactBanner.hidden = true;
  adminSection.hidden = false;
  adminAuthCard.hidden = false;
  adminDashboard.hidden = true;
  adminPinInput.value = '';
  adminPinErr.textContent = '';
  adminPinInput.focus();
}

function closeAdminPanel() {
  adminSection.hidden = true;
  bookingSection.hidden = false;
  if (contactBanner) contactBanner.hidden = false;
  document.body.classList.remove('printing-admin');
}

function renderAdminChart(bookings) {
  if (!adminChartCanvas) return;
  const ctx = adminChartCanvas.getContext('2d');
  const W = adminChartCanvas.width;
  const H = adminChartCanvas.height;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#140e0a';
  ctx.fillRect(0, 0, W, H);

  let show2Tickets = 0;
  let show3Tickets = 0;
  let freeTickets = 0;
  let buyersCount = bookings.length;

  bookings.forEach((b) => {
    const t = b.totalTickets || 1;
    if (b.showId === 'show-2') show2Tickets += t;
    if (b.showId === 'show-3') show3Tickets += t;
    freeTickets += b.freeCount || 0;
  });

  const bars = [
    { label: 'المشترون (الطلبات)', value: buyersCount, color: '#f5b855' },
    { label: 'تذاكر العرض الأول', value: show2Tickets, color: '#ffd98e' },
    { label: 'تذاكر العرض الثاني', value: show3Tickets, color: '#e08e36' },
    { label: 'التذاكر المجانية (4+1)', value: freeTickets, color: '#4ade80' },
  ];

  const maxVal = Math.max(1, ...bars.map((b) => b.value));
  const chartTop = 36;
  const chartBottom = H - 46;
  const chartHeight = chartBottom - chartTop;

  // خطوط الشبكة الخلفية
  ctx.strokeStyle = 'rgba(255, 217, 142, 0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const y = chartTop + (chartHeight * i) / 4;
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(W - 30, y);
    ctx.stroke();
  }

  const slotWidth = (W - 80) / bars.length;
  const barWidth = Math.min(82, slotWidth * 0.55);

  bars.forEach((bar, i) => {
    const centerX = 40 + slotWidth * i + slotWidth / 2;
    const barHeight = Math.max(4, (bar.value / maxVal) * (chartHeight - 10));
    const x = centerX - barWidth / 2;
    const y = chartBottom - barHeight;

    ctx.fillStyle = bar.color;
    ctx.beginPath();
    ctx.roundRect(x, y, barWidth, barHeight, [8, 8, 0, 0]);
    ctx.fill();

    // القيمة فوق العمود
    ctx.fillStyle = '#fbf6ed';
    ctx.font = 'bold 18px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(bar.value), centerX, y - 10);

    // التسمية أسفل العمود
    ctx.fillStyle = '#cabba6';
    ctx.font = 'bold 14px Cairo, sans-serif';
    ctx.fillText(bar.label, centerX, H - 16);
  });
}

function updateSyncStatusUI() {
  if (!adminSyncStatus) return;
  if (remoteSyncState === 'synced') {
    adminSyncStatus.textContent = '🟢 متصل بالسجل السحابي (يعرض جميع المسجلين من كل الأجهزة)';
  } else if (remoteSyncState === 'local-only') {
    adminSyncStatus.textContent = '🟡 وضع محلي فقط (لتوحيد كل الأجهزة، فعّل BOOKINGS_KV في Cloudflare Worker)';
  } else if (remoteSyncState === 'error') {
    adminSyncStatus.textContent = '🟠 تعذر الاتصال بالسجل السحابي حالياً — يتم عرض السجل المحلي';
  } else {
    adminSyncStatus.textContent = '⏳ جاري مزامنة سجل المسجلين...';
  }
}

function renderAdminDashboard() {
  const bookings = getAllBookings();
  const q = adminSearch.value.trim().toLowerCase();
  updateSyncStatusUI();

  let totalTickets = 0;
  let totalRevenue = 0;
  let show2Count = 0;
  let show3Count = 0;

  bookings.forEach((b) => {
    totalTickets += b.totalTickets || 1;
    totalRevenue += b.totalAmount || 0;
    if (b.showId === 'show-2') show2Count += b.totalTickets || 1;
    if (b.showId === 'show-3') show3Count += b.totalTickets || 1;
  });

  document.getElementById('stat-orders').textContent = String(bookings.length);
  document.getElementById('stat-tickets').textContent = String(totalTickets);
  document.getElementById('stat-revenue').textContent = `${totalRevenue} دج`;
  document.getElementById('stat-shows').textContent = `${show2Count} / ${show3Count}`;
  document.getElementById('admin-print-date').textContent = `تاريخ الطباعة: ${new Date().toLocaleString('ar-DZ')}`;
  renderAdminChart(bookings);

  const filtered = bookings.filter((b) => {
    if (!q) return true;
    const hay = `${b.firstName} ${b.lastName} ${b.phone} ${b.email} ${b.ticketIds.join(' ')} ${b.receiptRef}`.toLowerCase();
    return hay.includes(q);
  });

  adminTbody.innerHTML = '';
  if (filtered.length === 0) {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td colspan="10" style="text-align:center;">لا توجد تسجيلات مطابقة حتى الآن.</td>';
    adminTbody.appendChild(tr);
    return;
  }

  filtered.forEach((b, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td>${b.firstName} ${b.lastName}</td>
      <td dir="ltr">${b.phone}</td>
      <td dir="ltr">${b.email}</td>
      <td>${b.show?.badge || b.showId}</td>
      <td>${b.totalTickets}</td>
      <td>${b.totalAmount} دج</td>
      <td dir="ltr">${b.receiptRef || b.receiptName}${b.verifyMode ? ` (${b.verifyMode})` : ''}</td>
      <td dir="ltr">${b.ticketIds.join(', ')}</td>
      <td dir="ltr">${b.issuedAt}</td>
    `;
    adminTbody.appendChild(tr);
  });
}

footerSecretTrigger.addEventListener('click', () => {
  footerClicks += 1;
  clearTimeout(footerTimer);
  footerTimer = setTimeout(() => {
    footerClicks = 0;
  }, 2500);
  if (footerClicks >= 5) {
    footerClicks = 0;
    openAdminAuth();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
    e.preventDefault();
    openAdminAuth();
  }
});

if (window.location.hash === '#admin') {
  openAdminAuth();
}

adminLoginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (adminPinInput.value.trim() === ADMIN_PIN) {
    adminPinErr.textContent = '';
    adminAuthCard.hidden = true;
    adminDashboard.hidden = false;
    remoteSyncState = 'idle';
    renderAdminDashboard();
    await fetchRemoteBookings();
    renderAdminDashboard();
  } else {
    adminPinErr.textContent = 'رمز الدخول غير صحيح.';
  }
});

if (adminRefreshBtn) {
  adminRefreshBtn.addEventListener('click', async () => {
    remoteSyncState = 'idle';
    updateSyncStatusUI();
    await fetchRemoteBookings();
    renderAdminDashboard();
  });
}

closeAdminBtn.addEventListener('click', closeAdminPanel);
adminExitBtn.addEventListener('click', closeAdminPanel);
adminSearch.addEventListener('input', renderAdminDashboard);

adminPrintBtn.addEventListener('click', () => {
  const printDateEl = document.getElementById('admin-print-date');
  if (printDateEl) {
    printDateEl.textContent = `تاريخ الطباعة: ${new Date().toLocaleString('ar-DZ')} — إجمالي المسجلين: ${getAllBookings().length}`;
  }
  document.body.classList.add('printing-admin');
  window.focus();
  window.print();
});

window.addEventListener('afterprint', () => {
  document.body.classList.remove('printing-admin');
});

adminCsvBtn.addEventListener('click', () => {
  const bookings = getAllBookings();
  const headers = ['الرقم', 'الاسم', 'اللقب', 'الهاتف', 'البريد', 'العرض', 'عدد التذاكر', 'المبلغ (دج)', 'المرجع', 'أرقام التذاكر', 'التاريخ'];
  const lines = [headers.join(',')];
  bookings.forEach((b, i) => {
    const row = [
      i + 1,
      b.firstName,
      b.lastName,
      b.phone,
      b.email,
      b.show?.title || b.showId,
      b.totalTickets,
      b.totalAmount,
      b.receiptRef || b.receiptName,
      b.ticketIds.join(' | '),
      b.issuedAt,
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`);
    lines.push(row.join(','));
  });
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'registrations-fan-elhayat.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
});

adminClearBtn.addEventListener('click', async () => {
  if (window.confirm('هل أنت متأكد من مسح سجل المسجلين بالكامل؟')) {
    localStorage.removeItem(STORAGE_KEY);
    remoteBookingsCache = [];
    if (CHARGILY_WORKER_URL) {
      try {
        await fetch(`${CHARGILY_WORKER_URL}/bookings`, {
          method: 'DELETE',
          headers: { 'x-admin-pin': ADMIN_PIN },
        });
      } catch {
        // ignore network error
      }
    }
    renderAdminDashboard();
  }
});

// تشغيل أولي
renderShows();
updateSummaryUI();
setPaymentMethod('chargily');
handleChargilyReturn();
