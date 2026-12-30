const T = {
  en: {
    other: 'Español', nav_team: 'My team', nav_coach: 'Coach',
    team_title: 'Your robot missed? Find out why, by yourself.', team_intro: 'Bring your PistaLibre program. RoboCoach runs it, sees where it went wrong and gives you hints. You find the answer.',
    program: 'Your program', program_note: 'In PistaLibre, press More, then Copy link, and paste it here. You can also paste the Python code.', check: 'Check my run', checking: 'Running your program…', mat_alt: 'The Elementary mat, with its missions',
    of: (a, b) => `${a} of ${b} points`, ok: 'No mission you tried was missed.', some: n => (n === 1 ? 'One piece did not end where it should.' : `${n} pieces did not end where they should.`), stopped: 'The program stopped because Python did not understand something.', line: n => `line ${n}`, invalid: { not_allowed: 'I could not run it: it uses something a real robot does not have.', endless_loop: 'The program got stuck repeating something.', too_slow: 'The run took too long and I stopped it.', score_mismatch: 'I could not check this run. Try again.' },
    hints: 'Hints', hint1: 'Give me a hint', hint2: 'I need another hint', hint3: 'One last hint', no_more: 'Now try it in PistaLibre and come back', hint_n: n => `Hint ${n} of 3`, thinking: 'Thinking…', ask: 'Ask RoboCoach', send: 'Send',
    promise: 'How RoboCoach helps', promise1: 'It never writes your program. In WRO, it has to be yours.', promise2: 'It gives you three hints per run: where to look, what to think about and what to try.', promise3: 'It does not ask for your name. Your question goes to an AI service, so do not write personal things.',
    login_title: 'For the coach', login_text: 'This part has solutions, so it needs a PIN. It appears when RoboCoach starts on your computer.', enter: 'Enter', logout: 'Leave',
    tab_solve: 'Solve a problem', tab_book: 'Rulebook', tab_plan: 'Training plan',
    solve_title: 'What is your team stuck on?', solve_intro: 'RoboCoach looks for a solution, tests it in the simulator from four different starts and prepares a class, so your team can find it.', problem: 'Tell me the problem', ideas: ['The microphone falls when the robot turns', 'They cannot pick up the bottom cable', 'The notes change place and we take the wrong one', 'How do you get all the points?'], attach: 'Add the team’s program (optional)', solve_go: 'Solve it',
    log_read: 'Understanding the problem', log_goal: g => `Goal: ${g}`, log_no: 'I cannot solve this one', log_team: 'I ran the team’s program from three starts', log_try: (p, n) => `${p}, try ${n}`, log_check: 'Testing the final program from 10 new starts', log_pass: (a, b) => (a === b ? `It worked from all ${b} starts` : a ? `It worked from ${a} of ${b} starts, so it is not reliable yet` : 'It did not work'), log_work: 'Writing and testing the next program', log_class: 'Preparing the class',
    solved: (p, t) => `Solved. The robot does it in ${t} seconds.`, partly: l => `I could not make this reliable: ${l}. This is my best try.`,
    fresh: (a, b, p, m) => `${p} of ${m} points. I also tried it from ${b} starts I had not used: it worked in ${a}.`,
    play: 'Play', pause: 'Pause', time: 'Time', route: 'The route of the robot on the mat',
    cause: 'Why it fails', idea: 'What they should discover', questions: 'Ask your team', exercise: 'Exercise', success: 'How you know they understood',
    see_code: 'See the code', code_note: 'It is for you, to check a detail. In WRO, only the team may write its program.', open_pl: 'Open it in PistaLibre',
    book_title: 'Read a rulebook', book_intro: 'Upload the WRO PDF. Each item shows its page and the exact words it comes from, so you can check it.', pdf: 'Rulebook in PDF', read: 'Read it', reading: 'Reading… it takes about a minute.', points: 'Points', when: 'When', page: 'Page', p: n => `p. ${n}`, max: n => `up to ${n} points`, sum_ok: n => `The missions add up to ${n} points, the same maximum the rulebook gives.`, sum_bad: (a, b) => `Check it: the missions I found add up to ${a} points, but the rulebook says ${b}.`, sum_none: 'This rulebook does not list the points of one challenge, so I only looked for general rules.', dropped: n => `${n} items were left out because their words were not in the PDF.`, rules: 'Rules to remember',
    plan_title: 'Plan your training', age: 'Team’s age', weeks: 'Weeks left', sessions: 'Classes per week', minutes: 'Minutes per class', level: 'Experience', level_new: 'Never programmed a robot', level_some: 'Can drive and turn', level_expert: 'Has competed', plan_go: 'Make the plan', planning: 'Planning…', week: n => `Week ${n}`, done_when: 'Ready when', ask_them: 'Ask them', plan_sum: (h, c) => `${h} hours of class · ${c[0].toUpperCase() + c.slice(1)}`,
    footer: 'Independent project, not affiliated with or endorsed by World Robot Olympiad, LEGO or Pybricks. The hints are written by an AI and can be wrong.', err: {},
  },
  es: {
    other: 'English', nav_team: 'Mi equipo', nav_coach: 'Maestro',
    team_title: '¿Tu robot falló? Descubre tú por qué.', team_intro: 'Trae tu programa de PistaLibre. RoboCoach lo corre, ve dónde falló y te da pistas. Tú encuentras la respuesta.',
    program: 'Tu programa', program_note: 'En PistaLibre, abre Más, elige Copiar enlace y pégalo aquí. También puedes pegar el código de Python.', check: 'Revisar mi corrida', checking: 'Corriendo tu programa…', mat_alt: 'La pista Elementary con sus misiones',
    of: (a, b) => `${a} de ${b} puntos`, ok: 'No fallaste ninguna misión de las que intentaste.', some: n => (n === 1 ? 'Una pieza no quedó en su lugar.' : `${n} piezas no quedaron en su lugar.`), stopped: 'El programa se detuvo porque Python no entendió algo.', line: n => `línea ${n}`, invalid: { not_allowed: 'No lo pude correr: usa algo que un robot de verdad no tiene.', endless_loop: 'El programa se quedó repitiendo algo.', too_slow: 'La corrida tardó demasiado y la detuve.', score_mismatch: 'No pude revisar esta corrida. Inténtalo otra vez.' },
    hints: 'Pistas', hint1: 'Dame una pista', hint2: 'Necesito otra pista', hint3: 'Una última pista', no_more: 'Ahora pruébalo en PistaLibre y regresa', hint_n: n => `Pista ${n} de 3`, thinking: 'Pensando…', ask: 'Pregúntale a RoboCoach', send: 'Enviar',
    promise: 'Cómo te ayuda RoboCoach', promise1: 'Nunca escribe tu programa. En WRO tiene que ser tuyo.', promise2: 'Te da tres pistas por corrida: dónde mirar, en qué pensar y qué probar.', promise3: 'No te pide tu nombre. Tu pregunta se envía a un servicio de IA, así que no escribas cosas personales.',
    login_title: 'Para el maestro', login_text: 'Esta parte tiene soluciones, por eso pide un PIN. Aparece cuando inicias RoboCoach en tu computadora.', enter: 'Entrar', logout: 'Salir',
    tab_solve: 'Resolver un problema', tab_book: 'Reglamento', tab_plan: 'Plan de entrenamiento',
    solve_title: '¿En qué se atoró tu equipo?', solve_intro: 'RoboCoach busca una solución, la prueba en el simulador desde cuatro salidas distintas y prepara una clase para que tu equipo la descubra.', problem: 'Cuéntame el problema', ideas: ['El micrófono se cae cuando el robot gira', 'No logran tomar el cable de abajo', 'Las notas cambian de lugar y agarran la que no es', '¿Cómo se logran todos los puntos?'], attach: 'Agregar el programa del equipo (opcional)', solve_go: 'Resolver',
    log_read: 'Entendiendo el problema', log_goal: g => `Meta: ${g}`, log_no: 'Este no lo puedo resolver', log_team: 'Corrí el programa del equipo desde tres salidas', log_try: (p, n) => `${p}, intento ${n}`, log_check: 'Probando el programa final desde 10 salidas nuevas', log_pass: (a, b) => (a === b ? `Funcionó desde las ${b} salidas` : a ? `Funcionó desde ${a} de ${b} salidas, así que todavía no es confiable` : 'No funcionó'), log_work: 'Escribiendo y probando el siguiente programa', log_class: 'Preparando la clase',
    solved: (p, t) => `Resuelto. El robot lo hace en ${t} segundos.`, partly: l => `No logré que esto fuera confiable: ${l}. Este es mi mejor intento.`,
    fresh: (a, b, p, m) => `${p} de ${m} puntos. También lo probé desde ${b} salidas que no había usado: funcionó en ${a}.`,
    play: 'Ver', pause: 'Pausa', time: 'Tiempo', route: 'La ruta del robot en la pista',
    cause: 'Por qué falla', idea: 'Qué deben descubrir', questions: 'Pregúntale a tu equipo', exercise: 'Ejercicio', success: 'Cómo sabes que entendieron',
    see_code: 'Ver el código', code_note: 'Es para ti, por si quieres revisar un detalle. En WRO, solo el equipo puede escribir su programa.', open_pl: 'Abrirlo en PistaLibre',
    book_title: 'Leer un reglamento', book_intro: 'Sube el PDF de WRO. Cada dato trae su página y las palabras exactas de donde salió, para que lo compruebes.', pdf: 'Reglamento en PDF', read: 'Leerlo', reading: 'Leyendo… tarda alrededor de un minuto.', points: 'Puntos', when: 'Cuándo', page: 'Página', p: n => `p. ${n}`, max: n => `hasta ${n} puntos`, sum_ok: n => `Las misiones suman ${n} puntos, el mismo máximo que da el reglamento.`, sum_bad: (a, b) => `Revísalo: las misiones que encontré suman ${a} puntos, pero el reglamento dice ${b}.`, sum_none: 'Este reglamento no trae los puntos de un reto, así que solo busqué reglas generales.', dropped: n => `Dejé fuera ${n} datos porque sus palabras no estaban en el PDF.`, rules: 'Reglas que hay que recordar',
    plan_title: 'Planea tu entrenamiento', age: 'Edad del equipo', weeks: 'Semanas que faltan', sessions: 'Clases por semana', minutes: 'Minutos por clase', level: 'Experiencia', level_new: 'Nunca ha programado un robot', level_some: 'Ya sabe avanzar y girar', level_expert: 'Ya ha competido', plan_go: 'Hacer el plan', planning: 'Planeando…', week: n => `Semana ${n}`, done_when: 'Listo cuando', ask_them: 'Pregúntales', plan_sum: (h, c) => `${h} horas de clase · ${c[0].toUpperCase() + c.slice(1)}`,
    footer: 'Proyecto independiente, sin relación con World Robot Olympiad, LEGO ni Pybricks. Las pistas las escribe una IA y se puede equivocar.',
    err: { bad_link: 'Ese enlace no trae un programa. En PistaLibre, abre Más y elige Copiar enlace.', big_file: 'Ese archivo es muy grande.', wait: 'Demasiados intentos. Espera un minuto.', bad_pin: 'Ese PIN no es correcto.', run_first: 'Primero revisa tu corrida.', no_question: 'Escribe una pregunta.', not_pdf: 'Ese archivo no es un PDF.', coach_only: 'Tu sesión terminó. Vuelve a escribir el PIN.', no_problem: 'Cuéntame el problema en una o dos frases.', long_problem: 'Es muy largo. Cuéntame solo el problema principal.', only_elementary: 'Por ahora solo resuelvo problemas de la pista Elementary.', busy: 'Ya estoy trabajando en otro problema.', ai_down: 'La IA no responde. Inténtalo otra vez en un momento.', broken: 'Algo falló. Inténtalo otra vez.' },
  },
};
const PISTALIBRE = 'https://pacokas.github.io/PistaLibre/';
const COLORS = { red: '#e5383b', green: '#2a9d4b', blue: '#2766e8', yellow: '#ffcc29', white: '#fff', black: '#1b1b1f' };
const $ = s => document.querySelector(s), page = crypto.randomUUID?.() ?? String(Math.random());
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null && k !== '')); return e; };
const svg = (tag, attrs = {}) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
let lang = localStorage.getItem('lang') ?? (navigator.language.startsWith('es') ? 'es' : 'en'), t = T[lang];
let checked = null, given = 0;

