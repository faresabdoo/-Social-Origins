import { LESSONS, strip } from './index.js';

// بنك الأسئلة يُبنى بقواعد ثابتة (ليس ذكاءً اصطناعياً توليدياً) من بطاقات المحاضرة وتعريفاتها وجداولها.
// كل سؤال مرتبط بدرس وصفحة، والمشتتات هي إجابات حقيقية من نفس الدرس أو الفصل.
function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function hash(str) { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }
const pageOf = s => { const m = String(s).match(/ص\s*(\d+)/); return m ? +m[1] : null; };
function distractors(pool, correct, seed, k = 3) {
  const r = rng(seed);
  const c = pool.filter(x => x !== correct && strip(x) !== strip(correct));
  const out = [];
  while (out.length < k && c.length) out.push(c.splice(Math.floor(r() * c.length), 1)[0]);
  return out;
}

export function buildBank() {
  const bank = [];
  const byCh = {};
  LESSONS.forEach(l => { (byCh[l.ch] = byCh[l.ch] || []).push(...(l.cards || []).map(c => ({ l: l.id, q: c[0], a: c[1] }))); });
  LESSONS.forEach(l => {
    const cards = l.cards || [];
    const lessonBacks = cards.map(c => c[1]);
    const chBacks = byCh[l.ch].map(c => c.a);
    cards.forEach((c, i) => {
      const seed = hash(l.id + i);
      const pool = [...lessonBacks, ...chBacks];
      const wrong = distractors(pool, c[1], seed, 3);
      if (wrong.length < 3) return;
      const opts = [c[1], ...wrong].map(strip);
      const page = pageOf(c[1]) || l.pages[0];
      bank.push({ id: `${l.id}-mc${i}`, kc: l.id, lesson: l.id, ty: 'mc', lv: 2, bl: 'فهم', page, stem: c[0], o: opts, a: 0, exp: strip(c[1]), spec: 'اختيار من متعدد من بطاقة الدرس' });
      // صح/خطأ: عبارة صحيحة أو عبارة تنسب جواب بطاقة أخرى إلى السؤال
      const isTrue = (seed % 2) === 0;
      const wrongOne = wrong[0];
      bank.push({ id: `${l.id}-tf${i}`, kc: l.id, lesson: l.id, ty: 'tf', lv: 1, bl: 'تذكر', page, stem: `صح أم خطأ: «${c[0].replace(/[؟?]\s*$/, '')}» جوابه: ${strip(isTrue ? c[1] : wrongOne)}`, o: ['صح', 'خطأ'], a: isTrue ? 0 : 1, exp: isTrue ? 'العبارة صحيحة وفق نص المحاضرة: ' + strip(c[1]) : 'الجواب الصحيح: ' + strip(c[1]), spec: 'صح وخطأ من بطاقة الدرس' });
    });
    (l.defs || []).forEach((d, i) => {
      const parts = d.x.replace(/\.$/, '').split(/[،,]/).map(s => s.trim()).filter(s => s.length > 3).slice(0, 5);
      bank.push({ id: `${l.id}-df${i}`, kc: l.id, lesson: l.id, ty: 'df', lv: 3, bl: 'تذكر', page: d.p, stem: `عرّف: ${d.t}`, model: d.x, keys: parts.length ? parts : [d.x], exp: d.x, open: true, spec: 'تعريف (تصحيح ذاتي)' });
    });
    if (l.compare) {
      const cp = l.compare;
      bank.push({ id: `${l.id}-cp`, kc: l.id, lesson: l.id, ty: 'cp', lv: 3, bl: 'تحليل', page: cp.p, stem: `قارن: ${cp.title}`, model: cp.rows.map(r => r.join(' | ')).join('\n'), keys: cp.rows.map(r => r.join(': ')), exp: cp.rows.map(r => r.join(' | ')).join('. '), open: true, head: cp.head, spec: 'مقارنة (تصحيح ذاتي)' });
    }
  });
  return bank;
}
export const BANK = buildBank();
export const isObjective = q => !q.open;
