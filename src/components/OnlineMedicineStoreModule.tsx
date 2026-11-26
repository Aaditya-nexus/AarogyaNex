import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  Pill,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  X
} from 'lucide-react';
import {
  TATA_1MG_CATEGORIES,
  TATA_1MG_MEDICINES,
  TATA_1MG_PLATFORM_URL,
  buildTata1mgMedicineUrl,
  filterTata1mgMedicines,
  type RxFilterType,
  type Tata1mgCategory
} from '../utils/tata1mgCatalog';
import { VoiceTranscribeButton } from './VoiceTranscribeButton';

interface OnlineMedicineStoreModuleProps {
  onOpenAiDoctorAgent?: () => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const ALPHABET_INDEX = [
  'All',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
  'O',
  'P',
  'R',
  'S',
  'T',
  'U',
  'V',
  'W',
  'Z'
];

export const OnlineMedicineStoreModule: React.FC<OnlineMedicineStoreModuleProps> = ({
  onOpenAiDoctorAgent,
  showToast
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Tata1mgCategory>('All');
  const [rxFilter, setRxFilter] = useState<RxFilterType>('all');
  const [selectedLetter, setSelectedLetter] = useState<string>('All');

  const filteredMedicines = useMemo(
    () =>
      filterTata1mgMedicines(
        TATA_1MG_MEDICINES,
        searchQuery,
        selectedCategory,
        rxFilter,
        selectedLetter
      ),
    [searchQuery, selectedCategory, rxFilter, selectedLetter]
  );

  const otcCount = useMemo(
    () => TATA_1MG_MEDICINES.filter(m => !m.requiresPrescription).length,
    []
  );
  const rxCount = useMemo(
    () => TATA_1MG_MEDICINES.filter(m => m.requiresPrescription).length,
    []
  );

  const trimmedQuery = searchQuery.trim();
  const directQueryUrl = buildTata1mgMedicineUrl(trimmedQuery);

  return (
    <div className="space-y-5">
      {/* Storefront Hero Banner */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 text-white rounded-2xl p-5 sm:p-6 border border-slate-800 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-200 text-[11px] font-semibold">
              <ShoppingBag className="w-3.5 h-3.5 text-rose-300" />
              <span>Tata 1mg Complete Medicine Directory</span>
              <span className="text-slate-400">•</span>
              <span>{TATA_1MG_MEDICINES.length} Listed + Direct 1mg Lookup</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Online Medicine Store (Tata 1mg)
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Browse all major medicines available on <strong className="text-white">Tata 1mg</strong> across 16 clinical categories or search any medicine name/salt. Clicking any medicine redirects straight to <strong className="text-white">that medicine’s page on Tata 1mg</strong> to check live stock, composition, and order.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenAiDoctorAgent && (
              <button
                type="button"
                onClick={onOpenAiDoctorAgent}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 text-xs font-bold transition inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Not sure? Ask AI Doctor Agent</span>
              </button>
            )}
            <a
              href={TATA_1MG_PLATFORM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm transition inline-flex items-center gap-2"
            >
              <span>Open Tata 1mg Home</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      {/* Search, Voice, Rx/OTC, A-Z & Category Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-3.5">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search any Tata 1mg medicine, salt (e.g. Paracetamol, Telmisartan, Azithromycin), or symptom..."
              aria-label="Search Tata 1mg medicines"
              className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear medicine search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <VoiceTranscribeButton
              label="Speak Medicine"
              contextHint="Indian medicine brand names, generic salt names, or common symptoms"
              onTranscript={text => {
                setSearchQuery(text);
                showToast?.(`Searching Tata 1mg catalog for "${text}"`, 'info');
              }}
              onError={msg => showToast?.(msg, 'error')}
            />

            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700">
              {(
                [
                  { key: 'all', label: `All (${TATA_1MG_MEDICINES.length})` },
                  { key: 'otc', label: `OTC (${otcCount})` },
                  { key: 'rx', label: `Rx (${rxCount})` }
                ] as const
              ).map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setRxFilter(tab.key)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                    rxFilter === tab.key
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Direct Medicine Page Shortcut for ANY typed medicine on Tata 1mg */}
        {trimmedQuery.length >= 2 && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-xs text-rose-900 dark:text-rose-200">
              Looking for <strong className="font-bold">“{trimmedQuery}”</strong> directly on Tata 1mg’s full nationwide catalog?
            </p>
            <a
              href={directQueryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold transition inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
            >
              <span>Open “{trimmedQuery}” on Tata 1mg</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {/* A-Z Quick Alphabetical Index */}
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1.5">
            A–Z:
          </span>
          {ALPHABET_INDEX.map(letter => {
            const active = selectedLetter === letter;
            return (
              <button
                key={letter}
                type="button"
                onClick={() => setSelectedLetter(letter)}
                className={`px-2 py-1 rounded-md text-[11px] font-bold transition ${
                  active
                    ? 'bg-slate-900 dark:bg-cyan-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {letter}
              </button>
            );
          })}
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-wrap gap-1.5">
          {TATA_1MG_CATEGORIES.map(category => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition border ${
                  active
                    ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-cyan-400'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Status Line */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Showing <strong className="text-slate-900 dark:text-white">{filteredMedicines.length}</strong> medicine
          {filteredMedicines.length === 1 ? '' : 's'} available on Tata 1mg
          {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}
          {selectedLetter !== 'All' ? ` starting with "${selectedLetter}"` : ''}
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span>Click any medicine card to go directly to that medicine’s Tata 1mg page</span>
        </p>
      </div>

      {/* Medicine Grid */}
      {filteredMedicines.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center mx-auto">
            <Pill className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {trimmedQuery
              ? `“${trimmedQuery}” isn’t in the local quick list yet — open it directly on Tata 1mg`
              : 'No matching medicines in the filtered view'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Reset filters to view all {TATA_1MG_MEDICINES.length} cataloged medicines, or jump directly to the Tata 1mg medicine page for your search.
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-1 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setRxFilter('all');
                setSelectedLetter('All');
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition"
            >
              Reset All Filters
            </button>
            <a
              href={directQueryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition inline-flex items-center gap-1.5"
            >
              <span>
                {trimmedQuery
                  ? `Open “${trimmedQuery}” Page on Tata 1mg`
                  : 'Browse Full Tata 1mg Catalog'}
              </span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      ) : (
        <div
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
          data-testid="tata-1mg-medicine-grid"
        >
          {filteredMedicines.map(med => (
            <a
              key={med.id}
              href={med.redirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-500/70 shadow-xs hover:shadow-md transition-colors flex flex-col justify-between overflow-hidden"
            >
              <div className="p-4 space-y-3">
                {/* Header Row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-cyan-700 dark:text-cyan-400 block mb-0.5">
                      {med.category}
                    </span>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition leading-snug">
                      {med.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      By {med.manufacturer}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border ${
                      med.requiresPrescription
                        ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                        : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    }`}
                  >
                    {med.requiresPrescription ? 'Rx Required' : 'OTC'}
                  </span>
                </div>

                {/* Salt & Pack */}
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                  <p className="text-[11px] text-slate-700 dark:text-slate-200 font-semibold">
                    <span className="text-slate-400 font-normal">Composition: </span>
                    {med.composition}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {med.form} • {med.packSize}
                  </p>
                </div>

                {/* Primary Uses */}
                <div className="flex flex-wrap gap-1.5">
                  {med.primaryUses.map((use, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-medium"
                    >
                      <Tag className="w-2.5 h-2.5 text-slate-400" />
                      {use}
                    </span>
                  ))}
                </div>

                {/* Safety Note */}
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                  {med.safetyNote}
                </p>
              </div>

              {/* Footer Price + Direct Medicine Page Redirect CTA */}
              <div className="px-4 py-3 bg-slate-50/90 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] text-slate-400 block leading-none">Indicative MRP</span>
                  <span className="text-base font-extrabold text-slate-900 dark:text-white">
                    ₹{med.indicativeMrpInr}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 group-hover:bg-rose-500 text-white text-[11px] font-bold transition shadow-xs">
                  <span>View on Tata 1mg</span>
                  <ExternalLink className="w-3 h-3" />
                </span>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
};
