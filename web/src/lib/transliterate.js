// Lightweight Devanagari -> English transliteration + phonetic matcher
// Allows searching ANY Hindi name (existing or newly added) using English typing!

const VOWELS = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
  'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o', 'ऍ': 'e',
};

const MATRAS = {
  'ा': 'a', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo',
  'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e',
};

const CONSONANTS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'gh', 'ज़': 'z', 'ड़': 'd', 'ढ़': 'dh', 'फ़': 'f',
  'ळ': 'l',
};

const SPECIAL_CLUSTERS = {
  'क्ष': 'ksh',
  'त्र': 'tr',
  'ज्ञ': 'gy',
  'श्र': 'shr',
};

/**
 * Transliterates any Devanagari word/sentence into readable lowercase Latin.
 */
export function devanagariToLatin(input = '') {
  const str = String(input).normalize('NFC');
  let out = '';
  let i = 0;

  while (i < str.length) {
    const two = str.slice(i, i + 2);
    const three = str.slice(i, i + 3);
    const ch = str[i];

    // Special nukta consonant (e.g. क़, ज़, ड़, फ़)
    if (CONSONANTS[two]) {
      const next = str[i + 2];
      out += CONSONANTS[two];
      if (next === '्') {
        i += 3;
        continue;
      }
      if (MATRAS[next]) {
        out += MATRAS[next];
        i += 3;
        continue;
      }
      if (next && next !== ' ' && i + 2 < str.length) out += 'a';
      i += 2;
      continue;
    }

    // Special conjuncts (क्ष, त्र, ज्ञ, श्र)
    if (SPECIAL_CLUSTERS[three]) {
      const next = str[i + 3];
      out += SPECIAL_CLUSTERS[three];
      if (next === '्') {
        i += 4;
        continue;
      }
      if (MATRAS[next]) {
        out += MATRAS[next];
        i += 4;
        continue;
      }
      if (next && next !== ' ') out += 'a';
      i += 3;
      continue;
    }

    if (VOWELS[ch]) {
      out += VOWELS[ch];
      i++;
      continue;
    }

    if (CONSONANTS[ch]) {
      const next = str[i + 1];
      out += CONSONANTS[ch];
      if (next === '्') {
        i += 2;
        continue;
      }
      if (MATRAS[next]) {
        out += MATRAS[next];
        i += 2;
        continue;
      }
      const isWordEnd = !next || /\s|[.,\-_/()0-9]/.test(next);
      if (!isWordEnd) {
        out += 'a';
      }
      i++;
      continue;
    }

    if (ch === 'ं' || ch === 'ँ') {
      const next = str[i + 1];
      out += ['प', 'फ', 'ब', 'भ'].includes(next) ? 'm' : 'n';
      i++;
      continue;
    }

    if (ch === 'ः') {
      out += 'h';
      i++;
      continue;
    }

    if (ch === '्' || ch === '़') {
      i++;
      continue;
    }

    out += MATRAS[ch] || ch;
    i++;
  }

  return out.toLowerCase();
}

/**
 * Phonetic key for forgiving Hindi <-> English spelling comparison.
 */
export function phoneticNormalize(input = '') {
  return devanagariToLatin(input)
    .toLowerCase()
    .replace(/ngh/g, 'nh')         // singh == sinh
    .replace(/aya/g, 'e')          // jayasaval -> jesaval
    .replace(/ee|ea|ei/g, 'i')     // deepak == dipak
    .replace(/oo|ou/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/ai|ay|ey/g, 'e')     // jaiswal == jesval, pandey == pande
    .replace(/au/g, 'o')           // saurabh == sorabh
    .replace(/ph/g, 'f')
    .replace(/sh/g, 's')           // shrivastav == srivastav, vikas == vikash
    .replace(/chh/g, 'ch')
    .replace(/w/g, 'v')            // tiwari == tivari, jaiswal == jaysval
    .replace(/q/g, 'k')
    .replace(/z/g, 'j')
    .replace(/c(?=[aouklrt])/g, 'k')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/[^a-z0-9\u0900-\u097F\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Consonant skeleton handles Hindi implicit schwa differences (jaiswal vs jayaswal,
 * verma vs varma, tewari vs tiwari, agrawal vs agarwal, sharma vs shrama).
 */
function consonantSkeleton(token) {
  return token
    .replace(/[aeiou]/g, '')
    .replace(/([a-z])h/g, '$1'); // th->t, bh->b, dh->d, kh->k for forgiving matching
}

function stripTrailingVowel(token) {
  return token.length > 3 ? token.replace(/[aei]$/, '') : token;
}

/**
 * Matches a search query against one or more candidate text fields
 * in BOTH native Hindi (Devanagari) and English/Romanized spellings!
 */
export function matchesBilingualQuery(query, ...fields) {
  const qRaw = String(query || '').trim().toLowerCase();
  if (!qRaw) return true;

  const qNorm = phoneticNormalize(qRaw);
  const qTokens = qNorm.split(' ').filter(Boolean);

  for (const field of fields) {
    if (!field) continue;
    const fRaw = String(field).toLowerCase();

    // 1. Direct native substring match (Hindi, English, Member ID, Pincode, Code)
    if (fRaw.includes(qRaw)) return true;

    // 2. Transliterated substring match
    const fLatin = devanagariToLatin(fRaw);
    if (fLatin.includes(qRaw)) return true;

    // 3. Phonetic normalized substring match
    const fNorm = phoneticNormalize(fRaw);
    if (qNorm && fNorm.includes(qNorm)) return true;

    // 4. Token-wise match with schwa/vowel tolerance + consonant skeleton fallback
    if (qTokens.length > 0) {
      const fWords = fNorm.split(' ').filter(Boolean);
      const allMatch = qTokens.every((qt) => {
        const qStem = stripTrailingVowel(qt);
        const qSkel = consonantSkeleton(qt);
        return fWords.some((fw) => {
          const fStem = stripTrailingVowel(fw);
          if (
            fw.includes(qt) ||
            (qStem.length >= 2 && (fStem.includes(qStem) || fw.includes(qStem))) ||
            (fw.length >= 3 && qt.includes(fStem))
          ) {
            return true;
          }
          // Consonant skeleton check (only for >= 4-char alphabetic query tokens with same starting letter)
          if (/^[a-z]{4,}$/.test(qt) && fw[0] === qt[0]) {
            const fSkel = consonantSkeleton(fw);
            if (qSkel.length >= 3 && (fSkel === qSkel || fSkel.startsWith(qSkel) || qSkel.startsWith(fSkel))) {
              return true;
            }
          }
          return false;
        });
      });
      if (allMatch) return true;
    }
  }
  return false;
}
