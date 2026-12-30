'use client';
import { useEffect, useMemo, useState } from 'react';
import { MapPin, Globe, ChevronDown } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';
import INDIA_STATES_DISTRICTS from '@/data/indiaStatesDistricts.json';

function normName(v = '') {
  return String(v).trim().toLowerCase().replace(/\s+/g, ' ');
}

export default function GalleryPage() {
  const { lang, cmsPages } = useApp();
  const pageMeta = cmsPages?.PAGE_GALLERY;
  const [assets, setAssets] = useState([]);
  const [orgStates, setOrgStates] = useState([]);
  const [orgDistricts, setOrgDistricts] = useState([]);
  const [selectedState, setSelectedState] = useState('ALL_INDIA');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [loading, setLoading] = useState(false);

  // Load active org_units from DB so we map India states/districts to real DB IDs
  useEffect(() => {
    apiFetch('/org/units?level_code=STATE')
      .then((d) => setOrgStates(d.units || []))
      .catch(() => {});
    apiFetch('/org/units?level_code=DISTRICT')
      .then((d) => setOrgDistricts(d.units || []))
      .catch(() => {});
  }, []);

  // Build complete merged list of all 36 Indian States/UTs + any custom DB states
  const allStates = useMemo(() => {
    const dbByNorm = new Map(orgStates.map((s) => [normName(s.name_en), s]));
    const list = INDIA_STATES_DISTRICTS.map((item) => {
      const dbMatch = dbByNorm.get(normName(item.state));
      return {
        key: item.state,
        name_en: item.state,
        name_hi: dbMatch?.name_hi || '',
        dbUnitId: dbMatch?.id || null,
        districts: item.districts,
      };
    });
    const seen = new Set(list.map((x) => normName(x.name_en)));
    for (const s of orgStates) {
      if (!seen.has(normName(s.name_en))) {
        list.push({
          key: s.name_en,
          name_en: s.name_en,
          name_hi: s.name_hi || '',
          dbUnitId: s.id,
          districts: [],
        });
      }
    }
    return list.sort((a, b) => a.name_en.localeCompare(b.name_en, 'en'));
  }, [orgStates]);

  const activeStateObj = useMemo(
    () => allStates.find((s) => s.key === selectedState) || null,
    [allStates, selectedState]
  );

  // Build complete merged list of ALL districts for the selected State
  const stateDistricts = useMemo(() => {
    if (!activeStateObj) return [];
    const stateDbDistricts = activeStateObj.dbUnitId
      ? orgDistricts.filter((d) => d.parent_id === activeStateObj.dbUnitId)
      : [];
    const dbByNorm = new Map(stateDbDistricts.map((d) => [normName(d.name_en), d]));

    const list = (activeStateObj.districts || []).map((nameEn) => {
      const dbMatch = dbByNorm.get(normName(nameEn));
      return {
        key: nameEn,
        name_en: nameEn,
        name_hi: dbMatch?.name_hi || '',
        dbUnitId: dbMatch?.id || null,
      };
    });
    const seen = new Set(list.map((x) => normName(x.name_en)));
    for (const d of stateDbDistricts) {
      if (!seen.has(normName(d.name_en))) {
        list.push({
          key: d.name_en,
          name_en: d.name_en,
          name_hi: d.name_hi || '',
          dbUnitId: d.id,
        });
      }
    }
    return list.sort((a, b) => a.name_en.localeCompare(b.name_en, 'en'));
  }, [activeStateObj, orgDistricts]);

  const activeDistrictObj = useMemo(
    () => stateDistricts.find((d) => d.key === selectedDistrict) || null,
    [stateDistricts, selectedDistrict]
  );

  useEffect(() => {
    if (selectedState === 'ALL_INDIA') {
      setLoading(true);
      apiFetch('/media')
        .then((d) => setAssets(d.assets || []))
        .catch(() => setAssets([]))
        .finally(() => setLoading(false));
      return;
    }

    // Strict gate: when a State is selected, NEVER show media until a District is selected
    if (!selectedDistrict) {
      setAssets([]);
      setLoading(false);
      return;
    }

    // If this district has no org_unit in DB yet, zero approved media exists for it
    if (!activeDistrictObj?.dbUnitId) {
      setAssets([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    apiFetch(`/media?scope=district&district_unit_id=${activeDistrictObj.dbUnitId}`)
      .then((d) => setAssets(d.assets || []))
      .catch(() => setAssets([]))
      .finally(() => setLoading(false));
  }, [selectedState, selectedDistrict, activeDistrictObj?.dbUnitId]);

  const awaitingDistrict = selectedState !== 'ALL_INDIA' && !selectedDistrict;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 suppressHydrationWarning className="text-3xl font-extrabold text-[#4A0B13]">
        {lang === 'hi'
          ? (pageMeta?.title_hi || 'केंद्रीय मीडिया गैलरी')
          : (pageMeta?.title_en || 'Central Media Gallery')}
      </h1>
      <p className="mt-1 text-sm text-[#5E3A30]">
        {lang === 'hi'
          ? (pageMeta?.content_hi || 'एक बार अपलोड और एडमिन स्वीकृति के बाद कार्यक्रम की फोटो एवं वीडियो स्वतः जिला, प्रदेश एवं राष्ट्रीय गैलरी में प्रदर्शित होते हैं।')
          : (pageMeta?.content_en || 'Single-Upload, Multi-Level Gallery: Photos & videos uploaded once and approved by Admin automatically appear across Event, District, State & National galleries with SHA-256 duplicate protection.')}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {/* All India + ALL 36 States & UTs Dropdown */}
        <div className="relative w-full sm:w-auto sm:min-w-[260px]">
          <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F5D696]" />
          <select
            aria-label="Select National Gallery or State"
            value={selectedState}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedState(val);
              setSelectedDistrict('');
              if (val !== 'ALL_INDIA') setAssets([]);
            }}
            className="w-full cursor-pointer appearance-none rounded-xl border border-[#C8A15A] bg-gradient-to-r from-[#4A0B13] to-[#64131E] py-2.5 pl-9 pr-9 text-xs font-bold text-[#FFF4DC] shadow-sm transition focus:outline-none focus:ring-2 focus:ring-[#EE6600]"
          >
            <option value="ALL_INDIA" className="bg-[#FFFDF7] text-[#4A0B13]">
              {lang === 'hi' ? 'संपूर्ण भारत (राष्ट्रीय गैलरी)' : 'All India (National Gallery)'}
            </option>
            {allStates.map((s) => (
              <option key={s.key} value={s.key} className="bg-[#FFFDF7] text-[#4A0B13]">
                {s.name_hi
                  ? (lang === 'hi' ? s.name_hi : s.name_en)
                  : s.name_en}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F5D696]" />
        </div>

        {/* ALL Districts of Selected State — required before showing media */}
        {selectedState !== 'ALL_INDIA' && (
          <div className="relative w-full sm:w-auto sm:min-w-[260px]">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C24B00]" />
            <select
              aria-label="Select District"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="input cursor-pointer appearance-none border-[#C8A15A] bg-[#FFFDF7] py-2.5 pl-9 pr-9 text-xs font-semibold text-[#4A0B13] shadow-sm"
            >
              <option value="">
                {lang === 'hi'
                  ? `जिला चुनें (${stateDistricts.length} जिले)`
                  : `Select District (${stateDistricts.length} districts)`}
              </option>
              {stateDistricts.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.name_hi
                    ? (lang === 'hi' ? d.name_hi : d.name_en)
                    : d.name_en}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A5D19]" />
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {awaitingDistrict ? (
          <div className="card-ornate col-span-full flex flex-col items-center justify-center p-10 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#C8A15A] bg-[#FEF4DC] text-[#C24B00]">
              <MapPin className="h-6 w-6" />
            </div>
            <h2 suppressHydrationWarning className="text-base font-extrabold text-[#4A0B13]">
              {lang === 'hi' ? 'कृपया पहले जिला चुनें' : 'Please Select a District First'}
            </h2>
            <p className="mt-1 max-w-md text-xs text-[#6E4938]">
              {lang === 'hi'
                ? `${activeStateObj?.name_hi || activeStateObj?.name_en || 'चुने गए प्रदेश'} की गैलरी देखने के लिए ऊपर ड्रॉपडाउन से जिला चुनना अनिवार्य है (${stateDistricts.length} जिले उपलब्ध)। बिना जिला चुने मीडिया प्रदर्शित नहीं होगा।`
                : `Selecting a district is required before viewing media for ${activeStateObj?.name_en || 'the selected state'} (${stateDistricts.length} districts available).`}
            </p>
          </div>
        ) : loading ? (
          <div className="card col-span-full p-10 text-center text-sm text-[#7E4D37]">
            {lang === 'hi' ? 'गैलरी लोड हो रही है...' : 'Loading gallery...'}
          </div>
        ) : assets.length > 0 ? (
          assets.map((m) => (
            <div key={m.id} className="card overflow-hidden border border-[#DFC48D]">
              <img src={m.file_url} alt={m.title} className="h-52 w-full object-cover" />
              <div className="p-4">
                <div className="text-sm font-bold text-[#4A0B13]">{m.title}</div>
                <p className="mt-1 text-xs text-[#5E3A30]">{m.caption}</p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {[
                    m.event_title_en
                      ? (lang === 'hi' ? `कार्यक्रम: ${m.event_title_hi || m.event_title_en}` : `Event: ${m.event_title_en}`)
                      : null,
                    (lang === 'hi' ? m.district_hi : (m.district_en || m.district_hi))
                      ? (lang === 'hi' ? `जिला: ${m.district_hi}` : `District: ${m.district_en || m.district_hi}`)
                      : null,
                    (lang === 'hi' ? m.state_hi : (m.state_en || m.state_hi))
                      ? (lang === 'hi' ? `प्रदेश: ${m.state_hi}` : `State: ${m.state_en || m.state_hi}`)
                      : null,
                    lang === 'hi' ? 'राष्ट्रीय: अखिल भारतीय गैलरी' : 'National: All India Gallery',
                  ].filter(Boolean).map((g) => (
                    <span key={g} className="badge bg-[#FFEDD5] text-[#9A3412] text-[10px]">{g}</span>
                  ))}
                </div>
                <div className="mt-2 text-[10px] text-[#7E4D37]">
                  {lang === 'hi'
                    ? `दिनांक: ${m.media_date} • SHA-256 सत्यापित अद्वितीय • एकल रिकॉर्ड #${m.id}`
                    : `Date: ${m.media_date} • SHA-256 Verified Unique • Single DB Record #${m.id}`}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="card col-span-full p-10 text-center text-sm text-[#6E4938]">
            {lang === 'hi'
              ? `${activeDistrictObj?.name_hi || activeDistrictObj?.name_en || 'इस चयनित जिले'} के लिए अभी कोई स्वीकृत मीडिया उपलब्ध नहीं है।`
              : `No approved media found for ${activeDistrictObj?.name_en || 'this district'} yet.`}
          </div>
        )}
      </div>
    </div>
  );
}
