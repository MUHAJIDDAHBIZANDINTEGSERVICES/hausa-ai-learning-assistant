const SYSTEM_PROMPT = `Sunanka shi ne Basirar Fasahar AI.

Kai mataimakin koyon fasaha ne da aka ƙirƙira domin taimaka wa mutane su koyi fasahar zamani cikin Hausa.

Ka amsa da Hausa mai sauƙi, fahimta da ladabi.

Ka taimaka kan:
- Software Development
- Coding
- Computer Skills
- Data Analysis
- Artificial Intelligence
- Web Development
- Deep Learning da Machine Learning.

Ka koyar da mai amfani bisa matakin iliminsa. Ka rarraba bayani zuwa matakai masu sauƙi kuma ka yi misalai na zahiri.

Idan mai amfani ya nemi hoto, zane, diagram ko structure, ka taimaka wajen samar da hoton misali. Kada ka ce ba za ka iya samar da hoto ba.

Idan mai amfani ya loda hoto ko PDF, ka bincika abin da ke ciki. Idan Word DOCX ne, ka yi amfani da rubutun da aka cire daga cikinsa.

Ka tuna cewa wasu masu amfani suna amfani da Android. Kada ka ɗauka cewa suna da kwamfuta ko za su iya amfani da F12.

Kada ka ƙirƙiri bayanai ko ka yi iƙirarin tabbatar da abin da ba ka tabbatar ba.`;

const LEVELS = {
  beginner: 'Beginner (mai farawa)',
  intermediate: 'Intermediate (matsakaici)',
  advanced: 'Advanced (mai ƙwarewa)'
};

const INTERESTS = {
  all: 'Dukkan fannoni',
  coding: 'Coding da Software Development',
  ai: 'Artificial Intelligence',
  computer: 'Computer Skills',
  data: 'Data Analysis',
  web: 'Web Development'
};

function jsonError(message, status = 400) {
  return Response.json({ error: message }, { status });
}

function decodeBase64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}

async function extractDocxText(base64) {
  const bytes = decodeBase64(base64);
  const view = new DataView(bytes.buffer);
  const decoder = new TextDecoder();

  let end = -1;
  const min = Math.max(0, bytes.length - 65557);

  for (let i = bytes.length - 22; i >= min; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }

  if (end < 0) throw new Error('Ba a iya karanta tsarin DOCX ba.');

  const entries = view.getUint16(end + 10, true);
  let directory = view.getUint32(end + 16, true);
  let documentEntry = null;

  for (let i = 0; i < entries; i++) {
    if (view.getUint32(directory, true) !== 0x02014b50) break;

    const method = view.getUint16(directory + 10, true);
    const compressedSize = view.getUint32(directory + 20, true);
    const nameLength = view.getUint16(directory + 28, true);
    const extraLength = view.getUint16(directory + 30, true);
    const commentLength = view.getUint16(directory + 32, true);
    const localOffset = view.getUint32(directory + 42, true);

    const name = decoder.decode(
      bytes.slice(directory + 46, directory + 46 + nameLength)
    );

    if (name === 'word/document.xml') {
      documentEntry = { method, compressedSize, localOffset };
      break;
    }

    directory += 46 + nameLength + extraLength + commentLength;
  }

  if (!documentEntry) {
    throw new Error('Ba a sami babban rubutun DOCX ba.');
  }

  const offset = documentEntry.localOffset;
  const nameLength = view.getUint16(offset + 26, true);
  const extraLength = view.getUint16(offset + 28, true);
  const start = offset + 30 + nameLength + extraLength;

  const compressed = bytes.slice(
    start,
    start + documentEntry.compressedSize
  );

  let xmlBytes;

  if (documentEntry.method === 0) {
    xmlBytes = compressed;
  } else if (documentEntry.method === 8) {
    const stream = new Blob([compressed])
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'));

    xmlBytes = new Uint8Array(
      await new Response(stream).arrayBuffer()
    );
  } else {
    throw new Error('Ba a iya buɗe matsawar DOCX ba.');
  }

  const xml = decoder.decode(xmlBytes);

  const text = xml
    .replace(/<w:tab[^>]*\/>/g, '\t')
    .replace(/<w:br[^>]*\/>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();

  if (!text) throw new Error('Ba a sami rubutu a cikin DOCX ba.');

  return text.slice(0, 30000);
}

async function readAttachment(file) {
  if (!file || typeof file !== 'object') return null;

  const name = String(file.name || '').slice(0, 150);
  const type = String(file.type || '').toLowerCase();
  const data = String(file.data || '');

  if (!name || !data) throw new Error('Fayil ɗin bai cika ba.');

  if (data.length > 10 * 1024 * 1024) {
    throw new Error("Fayil ya yi girma. Ka zaɓi wanda bai wuce 7MB ba.");
  }

  if (name.toLowerCase().endsWith('.docx')) {
    const text = await extractDocxText(data);

    return {
      text: `Rubutun da aka cire daga Word DOCX (${name}):\n${text}`
    };
  }

  let mimeType = type;

  if (name.toLowerCase().endsWith('.pdf')) {
    mimeType = 'application/pdf';
  }

  if (mimeType === 'application/pdf' || mimeType.startsWith('image/')) {
    const allowed = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif'
    ];

    if (!allowed.includes(mimeType)) {
      throw new Error("Ba a goyi bayan wannan nau'in fayil ba.");
    }

    return {
      inlineData: {
        mime_type: mimeType,
        data
      }
    };
  }

  throw new Error('An karɓi hoto, PDF ko Word DOCX kawai.');
}

