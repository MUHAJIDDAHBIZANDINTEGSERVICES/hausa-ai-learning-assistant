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
const voiceButton = document.getElementById('voice');
const voiceNote = document.getElementById('voice-note');

let history = [];
let learner = null;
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
  history = [];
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

async function ask(question) {
  if (!learner) return;

  const q = question.trim();
  if (!q) return;

  addMessage(q, 'user');
  history.push({ role: 'user', content: q });

  input.value = '';
  send.disabled = true;
  voiceButton.disabled = true;
  state.textContent = 'Ina shirya amsa...';

  const answer = addMessage('Ina shirya amsa...', 'bot');

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: q,
        history: history.slice(-8),
        profile: learner
      })
    });

    let result;
    try {
      result = await response.json();
    } catch (_) {
      throw new Error('Server bai dawo da amsa mai inganci ba. Ka sake gwadawa.');
    }

    if (!response.ok) {
      throw new Error(result.error || `An samu kuskuren server (${response.status}).`);
    }

    if (!result.reply) {
      throw new Error('Ba a samu amsa daga AI ba. Ka sake gwadawa.');
    }

    answer.textContent = result.reply;
    history.push({ role: 'assistant', content: result.reply });
    state.textContent = 'An shirya.';

  } catch (error) {
    answer.textContent = 'Yi haƙuri, an samu matsala: ' + error.message;
    state.textContent = 'An samu kuskure. Ka sake gwadawa.';
  } finally {
    send.disabled = false;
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
      'Ba a samun gane magana da murya a wannan browser. Ka gwada Chrome ko ka rubuta tambayarka.';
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
    voiceNote.hidden = false;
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
