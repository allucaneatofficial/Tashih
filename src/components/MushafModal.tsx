/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { X, Search, BookOpen, Volume2, Bookmark, Check, AlertCircle, PlusCircle } from "lucide-react";
import { Surah } from "../types";
import { quranSurahs } from "../data";

interface MushafModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSurahNumber: number;
  highlightStart: number;
  highlightEnd: number;
  onAddAsCustomQuestion?: (selectedVerseDetail: {
    surahNumber: number;
    surahName: string;
    nomorAyat: number;
    teksArab: string;
    teksIndonesia: string;
    nextTeksArab: string;
    nextTeksIndonesia: string;
  }) => void;
}

interface Ayat {
  nomorAyat: number;
  teksArab: string;
  teksIndonesia: string;
}

export const MushafModal: React.FC<MushafModalProps> = ({
  isOpen,
  onClose,
  initialSurahNumber,
  highlightStart,
  highlightEnd,
  onAddAsCustomQuestion
}) => {
  const [selectedSurahNum, setSelectedSurahNum] = useState<number>(initialSurahNumber);
  const [ayats, setAyats] = useState<Ayat[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const currentSurahMeta = quranSurahs.find(s => s.number === selectedSurahNum) || quranSurahs[0];

  useEffect(() => {
    if (isOpen) {
      setSelectedSurahNum(initialSurahNumber);
    }
  }, [isOpen, initialSurahNumber]);

  useEffect(() => {
    if (!isOpen) return;

    const fetchSurat = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`https://equran.id/api/v2/surat/${selectedSurahNum}`);
        if (!response.ok) {
          throw new Error("Gagal mengambil data ayat dari API server");
        }
        const result = await response.json();
        
        if (result && result.code === 200 && result.data && result.data.ayat) {
          const formattedAyats = result.data.ayat.map((a: any) => ({
            nomorAyat: a.nomorAyat,
            teksArab: a.teksArab,
            teksIndonesia: a.teksIndonesia
          }));
          setAyats(formattedAyats);
        } else {
          throw new Error("Format data API tidak sesuai");
        }
      } catch (err: any) {
        console.warn("Using offline simulated view for Mushaf modal", err);
        // Fallback simulated verses for the elected range
        const fallbackList: Ayat[] = [];
        const limit = Math.min(currentSurahMeta.totalVerses, 15);
        for (let i = 1; i <= limit; i++) {
          fallbackList.push({
            nomorAyat: i,
            teksArab: `بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ - قِرَاءَةُ سُورَةِ ${currentSurahMeta.arabic} الآيَةُ ﴿${i}﴾`,
            teksIndonesia: `[Tampilan Luring] Membaca Mushaf Surat ${currentSurahMeta.name} Ayat ke-${i}. Silakan sambungkan internet Anda untuk memuat naskah lengkap digital Madinah secara otomatis.`
          });
        }
        setAyats(fallbackList);
        setError("Sistem berjalan dalam mode luring rasyid offline. Menampilkan teks panduan visual.");
      } finally {
        setLoading(false);
      }
    };

    fetchSurat();
  }, [selectedSurahNum, isOpen]);

  if (!isOpen) return null;

  // Filter surahs for selection search
  const filteredSurahs = quranSurahs.filter(s => 
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.number.toString().includes(searchQuery)
  );

  return (
    <div className="fixed inset-0 bg-red-955/80 bg-red-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 z-[100] animate-[fadeIn_0.2s_ease_out]">
      <div 
        id="mushaf-modal-card"
        className="bg-white border-8 border-red-800 rounded-3xl w-full max-w-4xl h-[90vh] flex flex-col shadow-2xl relative overflow-hidden"
      >
        {/* Inner gold border */}
        <div className="absolute inset-1.5 border border-amber-500/50 rounded-2xl pointer-events-none z-10" />

        {/* Modal Header */}
        <div className="bg-red-800 text-white p-4 sm:p-5 relative z-20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b-2 border-amber-500/40">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-white text-red-700 flex items-center justify-center font-bold shadow-md">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-sm sm:text-lg tracking-tight flex items-center gap-1.5">
                MUSHAF AL-QURAN DIGITAL LENGKAP
              </h2>
              <p className="text-[10px] text-red-100 font-medium">
                Sarat Panduan Uji: <span className="font-bold text-yellow-300">QS. {currentSurahMeta.name} ({currentSurahMeta.arabic})</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto">
            {/* Quick selectors or indicators */}
            <span className="bg-white/10 border border-white/20 text-yellow-300 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded">
              Highlight Ayat: {highlightStart} s/d {highlightEnd}
            </span>
            <button
              id="clos-mushaf-modal"
              onClick={onClose}
              className="p-1 px-3 bg-red-900 hover:bg-red-950 text-white rounded-lg border border-red-700 transition-all cursor-pointer flex items-center gap-1"
            >
              <X className="w-4 h-4" />
              <span className="text-[11px] font-bold">TUTUP</span>
            </button>
          </div>
        </div>

        {/* Modal Main Layout: Left Selection Column for 114 Surahs, Right scroll for verses */}
        <div className="flex-1 flex overflow-hidden bg-[#faf8f5]">
          
          {/* Side Panel: Surah List (114 Surahs Selection Panel) */}
          <div className="w-64 border-r border-red-90/20 border-red-100 hidden md:flex flex-col bg-white">
            
            {/* Search Input */}
            <div className="p-3 border-b border-gray-100 bg-gray-50/50">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Cari surat..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-gray-800 font-medium focus:outline-none focus:ring-1 focus:ring-red-650"
                />
              </div>
            </div>

            {/* Scrollable list of 114 Surahs */}
            <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
              {filteredSurahs.map((s) => {
                const isActive = s.number === selectedSurahNum;
                return (
                  <button
                    key={s.number}
                    onClick={() => setSelectedSurahNum(s.number)}
                    className={`w-full p-2.5 px-3.5 text-left text-xs transition-all flex items-center justify-between cursor-pointer ${
                      isActive 
                        ? "bg-red-50 text-red-950 font-bold border-l-4 border-red-600" 
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center font-mono text-[9px] font-bold ${
                        isActive ? "bg-red-600 text-white" : "bg-gray-100 text-gray-600"
                      }`}>
                        {s.number}
                      </span>
                      <span>{s.name}</span>
                    </div>
                    <span className="text-gray-400 font-serif text-[11px]">{s.arabic}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Panel: Content / Ayat displays */}
          <div className="flex-1 flex flex-col overflow-hidden">
            
            {/* Mobile Dropdown Search alternative */}
            <div className="p-3 border-b border-gray-100 bg-white block md:hidden">
              <label htmlFor="mushaf-mob-select" className="text-[10px] uppercase font-bold text-gray-500 block mb-1">Pindah Surat Target:</label>
              <select
                id="mushaf-mob-select"
                value={selectedSurahNum}
                onChange={(e) => setSelectedSurahNum(Number(e.target.value))}
                className="w-full bg-gray-50 border border-gray-205 border-gray-200 rounded-xl px-2.5 py-1.5 text-xs text-gray-800 font-bold"
              >
                {quranSurahs.map((s) => (
                  <option key={s.number} value={s.number}>
                    QS. {s.number}. {s.name} ({s.totalVerses} Ayat)
                  </option>
                ))}
              </select>
            </div>

            {/* Quick alert bar if offline/info */}
            {error && (
              <div className="bg-red-50 border-b border-red-100 p-2 text-[10px] text-red-700 flex items-center justify-center gap-1.5 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Scrollable Ayats panel */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              
              {/* Surah Bismillah Banner if not At-Taubah */}
              {selectedSurahNum !== 9 && (
                <div className="text-center py-6 border-b border-dashed border-red-100">
                  <div className="font-arabic text-2xl text-red-950 font-bold select-all tracking-wide">
                    بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                  </div>
                  <p className="text-[10px] text-gray-500 italic mt-1">"Dengan menyebut nama Allah Yang Maha Pengasih lagi Maha Penyayang."</p>
                </div>
              )}

              {loading ? (
                <div className="flex flex-col items-center justify-center py-20 space-y-3">
                  <div className="w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs text-red-800 font-bold animate-pulse">Menghubungkan Server Lajnah Al-Quran...</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {ayats.map((ayat, index) => {
                    // Check if this verse is in the highlighted configured test range
                    const isHighlighted = 
                      selectedSurahNum === initialSurahNumber &&
                      ayat.nomorAyat >= highlightStart && 
                      ayat.nomorAyat <= highlightEnd;

                    return (
                      <div 
                        key={ayat.nomorAyat}
                        className={`p-4 rounded-2xl border transition-all duration-300 relative ${
                          isHighlighted 
                            ? "bg-red-500/10 border-red-550 border-red-400 ring-2 ring-red-600/30 shadow-md transform scale-[1.01]" 
                            : "bg-white border-gray-150 border-gray-100 hover:border-gray-200"
                        }`}
                      >
                        {/* Highlight Badge */}
                        {isHighlighted && (
                          <span className="absolute top-2.5 left-2.5 bg-red-600 text-white font-bold text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm select-all">
                            <Bookmark className="w-2.5 h-2.5 text-white" /> Target Saringan Ujian
                          </span>
                        )}

                        <div className="flex flex-col space-y-4">
                          
                          {/* Verse Number & Arabic row */}
                          <div className="flex justify-between items-start gap-4">
                            
                            {/* Verse designator badge */}
                            <span className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-mono font-bold select-none ${
                              isHighlighted ? "bg-red-600 text-white" : "bg-gray-100 text-gray-600"
                            }`}>
                              {ayat.nomorAyat}
                            </span>

                            {/* Full Arabic text */}
                            <div className="flex-1 text-right select-all">
                              <p className="arabic-text text-2xl sm:text-3xl text-red-950 font-bold leading-loose tracking-wide font-arabic">
                                {ayat.teksArab}
                              </p>
                            </div>

                          </div>

                          {/* Indonesian translation text with dynamic "+" test maker button */}
                          <div className="pt-2 border-t border-gray-100/80 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                            <div className="flex-1">
                              <p className="text-xs text-gray-500 font-bold select-none uppercase tracking-wider mb-0.5 font-sans">Terjemah:</p>
                              <p className="text-xs sm:text-sm text-gray-800 leading-relaxed font-medium">
                                {ayat.teksIndonesia}
                              </p>
                            </div>

                            {/* Quick Add Question Button */}
                            {onAddAsCustomQuestion && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextAyat = ayats[index + 1];
                                  onAddAsCustomQuestion({
                                    surahNumber: selectedSurahNum,
                                    surahName: currentSurahMeta.name,
                                    nomorAyat: ayat.nomorAyat,
                                    teksArab: ayat.teksArab,
                                    teksIndonesia: ayat.teksIndonesia,
                                    nextTeksArab: nextAyat ? nextAyat.teksArab : "",
                                    nextTeksIndonesia: nextAyat ? nextAyat.teksIndonesia : ""
                                  });
                                }}
                                className="self-end md:self-center shrink-0 bg-red-600 hover:bg-red-700 text-white font-extrabold text-[10px] sm:text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer hover:shadow-red-500/20"
                                title="Jadikan ayat ini sebagai Soal Ujian"
                              >
                                <PlusCircle className="w-3.5 h-3.5" />
                                <span>+ Jadikan Soal</span>
                              </button>
                            )}
                          </div>

                        </div>

                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick helpful notice bottom bar */}
            <div className="bg-white border-t border-gray-100 p-3 px-4 flex justify-between items-center text-[10px] text-gray-500">
              <span className="flex items-center gap-1">
                <Bookmark className="w-3 nav h-3 text-red-600" /> Verse highlights help identify questions.
              </span>
              <span>Total verses listed: {ayats.length}</span>
            </div>

          </div>

        </div>

        {/* Modal Royal Gilded Footer */}
        <div className="bg-red-50 text-center py-2.5 text-[10px] border-t border-red-100 text-red-800 font-serif font-bold">
          PERLAJNAHAN MUSHAF AL-QURAN DIGITAL SANTRIS INDONESIA
        </div>

      </div>
    </div>
  );
};
