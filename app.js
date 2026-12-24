const STORAGE_PREFIX = 'muhjal-demo-v1';
const DEMO_ACCOUNTS = {
  'admin@muhjal.local': { password: 'admin123', name: 'Admin Muhjal', role: 'admin' },
  'staf@muhjal.local': { password: 'staf123', name: 'Staf Muhjal', role: 'staff' },
};
const DEFAULT_USERS = [
  { id: 'seed-admin', name: 'Admin Muhjal', email: 'admin@muhjal.local', role: 'admin', status: 'Aktif', seeded: true },
  { id: 'seed-staff', name: 'Staf Muhjal', email: 'staf@muhjal.local', role: 'staff', status: 'Aktif', seeded: true },
  { id: 'seed-ops', name: 'Koordinator Demo', email: 'koordinator@muhjal.local', role: 'staff', status: 'Aktif', seeded: true },
];

const $ = (selector) => document.querySelector(selector);
const loginScreen = $('#login-screen');
const appShell = $('#app-shell');
const toastRegion = $('#toast-region');
const loginForm = $('#login-form');
const loginError = $('#login-error');
const sidebar = $('#sidebar');
const menuToggle = $('#menu-toggle');
const chatForm = $('#chat-form');
const chatInput = $('#message-input');
const sendButton = $('#send-button');
const chatHistory = $('#chat-history');
const fileInput = $('#document-input');
const analyzeButton = $('#analyze-button');
const selectedFileRow = $('#selected-file');
const documentResult = $('#document-result');
const reportForm = $('#report-form');
let currentUser = null;
let selectedDocument = null;
let replyTimer = null;
let activeView = 'dashboard';
let toastTimer = null;

const assistantResponses = [
  {
    match: /\b(rapat|koordinasi|agenda)\b/i,
    text: 'Berikut contoh persiapan rapat koordinasi:\n\n• Tetapkan tujuan dan durasi rapat.\n• Bagikan agenda serta materi sebelum rapat.\n• Tentukan fasilitator dan pencatat notulen.\n• Catat keputusan, penanggung jawab, dan tindak lanjut.\n\nIni hanya contoh administratif. Sesuaikan dengan kebijakan rumah sakit Anda.',
  },
  {
    match: /\b(laporan|rekap|operasional)\b/i,
    text: 'Laporan operasional umum dapat memuat periode, unit terkait, ringkasan aktivitas, indikator agregat, kendala, dan tindak lanjut. Gunakan angka yang sudah diverifikasi oleh sumber resmi sebelum laporan digunakan.',
  },
  {
    match: /\b(jadwal|staf|shift|pengingat)\b/i,
    text: 'Untuk pengingat jadwal staf, sertakan unit, tanggal, jam, serta kontak koordinator internal. Hindari mengirim data pribadi staf atau pasien ke layanan yang belum disetujui.',
  },
  {
    match: /\b(dokumen|pdf|kebijakan|prosedur)\b/i,
    text: 'Gunakan menu Analisis dokumen untuk memilih berkas non-sensitif. Teks diekstrak di browser sebagai contoh alur kerja, bukan dianalisis oleh model AI. Pastikan hasil cocok dengan dokumen sumber.',
  },
];
const emergencyPattern = /\b(sesak napas|sulit bernapas|tidak bisa bernapas|nyeri dada|pingsan|tidak sadarkan diri|kejang|stroke|keracunan|bunuh diri|menyakiti diri|ingin mati)\b/i;
const emergencyReply = 'Chat demo ini bukan layanan darurat dan tidak dapat menilai kondisi medis. Jika ada bahaya segera, hubungi layanan darurat setempat atau minta bantuan tenaga kesehatan sekarang. Jangan menunggu balasan dari aplikasi ini.';
const defaultReply = 'Saya dapat membantu membuat draf administratif, menyusun daftar periksa, atau menjelaskan struktur dokumen umum. Saya tidak terhubung ke model AI atau sistem rumah sakit. Hindari data pribadi/pasien, dan verifikasi informasi sebelum digunakan.';

function showToast(message, kind = 'info') {
  if (!toastRegion) return;
  toastRegion.replaceChildren();
  const toast = document.createElement('div');
  toast.className = `toast toast-${kind}`;
  toast.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  toast.textContent = message;
  toastRegion.append(toast);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.remove(), 4800);
}

