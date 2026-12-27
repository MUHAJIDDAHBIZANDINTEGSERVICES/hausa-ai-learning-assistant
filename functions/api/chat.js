
const SYSTEM_PROMPT = `Kai ne Hausa AI Learning Assistant. Ka amsa da Hausa mai sauƙi da ladabi. Ka taimaka musamman kan software development, coding, computer skills, data, da artificial intelligence. Ka rarraba bayani zuwa matakai kuma ka yi misalai masu sauƙi. Kada ka ƙirƙiri bayanai ko ka yi iƙirarin tabbatar da abin da ba ka tabbatar ba.`;

export async function onRequestPost({request,env}) {
  try {
    if (!env.GEMINI_API_KEY) {
      return Response.json({error:'Ba a saita GEMINI_API_KEY a Cloudflare Pages ba.'},{status:503});
    }

    const body = await request.json();
    const message = String(body.message || '').trim();

    if (!message || message.length > 2000) {
      return Response.json({error:'Rubuta tambaya mai tsawon da bai wuce haruffa 2000 ba.'},{status:400});
    }

    const hist = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const contents = [];

    for (const x of hist) {
      if (x && ['user','assistant'].includes(x.role) && typeof x.content === 'string') {
        contents.push({
          role: x.role === 'assistant' ? 'model' : 'user',
          parts: [{text:x.content.slice(0,2000)}]
        });
      }
    }

    if (!contents.length || contents[contents.length-1].role !== 'user') {
      contents.push({role:'user',parts:[{text:message}]});
    }

    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + encodeURIComponent(env.GEMINI_API_KEY),
      {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          systemInstruction:{parts:[{text:SYSTEM_PROMPT}]},
          contents,
          generationConfig:{temperature:0.6,maxOutputTokens:900}
        })
      }
    );

    const data = await res.json();

    if (!res.ok) {
      return Response.json({error:data.error?.message || 'Gemini API ta ƙi amsa.'},{status:502});
    }

    const reply = data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('').trim();

    if (!reply) {
      return Response.json({error:'Ba a samu amsa daga AI ba.'},{status:502});
    }

    return Response.json({reply});

  } catch(e) {
    return Response.json({error:'An samu kuskuren server. Ka sake gwadawa.'},{status:500});
  }
}
