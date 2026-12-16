const STORAGE_KEY = 'ruangsehat-patients-v1';
const palette = [
  { bg: '#edf3ff', color: '#5980d4' },
  { bg: '#f2edff', color: '#8168ca' },
  { bg: '#eaf7f0', color: '#45a87c' },
  { bg: '#fff2e8', color: '#d78a4c' },
  { bg: '#eaf5f8', color: '#4b98a8' },
];
const $ = (selector) => document.querySelector(selector);
const form = $('#patient-form');
const modal = $('#patient-modal');
const tableBody = $('#patient-table-body');
const searchInput = $('#search-input');
const statusFilter = $('#status-filter');
const emptyState = $('#empty-state');
let toastTimer;

function readPatients() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter((patient) => patient && typeof patient.name === 'string') : [];
  } catch (error) {
    console.error('Data pasien lokal tidak dapat dibaca.', error);
    showToast('Data lokal tidak dapat dibaca. Penyimpanan browser mungkin bermasalah.');
    return [];
  }
}

let patients = readPatients();

function savePatients() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(patients));
    return true;
  } catch (error) {
    console.error('Data pasien lokal tidak dapat disimpan.', error);
    showToast('Tidak dapat menyimpan data. Periksa ruang penyimpanan browser.');
    return false;
  }
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function getInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase();
}

function renderPatients() {
  const query = searchInput.value.trim().toLocaleLowerCase('id');
  const selectedStatus = statusFilter.value;
  const filtered = patients.filter((patient) => {
    const matchesText = `${patient.name} ${patient.id} ${patient.phone}`.toLocaleLowerCase('id').includes(query);
    return matchesText && (selectedStatus === 'all' || patient.status === selectedStatus);
  });

  tableBody.innerHTML = filtered.map((patient) => {
    const color = palette[patient.name.length % palette.length];
    const statusClass = patient.status === 'Baru' ? 'status-baru' : patient.status === 'Kontrol' ? 'status-kontrol' : 'status-tindak-lanjut';
    return `<tr>
      <td><div class="patient-cell"><span class="patient-avatar" style="background:${color.bg};color:${color.color}">${escapeHtml(getInitials(patient.name))}</span><div><div class="patient-name">${escapeHtml(patient.name)}</div><div class="patient-sub">${escapeHtml(patient.gender || 'Jenis kelamin tidak dicantumkan')}</div></div></div></td>
      <td class="patient-id">${escapeHtml(patient.id)}</td>
      <td>${escapeHtml(formatDate(patient.visitDate))}</td>
      <td>${escapeHtml(patient.complaint || '—')}</td>
      <td><span class="status-pill ${statusClass}">${escapeHtml(patient.status)}</span></td>
      <td><button class="row-action" type="button" data-delete="${escapeHtml(patient.id)}" aria-label="Hapus data ${escapeHtml(patient.name)}">···</button></td>
    </tr>`;
  }).join('');
  emptyState.hidden = filtered.length !== 0;
  tableBody.closest('table').hidden = filtered.length === 0;
  $('#result-count').textContent = `Menampilkan ${filtered.length} dari ${patients.length} pasien`;
  $('#total-patients').textContent = patients.length;
  $('#nav-count').textContent = patients.length;

  const today = new Date().toISOString().slice(0, 10);
  $('#today-visits').textContent = patients.filter((patient) => patient.visitDate === today).length;
  $('#new-patients').textContent = patients.filter((patient) => patient.status === 'Baru').length;
  $('#follow-up-count').textContent = patients.filter((patient) => patient.status === 'Tindak lanjut').length;
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 3200);
}

function openModal() {
  form.reset();
  form.elements.visitDate.value = new Date().toISOString().slice(0, 10);
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  form.elements.name.focus();
}

function closeModal() {
  modal.hidden = true;
  document.body.style.overflow = '';
}

function createPatientId() {
  const datePart = new Date().toISOString().slice(2, 10).replaceAll('-', '');
  const randomPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PS-${datePart}-${randomPart}`;
}

$('#open-form').addEventListener('click', openModal);
$('#open-form-secondary').addEventListener('click', openModal);
$('#cancel-form').addEventListener('click', closeModal);
$('.close-modal').addEventListener('click', closeModal);
modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !modal.hidden) closeModal(); });
searchInput.addEventListener('input', renderPatients);
statusFilter.addEventListener('change', renderPatients);

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const values = new FormData(form);
  const patient = {
    id: createPatientId(),
    name: String(values.get('name')).trim(),
    phone: String(values.get('phone')).trim(),
    gender: String(values.get('gender')),
    birthDate: String(values.get('birthDate')),
    visitDate: String(values.get('visitDate')),
    complaint: String(values.get('complaint')).trim(),
    status: String(values.get('status')),
  };
  patients = [patient, ...patients];
  if (!savePatients()) {
    patients = patients.filter((entry) => entry.id !== patient.id);
    return;
  }
  renderPatients();
  closeModal();
  showToast('Data pasien berhasil ditambahkan.');
});

tableBody.addEventListener('click', (event) => {
  const deleteButton = event.target.closest('[data-delete]');
  if (!deleteButton) return;
  const patient = patients.find((entry) => entry.id === deleteButton.dataset.delete);
  if (!patient || !window.confirm(`Hapus data ${patient.name} dari browser ini?`)) return;
  patients = patients.filter((entry) => entry.id !== patient.id);
  if (!savePatients()) {
    patients.push(patient);
    return;
  }
  renderPatients();
  showToast('Data pasien telah dihapus.');
});

$('#clear-data').addEventListener('click', () => {
  if (patients.length === 0) return showToast('Belum ada data pasien untuk dihapus.');
  if (!window.confirm('Hapus semua data pasien yang tersimpan di browser ini?')) return;
  const previousPatients = patients;
  patients = [];
  if (!savePatients()) {
    patients = previousPatients;
    return;
  }
  renderPatients();
  showToast('Semua data pasien telah dihapus.');
});

$('#menu-toggle').addEventListener('click', () => {
  const isOpen = $('#sidebar').classList.toggle('open');
  $('#menu-toggle').setAttribute('aria-expanded', String(isOpen));
});
$('.main-nav').addEventListener('click', (event) => {
  const link = event.target.closest('[data-nav]');
  if (!link) return;
  $('.main-nav .active')?.classList.remove('active');
  link.classList.add('active');
  if (window.innerWidth <= 760) {
    $('#sidebar').classList.remove('open');
    $('#menu-toggle').setAttribute('aria-expanded', 'false');
  }
});

const today = new Date();
$('#today-label').textContent = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(today);
$('#current-year').textContent = today.getFullYear();
renderPatients();
