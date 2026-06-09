/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Question, QuestionType } from "../types";
import { Eye, EyeOff, BookOpen, AlertCircle, HelpCircle, Volume2, ChevronDown, ChevronUp, Sparkles, ChevronRight } from "lucide-react";
import { getJuzNumber } from "../data";

interface MushafViewProps {
  question: Question | null;
  showAnswer: boolean;
  setShowAnswer: (show: boolean) => void;
  isSpinning: boolean;
  currentSpinningSurahName?: string;
  currentSpinningVerseNum?: number;
  onBismillahClick?: () => void;
  onNextVerse?: () => void;
  onNextSurah?: () => void;
}

export const MushafView: React.FC<MushafViewProps> = ({
  question,
  showAnswer,
  setShowAnswer,
  isSpinning,
  currentSpinningSurahName,
  currentSpinningVerseNum,
  onBismillahClick,
  onNextVerse,
  onNextSurah
}) => {
  const [showQuestionTranslation, setShowQuestionTranslation] = useState<boolean>(true);
  const [showAnswerTranslation, setShowAnswerTranslation] = useState<boolean>(true);
  const [showExplanation, setShowExplanation] = useState<boolean>(true);

  // Reset internal display states when question ID changes
  useEffect(() => {
    setShowQuestionTranslation(true);
    setShowAnswerTranslation(true);
    setShowExplanation(true);
  }, [question?.id]);

  // Sample beautiful quranic phrases to swap dynamically during visual spin
  const spinningArabicTexts = [
    "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
    "الرَّحْمَٰنِ الرَّحِيمِ مَالِكِ يَوْمِ الدِّينِ",
    "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ",
    "اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ",
    "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ",
    "إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ",
    "فَصَلِّ لِرَبِّكَ وَانْحَرْ",
    "قُلْ هُوَ اللَّهُ أَحَدٌ اللَّهُ الصَّمَدُ",
    "وَلَسَوْفَ يُعْطِيكَ رَبُwكَ فَتَرْضَىٰ",
    "إِنَّ مَعَ الْعُسْرِ يُسْرًا"
  ];

  const activeSpinningPhrase = spinningArabicTexts[(currentSpinningVerseNum || 0) % spinningArabicTexts.length];

  return (
    <div id="mushaf-layout" className="w-full max-w-4xl mx-auto px-1 sm:px-0">
      {/* Outer Mushaf Card Frame with strict 16:9 aspect ratio */}
      <div 
        id="mushaf-card"
        className="relative bg-[#ffffff] border-[8px] md:border-[12px] border-red-800 rounded-2xl shadow-2xl overflow-hidden w-full aspect-video flex flex-col p-1 sm:p-2 transition-all duration-300 mushaf-glow-red select-none"
        style={{ backgroundImage: "linear-gradient(135deg, #ffffff 0%, #fefcfb 100%)" }}
      >
        {/* Inner Gold Gilded Border Lines */}
        <div className="absolute inset-1.5 md:inset-2 border-2 border-amber-500/60 rounded-lg pointer-events-none z-0" />
        <div className="absolute inset-2 md:inset-3 border border-amber-500/30 rounded-lg pointer-events-none z-0" />
        
        {/* Traditional Red Ribbon Corner Ornaments */}
        <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-red-600 rounded-tl-sm pointer-events-none z-0" />
        <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-red-600 rounded-tr-sm pointer-events-none z-0" />
        <div className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-red-600 rounded-bl-sm pointer-events-none z-0" />
        <div className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-red-600 rounded-br-sm pointer-events-none z-0" />

        {/* Header Ribbon Indicator inside the 16:9 card */}
        <div className="relative z-10 flex justify-between items-center px-4 sm:px-6 pt-2.5 pb-2 border-b border-red-100/90 text-red-950 font-bold shrink-0">
          {!isSpinning && question ? (
            <>
              <span className="flex items-center gap-1.5">
                <span className="font-mono text-[9px] sm:text-[11px] text-white bg-red-650 bg-red-600 px-2 py-0.5 rounded font-bold uppercase shadow-sm">
                  JUZ {getJuzNumber(question.surahNumber, question.verseStart)}
                </span>
                {showAnswer ? (
                  <span className="font-mono text-[9px] sm:text-[11px] text-white bg-emerald-600 px-2 py-0.5 rounded font-bold uppercase shadow-sm animate-pulse">
                    KUNCI JAWABAN
                  </span>
                ) : (
                  <span className="font-mono text-[9px] sm:text-[11px] text-white bg-amber-600 px-2 py-0.5 rounded font-bold uppercase shadow-sm">
                    SOAL UJIAN
                  </span>
                )}
              </span>
              <span className="font-sans font-extrabold uppercase tracking-wider text-red-800 text-[11px] sm:text-sm">
                QS. {question.surahName} : Ayat {question.verseStart}
                {question.verseEnd > question.verseStart ? `-${question.verseEnd}` : ""}
              </span>
              <span className="font-sans font-bold text-[9px] sm:text-[11px] bg-red-50 text-red-700 px-2 py-0.5 rounded border border-red-100">
                Hal {question.mushafPage}
              </span>
            </>
          ) : (
            <>
              <span className="text-red-700/50 text-[10px] uppercase font-bold tracking-widest">TASHIH DIGITAL</span>
              <span className="text-red-700 font-extrabold text-[11px] sm:text-xs uppercase tracking-widest animate-pulse">
                SISTEM ACAK TAHFIDZ DIGITAL
              </span>
              <span className="text-gray-400 text-[10px] uppercase font-bold tracking-widest">STAGE SCREEN</span>
            </>
          )}
        </div>

        {/* Center Screen Container */}
        <div className="relative flex-1 flex flex-col justify-center items-center overflow-hidden z-10 px-4 sm:px-8 py-2 md:py-3">
          
          {/* SPINNING PLACEHOLDER CAROUSEL */}
          {isSpinning ? (
            <div id="spinning-loader" className="flex flex-col items-center justify-center space-y-2 sm:space-y-4 py-2 text-center w-full animate-fadeIn">
              
              {/* Rotating glowing sphere */}
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center">
                <div className="absolute inset-0 border-4 border-dashed border-red-650 border-red-600 rounded-full animate-spin-slow opacity-85" />
                <div className="absolute inset-1.5 bg-red-50 rounded-full animate-pulse opacity-70" />
                <BookOpen className="w-7 h-7 sm:w-9 sm:h-9 text-red-700 z-10" />
              </div>

              <div className="space-y-1.5 w-full">
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-bold tracking-widest uppercase animate-bounce">
                  <span>MENGACAK SOAL...</span>
                </div>

                <div className="bg-red-50/40 p-2.5 sm:p-4 rounded-xl border border-red-200/50 max-w-md mx-auto">
                  <div className="arabic-text text-xl sm:text-2xl text-center text-red-950 font-semibold font-arabic h-10 flex items-center justify-center select-none animate-pulse">
                    {activeSpinningPhrase}
                  </div>
                </div>

                <h3 className="text-xs sm:text-sm font-bold text-gray-800">
                  Target: <span className="text-red-700 font-extrabold">QS. {currentSpinningSurahName}</span> (Ayat {currentSpinningVerseNum})
                </h3>
              </div>
            </div>
          ) : question ? (
            /* NON-SPINNING ACTIVE PRESENTATION STAGE */
            <div className="w-full h-full flex flex-col justify-between overflow-y-auto pr-1 select-text scrollbar-thin">
              
              {!showAnswer ? (
                /* === SCREEN 1: QUESTION IS ACTIVE === */
                <div id="stage-screen-question" className="flex flex-col justify-center h-full space-y-2.5 sm:space-y-4 py-1 animate-[fadeIn_0.22s_ease_out]">
                  
                  {/* Top Prompt Instruction details */}
                  <div className="text-center">
                    <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-extrabold text-white bg-red-600 px-2.5 py-1 rounded-full shadow-sm">
                      <HelpCircle className="w-3 h-3 text-white" /> INSTRUKSI SOAL:
                    </span>
                    <p className="text-xs sm:text-sm md:text-base text-red-950 italic font-extrabold mt-1 tracking-wide select-all leading-relaxed">
                      "{question.questionPrompt}"
                    </p>
                  </div>

                  {/* Core Question Text Box (Arabic) - Enhanced with Stage Spotlight Golden Highlights */}
                  <div className="relative bg-amber-50/50 border-2 border-amber-500 rounded-2xl p-4 sm:p-6 shadow-[0_0_30px_rgba(217,119,6,0.25)] ring-4 ring-amber-500/35 overflow-hidden">
                    <div className="absolute top-0 right-0 w-8 h-8 bg-amber-500 text-white flex items-center justify-center rounded-bl-xl font-bold font-mono text-[10px] shadow-sm select-none">
                      QS
                    </div>
                    <div className="absolute bottom-2 left-3 flex items-center gap-1.5 select-none">
                      <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />
                      <span className="text-[10px] font-extrabold uppercase text-amber-900/70 tracking-widest">
                        🎯 SOROTAN AYAT UJIAN: {question.verseStart} {question.verseEnd > question.verseStart ? `sampai ${question.verseEnd}` : ""}
                      </span>
                    </div>
                    <div className="absolute top-1.5 left-3 text-[9px] uppercase font-black text-amber-800 tracking-wider select-none">
                      📖 Teks Ayat Soal Yang Sedang Diujikan
                    </div>

                    <div className="arabic-text text-2xl sm:text-3xl md:text-4xl text-right font-black text-red-950 tracking-wide font-arabic leading-loose select-all selection:bg-amber-200 mt-5 pt-3 pb-4">
                      {question.questionArabic}
                      <span className="inline-flex items-center justify-center w-9 h-9 rounded-full border-2 border-red-800/80 font-mono text-sm font-black text-red-900 bg-red-50/50 ml-3 shrink-0 align-middle">
                        {question.verseStart}
                      </span>
                    </div>
                  </div>

                  {/* Question Translation / Indonesian meaning hidden by user request */}

                </div>
              ) : (
                /* === SCREEN 2: ANSWER IS PRESENTED (SWAPS THE SCREEN) === */
                <div id="stage-screen-answer" className="flex flex-col justify-center h-full space-y-2 sm:space-y-3.5 py-1 animate-[fadeIn_0.22s_ease_out]">
                  
                  {/* Top Answer Alert */}
                  <div className="text-center">
                    <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-extrabold text-white bg-emerald-600 px-3 py-1 rounded-full shadow-sm uppercase tracking-wide">
                      <BookOpen className="w-3 h-3" /> Jawaban Sambungan / Kunci Benar:
                    </span>
                    {question.type === QuestionType.SAMBUNG_AYAT ? (
                      <p className="text-[11px] sm:text-xs text-emerald-800 font-bold mt-1 uppercase tracking-wider">
                        Lanjutan Ayat {question.verseEnd + 1} Seterusnya
                      </p>
                    ) : (
                      <p className="text-[11px] sm:text-xs text-emerald-800 font-bold mt-1 uppercase tracking-wider">
                        Pelajaran Khusus & Pemahaman
                      </p>
                    )}
                  </div>

                  {/* Core Answer Text Box (Arabic) - Enhanced with Spotlight Emerald Highlights */}
                  <div className="relative bg-emerald-50/45 border-2 border-emerald-500 rounded-2xl p-4 sm:p-6 shadow-[0_0_30px_rgba(16,185,129,0.2)] ring-4 ring-emerald-500/25 overflow-hidden">
                    <div className="absolute top-0 right-0 w-8 h-8 bg-emerald-500 text-white flex items-center justify-center rounded-bl-xl font-bold font-mono text-[10px] shadow-sm select-none">
                      ANS
                    </div>
                    <div className="absolute bottom-2 left-3 flex items-center gap-1.5 select-none">
                      <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping" />
                      <span className="text-[10px] font-extrabold uppercase text-emerald-900/70 tracking-widest">
                        ✅ KUNCI JAWABAN: AYAT {question.verseEnd + 1} SETERUSNYA
                      </span>
                    </div>
                    <div className="absolute top-1.5 left-3 text-[9px] uppercase font-black text-emerald-800 tracking-wider select-none">
                      Kunci Jawaban Sambungan Ayat
                    </div>

                    <div className="arabic-text text-2xl sm:text-3xl md:text-4xl text-right font-black text-emerald-950 tracking-wide font-arabic leading-loose mt-5 pt-3 pb-4 select-all selection:bg-emerald-100">
                      {question.answerArabic}
                      <span className="inline-flex items-center justify-center w-9 h-9 rounded-full border-2 border-emerald-800/80 font-mono text-sm font-black text-emerald-900 bg-emerald-50/50 ml-3 shrink-0 align-middle">
                        {question.verseEnd + 1}
                      </span>
                    </div>
                  </div>

                  {/* Answer interpretation and Tadabur */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-3">
                    
                    {/* Translation detail */}
                    {showAnswerTranslation && (
                      <div className="md:col-span-6 bg-emerald-50/10 border border-emerald-100 rounded-lg p-2 sm:p-3 relative">
                        <span className="text-[8px] uppercase font-bold text-emerald-800/50 select-none block tracking-widest">
                          Arti / Tafsir Kunci
                        </span>
                        <p className="text-[11px] sm:text-xs text-gray-700 leading-relaxed font-medium mt-0.5 select-all">
                          {question.answerTranslation}
                        </p>
                      </div>
                    )}

                    {/* Tajwid detail */}
                    {showExplanation && (
                      <div className="md:col-span-6 bg-red-50/10 border border-red-100/50 rounded-lg p-2 sm:p-3 relative">
                        <span className="text-[8px] uppercase font-bold text-red-800/50 select-none block tracking-widest">
                          Hukum Tajwid & Waqaf
                        </span>
                        <p className="text-[11px] sm:text-xs text-red-950 leading-relaxed font-semibold mt-0.5 select-all text-justify">
                          {question.explanation}
                        </p>
                      </div>
                    )}

                  </div>

                </div>
              )}

              {/* Persistent Navigation Panel (Ayat & Surat Berikutnya) inside the card */}
              <div id="persistent-nav-footer" className="mt-auto pt-2 border-t border-red-50/70 flex items-center justify-between gap-2 shrink-0 select-none">
                <div className="text-[10px] text-gray-400 font-medium italic flex items-center gap-1">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>Hafalan Aktif Sesi Ini</span>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    id="btn-nav-next-verse"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNextVerse?.();
                    }}
                    className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white rounded-xl text-[10px] sm:text-xs font-black shadow-sm flex items-center gap-1 transition-all active:scale-95 cursor-pointer border border-amber-400/20 shadow-md animate-pulse"
                    title="Geser ke ayat berikutnya"
                  >
                    <span>Ayat Berikutnya</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

            </div>
          ) : (
            /* ARABIC WELCOME GREETING ON FIRST INITIAL LOAD WITH BISMILLAH TRIGGER */
            <div id="mushaf-welcome-state" className="text-center py-6 px-10 space-y-5 max-w-xl animate-[fadeIn_0.5s_ease_out]">
              <div className="space-y-2 select-none">
                <span className="text-amber-500 font-serif text-[20px] sm:text-[24px] md:text-[26px] tracking-widest block font-medium animate-pulse">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</span>
                
                <h2 className="text-base sm:text-lg md:text-xl font-black text-red-950 font-sans tracking-wide leading-relaxed">
                  Assalamu'alaikum ahlan wa sahlan.
                </h2>
                
                <p className="text-xs sm:text-sm text-gray-600 font-semibold tracking-wide max-w-md mx-auto leading-relaxed">
                  Apakah kamu sudah siap untuk menguji hafalanmu?
                </p>
              </div>

              {onBismillahClick ? (
                <button
                  type="button"
                  id="btn-bismillah-welcome"
                  onClick={() => onBismillahClick()}
                  className="px-8 py-3 bg-gradient-to-r from-red-600 to-red-800 hover:from-red-700 hover:to-red-900 text-white font-black text-xs sm:text-sm rounded-full tracking-wider shadow-lg hover:shadow-xl active:scale-95 transform transition-all cursor-pointer inline-flex items-center gap-2 border border-red-500/30 font-sans uppercase focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                >
                  <Sparkles className="w-5 h-5 text-amber-300 animate-bounce" />
                  <span>Mulai dengan Bismillah</span>
                </button>
              ) : (
                <div className="text-[10px] text-gray-400 font-semibold italic">Sistem Acak Tahfidz Digital</div>
              )}
            </div>
          )}

        </div>

        {/* Elegant Bottom Footer Inside Card */}
        <div className="relative z-10 flex justify-center items-center py-1 sm:py-1.5 border-t border-red-100/70 text-red-800/40 text-[9px] sm:text-[10px] font-serif tracking-widest italic bg-red-50/10 shrink-0 select-none">
          <span>TASHIH TAHFIDZ DIGITAL • DIREKTORAT PENDIDIKAN AL-QURAN INDONESIA</span>
        </div>

      </div>
    </div>
  );
};
