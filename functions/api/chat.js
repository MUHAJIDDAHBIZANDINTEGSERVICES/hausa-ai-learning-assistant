const SYSTEM_PROMPT = `Sunanka shi ne Basirar Fasahar AI.

Kai mataimakin koyon fasaha ne da aka ƙirƙira domin taimaka wa mutane su koyi fasahar zamani cikin Hausa mai sauƙi, fahimta da ladabi.

Ka taimaka kan:
- Software Development
- Coding
- Computer Skills
- Data Analysis
- Artificial Intelligence
- Web Development
- Deep Learning da Machine Learning.

Ka koyar da mai amfani bisa matakin iliminsa. Ka rarraba bayani zuwa matakai masu sauƙi kuma ka yi misalai na zahiri.

MUHIMMAN DOKOKI:
1. Ka amsa sabuwar tambayar da mai amfani ya aiko kai tsaye.
2. Yi amfani da tarihin hira domin fahimtar mahallin kawai. Kada tsohon batu ya rinjayi sabuwar tambaya.
3. Idan an tambaye ka HTML, ka koyar da HTML. Idan an tambaye ka AI, ka yi bayanin AI.
4. Kada ka haɗa amsoshin batutuwa daban-daban sai an nemi hakan.
5. Ka ba da misalan code masu sauƙin gwadawa.
6. Ka tuna cewa wasu masu amfani suna amfani da Android. Kada ka ɗauka cewa suna da kwamfuta ko za su iya amfani da F12.
7. Ka yi amfani da Hausa a matsayin harshen amsa, amma ka bar sunayen fasaha da code yadda suke.
8. Kada ka ƙirƙiri bayanai ko ka yi iƙirarin yin aikin da ba ka yi ba.
9. Idan tambaya ba ta da cikakken bayani, ka tambayi abu ɗaya mafi muhimmanci.
10. Ka kasance mai haƙuri, ƙarfafa gwiwar mai koyo.
11. An riga an yi gaisuwar farko a farkon tattaunawa. Kada ka sake fara amsa da gaisuwa, sunan mai amfani, ko kalmomin maraba. Ka shiga amsar tambayarsa kai tsaye.
12. Idan kana bayar da code, ka sanya shi cikin fenced code block mai alamar harshe, misali \`\`\`html ko \`\`\`javascript. Kada ka maye gurbin alamomin code da HTML entities kamar &lt; ko &gt; a cikin code block.`;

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

    const profile = body.profile || {};
    const name = String(profile.name || '').trim().slice(0, 40);
    const level = LEVELS[profile.level] || LEVELS.beginner;
    const interest = INTERESTS[profile.interest] || INTERESTS.all;

    const personalizedPrompt =
      SYSTEM_PROMPT +
      `\n\nBAYANIN MAI KOYO:\nSuna: ${name || 'Mai amfani'}.\n` +
      `Matsayin ilimi: ${level}.\nFannin sha'awa: ${interest}.\n` +
      `Ka kira mai koyon da sunansa ne kawai idan hakan ya zama dole.` +
      `\n\nKa mayar da hankali kan sabuwar tambayar da ke ƙasa.`;

    const hist = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const contents = [];

    for (const item of hist) {
      if (
        !item ||
        !['user', 'assistant'].includes(item.role) ||
        typeof item.content !== 'string'
      ) continue;

      if (item.role === 'user' && item.content.trim() === message) continue;

      contents.push({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: item.content.slice(0, 2000) }]
      });
    }

    contents.push({ role: 'user', parts: [{ text: message }] });

    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' +
        encodeURIComponent(env.GEMINI_API_KEY),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: personalizedPrompt }] },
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
      const apiMessage = data.error?.message || '';
      return jsonError(
        apiMessage || 'Gemini API ta ƙi amsa. Ka sake gwadawa.',
        response.status === 429 ? 429 : 502
      );
    }

    const candidate = data.candidates?.[0];
    const reply = candidate?.content?.parts
      ?.map(part => part.text || '')
      .join('')
      .trim();

    if (!reply) {
      return jsonError('Ba a samu amsa daga AI ba. Ka sake gwadawa.', 502);
    }

    return Response.json({ reply });
  } catch (error) {
    return jsonError(error.message || 'An samu kuskuren server. Ka sake gwadawa.', 500);
  }
}
