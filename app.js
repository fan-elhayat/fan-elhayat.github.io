'use strict';

/**
 * قائمة العروض المسرحية — يمكن تعديلها أو إضافة عروض جديدة بسهولة
 */
const SHOWS = [
  {
    id: 'show-2',
    badge: 'العرض الثاني',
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
    badge: 'العرض الثالث',
    title: 'مسرحية: CHUCKLE',
    troupe: 'FENETRE DES TALENTS TIARET',
    director: 'إنتاج: 2024 • عرض مسرحي',
    date: 'يوم الجمعة 18 ديسمبر 2026',
    time: '16:00 مساءً',
    venue: 'دار الثقافة والفنون علي معاشي - تيارت',
    price: 200,
    poster: 'assets/show-3-chuckle.jpg',
  },
];

const state = {
  selectedShowId: null,
  receiptFile: null,
  lastTicket: null,
};

// DOM Elements
const showsGrid = document.getElementById('shows-grid');
const showError = document.getElementById('show-error');
const copyRipBtn = document.getElementById('copy-rip-btn');
const ripCodeEl = document.getElementById('rip-code');

const form = document.getElementById('ticket-form');
const firstNameInput = document.getElementById('firstName');
const lastNameInput = document.getElementById('lastName');
const phoneInput = document.getElementById('phone');
const emailInput = document.getElementById('email');
const receiptRefInput = document.getElementById('receiptRef');
const receiptFileInput = document.getElementById('receiptFile');

const uploadZone = document.getElementById('upload-zone');
const uploadPlaceholder = document.getElementById('upload-placeholder');
const uploadPreview = document.getElementById('upload-preview');
const receiptThumb = document.getElementById('receipt-thumb');
const receiptFilename = document.getElementById('receipt-filename');
const receiptFilesize = document.getElementById('receipt-filesize');
const removeReceiptBtn = document.getElementById('remove-receipt-btn');

const bookingSection = document.getElementById('booking-section');
const ticketSection = document.getElementById('ticket-section');
const qrcodeContainer = document.getElementById('qrcode');

