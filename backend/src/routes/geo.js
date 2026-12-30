const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const { core, DATA_DIR } = require('../db');

const router = express.Router();

const GEO_DIR = path.join(DATA_DIR, 'geo');
const PANCHAYAT_CACHE_FILE = path.join(GEO_DIR, 'panchayat_cache.json');

function normKey(s = '') {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

let assembliesIndex = {};
let blocksIndex = {};
const panchayatCache = new Map();

try {
  assembliesIndex = JSON.parse(fs.readFileSync(path.join(GEO_DIR, 'assemblies_index.json'), 'utf8'));
} catch (e) {
  console.warn('[GEO] assemblies_index.json missing:', e.message);
}
try {
  blocksIndex = JSON.parse(fs.readFileSync(path.join(GEO_DIR, 'blocks_index.json'), 'utf8'));
} catch (e) {
  console.warn('[GEO] blocks_index.json missing:', e.message);
}
try {
  if (fs.existsSync(PANCHAYAT_CACHE_FILE)) {
    const raw = JSON.parse(fs.readFileSync(PANCHAYAT_CACHE_FILE, 'utf8'));
    for (const [k, v] of Object.entries(raw)) {
      if (Array.isArray(v)) panchayatCache.set(k, v);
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
      for (const [k, v] of panchayatCache.entries()) obj[k] = v;
      fs.writeFileSync(PANCHAYAT_CACHE_FILE, JSON.stringify(obj));
    } catch {}
  }, 1500);
}

// State name aliases between LGD/current naming and DataMeet pre-delimitation dataset
const STATE_ALIASES = {
  odisha: ['odisha', 'orissa'],
  uttarakhand: ['uttarakhand', 'uttarkhand', 'uttaranchal'],
  jammuandkashmir: ['jammuandkashmir', 'jammukashmir'],
  telangana: ['telangana', 'andhrapradesh'],
  delhi: ['delhi', 'nctofdelhi'],
  puducherry: ['puducherry', 'pondicherry'],
};

const STATE_POST_ALIASES = {
  odisha: ['odisha', 'orissa'],
  jammuandkashmir: ['jammuandkashmir', 'jammukashmir'],
  delhi: ['delhi', 'newdelhi'],
  dadraandnagarhavelianddamananddiu: ['dadraandnagarhaveli', 'damananddiu', 'dadraandnagarhavelianddamananddiu'],
  andamanandnicobarislands: ['andamanandnicobarislands', 'andamanandnicobar'],
};

function findAssemblyStateEntry(stateName) {
  const sk = normKey(stateName);
  const candidates = STATE_ALIASES[sk] || [sk];
  for (const c of candidates) {
    if (assembliesIndex[c]) return assembliesIndex[c];
  }
  return null;
}

function findBestDistrictMatch(districtsObj, districtName) {
  if (!districtsObj) return null;
  const dk = normKey(districtName);
  if (districtsObj[dk]) return districtsObj[dk];
  // Partial match (e.g. "Mumbai Suburban" -> "Mumbai", "Allahabad" <-> "Prayagraj")
  const keys = Object.keys(districtsObj);
  const prefix = keys.find((k) => k.startsWith(dk) || dk.startsWith(k));
  if (prefix) return districtsObj[prefix];
  return null;
}

async function fetchIndiaPost(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data) || data[0]?.Status !== 'Success' || !Array.isArray(data[0]?.PostOffice)) {
      return [];
    }
    return data[0].PostOffice;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

function matchesState(postState, wantedState) {
  if (!wantedState) return true;
  const ps = normKey(postState);
  const ws = normKey(wantedState);
  if (ps === ws) return true;
  const aliases = STATE_POST_ALIASES[ws] || [];
  return aliases.includes(ps);
}

