import { useEffect } from 'react';
import { useHash } from './ui/common.jsx';
import { useStore, mutate } from './engine/store.js';
import { Dashboard, Chapters, Lesson, Guide, Settings, Tour } from './ui/pages1.jsx';
import { Cards, Practice, Exam, Final, Diagnosis } from './ui/pages2.jsx';

const NAV = [['', 'الرئيسية'], ['guide', 'كيف تستخدم المنصة'], ['chapters', 'الفصول'], ['cards', 'البطاقات'], ['practice', 'التدريب'], ['exam', 'الاختبارات'], ['final', 'المراجعة النهائية'], ['diagnosis', 'تشخيصي'], ['settings', 'الإعدادات']];
export default function App() {
  const S = useStore(); const { path, q } = useHash(); const [page, arg] = path.split('/');
  useEffect(() => { document.documentElement.classList.toggle('dark', !!S.night); document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar'; }, [S.night]);
  let view;
  switch (page) {
    case 'guide': view = <Guide />; break;
    case 'chapters': view = <Chapters q={q} />; break;
    case 'lesson': view = <Lesson id={arg} key={arg} />; break;
    case 'cards': case 'review': view = <Cards q={q} key={JSON.stringify(q)} />; break;
    case 'practice': view = <Practice q={q} key={JSON.stringify(q)} />; break;
    case 'exam': view = <Exam q={q} key={JSON.stringify(q)} />; break;
    case 'final': view = <Final />; break;
    case 'diagnosis': view = <Diagnosis />; break;
    case 'settings': view = <Settings />; break;
    default: view = <Dashboard />;
  }
  return <div className="min-h-screen">
    <a href="#main" className="sr-only focus:not-sr-only">تخطَّ إلى المحتوى</a>
    <header className="sticky top-0 z-30 border-b border-line bg-brand text-onbrand">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2"><a href="#/" className="font-bold">الأصول الاجتماعية والثقافية للتربية</a>
        <button className="min-h-11 rounded-xl border border-current px-3 text-sm font-bold" aria-label="تبديل الوضع الليلي" onClick={() => mutate(s => { s.night = !s.night; })}>{S.night ? 'نهاري' : 'ليلي'}</button></div>
      <nav aria-label="التنقل الرئيسي" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2">{NAV.map(([p, t]) => <a key={p} href={'#/' + p} aria-current={page === p ? 'page' : undefined} className={'whitespace-nowrap rounded-full px-3 py-1 text-sm font-bold ' + (page === p ? 'bg-onbrand text-brand' : 'hover:bg-white/15')}>{t}</a>)}</nav>
    </header>
    <main id="main" className="mx-auto max-w-4xl px-4 py-6">{view}</main>
    <footer className="mx-auto max-w-4xl px-4 pb-8 text-center text-xs text-muted">منصة للطالب فقط. المحتوى من نص محاضرات المقرر مع أرقام صفحاته. بياناتك في متصفحك فقط.</footer>
    <Tour />
  </div>;
}
