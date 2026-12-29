// Asks the model for JSON and checks it. Asks again, saying what was wrong, if the answer does not pass.
import { chat } from './llm.mjs';

export function parse(text) {
  const t = String(text ?? '').replace(/<think>[\s\S]*?<\/think>/g, '');
  const a = t.search(/[[{]/), b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
  if (a < 0 || b < a) throw Error('there is no JSON in the answer');
  return JSON.parse(t.slice(a, b + 1));
}

/** @param {(data: any) => any} check returns the clean data or throws an Error that explains the problem */
export async function askJson(system, user, check, { tries = 3, ...options } = {}) {
  const messages = [{ role: 'system', content: system + '\nAnswer only with JSON, with no other text.' }, { role: 'user', content: user }];
  for (let i = 1; ; i++) {
    const { message } = await chat(messages, options);
    try { return check(parse(message.content)); } catch (e) {
      if (i >= tries) throw Error('The AI did not give a usable answer: ' + e.message);
      messages.push({ role: 'assistant', content: message.content ?? '' }, { role: 'user', content: `That does not work: ${e.message}. Send the corrected JSON.` });
    }
  }
}