const downloadPngBtn = document.getElementById('download-png-btn');
const printTicketBtn = document.getElementById('print-ticket-btn');
const newBookingBtn = document.getElementById('new-booking-btn');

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
    card.setAttribute('role', 'radio');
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
        <div class="show-select-indicator">اختر هذا العرض</div>
      </div>
    `;

    card.addEventListener('click', () => selectShow(show.id));
    showsGrid.appendChild(card);
  });
}

function selectShow(showId) {
  state.selectedShowId = showId;
  showError.hidden = true;

  document.querySelectorAll('.show-card').forEach((card) => {
    const isSelected = card.dataset.showId === showId;
    card.classList.toggle('selected', isSelected);
    card.setAttribute('aria-checked', String(isSelected));
    const indicator = card.querySelector('.show-select-indicator');
    indicator.textContent = isSelected ? '✔ تم اختيار هذا العرض' : 'اختر هذا العرض';
  });
}

/**
 * نسخ رقم RIP
 */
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

/**
 * التعامل مع رفع وصل الدفع
 */
function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function handleReceiptFile(file) {
  const errEl = document.getElementById('err-receiptFile');
  errEl.textContent = '';

  if (!file) {
    clearReceiptFile();
    return;
  }

  const isImage = file.type.startsWith('image/');
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (!isImage && !isPdf) {
    errEl.textContent = 'يرجى إرفاق صورة (JPG/PNG) أو ملف PDF فقط.';
    clearReceiptFile();
    return;
  }

  state.receiptFile = file;
  receiptFilename.textContent = file.name;
  receiptFilesize.textContent = formatBytes(file.size);
  uploadPlaceholder.hidden = true;
  uploadPreview.hidden = false;

  if (isImage) {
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
  receiptFileInput.value = '';
  uploadPlaceholder.hidden = false;
  uploadPreview.hidden = true;
  receiptThumb.hidden = true;
  receiptThumb.removeAttribute('src');
}

receiptFileInput.addEventListener('change', (e) => {
  handleReceiptFile(e.target.files[0]);
});

removeReceiptBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  clearReceiptFile();
});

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

/**
 * التحقق من صحة المدخلات
 */
function setError(id, msg) {
  document.getElementById(id).textContent = msg;
}

function validateForm() {
  let valid = true;

  if (!state.selectedShowId) {
    showError.hidden = false;
    showError.scrollIntoView({ behavior: 'smooth', block: 'center' });
    valid = false;
  } else {
    showError.hidden = true;
  }

  const firstName = firstNameInput.value.trim();
  const lastName = lastNameInput.value.trim();
  const phone = phoneInput.value
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[\s\-().]/g, '');
  const email = emailInput.value.trim();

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

  if (!state.receiptFile) {
    setError('err-receiptFile', 'يرجى إرفاق وصل الدفع (200 دج) لإصدار التذكرة.');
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
 * توليد رقم تذكرة فريد
 */
function generateTicketId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `FH-2026-${code}`;
}

/**
 * تحويل النص إلى UTF-8 آمن لمكتبة qrcodejs
 */
function toUtf8BytesString(str) {
  return unescape(encodeURIComponent(str));
}

/**
 * عرض التذكرة مع رمز QR
 */
function renderTicket(ticket) {
  document.getElementById('t-show-title').textContent = `${ticket.show.badge} — ${ticket.show.title}`;
  document.getElementById('t-show-meta').textContent = `${ticket.show.date} • الساعة ${ticket.show.time}`;
  document.getElementById('t-id').textContent = ticket.id;
  document.getElementById('t-fullname').textContent = `${ticket.firstName} ${ticket.lastName}`;
  document.getElementById('t-phone').textContent = ticket.phone;
  document.getElementById('t-email').textContent = ticket.email;
  document.getElementById('t-date').textContent = ticket.issuedAt;
  document.getElementById('t-receipt').textContent = ticket.receiptRef
    ? `${ticket.receiptName} (مرجع: ${ticket.receiptRef})`
    : ticket.receiptName;

  // محتوى رمز QR يحتوي على معلومات الشخص وحالة الدفع كاملة
  const qrPayload = [
    `TICKET: ${ticket.id}`,
    `STATUS: PAID 200 DZD (تم الدفع)`,
    `NAME: ${ticket.firstName} ${ticket.lastName}`,
    `PHONE: ${ticket.phone}`,
    `EMAIL: ${ticket.email}`,
    `SHOW: ${ticket.show.title}`,
    `DATE: ${ticket.show.date} ${ticket.show.time}`,
    `VENUE: ${ticket.show.venue}`,
    `RECEIPT: ${ticket.receiptRef || ticket.receiptName}`,
    `ISSUED: ${ticket.issuedAt}`,
  ].join('\n');

  // إظهار التذكرة أولاً حتى لا يتأثر العرض بأي خطأ في مكتبة QR
  bookingSection.hidden = true;
  ticketSection.hidden = false;
  ticketSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

  qrcodeContainer.innerHTML = '';

  const shortPayload = `${ticket.id} | PAID 200 DZD | ${ticket.firstName} ${ticket.lastName} | ${ticket.phone} | ${ticket.show.badge}`;

  if (typeof window.QRCode === 'function') {
    try {
      new window.QRCode(qrcodeContainer, {
        text: toUtf8BytesString(qrPayload),
        width: 168,
        height: 168,
        colorDark: '#16111b',
        colorLight: '#ffffff',
        correctLevel: window.QRCode.CorrectLevel.L,
      });
    } catch {
      try {
        qrcodeContainer.innerHTML = '';
        new window.QRCode(qrcodeContainer, {
          text: toUtf8BytesString(shortPayload),
          width: 168,
          height: 168,
          colorDark: '#16111b',
          colorLight: '#ffffff',
          correctLevel: window.QRCode.CorrectLevel.L,
        });
      } catch {
        qrcodeContainer.innerHTML = '';
        const img = document.createElement('img');
        img.alt = ticket.id;
        img.width = 168;
        img.height = 168;
        img.src = `https://api.qrserver.com/v1/create-qr-code/?size=168x168&data=${encodeURIComponent(shortPayload)}`;
        qrcodeContainer.appendChild(img);
      }
    }
  } else {
    const img = document.createElement('img');
    img.alt = ticket.id;
    img.width = 168;
    img.height = 168;
    img.src = `https://api.qrserver.com/v1/create-qr-code/?size=168x168&data=${encodeURIComponent(shortPayload)}`;
    qrcodeContainer.appendChild(img);
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!validateForm()) return;

  const show = SHOWS.find((s) => s.id === state.selectedShowId);
  const now = new Date();
  const issuedAt = now.toLocaleString('en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const ticket = {
    id: generateTicketId(),
    firstName: firstNameInput.value.trim(),
    lastName: lastNameInput.value.trim(),
    phone: phoneInput.value.trim(),
    email: emailInput.value.trim(),
    receiptRef: receiptRefInput.value.trim(),
    receiptName: state.receiptFile.name,
    issuedAt,
    show,
  };

  state.lastTicket = ticket;
  renderTicket(ticket);
});