async function api(path, body, raw) {
  let r;
  try { r = await fetch('/api/' + path, body === undefined ? {} : { method: 'POST', body: raw ? body : JSON.stringify({ lang, ...body }) }); } catch { throw Error(t.err.broken ?? 'RoboCoach is not running.'); }
  const type = r.headers.get('content-type') ?? '';
  if (!r.ok) { const e = await r.json().catch(() => ({})); if (r.status === 401 && e.key === 'coach_only') show('coach', false); throw Error(t.err[e.key] ?? e.error ?? 'Error'); }
  return type.includes('ndjson') ? r.body : r.json();
}
/** Runs a form's work with its button busy and its error in place. */
async function busy(form, label, work) {
  const b = form.querySelector('button.main, button'), err = form.querySelector('.error') ?? form.parentElement.querySelector('.error'), old = b.textContent;
  err.textContent = ''; b.disabled = true; if (label) b.textContent = label;
  try { await work(); } catch (e) { err.textContent = e.message; } finally { b.disabled = false; if (label) b.textContent = old; }
}

function texts() {
  t = T[lang]; document.documentElement.lang = lang;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t[e.dataset.t];
  for (const e of document.querySelectorAll('[data-alt]')) e.alt = t[e.dataset.alt];
  $('#lang').textContent = t.other; $('#time').ariaLabel = t.time; $('#mat').setAttribute('aria-label', t.route);
  $('#ideas').replaceChildren(...t.ideas.map(s => el('button', { type: 'button', textContent: s, onclick: () => { $('#problem').value = s; } })));
  hintButton();
}
function show(where, coach) {
  $('#team').hidden = where !== 'team'; $('#coach').hidden = where !== 'coach';
  $('#go-team').toggleAttribute('aria-current', where === 'team'); $('#go-coach').toggleAttribute('aria-current', where === 'coach');
  if (where === 'coach') { $('#login').hidden = coach; $('#office').hidden = !coach; }
}

