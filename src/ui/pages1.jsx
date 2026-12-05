import { useState } from 'react';
import { CHAPTERS, LESSONS, lessonById, chapterOf, kcById } from '../data/index.js';
import { BANK } from '../data/questions.js';
import { kcModel, readiness, recommendations, allModels, dueList, daysToExam, RULES } from '../engine/model.js';
import { useStore, mutate, resetAll, exportJSON, importJSON, storageWorks } from '../engine/store.js';
import { Card, Btn, A, PageRef, Bar, H, Empty } from './common.jsx';
import { Visual } from './Visual.jsx';

export function Dashboard() {
  const S = useStore(); const r = readiness(); const recs = recommendations(4); const due = dueList().filter(d => d.overdue).length; const d = daysToExam();
  const noData = S.attempts.length === 0;
  return <div>
    <H sub="الأصول الاجتماعية والثقافية للتربية، الفرقة الثالثة، كلية التربية النوعية، جامعة جنوب الوادي">منصتك لمذاكرة الكتاب كاملاً</H>
    <div className="grid gap-4 md:grid-cols-3">
      <Card className="md:col-span-2"><h2 className="mb-2 font-bold text-brand">مؤشر الاستعداد</h2>
        {noData ? <p>لا توجد إجابات بعد، فلا يوجد مؤشر ليُعرض. ابدأ بدرس أو بتدريب وسيظهر مؤشرك من إجاباتك أنت فقط.</p> : <><div className="mb-2 text-4xl font-bold text-accent">{r.idx}%</div><Bar v={r.idx} label="مؤشر الاستعداد" />
          <p className="mt-2 text-sm text-muted">إتقان {r.mastery}% · تغطية {r.coverage}% · احتفاظ {r.retention}%{r.sim != null ? ' · آخر محاكاة ' + r.sim + '%' : ''} · عدد إجاباتك {r.attempts}</p></>}
        {d != null && <p className="mt-2 font-bold">متبقٍ على الامتحان {d} يوم.</p>}
      </Card>
      <Card><h2 className="mb-2 font-bold text-brand">اليوم</h2><p>مفاهيم مستحقة للمراجعة: <b>{due}</b></p><div className="mt-3 flex flex-wrap gap-2"><A href="#/cards">بطاقات</A><A href="#/practice">تدريب</A></div></Card>
    </div>
    <h2 className="mb-2 mt-6 text-xl font-bold text-brand">الفصول الأربعة</h2>
    <div className="grid gap-4 sm:grid-cols-2">{CHAPTERS.map(c => { const ms = c.lessons.map(l => kcModel(l.id)); const avg = Math.round(ms.reduce((a, m) => a + m.score, 0) / ms.length);
      return <Card key={c.id}><div className="text-sm text-muted">الفصل {c.n} · <PageRef p={c.pages} /></div><h3 className="mb-1 text-lg font-bold">{c.title}</h3><p className="mb-3 text-sm text-muted">{c.lessons.length} دروس · {c.lessons.reduce((a, l) => a + l.cards.length, 0)} بطاقة</p><Bar v={avg} label={'تقدم الفصل ' + c.n} /><div className="mt-3"><A href={'#/chapters?ch=' + c.n}>افتح الفصل</A></div></Card>; })}</div>
    <h2 className="mb-2 mt-6 text-xl font-bold text-brand">توصيات من القواعد</h2>
    {recs.length ? recs.map((x, i) => <Card key={i} className="mb-2"><b>{x.title}</b><p className="text-sm text-muted">{x.reason}</p><div className="mt-2 flex items-center gap-2"><A href={x.route}>اذهب</A><span className="text-xs text-muted">القاعدة {x.rule}: {x.ruleAr}</span></div></Card>) : <Empty>لا توصيات بعد. التوصيات تظهر من إجاباتك الحقيقية فقط.</Empty>}
  </div>;
}

export function Chapters({ q }) {
  const sel = +q.ch || 0;
  return <div><H sub="كل درس مرتبط بأرقام صفحات الكتاب المطبوعة">مكتبة الفصول</H>
    <div className="mb-4 flex flex-wrap gap-2">{[0, 1, 2, 3, 4].map(n => <a key={n} href={'#/chapters' + (n ? '?ch=' + n : '')} className={'rounded-full border px-4 py-1 text-sm font-bold ' + (sel === n ? 'bg-brand text-onbrand' : 'border-line bg-surface')}>{n ? 'الفصل ' + n : 'الكل'}</a>)}</div>
    {CHAPTERS.filter(c => !sel || c.n === sel).map(c => <div key={c.id} className="mb-6"><h2 className="text-xl font-bold text-brand">الفصل {c.n}: {c.title} <PageRef p={c.pages} /></h2><p className="mb-3 text-muted">{c.blurb}</p>
      <ul className="grid gap-3 sm:grid-cols-2">{c.lessons.map(l => { const m = kcModel(l.id); return <li key={l.id}><a href={'#/lesson/' + l.id} className="block rounded-2xl border border-line bg-surface p-4 hover:bg-tint"><b>{l.title}</b> <PageRef p={l.pages} /><div className="my-2"><Bar v={m.score} label={l.title} /></div><span className="text-xs text-muted">{m.levelAr} · {l.cards.length} بطاقة</span></a></li>; })}</ul></div>)}
  </div>;
}

