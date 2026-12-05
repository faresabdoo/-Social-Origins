import { ch1 } from './ch1.js';
import { ch2 } from './ch2.js';
import { ch3 } from './ch3.js';
import { ch4 } from './ch4.js';
export const CHAPTERS = [ch1, ch2, ch3, ch4];
export const LESSONS = CHAPTERS.flatMap(c => c.lessons.map(l => ({ ...l, ch: c.n, chId: c.id })));
export const lessonById = id => LESSONS.find(l => l.id === id);
export const chapterOf = lid => CHAPTERS.find(c => c.lessons.some(l => l.id === lid));
// مفهوم معرفي واحد لكل درس، ووزنه بعدد بطاقاته (أهمية نسبية داخل الكتاب)
export const KCS = LESSONS.map(l => ({ id: l.id, ar: l.title, lesson: l.id, ch: l.ch, w: Math.round((0.8 + Math.min(1, (l.cards || []).length / 8) * 0.8) * 10) / 10 }));
export const kcById = id => KCS.find(k => k.id === id);
export const strip = s => String(s).replace(/\s*\((?:ص|ص\s)[^)]*\)\s*\.?\s*$/, '').replace(/\s*\(ص[^)]*\)/g, '').trim();
