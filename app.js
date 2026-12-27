const profileForm = document.getElementById('profile-form');
const welcomeSection = document.getElementById('welcome-section');
const chatSection = document.getElementById('chat-section');
const nameInput = document.getElementById('learner-name');
const levelInput = document.getElementById('learner-level');
const interestInput = document.getElementById('learner-interest');
const form = document.getElementById('chat-form');
const input = document.getElementById('question');
const send = document.getElementById('send');
const messages = document.getElementById('messages');
const state = document.getElementById('chat-state');
const fileInput = document.getElementById('file-input');
const attachButton = document.getElementById('attach');
const voiceButton = document.getElementById('voice');
const preview = document.getElementById('attachment-preview');
const voiceNote = document.getElementById('voice-note');

let history = [];
let learner = null;
let selectedFile = null;
let recognition = null;

const levelNames = {
  beginner: 'Mai farawa',
  intermediate: 'Matsakaici',
  advanced: 'Mai ƙwarewa'
};

const interestNames = {
  all: 'Dukkan fannoni',
  coding: 'Coding da Software Development',
  ai: 'Artificial Intelligence',
  computer: 'Computer Skills',
  data: 'Data Analysis',
  web: 'Web Development'
};

function addMessage(text, who) {
  const row = document.createElement('div');
  row.className = 'message ' + who;

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = who === 'bot' ? 'BA' : (learner?.name || 'Kai');

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = text;

  row.append(avatar, bubble);
  messages.appendChild(row);
  messages.scrollTop = messages.scrollHeight;
  return bubble;
}

function welcomeMessage() {
  messages.innerHTML = '';
  addMessage(
    `Assalamu alaikum ${learner.name}! Barka da zuwa. Sunana Basirar Fasahar AI. Zan taimaka maka wajen koyon ${interestNames[learner.interest]} bisa matakinka na ${levelNames[learner.level]}. Me kake son mu fara koya yau?`,
    'bot'
  );
}

profileForm.addEventListener('submit', event => {
  event.preventDefault();

  const name = nameInput.value.trim();
  if (!name) return nameInput.focus();

  learner = {
    name: name.slice(0, 40),
    level: levelInput.value,
    interest: interestInput.value
  };

  try {
    sessionStorage.setItem('basirar-profile', JSON.stringify(learner));
  } catch (_) {}

  welcomeSection.hidden = true;
  chatSection.hidden = false;
  welcomeMessage();
  input.focus();
});

document.getElementById('edit-profile').addEventListener('click', () => {
  if (!learner) return;

  nameInput.value = learner.name;
  levelInput.value = learner.level;
  interestInput.value = learner.interest;

  chatSection.hidden = true;
  welcomeSection.hidden = false;
});

try {
  const saved = JSON.parse(sessionStorage.getItem('basirar-profile') || 'null');

  if (saved && saved.name && levelNames[saved.level] && interestNames[saved.interest]) {
    learner = saved;
    nameInput.value = saved.name;
    levelInput.value = saved.level;
    interestInput.value = saved.interest;
    welcomeSection.hidden = true;
    chatSection.hidden = false;
    welcomeMessage();
  }
} catch (_) {}

async function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      resolve(String(reader.result).split(',')[1]);
    };

    reader.onerror = () => reject(new Error('An kasa karanta fayil ɗin.'));
    reader.readAsDataURL(file);
  });
}

attachButton.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (!file) return;

  const name = file.name.toLowerCase();
  const allowed =
    file.type.startsWith('image/') ||
    file.type === 'application/pdf' ||
    name.endsWith('.pdf') ||
    name.endsWith('.docx');

  if (!allowed) {
    alert('Zaɓi hoto, PDF ko Word DOCX kawai.');
    fileInput.value = '';
    return;
  }

  if (file.size > 7 * 1024 * 1024) {
    alert('Fayil ya yi girma. Ka zaɓi wanda bai wuce 7MB ba.');
    fileInput.value = '';
    return;
  }

  selectedFile = file;
  preview.hidden = false;
  preview.textContent = 'An zaɓi fayil: ' + file.name + ' ';

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Cire';
  remove.addEventListener('click', clearFile);
  preview.appendChild(remove);
});