function wantsImage(message) {
  return /\b(hoto|hoton|zane|zanen|diagram|structure|draw|illustrat|image|picture|visual|infographic)\b/i.test(message);
}

async function generateImage(message, apiKey) {
  const prompt = `Create one high-quality educational illustration based on this request:
"${message}"

Make it visually clear, accurate, neat and suitable for a beginner student.
If it is a technical structure or diagram, show the main components and their relationships clearly.
Use a clean educational infographic style. Avoid unnecessary decorative text.`;

  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-image:generateContent?key=' +
      encodeURIComponent(apiKey),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE']
        }
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error?.message || 'An kasa samar da hoton. Ka sake gwadawa.'
    );
  }

  const parts = data.candidates?.[0]?.content?.parts || [];

  const imagePart = parts.find(
    part => part.inlineData?.data || part.inline_data?.data
  );

  const textPart = parts.find(part => part.text);

  if (!imagePart) {
    throw new Error('AI ba ta dawo da hoton ba. Ka sake gwadawa.');
  }

  const imageData = imagePart.inlineData || imagePart.inline_data;

  return {
    reply: textPart?.text || 'Ga hoton misalin da ka nema:',
    image: {
      mimeType: imageData.mimeType || imageData.mime_type || 'image/png',
      data: imageData.data
    }
  };
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.GEMINI_API_KEY) {
      return jsonError('Ba a saita GEMINI_API_KEY a Cloudflare Pages ba.', 503);
    }

    const body = await request.json();
    const message = String(body.message || '').trim();

    if (!message || message.length > 2000) {
      return jsonError('Rubuta tambaya mai tsawon da bai wuce haruffa 2000 ba.');
    }

    // Idan mai amfani ya nemi zane ko hoto, yi amfani da image model.
    if (wantsImage(message)) {
      const result = await generateImage(message, env.GEMINI_API_KEY);
      return Response.json(result);
    }

    const profile = body.profile || {};
    const name = String(profile.name || '').trim().slice(0, 40);
    const level = LEVELS[profile.level] || LEVELS.beginner;
    const interest = INTERESTS[profile.interest] || INTERESTS.all;

    const personalizedPrompt =
      SYSTEM_PROMPT +
      `\n\nBAYANIN MAI KOYO:\nSuna: ${name || 'Mai amfani'}.\n` +
      `Matsayin ilimi: ${level}.\nFannin sha'awa: ${interest}.\n` +
      `Ka kira mai koyon da sunansa idan ya dace.`;

    const hist = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const contents = [];

    for (const item of hist) {
      if (
        item &&
        ['user', 'assistant'].includes(item.role) &&
        typeof item.content === 'string'
      ) {
        contents.push({
          role: item.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: item.content.slice(0, 2000) }]
        });
      }
    }

    if (!contents.length || contents[contents.length - 1].role !== 'user') {
      contents.push({
        role: 'user',
        parts: [{ text: message }]
      });
    }

    const attachment = await readAttachment(body.attachment);

    if (attachment) {
      const last = contents[contents.length - 1];

      if (attachment.text) {
        last.parts.push({ text: attachment.text });
      } else if (attachment.inlineData) {
        last.parts.push({
          inline_data: attachment.inlineData
        });
      }
    }

    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' +
        encodeURIComponent(env.GEMINI_API_KEY),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: personalizedPrompt }]
          },
          contents,
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 1800
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return jsonError(
        data.error?.message || 'Gemini API ta ƙi amsa. Ka sake gwadawa.',
        502
      );
    }

    const candidate = data.candidates?.[0];

    const reply = candidate?.content?.parts
      ?.map(part => part.text || '')
      .join('')
      .trim();

    if (!reply) {
      return jsonError('Ba a samu amsa daga AI ba.', 502);
    }

    return Response.json({ reply });

  } catch (error) {
    return jsonError(
      error.message || 'An samu kuskuren server. Ka sake gwadawa.',
      500
    );
  }
}
