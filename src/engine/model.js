import { state, mutate } from './store.js';
import { KCS, kcById, LESSONS } from '../data/index.js';
import { BANK, isObjective } from '../data/questions.js';

export const DAY = 86400000;
const daysBetween = (a, b) => (b - a) / DAY;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const Q = id => BANK.find(q => q.id === id);

export const LEVELS = [
  { id: 'none', ar: 'لم يبدأ التعلم' }, { id: 'found', ar: 'يحتاج إلى تأسيس' },
  { id: 'remedial', ar: 'فهم أولي، يحتاج تدريباً علاجياً' }, { id: 'mastered', ar: 'إتقان مرتفع' },
  { id: 'verified', ar: 'إتقان متحقق (بعد اختبار تحقق)' }
];
export const ERR_TYPES = {
  definition: { ar: 'خطأ في التعريف', act: 'بطاقات استدعاء نشط للتعريف', route: '#/cards' },
  confusion: { ar: 'خلط بين مفهومين', act: 'مقارنة بصرية بين المفهومين', route: '#/chapters' },
  properties: { ar: 'عدم معرفة الخصائص', act: 'مراجعة ملخص الدرس', route: '#/chapters' },
  comparison: { ar: 'خطأ في المقارنة', act: 'جدول مقارنة الدرس', route: '#/chapters' },
  misread: { ar: 'سوء فهم السؤال', act: 'إعادة قراءة السؤال ببطء', route: '#/practice' },
  recall: { ar: 'ضعف استدعاء المعلومة', act: 'مراجعة متباعدة للمفهوم', route: '#/review' }
};

export function daysToExam() {
  const d = state().settings.examDate; if (!d) return null;
  return Math.ceil(daysBetween(Date.now(), new Date(d + 'T09:00:00').getTime()));
}
const attemptsOf = kc => state().attempts.filter(a => a.kc === kc);

function medianMs(ty) {
  const arr = state().attempts.filter(a => a.ty === ty && a.ms).map(a => a.ms).sort((x, y) => x - y);
  return arr.length < 5 ? null : arr[Math.floor(arr.length / 2)];
}
export function classify(item, ok, ms, chosen) {
  if (ok) return null;
  const med = medianMs(item.ty);
  if (med && ms > 0 && ms < med * 0.28) return 'misread';
  if (item.ty === 'mc' && chosen != null) {
    const txt = item.o[chosen];
    if (BANK.some(b => b.ty === 'mc' && b.kc === item.kc && b.id !== item.id && b.o[b.a] === txt)) return 'confusion';
  }
  if (item.ty === 'df') return 'definition';
  if (item.ty === 'cp') return 'comparison';
  if (item.ty === 'tf') return 'properties';
  if (item.ty === 'mc') return attemptsOf(item.kc).some(a => a.ok) ? 'recall' : 'definition';
  return 'recall';
}

export function kcModel(kc) {
  const k = kcById(kc), S = state();
  const at = attemptsOf(kc).sort((a, b) => a.ts - b.ts), n = at.length;
  const th = S.settings.thresholds, minAtt = S.settings.minAtt;
  if (!n) return { kc, k, n: 0, score: 0, acc: 0, level: 'none', levelAr: LEVELS[0].ar, types: {}, errs: {}, retention: null, last: 0, streak: 0, verified: false };
  let sw = 0, sok = 0; const types = {}, errs = {}; let streak = 0; const now = Date.now();
  at.forEach(a => {
    const w = Math.pow(0.5, daysBetween(a.ts, now) / 14) * (a.lv === 1 ? 0.8 : a.lv === 3 ? 1.25 : 1);
    sw += w; sok += w * (a.ok ? 1 : 0);
    types[a.ty] = (types[a.ty] || 0) + 1;
    if (!a.ok && a.errType) errs[a.errType] = (errs[a.errType] || 0) + 1;
  });
  const acc = sw ? sok / sw : 0, variety = Math.min(1, Object.keys(types).length / 3);
  let score = 100 * acc * (0.75 + 0.25 * variety);
  if (n < minAtt) score = Math.min(score, 40 + 10 * n);
  score = Math.round(clamp(score, 0, 100));
  for (let i = at.length - 1; i >= 0; i--) { if (at[i].ok) streak++; else break; }
  const lastOk = [...at].reverse().find(a => a.ok), srs = S.srs[kc] || {};
  let retention = null;
  if (lastOk) retention = Math.round(100 * Math.exp(-daysBetween(lastOk.ts, now) / Math.max(1, (srs.interval || 1.5) * (0.7 + 0.9 * acc))));
  let level = 'found'; if (score >= th.remedial) level = 'mastered'; else if (score >= th.found) level = 'remedial';
  const v = S.meta['verify_' + kc];
  const verified = !!(v && v > Date.now() - 120 * DAY);
  if (level === 'mastered' && verified) level = 'verified';
  return { kc, k, n, score, acc, level, levelAr: LEVELS.find(l => l.id === level).ar, types, errs, retention, last: at[n - 1].ts, streak, verified };
}
export const allModels = () => KCS.map(k => kcModel(k.id));