const Sec = ({ t, children }) => <Card className="mb-4"><h3 className="mb-2 font-bold text-brand">{t}</h3>{children}</Card>;
export function Lesson({ id }) {
  const l = lessonById(id); const [open, setOpen] = useState(false); const [ans, setAns] = useState(null);
  const idx = LESSONS.findIndex(x => x.id === id);
  if (!l) return <Empty>الدرس غير موجود. <a className="underline" href="#/chapters">العودة للفصول</a></Empty>;
  const c = chapterOf(id); const qc = BANK.find(q => q.kc === id && q.ty === 'mc'); const prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  const order = qc ? [0, 1, 2, 3].sort((a, b) => ((a * 7 + idx) % 5) - ((b * 7 + idx) % 5)) : [];
  return <article>
    <p className="text-sm text-muted">الفصل {c.n}: {c.title}</p>
    <H sub={'من صفحة ' + l.pages[0] + ' إلى ' + l.pages[1] + ' (صفحات PDF ' + (l.pages[0] + 1) + ' إلى ' + (l.pages[1] + 1) + ')'}>{l.title}</H>
    <Sec t="أهداف الدرس"><ul className="list-disc pr-5">{l.goals.map((g, i) => <li key={i}>{g}</li>)}</ul></Sec>
    <Sec t="الشرح المبسط">{l.simple.map((s, i) => <p key={i} className="mb-2">{s}</p>)}</Sec>
    {l.defs && <Sec t="تعريفات">{l.defs.map((d, i) => <p key={i} className="mb-2"><b className="text-accent">{d.t}:</b> {d.x} <PageRef p={d.p} /></p>)}</Sec>}
    {l.terms && <Sec t="مصطلحات (عربي / English)">{l.terms.map((t, i) => <p key={i}><b>{t.ar}</b> / <span className="ltr font-bold">{t.en}</span>: {t.m}</p>)}</Sec>}
    {l.scholars && l.scholars.length > 0 && <Sec t="العلماء والمفكرون">{l.scholars.map((s, i) => <p key={i}><b>{s.n}</b>: {s.d || s.v} <PageRef p={s.p} /></p>)}</Sec>}
    {l.lists && l.lists.map((x, i) => <Sec key={i} t={x.title}><ol className="list-decimal pr-5">{x.items.map((it, j) => <li key={j}>{it}</li>)}</ol></Sec>)}
    {l.compare && <Sec t={l.compare.title}><div className="overflow-x-auto"><table className="w-full min-w-[420px] border-collapse text-sm"><thead><tr>{l.compare.head.map((h, i) => <th key={i} className="border border-line bg-brand p-2 text-onbrand">{h}</th>)}</tr></thead><tbody>{l.compare.rows.map((r, i) => <tr key={i} className={i % 2 ? 'bg-tint' : ''}>{r.map((x, j) => <td key={j} className="border border-line p-2">{x}</td>)}</tr>)}</tbody></table></div><p className="mt-1 text-xs"><PageRef p={l.compare.p} /></p></Sec>}
    {l.examples && <Sec t="أمثلة من المحاضرة"><ul className="list-disc pr-5">{l.examples.map((e, i) => <li key={i}>{e.t}</li>)}</ul></Sec>}
    {(l.visuals || []).length > 0 && <div className="mb-4 grid gap-3">{l.visuals.map(v => <Visual key={v} id={v} />)}</div>}
    {l.mistakes && <Sec t="أخطاء شائعة"><ul className="list-disc pr-5">{l.mistakes.map((m, i) => <li key={i}>{m}</li>)}</ul></Sec>}
    <Sec t="ملخص الدرس"><ul className="list-disc pr-5">{l.summary.map((s, i) => <li key={i}>{s}</li>)}</ul></Sec>
    {qc && <Sec t="تحقق سريع"><p className="mb-2 font-bold">{qc.stem}</p><div className="grid gap-2">{order.map(i => <button key={i} disabled={ans != null} onClick={() => setAns(i)} className={'rounded-xl border p-3 text-right ' + (ans != null ? (i === 0 ? 'border-green-700 bg-green-700/15' : ans === i ? 'border-accent bg-accent/15' : 'border-line') : 'border-line hover:bg-tint')}>{qc.o[i]}</button>)}</div>{ans != null && <p className="mt-2 text-sm">{ans === 0 ? 'صحيح.' : 'غير صحيح.'} الجواب الصحيح مذكور في <PageRef p={qc.page} /></p>}<p className="mt-1 text-xs text-muted">هذا التحقق لا يدخل في تقدير إتقانك. للتسجيل استخدم صفحة التدريب.</p></Sec>}
    <div className="my-4 flex flex-wrap gap-2"><A href={'#/cards?lesson=' + id}>بطاقات الدرس ({l.cards.length})</A><A href={'#/practice?kc=' + id}>تدريب على الدرس</A></div>
    <div className="flex justify-between">{prev ? <a className="font-bold text-brand" href={'#/lesson/' + prev.id}>→ {prev.title}</a> : <span />}{next ? <a className="font-bold text-brand" href={'#/lesson/' + next.id}>{next.title} ←</a> : <span />}</div>
  </article>;
}

