import { useEffect, useState } from 'react';
export const cx = (...a) => a.filter(Boolean).join(' ');
export function Card({ children, className, ...p }) { return <section className={cx('rounded-2xl border border-line bg-surface p-5 shadow-sm', className)} {...p}>{children}</section>; }
export function Btn({ children, variant = 'primary', className, ...p }) {
  const v = { primary: 'bg-brand text-onbrand hover:opacity-90', accent: 'bg-accent text-white hover:opacity-90', ghost: 'border border-line bg-surface text-ink hover:bg-tint', soft: 'bg-tint text-ink hover:opacity-90' }[variant];
  return <button className={cx('inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition disabled:opacity-40 min-h-11', v, className)} {...p}>{children}</button>;
}
export const A = ({ href, children, className }) => <a href={href} className={cx('inline-flex items-center rounded-xl bg-brand px-4 py-2 text-sm font-bold text-onbrand hover:opacity-90 min-h-11', className)}>{children}</a>;
export const PageRef = ({ p }) => p ? <span className="mx-1 inline-block rounded-md bg-tint px-2 text-xs font-bold text-brand whitespace-nowrap">ص <bdi>{Array.isArray(p) ? (p[0] === p[1] ? p[0] : p[0] + "-" + p[1]) : p}</bdi></span> : null;
export function Bar({ v, label }) {
  return <div role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-3 w-full overflow-hidden rounded-full bg-tint"><div className="h-full rounded-full bg-accent transition-all" style={{ width: v + '%' }} /></div>;
}
export const H = ({ children, sub }) => <div className="mb-5"><h1 className="text-2xl font-bold text-brand">{children}</h1>{sub && <p className="text-muted">{sub}</p>}</div>;
export function useHash() {
  const [h, setH] = useState(location.hash || '#/');
  useEffect(() => { const f = () => { setH(location.hash || '#/'); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const [path, qs] = h.slice(2).split('?');
  return { path, q: Object.fromEntries(new URLSearchParams(qs || '')) };
}
export const Empty = ({ children }) => <p className="rounded-xl border border-dashed border-line p-4 text-muted">{children}</p>;
