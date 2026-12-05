import { VISUALS } from '../data/visuals.js';
import { lessonById } from '../data/index.js';
import { Card, PageRef } from './common.jsx';

function Flow({ steps }) {
  return <ol className="flex flex-col gap-2">{steps.map((s, i) => <li key={i} className="flex flex-col items-stretch"><div className="rounded-xl border border-line bg-tint px-4 py-3"><b className="ml-2 text-accent">{i + 1}</b>{s}</div>{i < steps.length - 1 && <div className="text-center text-accent" aria-hidden>⬇</div>}</li>)}</ol>;
}
function Rings({ rings, note }) {
  const cols = ['bg-soft/30', 'bg-soft/55', 'bg-brand/80 text-onbrand'];
  return <div><div className="mx-auto flex max-w-md flex-col gap-2">{rings.map((r, i) => <div key={i} className={'rounded-[2rem] border border-line px-5 py-4 text-center font-bold ' + cols[i]} style={{ marginInline: i * 18 }}>{r}</div>)}</div>{note && <p className="mt-3 text-sm text-muted">{note}</p>}</div>;
}
function Table({ head, rows }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[420px] border-collapse text-sm"><thead><tr>{head.map((h, i) => <th key={i} className="border border-line bg-brand p-2 text-onbrand">{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i} className={i % 2 ? 'bg-tint' : ''}>{r.map((c, j) => <td key={j} className={'border border-line p-2 ' + (j === 0 ? 'font-bold' : '')}>{c}</td>)}</tr>)}</tbody></table></div>;
}
export function Visual({ id }) {
  const v = VISUALS[id]; if (!v) return null;
  const l = lessonById(v.lesson); let body = null, page = l.pages, alt = v.title;
  if (v.type === 'flow') { body = <Flow steps={v.steps} />; alt += ': ' + v.steps.join('، ثم '); }
  else if (v.type === 'rings') { body = <Rings rings={v.rings} note={v.note} />; alt += ': ' + v.rings.join('، '); }
  else if (v.type === 'two') { body = <div className="grid gap-2"><div className="rounded-xl bg-soft/40 p-4">{v.top}</div><div className="rounded-xl bg-brand p-4 text-onbrand">{v.bottom}</div></div>; alt += ': ' + v.top + ' فوق ' + v.bottom; }
  else if (v.type === 'compare' && l.compare) { body = <Table head={l.compare.head} rows={l.compare.rows} />; page = l.compare.p; alt += ': جدول مقارنة ' + l.compare.head.join(' و'); }
  else if (v.type === 'scholars' && l.scholars) { body = <ul className="grid gap-2 sm:grid-cols-2">{l.scholars.map((s, i) => <li key={i} className="rounded-xl border border-line bg-tint p-3"><b className="text-brand">{s.n}</b><br />{s.v || s.d} <PageRef p={s.p} /></li>)}</ul>; alt += ': ' + l.scholars.map(s => s.n).join('، '); }
  else if (v.type === 'list') {
    const [k, i] = v.src.split('.'); const src = k === 'examples' ? l.examples.map(e => e.t) : (l[k][+i] || {}).items; const p = k === 'examples' ? l.pages : (l[k][+i] || {}).p;
    if (src) { body = <Flow steps={src} />; page = p; alt += ': ' + src.join('، '); }
  }
  if (!body) { body = <div className="flex flex-wrap gap-2">{(l.concepts || []).map((c, i) => <a key={i} href={'#/lesson/' + l.id} className="rounded-full border border-line bg-tint px-3 py-1 text-sm font-bold text-brand">{c}</a>)}</div>; alt += ': ' + (l.concepts || []).join('، '); }
  return <Card aria-label={alt} role="figure">
    <h4 className="mb-1 font-bold text-brand">{v.title} <PageRef p={page} /></h4>
    <p className="mb-3 text-xs text-muted">هدف الرسم: {v.goal}. المصدر: رسم أصلي من نص المحاضرة.</p>
    {body}
  </Card>;
}