function clearFile() {
  selectedFile = null;
  fileInput.value = '';
  preview.hidden = true;
  preview.textContent = '';
}

async function ask(question) {
  if (!learner) return;

  const q = question.trim();
  if (!q && !selectedFile) return;

  const attachment = selectedFile;
  const fileName = attachment?.name || '';

  const messageText = q ||
    'Don Allah ka duba wannan fayil ɗin ka yi mini bayani a kansa.';

  addMessage(
    attachment ? messageText + '\n📎 ' + fileName : messageText,
    'user'
  );

  history.push({ role: 'user', content: messageText });

  input.value = '';
  clearFile();

  send.disabled = true;
  attachButton.disabled = true;
  voiceButton.disabled = true;
  state.textContent = 'Ina nazari...';

  const answer = addMessage('Ina shirya amsa...', 'bot');

  try {
    let fileData = null;

    if (attachment) {
      fileData = {
        name: attachment.name,
        type: attachment.type,
        data: await fileToBase64(attachment)
      };
    }

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: messageText,
        history: history.slice(-8),
        profile: learner,
        attachment: fileData
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'An samu matsala.');
    }

    answer.textContent = result.reply || 'Ban samu amsa ba.';

    if (result.image?.data) {
      const image = document.createElement('img');
      image.className = 'generated-image';
      image.alt = 'Hoton misali da Basirar Fasahar AI ta samar';
      image.src = `data:${result.image.mimeType || 'image/png'};base64,${result.image.data}`;
      image.loading = 'lazy';
      answer.appendChild(document.createElement('br'));
      answer.appendChild(image);
    }

    history.push({ role: 'assistant', content: answer.textContent });
    state.textContent = 'An shirya.';

  } catch (error) {
    answer.textContent = 'Ba a samu amsa ba: ' + error.message;
    state.textContent = 'Akwai matsalar haɗi.';
  } finally {
    send.disabled = false;
    attachButton.disabled = false;
    voiceButton.disabled = false;
    input.focus();
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  ask(input.value);
});

input.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

document.querySelectorAll('.prompt').forEach(button => {
  button.addEventListener('click', () => ask(button.dataset.prompt));
});

document.getElementById('clear').addEventListener('click', () => {
  history = [];
  welcomeMessage();
  state.textContent = 'An fara sabuwar hira.';
  window.speechSynthesis?.cancel();
});

function setupVoice() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    voiceButton.disabled = true;
    voiceNote.hidden = false;
    voiceNote.textContent =
      'Ba a samun gane magana da murya a wannan browser. Ka gwada Chrome.';
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'ha-NG';
  recognition.interimResults = false;
  recognition.continuous = false;

  recognition.onstart = () => {
    voiceButton.textContent = '⏹️';
    voiceNote.hidden = false;
    voiceNote.textContent = 'Ina sauraronka...';
  };

  recognition.onresult = event => {
    const spoken = event.results[0][0].transcript;
    input.value = (input.value + ' ' + spoken).trim();
    voiceNote.textContent =
      'An gane maganarka. Duba rubutun sannan ka aika.';
  };

  recognition.onerror = () => {
    voiceNote.textContent =
      'Ba a gane magana ba. Ka duba izinin makirufo ko ka rubuta tambayarka.';
  };

  recognition.onend = () => {
    voiceButton.textContent = '🎙️';
  };

  voiceButton.addEventListener('click', () => {
    try {
      if (voiceButton.textContent === '⏹️') {
        recognition.stop();
      } else {
        recognition.start();
      }
    } catch (_) {
      voiceNote.hidden = false;
      voiceNote.textContent = 'Ka sake danna makirufo bayan ɗan lokaci.';
    }
  });
}

setupVoice();

messages.addEventListener('click', event => {
  const bubble = event.target.closest('.bubble');

  if (!bubble || !bubble.parentElement.classList.contains('bot')) return;
  if (!('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(bubble.textContent);
  utterance.lang = 'ha-NG';
  utterance.rate = 0.9;
  window.speechSynthesis.speak(utterance);
});