// GET /api/v1/geo/assemblies?state=&district=
router.get('/assemblies', (req, res) => {
  const state = String(req.query.state || '').trim();
  const district = String(req.query.district || '').trim();
  if (!state || !district) return res.json({ assemblies: [] });

  const stEntry = findAssemblyStateEntry(state);
  let dtEntry = findBestDistrictMatch(stEntry?.districts, district);

  // Merge any custom DB assembly units for that district
  const dbRows = core.all(
    `SELECT ou.name_en, ou.name_hi, ou.code
     FROM org_units ou
     JOIN org_levels ol ON ol.id = ou.level_id
     LEFT JOIN org_units p ON p.id = ou.parent_id
     WHERE ol.code = 'ASSEMBLY' AND ou.is_active = 1 AND lower(p.name_en) = lower(?)`,
    [district]
  );

  const list = [];
  const seen = new Set();

  for (const r of dbRows) {
    const k = normKey(r.name_en);
    if (!seen.has(k)) {
      seen.add(k);
      list.push({ ac_no: null, name: r.name_en, name_hi: r.name_hi });
    }
  }
  for (const a of dtEntry?.assemblies || []) {
    const k = normKey(a.name);
    if (!seen.has(k)) {
      seen.add(k);
      list.push({ ac_no: a.ac_no, name: a.name, name_hi: null });
    }
  }

  // Fallback for UTs/districts missing in pre-delimitation shapefile: let user still pick or enter
  res.json({ state, district, count: list.length, assemblies: list });
});

// GET /api/v1/geo/mandals?state=&district=
router.get('/mandals', (req, res) => {
  const state = String(req.query.state || '').trim();
  const district = String(req.query.district || '').trim();
  if (!district) return res.json({ mandals: [] });

  const dk = normKey(district);
  let bucket = blocksIndex[dk];
  if (!bucket) {
    const allKeys = Object.keys(blocksIndex);
    const matchKey = allKeys.find((k) => k.startsWith(dk) || dk.startsWith(k));
    if (matchKey) bucket = blocksIndex[matchKey];
  }

  const list = [];
  const seen = new Set();

  // Merge DB mandals first
  const dbMandals = core.all(
    `SELECT ou.name_en, ou.name_hi
     FROM org_units ou
     JOIN org_levels ol ON ol.id = ou.level_id
     WHERE ol.code = 'MANDAL' AND ou.is_active = 1 AND ou.materialized_path LIKE (
       SELECT COALESCE((SELECT materialized_path || '%' FROM org_units WHERE lower(name_en) = lower(?) LIMIT 1), '___NONE___')
     )`,
    [district]
  );
  for (const m of dbMandals) {
    const k = normKey(m.name_en);
    if (!seen.has(k)) {
      seen.add(k);
      list.push({ code: '', name: m.name_en, name_hi: m.name_hi });
    }
  }

  // If multiple districts share the same name across states, prefer the one with matching or largest blockList
  if (bucket && bucket.length > 0) {
    const primary = bucket.slice().sort((a, b) => b.blocks.length - a.blocks.length)[0];
    for (const b of primary.blocks) {
      const k = normKey(b.name);
      if (!seen.has(k)) {
        seen.add(k);
        list.push({ code: b.code, name: b.name, name_hi: null });
      }
    }
  }

  list.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  res.json({ state, district, count: list.length, mandals: list });
});

