// Reads the link of PistaLibre's "Copy link" button, or a program pasted as text.
const text = s => new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(s, 'base64url'));

/** @returns {{ mat: string, code: string, team: string, name?: string }} */
export function readProgram(input) {
  const s = String(input ?? '').trim();
  const bad = m => Object.assign(Error(m), { status: 400, key: 'bad_link' });
  if (!s) throw bad('The program is empty.');
  if (s.length > 200000) throw bad('The program is too long.');
  if (!/^https?:\/\/\S+$/.test(s)) return { mat: 'elementary', code: s, team: '' };
  let url;
  try { url = new URL(s); } catch { throw bad('That link is not complete.'); }
  const m = /^#p=([\w-]+)(?:&e=([\w-]+))?$/.exec(url.hash), mat = url.searchParams.get('pista') ?? 'elementary';
  if (!m || !['elementary', 'junior', 'senior'].includes(mat)) throw bad('That link has no program. In PistaLibre, open More and press Copy link.');
  try { return { mat, code: text(m[1]), team: m[2] ? text(m[2]) : '' }; } catch { throw bad('That link is not complete.'); }
}