const LADDER = [1, 2, 4, 7, 14, 30, 60];
function srsUpdate(kc, ok, lv) {
  const S = state(); const s = S.srs[kc] || { reps: 0, lapses: 0, interval: 1, due: 0 };
  const em = daysToExam() !== null && daysToExam() <= 3;
  if (ok) { s.reps++; let iv = LADDER[Math.min(s.reps - 1, LADDER.length - 1)]; if (lv === 3) iv *= 1.2; if (em) iv *= 0.4; s.interval = Math.max(0.5, Math.round(iv * 10) / 10); }
  else { s.lapses++; s.reps = 0; s.interval = em ? 0.5 : 1; }
  s.due = Date.now() + s.interval * DAY; S.srs[kc] = s;
}
export function dueList() {
  const now = Date.now();
  return allModels().filter(m => m.n > 0).map(m => { const s = state().srs[m.kc] || {}; return { m, s, overdue: (s.due || 0) <= now, dueIn: s.due ? Math.round(daysBetween(now, s.due) * 10) / 10 : null }; }).sort((a, b) => (a.s.due || 0) - (b.s.due || 0));
}

export function record(q, ok, ms, extra = {}) {
  mutate(S => {
    const errType = ok ? null : classify(q, ok, ms, extra.chosen);
    S.attempts.push({ ts: Date.now(), qid: q.id, kc: q.kc, ty: q.ty, lv: q.lv, bl: q.bl, ok: !!ok, ms: ms || 0, errType, mode: extra.mode || 'practice', examId: extra.examId || null, selfScored: !!q.open });
    if (S.attempts.length > 4000) S.attempts.splice(0, S.attempts.length - 4000);
    srsUpdate(q.kc, ok, q.lv);
    if (!ok) S.events.unshift({ ts: Date.now(), type: 'error', text: 'خطأ في «' + kcById(q.kc).ar + '»: ' + ERR_TYPES[errType].ar });
    if (S.events.length > 200) S.events.length = 200;
  });
}

