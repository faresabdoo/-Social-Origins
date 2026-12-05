import { useMemo, useState, useRef } from 'react';
import { CHAPTERS, LESSONS, lessonById, kcById } from '../data/index.js';
import { BANK } from '../data/questions.js';
import { record, pickItems, withShuffledOptions, kcModel, allModels, recommendations, readiness, dueList, ERR_TYPES, priorityKcs, daysToExam } from '../engine/model.js';
import { useStore, mutate, state } from '../engine/store.js';
import { Card, Btn, A, PageRef, Bar, H, Empty } from './common.jsx';

// ---------- بطاقات ----------
export function Cards({ q }) {
  const S = useStore();
  const all = useMemo(() => LESSONS.flatMap(l => l.cards.map((c, i) => ({ key: l.id + ':' + i, l: l.id, f: c[0], b: c[1] }))), []);
  const [scope, setScope] = useState(q.lesson || 'due');
  const pool = all.filter(c => scope === 'all' ? true : scope === 'due' ? (S.cardState[c.key] ? S.cardState[c.key].due <= Date.now() : true) : c.l === scope || (scope.startsWith('ch') && lessonById(c.l) && 'ch' + lessonById(c.l).ch === scope));
  const [i, setI] = useState(0); const [show, setShow] = useState(false);
  const card = pool[i % Math.max(1, pool.length)];
  const rate = ok => { mutate(s => { const cur = s.cardState[card.key] || { box: 0 }; const box = ok ? Math.min(cur.box + 1, 6) : 0; s.cardState[card.key] = { box, due: Date.now() + [0.01, 1, 2, 4, 7, 14, 30][box] * 86400000 }; }); setShow(false); setI(i + 1); };
  const learned = all.filter(c => (S.cardState[c.key] || {}).box >= 3).length;
  return <div><H sub={`أتقنت ${learned} من ${all.length} بطاقة`}>البطاقات والمراجعة المتباعدة</H>
    <div className="mb-3 flex flex-wrap gap-2"><select aria-label="نطاق البطاقات" className="min-h-11 rounded-xl border border-line bg-surface px-3" value={scope} onChange={e => { setScope(e.target.value); setI(0); setShow(false); }}><option value="due">المستحقة الآن والجديدة</option><option value="all">كل البطاقات</option>{CHAPTERS.map(c => <option key={c.id} value={'ch' + c.n}>الفصل {c.n}</option>)}{LESSONS.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</select></div>
    {!card ? <Empty>لا بطاقات مستحقة الآن. عد لاحقاً أو اختر «كل البطاقات».</Empty> : <Card className="text-center"><p className="text-sm text-muted">بطاقة {(i % pool.length) + 1} من {pool.length} · {lessonById(card.l).title}</p>
      <p className="my-6 text-xl font-bold">{card.f}</p>
      {show ? <div className="rounded-xl bg-tint p-4 text-right">{card.b}</div> : <Btn onClick={() => setShow(true)}>أظهر الإجابة</Btn>}
      {show && <div className="mt-4 flex justify-center gap-2"><Btn variant="accent" onClick={() => rate(false)}>لم أعرفها</Btn><Btn onClick={() => rate(true)}>عرفتها</Btn></div>}</Card>}
  </div>;
}

// ---------- سؤال واحد ----------
function QuestionView({ q, onDone, mode, showFeedback = true, examId }) {
  const [sel, setSel] = useState(null), [done, setDone] = useState(false), [ticks, setTicks] = useState({}), t0 = useRef(Date.now());
  const qq = useMemo(() => withShuffledOptions(q, 11), [q]);
  const submit = (ok, chosen) => { const ms = Date.now() - t0.current; record(q, ok, ms, { mode, examId, chosen }); setDone(true); if (!showFeedback) onDone(ok); else window.__lastOk = ok; };
  return <Card>
    <p className="mb-1 text-xs text-muted">{kcById(q.kc).ar} · {q.open ? 'سؤال مفتوح (تصحيح ذاتي)' : q.ty === 'tf' ? 'صح أو خطأ' : 'اختيار من متعدد'}</p>
    <p className="mb-4 text-lg font-bold">{q.stem}</p>
    {!q.open ? <div className="grid gap-2" role="radiogroup" aria-label="الخيارات">{qq.order.map((oi, k) => { const correct = oi === q.a, chosen = sel === oi;
      return <button key={oi} role="radio" aria-checked={chosen} disabled={done && showFeedback} onClick={() => { if (done) return; setSel(oi); submit(correct, oi); }}
        className={'rounded-xl border p-3 text-right ' + (done && showFeedback ? (correct ? 'border-green-700 bg-green-700/15' : chosen ? 'border-accent bg-accent/15' : 'border-line') : chosen ? 'border-brand bg-tint' : 'border-line hover:bg-tint')}><b className="ml-2">{'أبجد'[k]}.</b>{q.o[oi]}</button>; })}</div>
      : <div><p className="mb-2 text-sm text-muted">اكتب إجابتك على ورقة أو في ذهنك، ثم قارن بنقاط النموذج.</p>
        {!done ? <Btn onClick={() => setDone('model')}>أظهر الإجابة النموذجية</Btn> : <div><div className="rounded-xl bg-tint p-3 whitespace-pre-line">{q.model}</div><p className="mt-3 font-bold">أيّ هذه النقاط ذكرتها في إجابتك؟</p>{q.keys.map((k, i) => <label key={i} className="flex items-start gap-2 py-1"><input type="checkbox" className="mt-2 size-5" checked={!!ticks[i]} onChange={e => setTicks({ ...ticks, [i]: e.target.checked })} /><span>{k}</span></label>)}
          {done === 'model' && <Btn className="mt-2" onClick={() => { const n = Object.values(ticks).filter(Boolean).length; const ok = n >= Math.ceil(q.keys.length / 2); const ms = 9999; record(q, ok, ms, { mode, examId }); setDone(true); window.__lastOk = ok; }}>سجّل تقييمي</Btn>}</div>}</div>}
    {done === true && showFeedback && <div className="mt-4 rounded-xl border border-line bg-tint p-3" role="status"><b>{window.__lastOk ? 'إجابة صحيحة.' : 'إجابة غير صحيحة.'}</b> {q.exp && !q.open ? <>الصواب: {q.o[q.a]}.</> : null}<br /><span className="text-sm">المرجع: <PageRef p={q.page} /></span><div className="mt-2 flex gap-2"><Btn onClick={() => onDone(window.__lastOk)}>التالي</Btn><A href={'#/lesson/' + q.kc}>راجع الدرس</A></div></div>}
  </Card>;
}

// ---------- تدريب ----------
export function Practice({ q }) {
  useStore();
  const [cfg, setCfg] = useState(q.kc ? { kc: q.kc } : null); const [run, setRun] = useState(null);
  const start = (c) => { const items = pickItems(10, { ...c, objective: false, seed: Date.now() % 99991 }); setRun({ items, i: 0, ok: 0 }); setCfg(c); };
  if (q.kc && !run && cfg && cfg.kc === q.kc && !cfg.started) { setTimeout(() => { setCfg({ ...cfg, started: true }); start({ kc: q.kc }); }, 0); }
  if (!run) return <div><H sub="تغذية راجعة فورية مع رقم الصفحة، وتُسجَّل نتائجك في تشخيصك">التدريب</H>
    <Card><h3 className="mb-3 font-bold text-brand">اختر نطاق التدريب</h3><div className="flex flex-wrap gap-2"><Btn onClick={() => start({})}>من الكتاب كله</Btn>{CHAPTERS.map(c => <Btn key={c.id} variant="ghost" onClick={() => start({ ch: c.n })}>الفصل {c.n}</Btn>)}</div>
      <p className="mt-4 text-sm text-muted">لتدريب على درس واحد، افتح الدرس واضغط «تدريب على الدرس».</p></Card></div>;
  if (!run.items.length) return <Empty>لا أسئلة لهذا النطاق.</Empty>;
  if (run.i >= run.items.length) { const pct = Math.round(100 * run.ok / run.items.length); return <Card><h2 className="mb-2 text-xl font-bold text-brand">انتهى التدريب</h2><p>أجبت صحيحاً عن {run.ok} من {run.items.length} ({pct}%).</p><div className="mt-3 flex gap-2"><Btn onClick={() => start(cfg || {})}>تدريب جديد</Btn><A href="#/diagnosis">شاهد تشخيصك</A></div></Card>; }
  const item = run.items[run.i];
  return <div><p className="mb-2 text-sm text-muted">السؤال {run.i + 1} من {run.items.length}</p><Bar v={Math.round(100 * run.i / run.items.length)} label="تقدم التدريب" />
    <div className="mt-3"><QuestionView key={item.id + run.i} q={item} mode="practice" onDone={ok => setRun({ ...run, i: run.i + 1, ok: run.ok + (ok ? 1 : 0) })} /></div></div>;
}

// ---------- اختبارات (موضوعية فقط) ----------
export function Exam({ q }) {
  const S = useStore(); const [run, setRun] = useState(null); const t0 = useRef(0);
  const start = (kind, extra = {}) => { const n = kind === 'simulation' ? 30 : kind === 'mastery' ? 8 : 15; const items = pickItems(n, { ...extra, objective: true, seed: Date.now() % 99991 }); t0.current = Date.now(); setRun({ kind, items, i: 0, ans: [], id: 'e' + Date.now(), done: false }); };
  if (q.kind === 'mastery' && q.kc && !run && !window.__mx) { window.__mx = 1; setTimeout(() => { start('mastery', { kc: q.kc }); window.__mx = 0; }, 0); }
  if (!run) { const hist = S.exams.filter(e => e.submitted).slice(-5).reverse();
    return <div><H sub="اختبارات موضوعية فقط: اختيار من متعدد وصح وخطأ. أسئلة التعريف والمقارنة المفتوحة للتدريب فقط">الاختبارات</H>
      <div className="grid gap-3 sm:grid-cols-2">{CHAPTERS.map(c => <Card key={c.id}><h3 className="font-bold">اختبار الفصل {c.n}</h3><p className="mb-2 text-sm text-muted">15 سؤالاً · {c.title}</p><Btn onClick={() => start('chapter', { ch: c.n })}>ابدأ</Btn></Card>)}<Card className="sm:col-span-2"><h3 className="font-bold">محاكاة الامتحان الكامل</h3><p className="mb-2 text-sm text-muted">30 سؤالاً من الكتاب كله، تدخل في مؤشر الاستعداد</p><Btn variant="accent" onClick={() => start('simulation')}>ابدأ المحاكاة</Btn></Card></div>
      <h2 className="mb-2 mt-5 font-bold text-brand">آخر نتائجك</h2>{hist.length ? hist.map(e => <Card key={e.id} className="mb-2">{new Date(e.ts).toLocaleDateString('ar-EG')} · {e.label} · <b>{e.pct}%</b> ({e.ok}/{e.n})</Card>) : <Empty>لا نتائج بعد.</Empty>}</div>; }
  if (run.done) { const ok = run.ans.filter(a => a.ok).length, pct = Math.round(100 * ok / run.items.length), by = {}; run.ans.forEach(a => { const k = a.q.kc; by[k] = by[k] || { ok: 0, n: 0 }; by[k].n++; if (a.ok) by[k].ok++; });
    return <div><H sub={`الزمن: ${Math.round((run.end - t0.current) / 60000 * 10) / 10} دقيقة`}>نتيجتك: {pct}%</H><Card className="mb-3">أجبت صحيحاً عن {ok} من {run.items.length}.</Card>
      <h3 className="mb-2 font-bold text-brand">حسب الدرس</h3>{Object.entries(by).map(([k, v]) => <Card key={k} className="mb-2"><a className="font-bold underline" href={'#/lesson/' + k}>{kcById(k).ar}</a>: {v.ok}/{v.n}</Card>)}
      <h3 className="mb-2 mt-4 font-bold text-brand">ما أخطأت فيه</h3>{run.ans.filter(a => !a.ok).map((a, i) => <Card key={i} className="mb-2"><p className="font-bold">{a.q.stem}</p><p className="text-sm">الصواب: {a.q.o[a.q.a]} <PageRef p={a.q.page} /></p></Card>)}{run.ans.every(a => a.ok) && <Empty>لا أخطاء. ممتاز.</Empty>}
      <div className="mt-3 flex gap-2"><Btn onClick={() => setRun(null)}>اختبار آخر</Btn><A href="#/diagnosis">التشخيص</A></div></div>; }
  if (!run.items.length) return <Empty>لا أسئلة كافية.</Empty>;
  const item = run.items[run.i];
  return <div><div className="mb-2 flex justify-between text-sm text-muted"><span>السؤال {run.i + 1} من {run.items.length}</span><span>الاختبار لا يظهر الإجابة الصحيحة إلا في النهاية</span></div><Bar v={Math.round(100 * run.i / run.items.length)} label="تقدم الاختبار" />
    <div className="mt-3"><QuestionView key={item.id + run.i} q={item} mode="exam" examId={run.id} showFeedback={false} onDone={ok => { const ans = [...run.ans, { q: item, ok }]; if (ans.length >= run.items.length) { const okN = ans.filter(a => a.ok).length; const label = run.kind === 'simulation' ? 'محاكاة كاملة' : run.kind === 'mastery' ? 'تحقق: ' + kcById(item.kc).ar : 'اختبار فصل'; mutate(s => { s.exams.push({ id: run.id, ts: Date.now(), kind: run.kind, label, pct: Math.round(100 * okN / ans.length), ok: okN, n: ans.length, submitted: true }); if (run.kind === 'mastery' && okN / ans.length >= 0.75) s.meta['verify_' + item.kc] = Date.now(); }); setRun({ ...run, ans, done: true, end: Date.now() }); } else setRun({ ...run, ans, i: run.i + 1 }); }} /></div></div>;
}

// ---------- المراجعة النهائية ----------
export function Final() {
  useStore(); const [open, setOpen] = useState(null); const d = daysToExam(); const ms = allModels(); const attempted = ms.some(m => m.n > 0);
  const order = attempted ? priorityKcs(33).map(m => m.kc) : LESSONS.map(l => l.id);
  return <div><H sub={attempted ? 'مرتبة من الأضعف إلى الأقوى حسب إجاباتك الفعلية' : 'لم تجب عن أسئلة بعد، فهذه كل الدروس بترتيب الكتاب'}>المراجعة النهائية</H>
    {d != null && <Card className="mb-3 font-bold">متبقٍ على الامتحان {d} يوم</Card>}
    <div className="mb-4 flex flex-wrap gap-2"><A href="#/exam">محاكاة الامتحان</A><A href="#/cards?lesson=due">بطاقات اليوم</A><Btn variant="ghost" onClick={() => window.print()}>اطبع الملخص</Btn></div>
    {order.map(id => { const l = lessonById(id), m = kcModel(id); return <Card key={id} className="mb-2"><button className="flex w-full items-center justify-between text-right" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}><span><b>{l.title}</b> <PageRef p={l.pages} /></span><span className="text-sm text-muted">{m.n ? m.score + '%' : 'بلا أدلة'}</span></button>
      {open === id && <div className="mt-3"><ul className="list-disc pr-5">{l.summary.map((s, i) => <li key={i}>{s}</li>)}</ul>{l.mistakes && <><p className="mt-2 font-bold text-accent">احذر:</p><ul className="list-disc pr-5">{l.mistakes.map((s, i) => <li key={i}>{s}</li>)}</ul></>}<div className="mt-2"><A href={'#/lesson/' + id}>افتح الدرس</A></div></div>}</Card>; })}
  </div>;
}