export function Guide() {
  const items = [
    ['أ. ما هذه المنصة؟', 'منصة مذاكرة للطالب فقط على الكتاب كاملاً بفصوله الأربعة (الصفحات 9 إلى 108). محتواها من نص المحاضرات، وكل معلومة عليها رقم صفحتها. لا يوجد ذكاء اصطناعي توليدي، والتوصيات تأتي من قواعد ثابتة تراها بنفسك.'],
    ['ب. كيف تبدأ؟', 'افتح «الفصول» واختر درساً: اقرأ الشرح، ثم انظر الرسم والجدول، ثم أجب «تحقق سريع». بعد ذلك جرّب البطاقات ثم التدريب.'],
    ['ج. أرقام الصفحات', 'الرقم المطبوع في أعلى صفحة الكتاب هو المعتمد. صفحة الـ PDF = الرقم المطبوع + 1. مثال: ص 31 في الكتاب هي الصفحة 32 في ملف PDF.'],
    ['د. البطاقات والمراجعة المتباعدة', 'اقلب البطاقة، ثم قيّم نفسك: عرفتها أو لم أعرفها. ما لم تعرفه يعود مبكراً، وما عرفته يتباعد (1، 2، 4، 7، 14 يوماً وهكذا).'],
    ['هـ. التدريب والاختبارات', 'التدريب يعطيك تغذية راجعة فورية مع الصفحة. الاختبارات موضوعية فقط (اختيار من متعدد وصح وخطأ). أسئلة التعريف والمقارنة تظهر في التدريب فقط وتصححها أنت بنفسك مقابل نقاط النموذج.'],
    ['و. التشخيص والتوصيات', 'من إجاباتك الحقيقية فقط يحسب التطبيق إتقان كل درس، ويصنف أخطاءك، ويطبق القواعد R1 إلى R11 ويكتب سبب كل توصية. إن لم تُجب شيئاً فلا أرقام تُعرض.'],
    ['ز. المراجعة النهائية والحدود', 'قبل الامتحان افتح «المراجعة النهائية». بياناتك محفوظة في متصفحك فقط (localStorage): تُفقد إن مسحت بيانات الموقع أو بدّلت المتصفح أو الجهاز، ولا تنتقل بين الأجهزة. استخدم «تصدير التقدم» من الإعدادات لنسخة احتياطية.']
  ];
  return <div><H sub="دليل سريع من سبعة أقسام">كيف تستخدم المنصة</H>{items.map(([t, x]) => <Card key={t} className="mb-3"><h3 className="font-bold text-brand">{t}</h3><p>{x}</p></Card>)}
    <Btn onClick={() => { mutate(S => { S.seenTour = false; }); location.hash = '#/'; }}>أعد الجولة التعريفية</Btn></div>;
}

