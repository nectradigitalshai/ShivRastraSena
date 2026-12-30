const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const { DATA_DIR } = require('../db');

const router = express.Router();

const CACHE_FILE = path.join(DATA_DIR, 'translations_cache.json');
const cache = new Map();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\//i;
const SHORT_ACRONYM_RE = /^[A-Z0-9._-]{1,4}$/;
const SNAKE_ENUM_RE = /^[A-Z][A-Z0-9_]{2,}$/;

function stripMarkup(str) {
  return String(str || '')
    .replace(/<\/?(?:g|x|bx|ex|bpt|ept|ph)\b[^>]*\/?>/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function shouldSkipText(text) {
  if (!text || text.length > 2000) return true;
  if (!/[\p{L}]/u.test(text)) return true;
  if (EMAIL_RE.test(text) || URL_RE.test(text)) return true;
  if (SHORT_ACRONYM_RE.test(text) || SNAKE_ENUM_RE.test(text)) return true;
  return false;
}

// Load persistent translation cache (filtering out bad/unchanged/markup-leaked entries)
try {
  if (fs.existsSync(CACHE_FILE)) {
    const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v !== 'string' || !v.trim()) continue;
      const sepIdx = k.indexOf('::');
      const srcText = sepIdx >= 0 ? k.slice(sepIdx + 2) : k;
      if (shouldSkipText(srcText)) continue;
      const cleaned = stripMarkup(v);
      if (!cleaned || cleaned === srcText) continue;
      if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID LANGUAGE PAIR/i.test(cleaned)) continue;
      cache.set(k, cleaned);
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

// Map internal language codes to primary Google Translate language code
const GTX_CODE_MAP = {
  mni: 'mni-Mtei',
  ks: 'ur',
  brx: 'hi',
};

const TARGET_FALLBACKS = {
  kok: ['gom', 'mr'],
  brx: ['hi'],
  mai: ['hi'],
  doi: ['hi'],
  sat: ['hi', 'bn'],
  mni: ['bn'],
  ks: ['ur', 'hi'],
  bo: ['hi'],
  kha: ['en'],
};

function detectSourceLang(text) {
  return /[\u0900-\u097F]/.test(text) ? 'hi' : 'en';
}

function isUsefulTranslation(orig, translated) {
  if (!translated || typeof translated !== 'string') return false;
  const t = stripMarkup(translated);
  if (!t) return false;
  if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID LANGUAGE PAIR/i.test(t)) return false;
  return t !== orig;
}

function splitLongText(text, maxLen = 400) {
  if (text.length <= maxLen) return [text];
  const sentences = text.split(/(?<=[.!?।])\s+/);
  const chunks = [];
  let cur = '';
  for (const s of sentences) {
    if ((cur ? `${cur} ${s}` : s).length <= maxLen) {
      cur = cur ? `${cur} ${s}` : s;
    } else {
      if (cur) chunks.push(cur);
      if (s.length <= maxLen) {
        cur = s;
      } else {
        for (let i = 0; i < s.length; i += maxLen) {
          chunks.push(s.slice(i, i + maxLen));
        }
        cur = '';
      }
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

// Primary engine: Google Translate GTX endpoint (fast, batched, supports 24/26 Indian scripts natively)
async function fetchGtx(text, src, target) {
  const tl = GTX_CODE_MAP[target] || target;
  if (src === tl) return null;
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(src)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const parts = Array.isArray(data?.[0]) ? data[0] : [];
    const out = parts.map((p) => (Array.isArray(p) ? p[0] : '')).join('');
    return out && out.trim() ? out : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// Secondary fallback: MyMemory public REST API
async function fetchMyMemory(text, src, target) {
  if (src === target) return null;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(src)}|${encodeURIComponent(target)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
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
  if (target === 'hi' && /[\u0900-\u097F]/.test(trimmed)) return text;

  const key = `${target}::${trimmed}`;
  if (cache.has(key)) return cache.get(key);

  const parts = splitLongText(trimmed, 420);
  const outParts = [];
  let anyChanged = false;

  for (const part of parts) {
    let tPart = await fetchGtx(part, src, target);
    if (!isUsefulTranslation(part, tPart)) {
      tPart = await fetchMyMemory(part, src, target);
    }
    if (!isUsefulTranslation(part, tPart) && TARGET_FALLBACKS[target]) {
      for (const alt of TARGET_FALLBACKS[target]) {
        if (alt === src) continue;
        tPart = await fetchGtx(part, src, alt);
        if (isUsefulTranslation(part, tPart)) break;
        tPart = await fetchMyMemory(part, src, alt);
        if (isUsefulTranslation(part, tPart)) break;
      }
    }
    if (isUsefulTranslation(part, tPart)) {
      outParts.push(stripMarkup(tPart));
      anyChanged = true;
    } else {
      outParts.push(part);
    }
  }

  const joined = outParts.join(' ');
  if (anyChanged && isUsefulTranslation(trimmed, joined)) {
    const cleaned = stripMarkup(joined);
    cache.set(key, cleaned);
    schedulePersist();
    return cleaned;
  }
  return text;
}

// Fast batched GTX translation for short single-line UI strings (1 HTTP call per ~16 strings!)
async function translateBatchGroup(items, src, target, outMap) {
  const BATCH_SIZE = 16;
  const MAX_CHAR = 1500;
  let i = 0;

  while (i < items.length) {
    const chunk = [];
    let totalLen = 0;
    while (i < items.length && chunk.length < BATCH_SIZE) {
      const s = items[i];
      if (s.includes('\n') || s.length > 350) {
        if (chunk.length > 0) break;
        chunk.push(s);
        i++;
        break;
      }
      if (chunk.length > 0 && totalLen + s.length + 1 > MAX_CHAR) break;
      chunk.push(s);
      totalLen += s.length + 1;
      i++;
    }

    if (chunk.length === 1) {
      outMap[chunk[0]] = await translateSingle(chunk[0], target);
      continue;
    }

    const raw = await fetchGtx(chunk.join('\n'), src, target);
    const lines = raw ? raw.split('\n').map((l) => stripMarkup(l)) : [];
    if (lines.length === chunk.length) {
      for (let j = 0; j < chunk.length; j++) {
        const orig = chunk[j];
        const tr = lines[j];
        if (isUsefulTranslation(orig, tr)) {
          outMap[orig] = tr;
          cache.set(`${target}::${orig}`, tr);
          schedulePersist();
        } else {
          outMap[orig] = await translateSingle(orig, target);
        }
      }
    } else {
      // Safe fallback: never risk shifting lines across UI elements
      const CONC = 5;
      for (let j = 0; j < chunk.length; j += CONC) {
        const sub = chunk.slice(j, j + CONC);
        const res = await Promise.all(sub.map((s) => translateSingle(s, target)));
        sub.forEach((orig, idx) => { outMap[orig] = res[idx]; });
      }
    }
  }
}

// POST /api/v1/translate  { target: 'en'|'te'|'ta'|'ml'|..., texts: string[] }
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
        .filter((t) => t.length > 0 && t.length <= 2000)
    )
  ).slice(0, 80);

  const translations = {};
  const bySrc = { en: [], hi: [] };

  for (const orig of unique) {
    if (shouldSkipText(orig)) {
      translations[orig] = orig;
      continue;
    }
    const src = detectSourceLang(orig);
    if (src === target || (target === 'hi' && src === 'hi')) {
      translations[orig] = orig;
      continue;
    }
    const key = `${target}::${orig}`;
    if (cache.has(key)) {
      translations[orig] = cache.get(key);
      continue;
    }
    bySrc[src].push(orig);
  }

  await Promise.all([
    bySrc.en.length ? translateBatchGroup(bySrc.en, 'en', target, translations) : Promise.resolve(),
    bySrc.hi.length ? translateBatchGroup(bySrc.hi, 'hi', target, translations) : Promise.resolve(),
  ]);

  res.json({ target, translations, cacheSize: cache.size });
});

module.exports = router;