// ---------- قواعد التعلم التكيفي (R1 إلى R11) ----------
export const RULES = [
  { id: 'R1', ar: 'تأسيس عند انخفاض الإتقان', cond: 'محاولتان أو أكثر والإتقان أقل من عتبة التأسيس',
    when: c => c.n >= 2 && c.score < c.th.found,
    make: c => ({ title: 'ابدأ بالتأسيس: ' + c.k.ar, route: '#/lesson/' + c.k.lesson, reason: `إتقانك في «${c.k.ar}» ${c.score}% وهو أقل من عتبة التأسيس ${c.th.found}% بعد ${c.n} محاولات.` }) },
  { id: 'R2', ar: 'تدريب علاجي في النطاق المتوسط', cond: 'الإتقان بين عتبة التأسيس وعتبة الإتقان',
    when: c => c.n > 0 && c.score >= c.th.found && c.score < c.th.remedial,
    make: c => ({ title: 'تدريب علاجي: ' + c.k.ar, route: '#/practice?kc=' + c.kc, reason: `إتقانك ${c.score}% بين ${c.th.found}% و${c.th.remedial}%، فتحتاج تدريباً مركزاً لا شرحاً من البداية.` }) },
  { id: 'R3', ar: 'اختبار تحقق قبل اعتماد الإتقان', cond: 'الإتقان ≥ العتبة وعدد المحاولات ≥ الحد الأدنى بلا اختبار تحقق ناجح',
    when: c => c.score >= c.th.remedial && c.n >= c.minAtt && !c.verified,
    make: c => ({ title: 'تحقق من إتقان: ' + c.k.ar, route: '#/exam?kind=mastery&kc=' + c.kc, reason: `بلغت ${c.score}% في ${c.n} محاولات. لا يعتمد الإتقان نهائياً إلا باختبار تحقق مستقل.` }) },
  { id: 'R4', ar: 'خلط متكرر', cond: 'خطآن أو أكثر من نوع «خلط»',
    when: c => (c.errs.confusion || 0) >= 2,
    make: c => ({ title: 'قارن بين المفاهيم المتشابهة: ' + c.k.ar, route: '#/lesson/' + c.k.lesson, reason: `تكرر الخلط ${c.errs.confusion} مرات في «${c.k.ar}». جدول المقارنة في الدرس يعالجه.` }) },
  { id: 'R5', ar: 'خطأ تعريف متكرر', cond: 'خطآن أو أكثر في التعريف',
    when: c => (c.errs.definition || 0) >= 2,
    make: c => ({ title: 'بطاقات استدعاء: ' + c.k.ar, route: '#/cards?lesson=' + c.k.lesson, reason: `أخطأت في التعريف ${c.errs.definition} مرات في «${c.k.ar}». الاستدعاء النشط أنفع من إعادة القراءة.` }) },
  { id: 'R6', ar: 'خطأ مقارنة أو خصائص متكرر', cond: 'خطآن أو أكثر في المقارنة أو الخصائص مع دقة عامة ≥ 55%',
    when: c => ((c.errs.comparison || 0) + (c.errs.properties || 0)) >= 2 && c.acc >= 0.55,
    make: c => ({ title: 'راجع الجداول والخصائص: ' + c.k.ar, route: '#/lesson/' + c.k.lesson, reason: `دقتك العامة ${Math.round(c.acc * 100)}% لكن أخطاء المقارنة والخصائص تتكرر، فالمشكلة في التفريق بين التفاصيل.` }) },
  { id: 'R7', ar: 'احتفاظ منخفض يحتاج مراجعة', cond: 'تقدير الاحتفاظ أقل من 60% مع 3 محاولات على الأقل',
    when: c => c.retention != null && c.retention < 60 && c.n >= 3,
    make: c => ({ title: 'راجع الآن: ' + c.k.ar, route: '#/review', reason: `تقدير الاحتفاظ ${c.retention}% لأن آخر إجابة صحيحة كانت منذ ${Math.round(daysBetween(c.last, Date.now()))} يوماً.` }) },
  { id: 'R8', ar: 'مفهوم بلا أدلة كافية', cond: 'لا توجد أي محاولة على مفهوم وزنه ≥ 1.2',
    when: c => c.n === 0 && c.k.w >= 1.2,
    make: c => ({ title: 'قِس هذا المفهوم: ' + c.k.ar, route: '#/practice?kc=' + c.kc, reason: `لا توجد إجابة مسجلة على هذا المفهوم ووزنه ${c.k.w}، فلا يمكن الحكم على إتقانه.` }) },
  { id: 'R9', ar: 'أولوية قصوى لقرب الامتحان', cond: 'بقي 3 أيام أو أقل والإتقان أقل من العتبة',
    when: c => c.days != null && c.days <= 3 && c.score < c.th.remedial,
    make: c => ({ title: 'وضع عاجل: ' + c.k.ar, route: '#/final', reason: `بقي ${c.days} يوماً على الامتحان وإتقانك ${c.score}%.` }) },
  { id: 'R10', ar: 'تقدم إلى مفهوم لاحق', cond: '3 إجابات صحيحة متتالية والإتقان ≥ عتبة الإتقان',
    when: c => c.score >= c.th.remedial && c.streak >= 3,
    make: c => { const i = KCS.findIndex(k => k.id === c.kc), nx = KCS[i + 1]; return { title: nx ? 'انتقل إلى: ' + nx.ar : 'ثبّت الإتقان', route: nx ? '#/lesson/' + nx.lesson : '#/exam', reason: `ثلاث إجابات صحيحة متتالية في «${c.k.ar}» وإتقان ${c.score}%.` }; } },
  { id: 'R11', ar: 'أدلة غير كافية للحكم', cond: 'محاولات أكثر من صفر وأقل من الحد الأدنى',
    when: c => c.n > 0 && c.n < c.minAtt,
    make: c => ({ title: 'زد الأدلة على: ' + c.k.ar, route: '#/practice?kc=' + c.kc, reason: `لديك ${c.n} محاولات فقط والحد الأدنى للحكم ${c.minAtt}، فالنتيجة الحالية (${c.score}%) لا تكفي.` }) }
];
function prio(m, k) {
  const d = daysToExam(), urg = d == null ? 1 : d <= 3 ? 2 : d <= 7 ? 1.5 : 1;
  const errs = Object.values(m.errs || {}).reduce((a, b) => a + b, 0);
  return (k.w || 1) * (100 - m.score) * (1 + 0.25 * errs) * urg;
}
export function recommendations(limit = 8) {
  const S = state(), th = S.settings.thresholds, minAtt = S.settings.minAtt, days = daysToExam(), out = [];
  KCS.forEach(k => {
    const m = kcModel(k.id), c = { ...m, th, minAtt, days };
    RULES.forEach(r => { if (S.settings.rules[r.id] === false) return; try { if (r.when(c)) { const rec = r.make(c); out.push({ ...rec, rule: r.id, ruleAr: r.ar, kc: k.id, priority: prio(m, k) }); } } catch { /* قاعدة لا تنطبق */ } });
  });
  const best = {}; out.forEach(r => { if (!best[r.kc] || r.priority > best[r.kc].priority) best[r.kc] = r; });
  return Object.values(best).sort((a, b) => b.priority - a.priority).slice(0, limit);
}
export function readiness() {
  const S = state(), models = allModels(); let wsum = 0, wm = 0, cov = 0, rs = 0, rn = 0;
  models.forEach(m => { const w = m.k.w || 1; wsum += w; wm += w * m.score; if (m.n >= S.settings.minAtt) cov++; if (m.retention != null) { rs += m.retention; rn++; } });
  const mastery = wsum ? wm / wsum : 0, coverage = 100 * cov / models.length, ret = rn ? rs / rn : 0;
  const sims = S.exams.filter(e => e.kind === 'simulation' && e.submitted), sim = sims.length ? sims[sims.length - 1].pct : null;
  const idx = Math.round(0.45 * mastery + 0.2 * coverage + 0.2 * ret + 0.15 * (sim == null ? mastery : sim));
  return { idx, mastery: Math.round(mastery), coverage: Math.round(coverage), retention: Math.round(ret), sim, simN: sims.length, attempts: S.attempts.length };
}