export function Settings() {
  const S = useStore(); const th = S.settings.thresholds; const [msg, setMsg] = useState('');
  const set = (fn) => mutate(s => fn(s.settings));
  return <div><H sub="كل ما يخص ضبط المنصة وبياناتك">الإعدادات</H>
    <Card className="mb-4"><h3 className="mb-2 font-bold text-brand">العتبات</h3>
      <label className="block">عتبة التأسيس: <b>{th.found}%</b><input className="w-full" type="range" min="30" max="80" value={th.found} onChange={e => set(s => { s.thresholds.found = Math.min(+e.target.value, s.thresholds.remedial - 5); })} /></label>
      <label className="block">عتبة الإتقان: <b>{th.remedial}%</b><input className="w-full" type="range" min="60" max="95" value={th.remedial} onChange={e => set(s => { s.thresholds.remedial = Math.max(+e.target.value, s.thresholds.found + 5); })} /></label>
      <label className="block">الحد الأدنى لعدد المحاولات للحكم: <b>{S.settings.minAtt}</b><input className="w-full" type="range" min="2" max="8" value={S.settings.minAtt} onChange={e => set(s => { s.minAtt = +e.target.value; })} /></label>
      <label className="mt-2 block">تاريخ الامتحان (اختياري): <input type="date" className="rounded-lg border border-line bg-bg p-1" value={S.settings.examDate} onChange={e => set(s => { s.examDate = e.target.value; })} /></label></Card>
    <Card className="mb-4"><h3 className="mb-2 font-bold text-brand">تشغيل قواعد التوصية</h3>{RULES.map(r => <label key={r.id} className="flex items-start gap-2 py-1"><input type="checkbox" className="mt-2 size-5" checked={S.settings.rules[r.id] !== false} onChange={e => set(s => { s.rules[r.id] = e.target.checked; })} /><span><b>{r.id}</b> {r.ar}<br /><span className="text-sm text-muted">الشرط: {r.cond}</span></span></label>)}</Card>
    <Card className="mb-4"><h3 className="mb-2 font-bold text-brand">المظهر</h3><Btn variant="ghost" onClick={() => mutate(s => { s.night = !s.night; })}>{S.night ? 'الوضع النهاري' : 'الوضع الليلي'}</Btn></Card>
    <Card className="mb-4"><h3 className="mb-2 font-bold text-brand">بياناتك وحدود التخزين</h3>
      <p className="mb-2">{storageWorks() ? 'التخزين المحلي يعمل في هذا المتصفح.' : 'تعذر التخزين المحلي هنا. تقدمك لن يُحفظ بعد إغلاق الصفحة، فصدّره.'} البيانات مخزنة في متصفحك فقط (localStorage)، ولا تُرسل إلى أي خادم، ولا تنتقل بين الأجهزة، وتُمحى بمسح بيانات المتصفح أو في وضع التصفح الخاص.</p>
      <div className="flex flex-wrap gap-2">
        <Btn onClick={() => { const b = new Blob([exportJSON()], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'social-origins-progress.json'; a.click(); }}>تصدير التقدم</Btn>
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-line bg-surface px-4 text-sm font-bold">استيراد تقدم<input type="file" accept="application/json" className="hidden" onChange={e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { importJSON(t); setMsg('تم الاستيراد.'); } catch { setMsg('الملف غير صالح.'); } }); }} /></label>
        <Btn variant="accent" onClick={() => { if (confirm('سيُحذف كل تقدمك نهائياً. متأكد؟')) { resetAll(); setMsg('تم مسح البيانات.'); } }}>مسح كل البيانات</Btn></div>
      {msg && <p className="mt-2 font-bold" role="status">{msg}</p>}</Card>
  </div>;
}

export function Tour() {
  const S = useStore(); const [i, setI] = useState(0);
  const steps = [['مرحباً بك', 'هذه منصة مذاكرة لكتاب «الأصول الاجتماعية والثقافية للتربية» بفصوله الأربعة. الجولة 5 خطوات ويمكنك تخطيها.'], ['الفصول والدروس', 'كل فصل مقسم إلى دروس قصيرة بشرح مبسط وجداول ورسوم، وكل معلومة عليها رقم صفحتها في الكتاب.'], ['البطاقات والتدريب', 'بطاقات للاستدعاء، وتدريب بتغذية راجعة فورية، ومراجعة متباعدة تذكّرك في الوقت المناسب.'], ['الاختبارات والتشخيص', 'اختبارات موضوعية بعد كل فصل، وتشخيص لأخطائك مع توصيات ومبررها.'], ['بياناتك عندك', 'تقدمك محفوظ في متصفحك فقط. صدّره من الإعدادات لنسخة احتياطية. تجد الدليل الكامل في «كيف تستخدم المنصة».']];
  if (S.seenTour) return null;
  const done = () => mutate(s => { s.seenTour = true; });
  return <div role="dialog" aria-modal="true" aria-label="جولة تعريفية" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><Card className="max-w-md"><p className="text-sm text-muted">{i + 1} من {steps.length}</p><h2 className="mb-1 text-xl font-bold text-brand">{steps[i][0]}</h2><p className="mb-4">{steps[i][1]}</p>
    <div className="flex justify-between gap-2"><Btn variant="ghost" onClick={done}>تخطي الجولة</Btn><div className="flex gap-2">{i > 0 && <Btn variant="soft" onClick={() => setI(i - 1)}>السابق</Btn>}{i < steps.length - 1 ? <Btn onClick={() => setI(i + 1)}>التالي</Btn> : <Btn onClick={done}>ابدأ</Btn>}</div></div></Card></div>;
}
