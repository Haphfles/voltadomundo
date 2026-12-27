// English and Portuguese. The story stays in English in the code; T() finds the Portuguese line in pt.js.
import { PT, SAME } from './pt.js';
const same = new Set(SAME), KEY = 'voltadomundo-lang', first = () => { try { const s = localStorage.getItem(KEY); if (s) return s; } catch {} return /^pt/i.test(navigator.language || '') ? 'pt' : 'en'; };
export let lang = first();
// lines with {} in them, the most specific first
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), holes = Object.entries(PT).filter(([k]) => k.includes('{}')).map(([k, v]) => ({ v, n: k.replaceAll('{}', '').length, re: new RegExp('^' + k.split('{}').map(esc).join('([^]*?)') + '$') })).sort((a, b) => b.n - a.n);
const miss = window.__miss = new Set(), cap = s => s.charAt(0).toUpperCase() + s.slice(1), known = new Map();
// raw(name): a name somebody chose. It is never translated
export const raw = s => '\u2060' + s + '\u2060'; const bare = s => s.replaceAll('\u2060', '');
function find(s) { if (/^\u2060[^\u2060]*\u2060$/.test(s)) return s; if (Object.hasOwn(PT, s)) return PT[s]; if (same.has(s) || !/[A-Za-z]{2}/.test(s)) return s; if (/^\d+ \w+(, \d+ \w+)+$/.test(s)) return s.split(', ').map(find).join(', '); for (const h of holes) { const m = h.re.exec(s); if (!m) continue; let i = 1; return h.v.replace(/\{(\^?)\}/g, (_, c) => { const t = find(m[i++]); return c ? cap(t) : t; }); } if (s.includes(', ')) return s.split(', ').map(find).join(', '); if (!/^<kbd>(.{1,2}|C \/ ↓|Tab)<\/kbd>$/.test(s)) miss.add(s); return s; }
export function T(s) { if (!s) return s; s = String(s); if (lang === 'en') return bare(s); let r = known.get(s); if (r === undefined) { if (known.size > 900) known.clear(); known.set(s, r = bare(find(s))); } return r; }
// write a line on the page and remember it, so it can change language while it is there
export function put(e, s, html) { s = s ?? ''; e.dataset.t = s; if (html) e.dataset.h = 1; else delete e.dataset.h; const t = T(s); if (html) e.innerHTML = t; else e.textContent = t; }
// words written directly in page.html
const fixed = []; { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, n => /SCRIPT|STYLE/.test(n.parentNode.nodeName) || !/[A-Za-z]{2}/.test(n.data) || n.parentNode.closest('.lang,#load') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT); for (let n; n = w.nextNode();) fixed.push([n, n.data, n.data.trim()]); }
const names = [...document.querySelectorAll('[aria-label]')].map(e => [e, e.getAttribute('aria-label')]), after = [];
export const onLang = f => after.push(f);
export function setLang(l, keep = 1) { lang = l; known.clear(); if (keep) try { localStorage.setItem(KEY, l); } catch {} document.documentElement.lang = l === 'pt' ? 'pt-BR' : 'en'; for (const [n, s, k] of fixed) n.data = s.replace(k, () => T(k)); for (const [e, s] of names) e.setAttribute('aria-label', e.className === 'lang' ? s : T(s)); document.querySelectorAll('[data-t]').forEach(e => put(e, e.dataset.t, e.dataset.h)); document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === l)); after.forEach(f => f()); }
document.querySelectorAll('.lang button').forEach(b => b.onclick = () => setLang(b.dataset.l));
