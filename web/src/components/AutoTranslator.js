'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'INPUT', 'TEXTAREA', 'SELECT']);
const ATTR_TAGS_SELECTOR = 'input[placeholder], textarea[placeholder], [title], [aria-label]';
const DEVANAGARI_RE = /[\u0900-\u097F]/;
const LETTER_RE = /[\p{L}]/u;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\//i;
const SHORT_ACRONYM_RE = /^[A-Z0-9._-]{1,4}$/;
const SNAKE_ENUM_RE = /^[A-Z][A-Z0-9_]{2,}$/;

// Per-node memory so switching between ANY of 26 languages stays 100% pure & React-safe
const origTextMap = new WeakMap();
const lastWrittenMap = new WeakMap();
const origAttrMap = new WeakMap();       // el -> { attr: origVal }
const lastAttrWrittenMap = new WeakMap(); // el -> { attr: lastWritten }
const clientCache = new Map();

function stripMarkup(str) {
  return String(str || '')
    .replace(/<\/?(?:g|x|bx|ex|bpt|ept|ph)\b[^>]*\/?>/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function shouldSkipElement(el, allowOption = false) {
  let cur = el;
  while (cur && cur !== document.body) {
    if (cur.tagName === 'OPTION') {
      if (!allowOption) return true;
    } else if (SKIP_TAGS.has(cur.tagName)) {
      if (!(allowOption && cur.tagName === 'SELECT')) return true;
    }
    if (cur.classList?.contains('notranslate') || cur.getAttribute?.('translate') === 'no') return true;
    cur = cur.parentElement;
  }
  return false;
}

function emitTranslating(active) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('srs:translating', { detail: { active } }));
}

function collectTextNodes(roots) {
  const nodes = [];
  for (const root of roots) {
    if (!root) continue;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent) continue;
      const isOption = parent.tagName === 'OPTION';
      if (shouldSkipElement(parent, isOption)) continue;
      const currentVal = node.nodeValue || '';
      const trimmed = currentVal.trim();
      if (!trimmed || trimmed.length > 2000 || !LETTER_RE.test(trimmed) || EMAIL_RE.test(trimmed) || URL_RE.test(trimmed)) continue;

      const prevWritten = lastWrittenMap.get(node);
      if (!origTextMap.has(node) || currentVal !== prevWritten) {
        origTextMap.set(node, currentVal);
      }
      nodes.push(node);
    }
  }
  return nodes;
}

function collectAttrTargets(roots) {
  const items = [];
  for (const root of roots) {
    if (!root) continue;
    const els = root.querySelectorAll(ATTR_TAGS_SELECTOR);
    for (const el of els) {
      if (el.classList?.contains('notranslate') || el.getAttribute?.('translate') === 'no') continue;
      if (el.closest?.('.notranslate, [translate="no"]')) continue;
      let oMap = origAttrMap.get(el);
      let wMap = lastAttrWrittenMap.get(el);
      if (!oMap) { oMap = {}; origAttrMap.set(el, oMap); }
      if (!wMap) { wMap = {}; lastAttrWrittenMap.set(el, wMap); }

      for (const attr of ['placeholder', 'title', 'aria-label']) {
        if (!el.hasAttribute(attr)) continue;
        const val = el.getAttribute(attr) || '';
        const trimmed = val.trim();
        if (!trimmed || trimmed.length > 240 || !LETTER_RE.test(trimmed) || EMAIL_RE.test(trimmed) || URL_RE.test(trimmed)) continue;
        if (oMap[attr] === undefined || val !== wMap[attr]) {
          oMap[attr] = val;
        }
        items.push({ el, attr, origRaw: oMap[attr], origTrim: oMap[attr].trim() });
      }
    }
  }
  return items;
}

function needsTranslation(origTrimmed, targetLang) {
  if (SHORT_ACRONYM_RE.test(origTrimmed) || SNAKE_ENUM_RE.test(origTrimmed)) return false;
  const hasDevanagari = DEVANAGARI_RE.test(origTrimmed);
  if (targetLang === 'hi') return !hasDevanagari;
  if (targetLang === 'en') return hasDevanagari;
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

      // Restore any previously translated <header> text when switching back to a native-dict language (`notranslate`)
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
      const attrs = collectAttrTargets(roots);

      const pendingText = new Map();
      const pendingAttr = new Map();
      const toFetchSet = new Set();

      for (const node of nodes) {
        const origRaw = origTextMap.get(node) || node.nodeValue || '';
        const origTrim = origRaw.trim();
        if (!origTrim) continue;

        if (!needsTranslation(origTrim, target)) {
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

        if (!pendingText.has(origTrim)) pendingText.set(origTrim, []);
        pendingText.get(origTrim).push({ node, origRaw });
        toFetchSet.add(origTrim);
      }

      for (const item of attrs) {
        const { el, attr, origRaw, origTrim } = item;
        if (!needsTranslation(origTrim, target)) {
          if (el.getAttribute(attr) !== origRaw) {
            el.setAttribute(attr, origRaw);
            lastAttrWrittenMap.get(el)[attr] = origRaw;
          }
          continue;
        }

        const cacheKey = `${target}::${origTrim}`;
        if (clientCache.has(cacheKey)) {
          const cached = clientCache.get(cacheKey);
          const nextVal = origRaw.replace(origTrim, cached);
          if (el.getAttribute(attr) !== nextVal) {
            el.setAttribute(attr, nextVal);
            lastAttrWrittenMap.get(el)[attr] = nextVal;
          }
          continue;
        }

        if (!pendingAttr.has(origTrim)) pendingAttr.set(origTrim, []);
        pendingAttr.get(origTrim).push(item);
        toFetchSet.add(origTrim);
      }

      const toFetch = Array.from(toFetchSet);
      if (toFetch.length === 0) {
        emitTranslating(false);
        return;
      }

      emitTranslating(true);
      try {
        for (let i = 0; i < toFetch.length; i += 60) {
          if (myRun !== runIdRef.current) return;
          const batch = toFetch.slice(i, i + 60);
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
              // Only cache real translations so a transient network hiccup never sticks English forever
              if (translated !== origTrim) {
                clientCache.set(`${target}::${origTrim}`, translated);
              }

              for (const { node, origRaw } of (pendingText.get(origTrim) || [])) {
                if (!node.isConnected) continue;
                const nextVal = origRaw.replace(origTrim, translated);
                node.nodeValue = nextVal;
                lastWrittenMap.set(node, nextVal);
              }
              for (const { el, attr, origRaw } of (pendingAttr.get(origTrim) || [])) {
                if (!el.isConnected) continue;
                const nextVal = origRaw.replace(origTrim, translated);
                el.setAttribute(attr, nextVal);
                lastAttrWrittenMap.get(el)[attr] = nextVal;
              }
            }
          } catch {
            // Silently retain source text if network/translation service is temporarily unavailable
          }
        }
      } finally {
        if (myRun === runIdRef.current) emitTranslating(false);
      }
    };

    const schedule = (delay = 120) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        runTranslation();
      }, delay);
    };

    schedule(30);

    // Watch async API content (Gallery cards, Events, News, Directory, Admin panels, etc.)
    const mainEl = document.querySelector('main');
    const observer = mainEl ? new MutationObserver(() => schedule(90)) : null;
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