// ---------- بناء الاختبارات (موضوعي فقط) ----------
function shuffle(a, seed) { const r = a.slice(); let s = seed || 1; for (let i = r.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; }
const seenRecently = qid => { const a = state().attempts; for (let i = a.length - 1; i >= Math.max(0, a.length - 150); i--) if (a[i].qid === qid) return true; return false; };
export function pickItems(n, { kc, ch, seed = Date.now() % 100000, objective = true } = {}) {
  let pool = BANK.filter(q => (!objective || isObjective(q)) && (!kc || q.kc === kc) && (!ch || LESSONS.find(l => l.id === q.kc).ch === ch));
  pool = shuffle(pool, seed).sort((a, b) => (seenRecently(a.id) ? 1 : 0) - (seenRecently(b.id) ? 1 : 0));
  // توزيع متوازن على الدروس
  const byK = {}; pool.forEach(q => (byK[q.kc] = byK[q.kc] || []).push(q));
  const keys = Object.keys(byK), out = []; let i = 0;
  while (out.length < n && out.length < pool.length) { const k = keys[i % keys.length]; const q = byK[k].shift(); if (q) out.push(q); i++; if (i > pool.length * 3) break; }
  return out;
}
// ترتيب خيارات السؤال عشوائياً مع الحفاظ على الصحيح
export function withShuffledOptions(q, seed) {
  if (!q.o || q.ty === 'tf') return { ...q, order: q.o ? q.o.map((_, i) => i) : [] };
  const order = shuffle(q.o.map((_, i) => i), seed + q.id.length);
  return { ...q, order };
}
export const priorityKcs = (n = 6) => allModels().map(m => ({ m, p: prio(m, m.k) })).sort((a, b) => b.p - a.p).slice(0, n).map(x => x.m);
