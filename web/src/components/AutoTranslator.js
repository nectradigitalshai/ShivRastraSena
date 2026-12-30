'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'INPUT', 'TEXTAREA', 'SELECT', 'OPTION']);
const DEVANAGARI_RE = /[\u0900-\u097F]/;
const LETTER_RE = /[\p{L}]/u;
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

// Per-node memory so switching between ANY languages stays 100% pure & React-safe
const origTextMap = new WeakMap();
const lastWrittenMap = new WeakMap();
const clientCache = new Map();

function shouldSkipElement(el) {
  let cur = el;
  while (cur && cur !== document.body) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (cur.classList?.contains('notranslate') || cur.getAttribute?.('translate') === 'no') return true;
    cur = cur.parentElement;
  }
  return false;
}

function collectTextNodes(roots) {
  const nodes = [];
  for (const root of roots) {
    if (!root) continue;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || shouldSkipElement(parent)) continue;
      const currentVal = node.nodeValue || '';
      const trimmed = currentVal.trim();
      if (!trimmed || trimmed.length > 480 || !LETTER_RE.test(trimmed) || EMAIL_RE.test(trimmed) || URL_RE.test(trimmed)) continue;

      // Capture pristine source text; if React updated this text node independently, refresh source!
      const prevWritten = lastWrittenMap.get(node);
      if (!origTextMap.has(node) || currentVal !== prevWritten) {
        origTextMap.set(node, currentVal);
      }

      nodes.push(node);
    }
  }
  return nodes;
}

function needsTranslation(origTrimmed, targetLang) {
  // Never machine-translate short uppercase acronyms (DJ, QR, OTP, AI, RSVP, DNC, DB, API, SMS, PDF, etc.) or enum codes
  if (SHORT_ACRONYM_RE.test(origTrimmed) || SNAKE_ENUM_RE.test(origTrimmed)) return false;
  const hasDevanagari = DEVANAGARI_RE.test(origTrimmed);
  // In Hindi mode, skip anything already containing Devanagari (prevents mangling mixed Hindi/technical labels)
  if (targetLang === 'hi') return !hasDevanagari;
  // In English mode, skip text already in Latin (translate Hindi DB cards -> English)
  if (targetLang === 'en') return hasDevanagari;
  // In every regional state language (mr, bn, or, ta, te, gu, kn, ml, pa, ...), translate ALL text
  return true;
}

export default function AutoTranslator() {
  const { lang } = useApp();
  const pathname = usePathname();
  const activeLangRef = useRef(lang);
  const runIdRef = useRef(0);
  const debounceRef = useRef(null);

  activeLangRef.current = lang;

  useEffect(() => {
    const runTranslation = async () => {
      const target = activeLangRef.current;
      const myRun = ++runIdRef.current;

      const roots = [
        document.querySelector('header'),
        document.querySelector('main'),
        document.querySelector('footer'),
      ].filter(Boolean);

      // If <header> switched back to a native-dict language (`notranslate`), restore any previously translated header nodes!
      const headerEl = document.querySelector('header');
      if (headerEl?.classList?.contains('notranslate')) {
        const hw = document.createTreeWalker(headerEl, NodeFilter.SHOW_TEXT);
        let hNode;
        while ((hNode = hw.nextNode())) {
          if (hNode.parentElement?.closest?.('[translate="no"] .notranslate')) continue;
          const prevOrig = origTextMap.get(hNode);
          const prevWritten = lastWrittenMap.get(hNode);
          if (prevOrig && prevWritten && hNode.nodeValue === prevWritten && hNode.nodeValue !== prevOrig) {
            hNode.nodeValue = prevOrig;
            lastWrittenMap.set(hNode, prevOrig);
          }
        }
      }

      const nodes = collectTextNodes(roots);
      const pendingByOrig = new Map();
      const toFetch = [];

      for (const node of nodes) {
        const origRaw = origTextMap.get(node) || node.nodeValue || '';
        const origTrim = origRaw.trim();
        if (!origTrim) continue;

        if (!needsTranslation(origTrim, target)) {
          // Restore pristine source text if previously translated into another language
          if (node.nodeValue !== origRaw) {
            node.nodeValue = origRaw;
            lastWrittenMap.set(node, origRaw);
          }
          continue;
        }

        const cacheKey = `${target}::${origTrim}`;
        if (clientCache.has(cacheKey)) {
          const cached = clientCache.get(cacheKey);
          const nextVal = origRaw.replace(origTrim, cached);
          if (node.nodeValue !== nextVal) {
            node.nodeValue = nextVal;
            lastWrittenMap.set(node, nextVal);
          }
          continue;
        }

        if (!pendingByOrig.has(origTrim)) {
          pendingByOrig.set(origTrim, []);
          toFetch.push(origTrim);
        }
        pendingByOrig.get(origTrim).push({ node, origRaw });
      }

      if (toFetch.length === 0) return;

      // Batch in chunks of 35 so visible page translates quickly & smoothly
      for (let i = 0; i < toFetch.length; i += 35) {
        if (myRun !== runIdRef.current) return;
        const batch = toFetch.slice(i, i + 35);
        try {
          const res = await apiFetch('/translate', {
            method: 'POST',
            body: { target, texts: batch },
          });
          if (myRun !== runIdRef.current) return;
          const map = res?.translations || {};
          for (const [origTrim, rawTranslated] of Object.entries(map)) {
            if (typeof rawTranslated !== 'string') continue;
            const translated = stripMarkup(rawTranslated);
            if (!translated) continue;
            clientCache.set(`${target}::${origTrim}`, translated);
            const entries = pendingByOrig.get(origTrim) || [];
            for (const { node, origRaw } of entries) {
              if (!node.isConnected) continue;
              const nextVal = origRaw.replace(origTrim, translated);
              node.nodeValue = nextVal;
              lastWrittenMap.set(node, nextVal);
            }
          }
        } catch {
          // Silently retain source text if network/translation service is unavailable
        }
      }
    };

    const schedule = (delay = 120) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        runTranslation();
      }, delay);
    };

    // Wait briefly so React commits its own updates on route/lang switch first
    schedule(30);

    // Watch async API content (Gallery cards, Events, News, Directory, Notices, etc.)
    const mainEl = document.querySelector('main');
    const observer = mainEl
      ? new MutationObserver(() => schedule(80))
      : null;
    if (observer && mainEl) {
      observer.observe(mainEl, { childList: true, subtree: true });
    }

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      observer?.disconnect();
    };
  }, [lang, pathname]);

  return null;
}
