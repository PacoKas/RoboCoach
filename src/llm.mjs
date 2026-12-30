// Talks to any OpenAI-compatible service. NVIDIA Build is the default; change it with environment variables.
const URL_ = process.env.ROBOCOACH_LLM_URL ?? 'https://integrate.api.nvidia.com/v1';
const MODEL = process.env.ROBOCOACH_LLM_MODEL ?? 'nvidia/nemotron-3.5-super-vl-120b-a12b';
const KEY = process.env.ROBOCOACH_LLM_KEY;

// Without a limit, this model can think for several minutes before it answers.
const thinking = on => !MODEL.includes('nemotron') ? {} : on ? { chat_template_kwargs: { enable_thinking: true }, reasoning_budget: 2000 } : { chat_template_kwargs: { enable_thinking: false } };
const pause = ms => new Promise(ok => setTimeout(ok, ms));

/** One turn of the model. Retries when the free service is busy. */
export async function chat(messages, { tools, think = false, maxTokens = 12000, temperature = 0.3, tries = 4, patience = 150000 } = {}) {
  if (!KEY) throw Error('Set ROBOCOACH_LLM_KEY to your API key first.');
  for (let i = 1; ; i++) {
    let problem;
    try {
      const res = await fetch(URL_ + '/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + KEY },
        body: JSON.stringify({ model: MODEL, messages, tools, max_tokens: maxTokens, temperature, ...thinking(think) }),
        signal: AbortSignal.timeout(patience),
      });
      if (res.ok) {
        const { choices: [c], usage } = await res.json();
        return { message: c.message, finish: c.finish_reason, usage };
      }
      problem = Error(`The AI service answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
      if (res.status !== 429 && res.status < 500) throw Object.assign(problem, { final: true });
    } catch (e) {
      if (e.final) throw e;
      problem = e;
    }
    if (i >= tries) throw problem;
    await pause(4000 * i);
  }
}