// ---------- التشخيص ----------
export function Diagnosis() {
  const S = useStore(); const r = readiness(); const ms = allModels(); const recs = recommendations(8);
  if (!S.attempts.length) return <div><H>التشخيص</H><Empty>لا توجد إجابات مسجلة بعد، فلا يمكن حساب إتقان ولا تصنيف أخطاء. أجب عن أسئلة في «التدريب» وسيظهر هنا تشخيصك الحقيقي.</Empty><div className="mt-3"><A href="#/practice">ابدأ التدريب</A></div></div>;
  const errs = {}; S.attempts.filter(a => !a.ok && a.errType).forEach(a => errs[a.errType] = (errs[a.errType] || 0) + 1);
  return <div><H sub={`محسوب من ${S.attempts.length} إجابة سجلتها أنت`}>التشخيص والتقرير الشخصي</H>
    <Card className="mb-4"><h3 className="font-bold text-brand">مؤشر الاستعداد: {r.idx}%</h3><Bar v={r.idx} label="مؤشر الاستعداد" /><p className="mt-2 text-sm text-muted">المعادلة: 45% إتقان + 20% تغطية + 20% احتفاظ + 15% آخر محاكاة (أو الإتقان إن لم تجرِ محاكاة).</p></Card>
    <h3 className="mb-2 font-bold text-brand">إتقان كل درس</h3>
    <div className="mb-4 overflow-x-auto"><table className="w-full min-w-[520px] border-collapse text-sm"><thead><tr>{['الدرس', 'المحاولات', 'الإتقان', 'الاحتفاظ', 'المستوى'].map(h => <th key={h} className="border border-line bg-brand p-2 text-onbrand">{h}</th>)}</tr></thead><tbody>{ms.map(m => <tr key={m.kc}><td className="border border-line p-2"><a className="underline" href={'#/lesson/' + m.kc}>{m.k.ar}</a></td><td className="border border-line p-2">{m.n}</td><td className="border border-line p-2">{m.n ? m.score + '%' : '-'}</td><td className="border border-line p-2">{m.retention != null ? m.retention + '%' : '-'}</td><td className="border border-line p-2">{m.levelAr}</td></tr>)}</tbody></table></div>
    <h3 className="mb-2 font-bold text-brand">أنواع أخطائك</h3>
    {Object.keys(errs).length ? <div className="mb-4 grid gap-2 sm:grid-cols-2">{Object.entries(errs).sort((a, b) => b[1] - a[1]).map(([k, n]) => <Card key={k}><b>{ERR_TYPES[k].ar}</b>: {n} مرة<p className="text-sm text-muted">العلاج: {ERR_TYPES[k].act}</p></Card>)}</div> : <Empty>لا أخطاء مسجلة.</Empty>}
    <h3 className="mb-2 font-bold text-brand">التوصيات وأسبابها</h3>
    {recs.map((x, i) => <Card key={i} className="mb-2"><b>{x.title}</b><p className="text-sm">{x.reason}</p><p className="text-xs text-muted">القاعدة {x.rule}: {x.ruleAr}</p><div className="mt-2"><A href={x.route}>اذهب</A></div></Card>)}
    {!recs.length && <Empty>لا توصيات حالياً.</Empty>}
  </div>;
}
