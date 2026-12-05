import { useSyncExternalStore } from 'react';
const KEY = 'social-origins-v6';
let storageOK = true;
const defaults = () => ({ v: 6, attempts: [], srs: {}, meta: {}, exams: [], events: [], seenTour: false, night: false,
  settings: { thresholds: { found: 60, remedial: 85 }, minAtt: 4, examDate: '', rules: {} }, cardState: {}, notes: {} });
let S;
try { const raw = localStorage.getItem(KEY); S = raw ? JSON.parse(raw) : null; if (S && S.v !== 6) S = null; } catch { storageOK = false; }
if (!S) S = defaults();
S = { ...defaults(), ...S, settings: { ...defaults().settings, ...(S.settings || {}) } };
const subs = new Set();
let ver = 0;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); storageOK = true; } catch { storageOK = false; } ver++; subs.forEach(f => f()); }
export const state = () => S;
export const storageWorks = () => storageOK;
export function mutate(fn) { fn(S); save(); }
export function useStore() { useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => ver); return S; }
export function resetAll() { S = defaults(); save(); }
export function exportJSON() { return JSON.stringify(S, null, 2); }
export function importJSON(txt) { const j = JSON.parse(txt); if (!j || j.v !== 6) throw new Error('ملف غير صالح'); S = { ...defaults(), ...j }; save(); }
