const form = document.querySelector('#chat-form');
const input = document.querySelector('#message-input');
const sendButton = document.querySelector('#send-button');
const conversation = document.querySelector('#conversation');
const welcome = document.querySelector('#welcome');
const messageList = document.querySelector('#message-list');
const sidebar = document.querySelector('#sidebar');
const menuToggle = document.querySelector('#menu-toggle');
let replyTimer;
let isReplying = false;

const replies = [
  {
    match: /\b(tidur|insomnia|susah tidur|sulit tidur|begadang)\b/,
    text: 'Beberapa kebiasaan sederhana dapat membantu tidur lebih nyaman:\n\n• Usahakan waktu tidur dan bangun yang konsisten.\n• Kurangi kafein menjelang sore dan batasi penggunaan layar sebelum tidur.\n• Buat kamar terasa tenang, gelap, dan nyaman.\n\nJika gangguan tidur berlangsung lama atau mengganggu aktivitas, konsultasikan dengan tenaga kesehatan.',
  },
  {
    match: /\b(makan|nutrisi|gizi|diet|pola makan|seimbang)\b/,
    text: 'Pola makan seimbang bisa dimulai dengan variasi makanan: sayur dan buah, sumber protein, serta makanan pokok. Minum air sesuai kebutuhan dan pilih perubahan kecil yang terasa realistis untuk rutinitas Anda.\n\nKebutuhan tiap orang bisa berbeda. Untuk kondisi kesehatan tertentu atau rencana diet khusus, mintalah saran dokter atau ahli gizi.',
  },
  {
    match: /\b(stres|cemas|khawatir|panik|tertekan|tenang)\b/,
    text: 'Saat merasa stres, coba berhenti sejenak dan tarik napas perlahan beberapa kali. Berjalan ringan, menjaga rutinitas istirahat, atau berbicara dengan orang yang dipercaya juga dapat membantu.\n\nJika perasaan ini menetap, terasa berat, atau mengganggu keseharian, pertimbangkan berbicara dengan tenaga kesehatan profesional.',
  },
  {
    match: /\b(dokter|konsultasi|klinik|rumah sakit|periksa)\b/,
    text: 'Agar konsultasi lebih terarah, Anda bisa menyiapkan:\n\n• Catatan keluhan dan kapan mulai dirasakan.\n• Pertanyaan yang ingin disampaikan.\n• Daftar obat atau suplemen yang sedang digunakan.\n\nSampaikan informasi langsung kepada tenaga kesehatan. Hindari mengirim data pribadi atau dokumen medis di prototipe chat ini.',
  },
  {
    match: /\b(demam|batuk|pilek|pusing|sakit kepala|mual|nyeri|gejala|keluhan)\b/,
    text: 'Aku bisa membantu dengan informasi umum, tetapi tidak dapat memastikan penyebab keluhan atau memberikan diagnosis. Perhatikan kapan keluhan mulai, apakah memburuk, dan gejala lain yang menyertainya.\n\nJika keluhan terasa berat, memburuk, atau membuat Anda khawatir, hubungi tenaga kesehatan. Untuk keadaan darurat, segera cari pertolongan darurat setempat.',
  },
  {
    match: /\b(olahraga|aktivitas fisik|gerak|kebugaran)\b/,
    text: 'Aktivitas ringan yang dilakukan rutin—seperti berjalan kaki, peregangan, atau memilih tangga—bisa menjadi awal yang baik. Mulailah bertahap sesuai kemampuan dan sisipkan waktu istirahat.\n\nJika Anda punya kondisi kesehatan atau merasa tidak nyaman saat beraktivitas, mintalah saran tenaga kesehatan sebelum mengubah rutinitas.',
  },
];

const emergencyPattern = /\b(sesak napas|sulit bernapas|tidak bisa bernapas|nyeri dada|sakit dada|pingsan|tidak sadarkan diri|kejang|stroke|keracunan|bunuh diri|menyakiti diri|ingin mati)\b/i;
const emergencyReply = 'Kondisi yang Anda ceritakan mungkin membutuhkan bantuan segera. Hubungi layanan darurat setempat atau minta orang di dekat Anda membantu mencari pertolongan medis sekarang. Jangan menunggu balasan dari chat ini.';
const defaultReply = 'Aku masih belajar memahami pertanyaan itu. Aku dapat berbagi informasi umum tentang tidur, pola makan, stres, aktivitas fisik, atau persiapan konsultasi.\n\nCoba tanyakan dengan kalimat lain, tanpa mencantumkan nama, alamat, atau informasi pribadi. Untuk saran yang sesuai kondisi Anda, hubungi tenaga kesehatan.';

function getReply(message) {
  if (emergencyPattern.test(message)) return emergencyReply;
  const found = replies.find((entry) => entry.match.test(message));
  return found ? found.text : defaultReply;
}

function addMessage(role, text) {
  const message = document.createElement('article');
  message.className = `message message-${role}`;

  if (role === 'assistant') {
    const avatar = document.createElement('span');
    avatar.className = 'message-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = '✳';
    message.append(avatar);
  }

  const content = document.createElement('div');
  content.className = 'message-content';
  if (role === 'assistant') {
    const name = document.createElement('p');
    name.className = 'message-name';
    name.textContent = 'TemanSehat';
    content.append(name);
  }

  const body = document.createElement('div');
  body.className = 'message-text';
  body.textContent = text;
  content.append(body);
  message.append(content);
  messageList.append(message);
  message.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function setReplying(value) {
  isReplying = value;
  input.disabled = value;
  sendButton.disabled = value || input.value.trim().length === 0;
  if (value) {
    const typing = document.createElement('div');
    typing.className = 'message message-assistant typing-indicator';
    typing.setAttribute('aria-label', 'TemanSehat sedang menyiapkan balasan');
    typing.innerHTML = '<span class="message-avatar" aria-hidden="true">✳</span><div class="message-content"><p class="message-name">TemanSehat</p><div class="typing-dots" aria-hidden="true"><span></span><span></span><span></span></div></div>';
    messageList.append(typing);
    typing.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function submitMessage(text) {
  const message = text.trim();
  if (!message || isReplying) return;
  welcome.hidden = true;
  addMessage('user', message);
  input.value = '';
  resizeInput();
  setReplying(true);
  replyTimer = window.setTimeout(() => {
    messageList.querySelector('.typing-indicator')?.remove();
    addMessage('assistant', getReply(message));
    setReplying(false);
    input.focus();
  }, 520);
}

function resizeInput() {
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
}

function resetChat() {
  window.clearTimeout(replyTimer);
  isReplying = false;
  input.disabled = false;
  input.value = '';
  resizeInput();
  sendButton.disabled = true;
  messageList.replaceChildren();
  welcome.hidden = false;
  input.focus();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  submitMessage(input.value);
});

input.addEventListener('input', () => {
  resizeInput();
  sendButton.disabled = isReplying || input.value.trim().length === 0;
});

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

document.querySelectorAll('[data-prompt]').forEach((button) => {
  button.addEventListener('click', () => {
    sidebar.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
    submitMessage(button.dataset.prompt);
  });
});

document.querySelectorAll('#new-chat, #reset-chat').forEach((button) => {
  button.addEventListener('click', resetChat);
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