// GET /api/v1/geo/localities?state=&district=&assembly=&mandal=&area_type=RURAL|URBAN
// Queries India Post by mandal + assembly + district and cleanly separates Urban Cities/Towns (SO/HO) vs Rural Gram Panchayats (BO)!
router.get('/localities', async (req, res) => {
  const state = String(req.query.state || '').trim();
  const district = String(req.query.district || '').trim();
  const assembly = String(req.query.assembly || '').trim();
  const mandal = String(req.query.mandal || '').trim();
  const areaType = String(req.query.area_type || 'RURAL').toUpperCase() === 'URBAN' ? 'URBAN' : 'RURAL';

  if (!district && !mandal && !assembly) return res.json({ area_type: areaType, count: 0, items: [] });

  const cacheKey = `LOC::${normKey(state)}::${normKey(district)}::${normKey(assembly)}::${normKey(mandal)}::${areaType}`;
  if (panchayatCache.has(cacheKey)) {
    const cached = panchayatCache.get(cacheKey);
    return res.json({ area_type: areaType, count: cached.length, cached: true, items: cached });
  }

  const dk = normKey(district);
  const allPos = [];
  const seen = new Set();

  const ingest = (offices) => {
    for (const po of offices) {
      if (!matchesState(po.State, state)) continue;
      if (dk) {
        const pod = normKey(po.District);
        if (pod !== dk && !pod.startsWith(dk) && !dk.startsWith(pod)) continue;
      }
      const key = `${normKey(po.Name)}::${po.Pincode}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const bt = String(po.BranchType || '').trim();
      const isUrbanPo = /sub post office|head post office|\bso\b|\bho\b/i.test(bt);
      allPos.push({
        name: String(po.Name || '').trim(),
        block: po.Block && po.Block !== 'NA' ? String(po.Block).trim() : (mandal || ''),
        district: String(po.District || district).trim(),
        state: String(po.State || state).trim(),
        pincode: String(po.Pincode || '').trim(),
        branchType: bt,
        isUrban: isUrbanPo,
      });
    }
  };

  // Query up to 3 relevant terms in parallel (mandal, assembly, district) so areas like Kushinagar->Khadda->Nebua Naurangia get rich real results!
  const queries = Array.from(
    new Set(
      [mandal, assembly, district]
        .map((q) => String(q || '').replace(/[-_]/g, ' ').replace(/\([^)]*\)/g, '').replace(/^\d+\s*[—–-]\s*/, '').trim())
        .filter((q) => q.length >= 2)
    )
  );

  const batches = await Promise.all(
    queries.map((q) => fetchIndiaPost(`https://api.postalpincode.in/postoffice/${encodeURIComponent(q)}`))
  );
  batches.forEach(ingest);

  // Expand via matched PIN code(s) when fewer than 6 preferred items found —
  // unlocks ALL real rural Gram Panchayats/Branch POs around e.g. Khadda (274802) or Barhaj (274601)!
  const currentPref = allPos.filter((x) => (areaType === 'URBAN' ? x.isUrban : !x.isUrban));
  if (currentPref.length < 6 && allPos.length > 0) {
    const uniquePins = Array.from(new Set(allPos.map((p) => p.pincode).filter((p) => /^\d{6}$/.test(p)))).slice(0, 2);
    const pinBatches = await Promise.all(
      uniquePins.map((pin) => fetchIndiaPost(`https://api.postalpincode.in/pincode/${pin}`))
    );
    pinBatches.forEach(ingest);
  }

  // Separate Urban Cities/Towns (Sub/Head PO) vs Rural Gram Panchayats (Branch PO)
  const preferred = allPos.filter((x) => (areaType === 'URBAN' ? x.isUrban : !x.isUrban));
  const fallback = allPos.filter((x) => (areaType === 'URBAN' ? !x.isUrban : x.isUrban));
  const items = (preferred.length >= 3 ? preferred : [...preferred, ...fallback])
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));

  if (items.length > 0) {
    panchayatCache.set(cacheKey, items);
    schedulePersist();
  }

  res.json({
    state,
    district,
    assembly,
    mandal,
    area_type: areaType,
    count: items.length,
    source: 'India Post Directory',
    items,
  });
});

