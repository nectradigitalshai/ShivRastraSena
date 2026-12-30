const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const { DATA_DIR } = require('../db');

const router = express.Router();

const CACHE_FILE = path.join(DATA_DIR, 'translations_cache.json');
const cache = new Map();

// Load persistent translation cache if present (sanitizing any old markup leaks or bad acronyms)
try {
  if (fs.existsSync(CACHE_FILE)) {
    const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v !== 'string' || !v.trim()) continue;
      const sepIdx = k.indexOf('::');
      const srcText = sepIdx >= 0 ? k.slice(sepIdx + 2) : k;
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(srcText) || /^[A-Z0-9._-]{1,4}$/.test(srcText) || /^[A-Z][A-Z0-9_]{2,}$/.test(srcText)) continue;
      const cleaned = v.replace(/<\/?(?:g|x|bx|ex|bpt|ept|ph)\b[^>]*\/?>/gi, '').replace(/\s{2,}/g, ' ').trim();
      if (cleaned) cache.set(k, cleaned);
    }
  }
} catch {}

let persistTimer = null;
function schedulePersist() {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      const obj = {};
      for (const [k, v] of cache.entries()) obj[k] = v;
      fs.writeFileSync(CACHE_FILE, JSON.stringify(obj));
    } catch {}
  }, 1500);
}

const VALID_TARGETS = new Set([
  'hi', 'en', 'mr', 'bn', 'te', 'ta', 'gu', 'kn', 'ml', 'pa', 'or', 'as', 'ur',
  'mai', 'ne', 'kok', 'gom', 'sa', 'doi', 'ks', 'sd', 'mni', 'brx', 'sat', 'lus', 'kha', 'bo',
]);

// MyMemory target code fallbacks where helpful
const TARGET_FALLBACKS = {
  kok: ['gom', 'mr'],
  brx: ['hi'],
  kha: ['en'],
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\//i;
const SHORT_ACRONYM_RE = /^[A-Z0-9._-]{1,4}$/;
const SNAKE_ENUM_RE = /^[A-Z][A-Z0-9_]{2,}$/;

function stripMarkup(str) {
  return String(str || '')
    .replace(/<\/?g\b[^>]*>/gi, '')
    .replace(/<\/?(?:x|bx|ex|bpt|ept|ph)\b[^>]*\/?>/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function shouldSkipText(text) {
  if (!text || text.length > 480) return true;
  if (!/[\p{L}]/u.test(text)) return true;
  if (EMAIL_RE.test(text) || URL_RE.test(text)) return true;
  if (SHORT_ACRONYM_RE.test(text) || SNAKE_ENUM_RE.test(text)) return true;
  return false;
}

function detectSourceLang(text) {
  // Check Devanagari vs Latin
  return /[\u0900-\u097F]/.test(text) ? 'hi' : 'en';
}

function isUsefulTranslation(orig, translated) {
  if (!translated || typeof translated !== 'string') return false;
  const t = stripMarkup(translated);
  if (!t) return false;
  if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID LANGUAGE PAIR/i.test(t)) return false;
  return t !== orig;
}

async function fetchMyMemory(text, src, target) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(src)}|${encodeURIComponent(target)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    if (Number(data?.responseStatus) !== 200) return null;
    const out = data?.responseData?.translatedText;
    return typeof out === 'string' && out.trim() ? stripMarkup(out) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function translateSingle(text, target) {
  const trimmed = text.trim();
  if (shouldSkipText(trimmed)) return text;

  const src = detectSourceLang(trimmed);
  if (src === target) return text;
  // Don't machine-translate mixed Hindi+English lines into Hindi
  if (target === 'hi' && /[\u0900-\u097F]/.test(trimmed)) return text;

  const key = `${target}::${trimmed}`;
  if (cache.has(key)) return stripMarkup(cache.get(key));

  let translated = await fetchMyMemory(trimmed, src, target);
  if (!isUsefulTranslation(trimmed, translated) && TARGET_FALLBACKS[target]) {
    for (const alt of TARGET_FALLBACKS[target]) {
      if (alt === src) continue;
      translated = await fetchMyMemory(trimmed, src, alt);
      if (isUsefulTranslation(trimmed, translated)) break;
    }
  }

  if (translated && !/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID LANGUAGE PAIR/i.test(translated)) {
    const cleaned = stripMarkup(translated);
    if (cleaned) {
      cache.set(key, cleaned);
      schedulePersist();
      return cleaned;
    }
  }
  return text;
}

// POST /api/v1/translate  { target: 'en'|'mr'|'or'|..., texts: string[] }
router.post('/', async (req, res) => {
  const target = String(req.body?.target || '').trim();
  const texts = Array.isArray(req.body?.texts) ? req.body.texts : [];

  if (!VALID_TARGETS.has(target)) {
    return res.status(400).json({ error: 'Unsupported target language code' });
  }

  const unique = Array.from(
    new Set(
      texts
        .filter((t) => typeof t === 'string')
        .map((t) => t.trim())
        .filter((t) => t.length > 0 && t.length <= 480)
    )
  ).slice(0, 45);

  const translations = {};
  const CONCURRENCY = 5;
  for (let i = 0; i < unique.length; i += CONCURRENCY) {
    const chunk = unique.slice(i, i + CONCURRENCY);
    const results = await Promise.all(chunk.map((t) => translateSingle(t, target)));
    chunk.forEach((orig, idx) => {
      translations[orig] = results[idx];
    });
  }

  res.json({ target, translations, cacheSize: cache.size });
});

module.exports = router;