// ---- team ----
function hintButton() { const b = $('#hint'); b.textContent = given >= 3 ? t.no_more : t['hint' + (given + 1)]; b.disabled = given >= 3; }
function drawResult() {
  const s = checked; $('#result').hidden = !s; if (!s) return;
  $('#score').textContent = s.valid ? t.of(s.total, s.max) : '—';
  $('#summary').textContent = !s.valid ? t.invalid[s.reason] : s.error ? t.stopped : s.lost.length ? t.some(s.lost.length) : t.ok;
  $('#missions').replaceChildren(...(s.missions ?? []).map(m => {
    const bar = el('i'); bar.style.width = m.points / m.max * 100 + '%';
    return el('li', {}, el('span', { textContent: m.name }), el('b', { textContent: `${m.points}/${m.max}` }), el('span', { className: 'bar' }, bar));
  }));
  $('#lost').replaceChildren(...(s.lost ?? []).map(l => el('li', {}, el('b', { textContent: l.name }), l.line ? ` · ${t.line(l.line)}` : '')));
}
$('#check').onsubmit = e => { e.preventDefault(); busy(e.target, t.checking, async () => {
  checked = await api('check', { program: $('#program').value, page });
  given = 0; $('#hints').replaceChildren(); $('#talk').replaceChildren(); hintButton(); drawResult(); $('#result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}); };
$('#hint').onclick = async e => {
  const b = e.target, err = $('#coachbox .error'); b.disabled = true; b.textContent = t.thinking; err.textContent = '';
  try { const h = await api('hint', { page }); given++; $('#hints').append(el('li', {}, el('b', { textContent: t.hint_n(given) }), h.text)); } catch (x) { err.textContent = x.message; }
  hintButton();
};
$('#ask').onsubmit = e => { e.preventDefault(); const q = $('#question').value.trim(); if (!q) return; busy(e.target, null, async () => {
  const wait = el('p', { textContent: t.thinking }); $('#talk').append(el('p', { className: 'me', textContent: q }), wait); $('#question').value = '';
  try { wait.textContent = (await api('ask', { question: q, page })).text; } catch (x) { wait.remove(); throw x; }
}); };

// ---- coach ----
$('#login').onsubmit = e => { e.preventDefault(); busy(e.target, null, async () => { await api('login', { pin: $('#pin').value }); $('#pin').value = ''; show('coach', true); }); };
$('#logout').onclick = async () => { await api('logout', {}); show('team'); };
const tab = k => { for (const b of document.querySelectorAll('[data-tab]')) { b.ariaSelected = b.dataset.tab === k; $('#' + b.dataset.tab).hidden = b.dataset.tab !== k; } };
for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => tab(b.dataset.tab);

const say = (kind, title, ...more) => { $('#log .wait')?.remove(); $('#log').append(el('li', { className: kind }, el('div', {}, el('b', { textContent: title }), ...more.filter(Boolean).map(s => el('p', { textContent: s }))))); };
$('#problem-form').onsubmit = e => { e.preventDefault(); busy(e.target, null, async () => {
  stop(); $('#answer').hidden = true; $('#log').replaceChildren(); say('wait', t.log_read);
  try {
    const stream = (await api('help', { problem: $('#problem').value, program: $('#team-program').value.trim() || undefined })).pipeThrough(new TextDecoderStream()).getReader();
    let rest = '';
    for (;;) {
      const { value, done } = await stream.read(); if (done) break;
      const lines = (rest + value).split('\n'); rest = lines.pop();
      for (const l of lines) await progress(JSON.parse(l));
    }
  } finally { $('#log .wait')?.remove(); }
}); };
async function progress(m) {
  if (m.error) throw Error(t.err[m.key] ?? m.error);
  if (m.understood) { const u = m.understood; if (!u.pieces.length) return say('bad', t.log_no, u.why_not); say('', t.log_goal(u.goal)); say('wait', t.log_work); }
  if (m.team) { say('', t.log_team, ...m.team.flatMap(s => (s.valid ? s.lost.map(l => `${l.name}: ${l.what}`) : [t.invalid[s.reason]])).filter((s, i, a) => a.indexOf(s) === i)); say('wait', t.log_work); }
  if (m.step) { const s = m.step, all = s.passed === s.of; say(all ? 'ok' : 'bad', t.log_try(await names(s.pieces), s.run), t.log_pass(s.passed, s.of), ...(all ? [] : [s.reason, ...s.failed].filter(Boolean))); say('wait', t.log_work); }
  if (m.checking) say('wait', t.log_check);
  if (m.preparing) say('wait', t.log_class);
  if (m.done) await answer(m.done);
}

const names = async ids => { const { pieces } = await api('mat'); return ids.map(id => pieces.find(p => p.id === id)?.name[lang] ?? id).join(', '); };

let film = null, playing = 0;
async function answer(d) {
  $('#answer').hidden = false;
  const { pieces, size } = await api('mat'), left = await names(d.left);
  $('#verdict').textContent = d.solved ? t.solved(null, Math.round(d.time_s)) : t.partly(left);
  $('#fresh').textContent = d.fresh ? t.fresh(d.fresh.ok, d.fresh.of, d.total, d.max) : '';
  const L = d.lesson, list = (title, items) => el('section', {}, el('h3', { textContent: title }), el('ol', {}, ...items.map(s => el('li', { textContent: s })))), text = (title, s) => el('section', {}, el('h3', { textContent: title }), el('p', { textContent: s }));
  $('#lesson').replaceChildren(text(t.cause, L.cause), text(t.idea, L.idea), list(t.questions, L.questions), list(t.exercise, L.exercise), text(t.success, L.success));
  $('#code').open = false; $('#code pre').textContent = d.code ?? '';
  const pack = s => btoa(Array.from(new TextEncoder().encode(s), c => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  $('#open-pl').href = PISTALIBRE + '#p=' + pack(d.code ?? '') + '&e=' + pack(d.library ?? '');
  $('#code').hidden = !d.code;
  if (d.track) setFilm(d.track, pieces, size);
}
function setFilm(track, pieces, [W, H]) {
  const m = $('#mat'), flip = y => H - y;
  m.replaceChildren(svg('image', { href: 'mat.jpg', width: W, height: H }), svg('rect', { width: W, height: H, fill: '#fff', opacity: .25 }),
    svg('polyline', { points: track.robot.map(r => r[1] + ',' + flip(r[2])).join(' '), fill: 'none', stroke: '#d6197f', 'stroke-width': 9, 'stroke-linejoin': 'round' }));
  // the starting place of each piece is covered, because the picture of the mat already shows some of them
  const boxes = pieces.map(p => { const g = svg('g'); g.append(svg('rect', { x: -p.width / 2, y: -p.height / 2, width: p.width, height: p.height, rx: 8, fill: COLORS[p.color] ?? '#ff8a1f', stroke: '#14213d', 'stroke-width': 6 })); m.append(g); return g; });
  const robot = svg('g'); robot.append(svg('rect', { x: -75, y: -62, width: 160, height: 124, rx: 26, fill: '#1746c7', stroke: '#fff', 'stroke-width': 9 }), svg('path', { d: 'M30 -28 L66 0 L30 28', fill: 'none', stroke: '#fff', 'stroke-width': 13, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })); m.append(robot);
  const end = track.robot.at(-1)[0]; $('#time').max = end;
  film = { end, draw(s) {
    const r = track.robot.findLast(r => r[0] <= s) ?? track.robot[0], where = pieces.map(p => [p.x, p.y, p.a]);
    for (const [at, i, x, y, a] of track.moved) { if (at > s) break; where[i] = [x, y, a]; }
    where.forEach(([x, y, a], i) => boxes[i].setAttribute('transform', `translate(${x} ${flip(y)}) rotate(${-a})`));
    robot.setAttribute('transform', `translate(${r[1]} ${flip(r[2])}) rotate(${-r[3]})`);
    $('#time').value = s; $('#clock').textContent = s.toFixed(1) + ' s';
  } };
  stop(); film.draw(end);
}
function stop() { cancelAnimationFrame(playing); playing = 0; $('#play').textContent = t.play; }
$('#play').onclick = () => {
  if (playing) return stop();
  $('#play').textContent = t.pause; let s = +$('#time').value >= film.end - .05 ? 0 : +$('#time').value, before = performance.now();
  const tick = now => { s += (now - before) / 1000 * 3; before = now; film.draw(Math.min(s, film.end)); if (s < film.end) playing = requestAnimationFrame(tick); else stop(); };
  playing = requestAnimationFrame(tick);
};
$('#time').oninput = e => { stop(); film.draw(+e.target.value); };

$('#book-form').onsubmit = e => { e.preventDefault(); busy(e.target, t.reading, async () => {
  $('#rules').replaceChildren();
  const r = await api('rules?lang=' + lang, $('#pdf').files[0], true), cell = q => [el('td', { className: 'page', textContent: t.p(q.page) }), el('td', { className: 'quote', textContent: `“${q.quote}”` })];
  $('#rules').append(el('p', {}, el('b', { textContent: !r.missions.length ? t.sum_none : r.matches ? t.sum_ok(r.sum) : t.sum_bad(r.sum, r.official_max ?? '?') }), r.dropped ? ' ' + t.dropped(r.dropped) : ''),
    ...r.missions.map(m => el('section', {}, el('h3', { textContent: `${m.name}, ${t.max(m.max)}` }), el('p', { textContent: m.goal }), el('div', { className: 'scroll' }, el('table', {}, ...m.scoring.map(s => el('tr', {}, el('td', {}, el('b', { textContent: s.points })), el('td', { textContent: s.when }), ...cell(s))))))),
    el('h2', { textContent: t.rules }), el('div', { className: 'scroll' }, el('table', {}, ...r.rules.map(q => el('tr', {}, el('td', { textContent: q.rule }), ...cell(q))))));
}); };

$('#plan-form').onsubmit = e => { e.preventDefault(); busy(e.target, t.planning, async () => {
  const v = k => $('#' + k).value, p = await api('plan', { age: v('age'), weeks: v('weeks'), sessions: v('sessions'), minutes: v('minutes'), level: v('level') });
  $('#weeks-out').replaceChildren(el('p', {}, el('b', { textContent: t.plan_sum(p.hours, p.category) })), ...p.weeks.map(w => el('section', { className: 'week' }, el('h3', { textContent: t.week(w.week) }), el('div', {}, el('b', { textContent: w.focus }), el('ul', {}, ...w.activities.map(a => el('li', { textContent: a })))), el('div', {}, el('p', {}, el('b', { textContent: t.done_when + ': ' }), w.done_when), w.ask ? el('p', {}, el('b', { textContent: t.ask_them + ': ' }), w.ask) : ''))));
}); };

$('#lang').onclick = () => { lang = lang === 'en' ? 'es' : 'en'; localStorage.setItem('lang', lang); texts(); drawResult(); stop(); };
$('#go-team').onclick = () => show('team');
$('#go-coach').onclick = async () => show('coach', (await api('me')).coach);
texts(); tab('solve'); show('team'); stop();
