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

// Decode only common HTML entities returned by AI; never inject AI text as HTML.
function decodeEntities(value) {
  return String(value).replace(/&(?:lt|gt|amp|quot|#39|apos);/g, entity => {
    const map = {
      '&lt;': '<',
      '&gt;': '>',
      '&amp;': '&',
      '&quot;': '"',
      '&#39;': "'",
      '&apos;': "'"
    };
    return map[entity] || entity;
  });
}

function appendInline(parent, source) {
  const pattern = /(`[^`]+`|\*\*[\s\S]+?\*\*|(?<!\*)\*[^*\n]+\*(?!\*))/g;
  let last = 0;
  let match;

  while ((match = pattern.exec(source)) !== null) {
    if (match.index > last) {
      parent.appendChild(document.createTextNode(decodeEntities(source.slice(last, match.index))));
    }

    const token = match[0];
    if (token.startsWith('`')) {
      const code = document.createElement('code');
      code.className = 'inline-code';
      code.textContent = decodeEntities(token.slice(1, -1));
      parent.appendChild(code);
    } else if (token.startsWith('**')) {
      const strong = document.createElement('strong');
      strong.textContent = decodeEntities(token.slice(2, -2));
      parent.appendChild(strong);
    } else {
      const em = document.createElement('em');
      em.textContent = decodeEntities(token.slice(1, -1));
      parent.appendChild(em);
    }
    last = pattern.lastIndex;
  }

  if (last < source.length) {
    parent.appendChild(document.createTextNode(decodeEntities(source.slice(last))));
  }
}

async function copyCode(button, codeText) {
  try {
    await navigator.clipboard.writeText(codeText);
    button.textContent = 'An kwafa ✓';
  } catch (_) {
    const helper = document.createElement('textarea');
    helper.value = codeText;
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    try {
      document.execCommand('copy');
      button.textContent = 'An kwafa ✓';
    } catch (_) {
      button.textContent = 'Kwafi bai yiwu ba';
    }
    helper.remove();
  }
  window.setTimeout(() => { button.textContent = 'Kwafi code'; }, 1800);
}

function renderMarkdown(container, source) {
  container.replaceChildren();
  const lines = String(source || '').replace(/\r\n/g, '\n').split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) { i++; continue; }

    if (/^\s*```/.test(line)) {
      const codeLines = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;

      const wrapper = document.createElement('div');
      wrapper.className = 'code-block';
      const toolbar = document.createElement('div');
      toolbar.className = 'code-toolbar';
      const language = line.replace(/^\s*```/, '').trim();
      const label = document.createElement('span');
      label.textContent = language || 'Code';
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'copy-code';
      copy.textContent = 'Kwafi code';
      const codeText = decodeEntities(codeLines.join('\n'));
      copy.addEventListener('click', () => copyCode(copy, codeText));
      toolbar.append(label, copy);

      const pre = document.createElement('pre');
      const code = document.createElement('code');
      code.textContent = codeText;
      pre.appendChild(code);
      wrapper.append(toolbar, pre);
      container.appendChild(wrapper);
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const h = document.createElement('h' + heading[1].length);
      appendInline(h, heading[2]);
      container.appendChild(h);
      i++;
      continue;
    }

    if (/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)) {
      container.appendChild(document.createElement('hr'));
      i++;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const list = document.createElement('ul');
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const item = document.createElement('li');
        appendInline(item, lines[i].replace(/^\s*[-*]\s+/, ''));
        list.appendChild(item);
        i++;
      }
      container.appendChild(list);
      continue;
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      const list = document.createElement('ol');
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        const item = document.createElement('li');
        appendInline(item, lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        list.appendChild(item);
        i++;
      }
      container.appendChild(list);
      continue;
    }

    const paragraphLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*```/.test(lines[i]) &&
      !/^#{1,3}\s+/.test(lines[i]) &&
      !/^\s*(---+|\*\*\*+|___+)\s*$/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i])
    ) {
      paragraphLines.push(lines[i]);
      i++;
    }
    const paragraph = document.createElement('p');
    appendInline(paragraph, paragraphLines.join(' '));
    container.appendChild(paragraph);
  }
}

function addMessage(text, who) {
  const row = document.createElement('div');
  row.className = 'message ' + who;

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = who === 'bot' ? 'BA' : (learner?.name || 'Kai');

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  if (who === 'bot') {
    renderMarkdown(bubble, text);
  } else {
    bubble.textContent = text;
  }

  row.append(avatar, bubble);
  messages.appendChild(row);
  messages.scrollTop = messages.scrollHeight;
  return bubble;
}

function welcomeMessage() {
  messages.innerHTML = '';
  history = [];
  const greeting =
    `Assalamu alaikum ${learner.name}! Barka da zuwa. Sunana Basirar Fasahar AI. Zan taimaka maka wajen koyon ${interestNames[learner.interest]} bisa matakinka na ${levelNames[learner.level]}. Me kake son mu fara koya yau?`;
  addMessage(greeting, 'bot');
  // Tell the AI that the welcome has already happened, so it does not greet again.
  history.push({ role: 'assistant', content: greeting });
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

    renderMarkdown(answer, result.reply);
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
  if (event.target.closest('.copy-code')) return;
  if (!('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(bubble.textContent);
  utterance.lang = 'ha-NG';
  utterance.rate = 0.9;
  window.speechSynthesis.speak(utterance);
});