/**
 * طباعة التذكرة
 */
printTicketBtn.addEventListener('click', () => {
  window.focus();
  window.print();
});

/**
 * تحميل التذكرة كصورة PNG مباشرة عبر Canvas
 */
downloadPngBtn.addEventListener('click', () => {
  if (!state.lastTicket) return;
  const ticket = state.lastTicket;

  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');

  // خلفية التذكرة
  ctx.fillStyle = '#fbf6e6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // الشريط العلوي
  ctx.fillStyle = '#1b1326';
  ctx.fillRect(0, 0, canvas.width, 130);

  // إطار ذهبي
  ctx.strokeStyle = '#b68923';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);

  // نصوص الشريط العلوي (من اليمين لليسار)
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

  // شارة تم الدفع
  ctx.fillStyle = 'rgba(34, 197, 94, 0.2)';
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 2;
  ctx.fillRect(36, 30, 180, 70);
  ctx.strokeRect(36, 30, 180, 70);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#86efac';
  ctx.font = 'bold 24px Cairo, sans-serif';
  ctx.fillText('✔ تم الدفع', 126, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Cairo, sans-serif';
  ctx.fillText('200 دج', 126, 90);

  // خط متقطع
  ctx.strokeStyle = '#c8b47c';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(24, 146);
  ctx.lineTo(936, 146);
  ctx.stroke();
  ctx.setLineDash([]);

  // بيانات الزبون
  ctx.textAlign = 'right';
  const rows = [
    ['رقم التذكرة:', ticket.id],
    ['الاسم واللقب:', `${ticket.firstName} ${ticket.lastName}`],
    ['رقم الهاتف:', ticket.phone],
    ['البريد الإلكتروني:', ticket.email],
    ['حالة الدفع:', 'مدفوعة بالكامل (200 دج)'],
    ['وصل الدفع:', ticket.receiptRef ? `${ticket.receiptName} (${ticket.receiptRef})` : ticket.receiptName],
    ['تاريخ الإصدار:', ticket.issuedAt],
  ];

  let y = 195;
  rows.forEach(([label, val]) => {
    ctx.fillStyle = '#6b5f78';
    ctx.font = 'bold 19px Cairo, sans-serif';
    ctx.fillText(label, 920, y);

    ctx.fillStyle = '#16111b';
    ctx.font = 'bold 21px Cairo, sans-serif';
    ctx.fillText(val, 760, y);
    y += 42;
  });

  // مربع QR على اليسار
  const qrImg = qrcodeContainer.querySelector('img');
  const qrCanvas = qrcodeContainer.querySelector('canvas');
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

  // التذييل
  ctx.fillStyle = '#f0e5c4';
  ctx.fillRect(6, 488, canvas.width - 12, 46);
  ctx.fillStyle = '#4a3b18';
  ctx.font = 'bold 18px Cairo, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('📍 دار الثقافة والفنون علي معاشي - ولاية تيارت', 920, 518);
  ctx.textAlign = 'left';
  ctx.fillText('ثقافة • فن • إبداع', 36, 518);

  const link = document.createElement('a');
  link.download = `ticket-${ticket.id}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
});

/**
 * حجز تذكرة جديدة
 */
newBookingBtn.addEventListener('click', () => {
  form.reset();
  clearReceiptFile();
  state.selectedShowId = null;
  renderShows();
  ticketSection.hidden = true;
  bookingSection.hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// تشغيل أولي
renderShows();