// GET /api/v1/geo/panchayats?state=&district=&mandal=
// Returns real Gram Panchayats / Post Offices / Villages + exact 6-digit PIN Codes via India Post API (cached!)
router.get('/panchayats', async (req, res) => {
  const state = String(req.query.state || '').trim();
  const district = String(req.query.district || '').trim();
  const mandal = String(req.query.mandal || '').trim();

  if (!district && !mandal) return res.json({ panchayats: [] });

  const cacheKey = `${normKey(state)}::${normKey(district)}::${normKey(mandal)}`;
  if (panchayatCache.has(cacheKey)) {
    const cached = panchayatCache.get(cacheKey);
    return res.json({ state, district, mandal, count: cached.length, cached: true, panchayats: cached });
  }

  const dk = normKey(district);
  const mk = normKey(mandal);
  const collected = [];
  const seen = new Set();

  const ingest = (offices, strictDistrict = true) => {
    for (const po of offices) {
      if (!matchesState(po.State, state)) continue;
      if (strictDistrict && dk) {
        const pod = normKey(po.District);
        if (pod !== dk && !pod.startsWith(dk) && !dk.startsWith(pod)) continue;
      }
      const key = `${normKey(po.Name)}::${po.Pincode}`;
      if (seen.has(key)) continue;
      seen.add(key);
      collected.push({
        name: String(po.Name || '').trim(),
        block: po.Block && po.Block !== 'NA' ? String(po.Block).trim() : (mandal || ''),
        district: String(po.District || district).trim(),
        state: String(po.State || state).trim(),
        pincode: String(po.Pincode || '').trim(),
        branchType: String(po.BranchType || '').trim(),
      });
    }
  };

  // Query India Post by mandal name first (most specific)
  if (mandal) {
    const cleaned = mandal.replace(/[-_]/g, ' ').replace(/\([^)]*\)/g, '').trim();
    const res1 = await fetchIndiaPost(`https://api.postalpincode.in/postoffice/${encodeURIComponent(cleaned)}`);
    ingest(res1, true);
  }

  // If fewer than 3 matches for mandal, also query by district name so user gets rich real choices with exact PIN codes
  if (collected.length < 3 && district) {
    const res2 = await fetchIndiaPost(`https://api.postalpincode.in/postoffice/${encodeURIComponent(district)}`);
    ingest(res2, true);
    // Secondary match: filter by block if available
    if (mk && collected.length === 0) {
      ingest(res2.filter((po) => normKey(po.Block) === mk), false);
    }
  }

  collected.sort((a, b) => a.name.localeCompare(b.name, 'en'));

  if (collected.length > 0) {
    panchayatCache.set(cacheKey, collected);
    schedulePersist();
  }

  res.json({
    state,
    district,
    mandal,
    count: collected.length,
    source: 'India Post Directory',
    panchayats: collected,
  });
});

// GET /api/v1/geo/pincode/:pin — Reverse lookup real Gram Panchayats / Post Offices for any 6-digit PIN code
router.get('/pincode/:pin', async (req, res) => {
  const pin = String(req.params.pin || '').replace(/\D/g, '');
  if (pin.length !== 6) return res.status(400).json({ error: 'Valid 6-digit PIN code required' });

  const cacheKey = `PIN::${pin}`;
  if (panchayatCache.has(cacheKey)) {
    const cached = panchayatCache.get(cacheKey);
    return res.json({ pincode: pin, count: cached.length, cached: true, panchayats: cached });
  }

  const offices = await fetchIndiaPost(`https://api.postalpincode.in/pincode/${pin}`);
  const list = offices.map((po) => ({
    name: String(po.Name || '').trim(),
    block: po.Block && po.Block !== 'NA' ? String(po.Block).trim() : '',
    district: String(po.District || '').trim(),
    state: String(po.State || '').trim(),
    pincode: String(po.Pincode || pin).trim(),
    branchType: String(po.BranchType || '').trim(),
  })).sort((a, b) => a.name.localeCompare(b.name, 'en'));

  if (list.length > 0) {
    panchayatCache.set(cacheKey, list);
    schedulePersist();
  }

  res.json({ pincode: pin, count: list.length, source: 'India Post Directory', panchayats: list });
});

module.exports = router;