function readData(key, fallback) {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}:${key}`);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (error) {
    console.error(`Tidak dapat membaca data demo "${key}".`, error);
    showToast('Penyimpanan browser tidak dapat dibaca. Beberapa data demo mungkin tidak tersedia.', 'error');
    return fallback;
  }
}

function writeData(key, value) {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}:${key}`, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Tidak dapat menyimpan data demo "${key}".`, error);
    showToast('Penyimpanan browser gagal. Perubahan ini belum tersimpan.', 'error');
    return false;
  }
}

function removeData(key) {
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}:${key}`);
    return true;
  } catch (error) {
    console.error(`Tidak dapat menghapus data demo "${key}".`, error);
    showToast('Sesi demo tidak dapat dihapus dari penyimpanan browser.', 'error');
    return false;
  }
}

function getUsers() {
  const users = readData('users', null);
  return Array.isArray(users) ? users : DEFAULT_USERS.map((user) => ({ ...user }));
}

function getReports() {
  const reports = readData('reports', []);
  return Array.isArray(reports) ? reports : [];
}

function getChatMessages() {
  const messages = readData('chat', []);
  return Array.isArray(messages) ? messages : [];
}

function formatTime(date) {
  return new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(date);
}

function appendChatMessage(role, text, time = new Date()) {
  const row = document.createElement('article');
  row.className = `chat-message chat-${role}`;
  if (role === 'assistant') {
    const avatar = document.createElement('span');
    avatar.className = 'message-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = '✳';
    row.append(avatar);
  }
  const content = document.createElement('div');
  content.className = 'chat-message-content';
  const meta = document.createElement('p');
  meta.className = 'chat-message-meta';
  meta.textContent = `${role === 'assistant' ? 'Muhjal · Demo' : 'Anda'} · ${formatTime(time)}`;
  const body = document.createElement('div');
  body.className = 'chat-message-text';
  body.textContent = text;
  content.append(meta, body);
  row.append(content);
  chatHistory.append(row);
  row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderChat() {
  chatHistory.replaceChildren();
  const messages = getChatMessages();
  if (messages.length === 0) {
    const intro = document.createElement('div');
    intro.className = 'chat-intro';
    const icon = document.createElement('span');
    icon.className = 'chat-intro-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '✳';
    const title = document.createElement('h2');
    title.textContent = 'Apa yang bisa dibantu?';
    const copy = document.createElement('p');
    copy.textContent = 'Coba minta contoh daftar periksa atau draf administratif. Jawaban dibuat secara lokal dan tidak berasal dari layanan AI.';
    intro.append(icon, title, copy);
    chatHistory.append(intro);
    return;
  }
  messages.forEach((message) => appendChatMessage(message.role, message.text, new Date(message.time)));
}

function persistChat(messages) {
  writeData('chat', messages.slice(-80));
}

function getAssistantReply(message) {
  if (emergencyPattern.test(message)) return emergencyReply;
  const response = assistantResponses.find((entry) => entry.match.test(message));
  return response ? response.text : defaultReply;
}

function submitChatMessage(text) {
  const message = text.trim();
  if (!message || sendButton.disabled) return;
  const messages = getChatMessages();
  messages.push({ role: 'user', text: message, time: new Date().toISOString() });
  persistChat(messages);
  renderChat();
  chatInput.value = '';
  chatInput.disabled = true;
  resizeChatInput();
  sendButton.disabled = true;

  const typing = document.createElement('div');
  typing.className = 'chat-thinking';
  typing.textContent = 'Menyiapkan contoh respons lokal…';
  chatHistory.append(typing);
  typing.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  window.clearTimeout(replyTimer);
  replyTimer = window.setTimeout(() => {
    const updatedMessages = getChatMessages();
    updatedMessages.push({ role: 'assistant', text: getAssistantReply(message), time: new Date().toISOString() });
    persistChat(updatedMessages);
    renderChat();
    chatInput.disabled = false;
    sendButton.disabled = chatInput.value.trim().length === 0;
    chatInput.focus();
  }, 420);
}

function resizeChatInput() {
  if (!chatInput) return;
  chatInput.style.height = 'auto';
  chatInput.style.height = `${Math.min(chatInput.scrollHeight, 130)}px`;
}

function setCurrentUser(user) {
  currentUser = user;
  loginScreen.hidden = true;
  appShell.hidden = false;
  $('#profile-name').textContent = user.name;
  $('#profile-role').textContent = user.role === 'admin' ? 'Administrator demo' : 'Staf demo';
  $('#profile-avatar').textContent = user.name.slice(0, 1).toUpperCase();
  $('#greeting-name').textContent = user.name.split(' ')[0];
  const hour = new Date().getHours();
  $('#greeting-daypart').textContent = hour < 11 ? 'pagi' : hour < 15 ? 'siang' : hour < 18 ? 'sore' : 'malam';
  $('#dashboard-eyebrow').textContent = user.role === 'admin' ? 'DASHBOARD ADMIN' : 'RINGKASAN OPERASIONAL';
  document.querySelectorAll('.admin-only').forEach((item) => { item.hidden = user.role !== 'admin'; });
  renderChat();
  renderSavedReports();
  showView('dashboard');
}

function showLogin() {
  currentUser = null;
  appShell.hidden = true;
  loginScreen.hidden = false;
  loginForm.elements.email.focus();
}

function setViewTitle(view) {
  const titles = {
    dashboard: 'Ringkasan',
    chat: 'Asisten AI',
    documents: 'Analisis dokumen',
    reports: 'Laporan',
    users: 'Pengguna demo',
  };
  $('#page-title').textContent = titles[view] || titles.dashboard;
}

function showView(view) {
  if (view === 'users' && currentUser?.role !== 'admin') {
    showToast('Menu pengguna demo hanya tersedia untuk akun admin.', 'error');
    view = 'dashboard';
  }
  activeView = view;
  document.querySelectorAll('.app-view').forEach((section) => {
    const selected = section.id === `view-${view}`;
    section.hidden = !selected;
    section.classList.toggle('active-view', selected);
  });
  document.querySelectorAll('.nav-item').forEach((item) => {
    const selected = item.dataset.view === view;
    item.classList.toggle('active', selected);
    if (selected) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  setViewTitle(view);
  sidebar.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
  if (view === 'users') renderUsers();
  if (view === 'reports') renderSavedReports();
  if (view === 'chat') renderChat();
}

function renderUsers() {
  const tableBody = $('#users-table-body');
  const users = getUsers();
  tableBody.replaceChildren();
  $('#user-count').textContent = String(users.length);
  users.forEach((user) => {
    const row = document.createElement('tr');
    const nameCell = document.createElement('td');
    const name = document.createElement('strong');
    name.textContent = String(user.name || 'Pengguna demo');
    nameCell.append(name);
    const emailCell = document.createElement('td');
    emailCell.textContent = String(user.email || '');
    const roleCell = document.createElement('td');
    const role = document.createElement('span');
    role.className = `role-chip ${user.role === 'admin' ? 'role-chip-admin' : ''}`;
    role.textContent = user.role === 'admin' ? 'Admin' : 'Staf';
    roleCell.append(role);
    const statusCell = document.createElement('td');
    const status = document.createElement('span');
    status.className = 'status-chip complete';
    status.textContent = String(user.status || 'Aktif');
    statusCell.append(status);
    const actionCell = document.createElement('td');
    if (!user.seeded) {
      const removeButton = document.createElement('button');
      removeButton.className = 'table-action';
      removeButton.type = 'button';
      removeButton.dataset.deleteUser = String(user.id);
      removeButton.textContent = 'Hapus';
      actionCell.append(removeButton);
    } else {
      actionCell.textContent = 'Akun contoh';
      actionCell.className = 'muted-cell';
    }
    row.append(nameCell, emailCell, roleCell, statusCell, actionCell);
    tableBody.append(row);
  });
}

function renderSavedReports() {
  const list = $('#saved-reports');
  if (!list) return;
  list.replaceChildren();
  const reports = getReports();
  if (reports.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'saved-empty';
    empty.textContent = 'Belum ada laporan demo tersimpan.';
    list.append(empty);
    return;
  }
  [...reports].reverse().forEach((report) => {
    const item = document.createElement('article');
    item.className = 'saved-report';
    const icon = document.createElement('span');
    icon.className = 'saved-report-icon';
    icon.textContent = '▧';
    const info = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = report.title;
    const meta = document.createElement('small');
    meta.textContent = `${report.period} · disimpan ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(report.createdAt))}`;
    info.append(title, meta);
    const download = document.createElement('button');
    download.className = 'text-button';
    download.type = 'button';
    download.dataset.downloadReport = String(report.id);
    download.textContent = 'Unduh .txt';
    item.append(icon, info, download);
    list.append(item);
  });
}

function buildReport(type, period, notes) {
  const reportTypes = {
    operasional: 'Ringkasan Operasional',
    rapat: 'Catatan Rapat Koordinasi',
    jadwal: 'Ringkasan Jadwal Staf',
  };
  const title = reportTypes[type] || reportTypes.operasional;
  const content = [
    'MUHJAL — DRAF LAPORAN DEMO',
    title,
    `Periode: ${period || 'Tidak ditentukan'}`,
    `Dibuat: ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short' }).format(new Date())}`,
    '',
    'STATUS: DATA SINTETIS — BUKAN DATA OPERASIONAL RUMAH SAKIT.',
    '',
    'Ringkasan indikator contoh:',
    '• Kunjungan hari ini: 128 (contoh)',
    '• Waktu tunggu rata-rata: 24 menit (contoh)',
    '• Tempat tidur tersedia: 32 dari 48 (contoh)',
    '• Permintaan administrasi: 16 (contoh)',
    '',
    'Catatan tambahan:',
    notes || 'Tidak ada catatan tambahan.',
    '',
    'TINJAUAN WAJIB: Verifikasi semua angka terhadap sumber resmi sebelum penggunaan.',
    'Konten klinis wajib diperiksa tenaga kesehatan. Draf ini bukan diagnosis atau rekomendasi terapi.',
  ].join('\n');
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, title, period: period || 'Tidak ditentukan', content, createdAt: new Date().toISOString() };
}

function showReportPreview(report) {
  const preview = $('#report-preview');
  preview.replaceChildren();
  const heading = document.createElement('div');
  heading.className = 'preview-heading';
  const title = document.createElement('h2');
  title.textContent = report.title;
  const actions = document.createElement('div');
  actions.className = 'preview-actions';
  const download = document.createElement('button');
  download.className = 'secondary-button';
  download.type = 'button';
  download.dataset.downloadReport = report.id;
  download.textContent = '↓ Unduh .txt';
  actions.append(download);
  heading.append(title, actions);
  const tag = document.createElement('span');
  tag.className = 'result-demo-tag';
  tag.textContent = 'DRAF DEMO · DATA SINTETIS';
  const body = document.createElement('pre');
  body.className = 'report-content';
  body.textContent = report.content;
  const warning = document.createElement('p');
  warning.className = 'report-warning';
  warning.textContent = 'Tinjau dan verifikasi sebelum digunakan. Konten klinis memerlukan pemeriksaan tenaga kesehatan.';
  preview.append(heading, tag, body, warning);
}

function downloadReport(report) {
  const blob = new Blob([report.content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${report.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-demo.txt`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setSelectedDocument(file) {
  selectedDocument = file || null;
  $('#document-error').hidden = true;
  documentResult.replaceChildren();
  const empty = document.createElement('div');
  empty.className = 'empty-result';
  const icon = document.createElement('span');
  icon.className = 'empty-result-icon';
  icon.textContent = selectedDocument ? '◷' : '✳';
  const title = document.createElement('h2');
  title.textContent = selectedDocument ? 'Dokumen siap dianalisis' : 'Ringkasan dokumen muncul di sini';
  const copy = document.createElement('p');
  copy.textContent = selectedDocument ? 'Pilih Analisis dokumen untuk mengekstrak teks secara lokal. Hasil tidak disimpan.' : 'Pilih berkas yang tidak sensitif untuk membuat ringkasan awal dan meninjau teks yang berhasil dibaca.';
  const tag = document.createElement('span');
  tag.className = 'result-demo-tag';
  tag.textContent = 'ANALISIS SIMULASI LOKAL';
  empty.append(icon, title, copy, tag);
  documentResult.append(empty);
  selectedFileRow.hidden = !selectedDocument;
  analyzeButton.disabled = !selectedDocument;
  if (selectedDocument) {
    $('#file-name').textContent = selectedDocument.name;
    $('#file-meta').textContent = `${formatBytes(selectedDocument.size)} · ${selectedDocument.type || 'berkas lokal'}`;
  }
}

function formatBytes(bytes) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function extractPdfText(file) {
  const pdfjs = await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer(), useSystemFonts: true }).promise;
  if (pdf.numPages > 40) throw new Error('PDF demo dibatasi hingga 40 halaman.');
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(content.items.map((item) => ('str' in item ? item.str : '')).filter(Boolean).join(' '));
  }
  return pages.join('\n');
}

async function extractDocxText(file) {
  const mammothModule = await import('https://esm.sh/mammoth@1.9.0');
  const mammoth = mammothModule.default || mammothModule;
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return result.value;
}

async function extractDocumentText(file) {
  const extension = file.name.split('.').pop().toLowerCase();
  if (extension === 'pdf') return extractPdfText(file);
  if (extension === 'docx') return extractDocxText(file);
  if (['txt', 'md', 'csv'].includes(extension)) return file.text();
  throw new Error('Format belum didukung. Pilih PDF, DOCX, TXT, MD, atau CSV.');
}

function summarizeDocumentText(text) {
  const normalized = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim();
  if (!normalized) throw new Error('Teks tidak ditemukan. Dokumen mungkin berupa hasil pindai; OCR belum tersedia pada demo ini.');
  const lines = normalized.split('\n').map((line) => line.trim()).filter(Boolean);
  const headings = lines.filter((line) => line.length <= 90 && (line === line.toUpperCase() || /:\s*$/.test(line))).slice(0, 5);
  return {
    chars: normalized.length,
    paragraphs: lines.length,
    excerpt: normalized.slice(0, 900),
    headings,
  };
}

function showDocumentAnalysis(file, summary) {
  documentResult.replaceChildren();
  const heading = document.createElement('div');
  heading.className = 'preview-heading';
  const title = document.createElement('h2');
  title.textContent = 'Ringkasan awal dokumen';
  const label = document.createElement('span');
  label.className = 'result-demo-tag';
  label.textContent = 'SIMULASI LOKAL';
  heading.append(title, label);
  const meta = document.createElement('p');
  meta.className = 'document-summary-meta';
  meta.textContent = `${file.name} · ${summary.paragraphs} baris teks · ${summary.chars.toLocaleString('id-ID')} karakter`;
  const summaryTitle = document.createElement('h3');
  summaryTitle.textContent = 'Struktur yang terdeteksi';
  const summaryList = document.createElement('ul');
  summaryList.className = 'document-heading-list';
  (summary.headings.length ? summary.headings : ['Tidak ada judul bagian yang terdeteksi.']).forEach((headingText) => {
    const item = document.createElement('li');
    item.textContent = headingText;
    summaryList.append(item);
  });
  const excerptTitle = document.createElement('h3');
  excerptTitle.textContent = 'Cuplikan teks awal';
  const excerpt = document.createElement('pre');
  excerpt.className = 'document-excerpt';
  excerpt.textContent = summary.excerpt;
  const note = document.createElement('p');
  note.className = 'report-warning';
  note.textContent = 'Ini hanya ekstraksi dan cuplikan lokal—bukan model AI, ringkasan klinis, atau verifikasi isi. Dokumen tidak disimpan.';
  documentResult.append(heading, meta, summaryTitle, summaryList, excerptTitle, excerpt, note);
}

function handleDocumentError(error) {
  console.error('Analisis dokumen gagal.', error);
  const errorMessage = error instanceof Error ? error.message : 'Analisis gagal. Periksa berkas lalu coba lagi.';
  const errorElement = $('#document-error');
  errorElement.textContent = errorMessage;
  errorElement.hidden = false;
  showToast(errorMessage, 'error');
}

function initializeDate() {
  $('#today-label').textContent = new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());
}

document.querySelectorAll('[data-view]').forEach((control) => {
  control.addEventListener('click', (event) => {
    event.preventDefault();
    if (currentUser) showView(control.dataset.view);
  });
});

loginForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const email = loginForm.elements.email.value.trim().toLowerCase();
  const password = loginForm.elements.password.value;
  const account = DEMO_ACCOUNTS[email];
  if (!account || account.password !== password) {
    loginError.textContent = 'Akun demo tidak ditemukan. Gunakan salah satu akun contoh di bawah.';
    loginError.hidden = false;
    return;
  }
  loginError.hidden = true;
  const session = { email, role: account.role, name: account.name };
  writeData('session', session);
  setCurrentUser(session);
});

document.querySelectorAll('.account-choice').forEach((button) => {
  button.addEventListener('click', () => {
    loginForm.elements.email.value = button.dataset.email;
    loginForm.elements.password.value = button.dataset.password;
    loginError.hidden = true;
    loginForm.requestSubmit();
  });
});

$('#logout-button').addEventListener('click', () => {
  removeData('session');
  showLogin();
});

chatForm.addEventListener('submit', (event) => {
  event.preventDefault();
  submitChatMessage(chatInput.value);
});

chatInput.addEventListener('input', () => {
  resizeChatInput();
  sendButton.disabled = chatInput.value.trim().length === 0;
});

chatInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});

document.querySelectorAll('[data-prompt]').forEach((button) => {
  button.addEventListener('click', () => {
    showView('chat');
    submitChatMessage(button.dataset.prompt);
  });
});

$('#clear-chat').addEventListener('click', () => {
  window.clearTimeout(replyTimer);
  persistChat([]);
  chatInput.disabled = false;
  sendButton.disabled = chatInput.value.trim().length === 0;
  renderChat();
  showToast('Percakapan demo dihapus dari browser ini.');
});

menuToggle.addEventListener('click', () => {
  const isOpen = sidebar.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(isOpen));
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && sidebar.classList.contains('open')) {
    sidebar.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
  }
});

$('#add-user-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (currentUser?.role !== 'admin') return;
  const form = event.currentTarget;
  const name = form.elements.name.value.trim();
  const email = form.elements.email.value.trim().toLowerCase();
  const role = form.elements.role.value === 'admin' ? 'admin' : 'staff';
  const users = getUsers();
  if (users.some((user) => String(user.email).toLowerCase() === email)) {
    showToast('Email demo sudah ada dalam daftar.', 'error');
    return;
  }
  users.push({ id: `demo-${Date.now()}`, name, email, role, status: 'Aktif', seeded: false });
  if (writeData('users', users)) {
    form.reset();
    renderUsers();
    showToast('Pengguna demo ditambahkan. Akun ini tidak memiliki autentikasi login.');
  }
});

$('#users-table-body').addEventListener('click', (event) => {
  const button = event.target.closest('[data-delete-user]');
  if (!button || currentUser?.role !== 'admin') return;
  const users = getUsers().filter((user) => user.id !== button.dataset.deleteUser || user.seeded);
  if (writeData('users', users)) renderUsers();
});

fileInput.addEventListener('change', () => {
  setSelectedDocument(fileInput.files[0] || null);
});

$('#remove-file').addEventListener('click', () => {
  fileInput.value = '';
  setSelectedDocument(null);
});

const dropZone = $('#drop-zone');
dropZone.addEventListener('dragover', (event) => {
  event.preventDefault();
  dropZone.classList.add('drop-hover');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drop-hover'));
dropZone.addEventListener('drop', (event) => {
  event.preventDefault();
  dropZone.classList.remove('drop-hover');
  const file = event.dataTransfer.files[0];
  if (file) setSelectedDocument(file);
});

analyzeButton.addEventListener('click', async () => {
  if (!selectedDocument) return;
  if (selectedDocument.size > 15 * 1024 * 1024) {
    handleDocumentError(new Error('Ukuran berkas melebihi batas demo 15 MB.'));
    return;
  }
  analyzeButton.disabled = true;
  analyzeButton.textContent = 'Membaca berkas di perangkat…';
  $('#document-error').hidden = true;
  try {
    const text = await extractDocumentText(selectedDocument);
    const summary = summarizeDocumentText(text);
    showDocumentAnalysis(selectedDocument, summary);
  } catch (error) {
    handleDocumentError(error);
  } finally {
    analyzeButton.textContent = 'Analisis dokumen →';
    analyzeButton.disabled = !selectedDocument;
  }
});

reportForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const report = buildReport(form.elements.type.value, form.elements.period.value.trim(), form.elements.notes.value.trim());
  const reports = getReports();
  reports.push(report);
  if (writeData('reports', reports)) {
    showReportPreview(report);
    renderSavedReports();
    showToast('Draf laporan demo disimpan di browser ini.');
  }
});

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-download-report]');
  if (!button) return;
  const report = getReports().find((item) => item.id === button.dataset.downloadReport);
  if (report) downloadReport(report);
  else showToast('Laporan tidak ditemukan di penyimpanan browser.', 'error');
});

initializeDate();
const storedSession = readData('session', null);
if (storedSession && DEMO_ACCOUNTS[storedSession.email] && storedSession.role === DEMO_ACCOUNTS[storedSession.email].role) {
  setCurrentUser({ email: storedSession.email, role: storedSession.role, name: DEMO_ACCOUNTS[storedSession.email].name });
} else {
  showLogin();
}
