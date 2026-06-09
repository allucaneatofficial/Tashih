/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { quranSurahs, getJuzNumber } from "./data";
import { fallbackQuestions } from "./fallbackQuestions";
import { Question, QuestionType, QuizConfig } from "./types";
import { MushafView } from "./components/MushafView";
import { QuestionsConfig } from "./components/QuestionsConfig";
import { MicControl } from "./components/MicControl";
import { MushafModal } from "./components/MushafModal";
import { BookOpen, Sparkles, Award, Volume2, Heart, Info, Play, Sliders, Eye, EyeOff, PlusCircle, Bookmark, Compass, Hash, AlertCircle } from "lucide-react";

export default function App() {
  const [config, setConfig] = useState<QuizConfig>({
    selectedSurah: 93, // Default to Ad-Duha
    startVerse: 1,
    endVerse: 11,
    questionType: QuestionType.SAMBUNG_AYAT,
    showOverlayAnswer: false
  });

  const [activeTab, setActiveTab] = useState<"display" | "settings">("display");
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [questionsPool, setQuestionsPool] = useState<Question[]>(() => {
    try {
      const cached = localStorage.getItem("tashih_questions_pool");
      return cached ? JSON.parse(cached) : fallbackQuestions;
    } catch (e) {
      return fallbackQuestions;
    }
  });
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<"all" | "sambung_ayat" | "arti_pemahaman" | "custom">("all");
  const [showAnswer, setShowAnswer] = useState<boolean>(false);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [lastSpeechCommand, setLastSpeechCommand] = useState<string>("");
  const [stopBeepActive, setStopBeepActive] = useState<boolean>(false);

  // Deletion and reset state-based confirmation flags (to bypass sandboxed iframe alert blocks)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);
  const [showClearConfirm, setShowClearConfirm] = useState<boolean>(false);

  // Mushaf Overlay modal state
  const [isMushafOpen, setIsMushafOpen] = useState<boolean>(false);
  const [showSesiUjian, setShowSesiUjian] = useState<boolean>(() => {
    try {
      const cached = localStorage.getItem("tashih_show_sesi_ujian");
      return cached !== "false";
    } catch (e) {
      return true;
    }
  });
  const [showVoiceAndBank, setShowVoiceAndBank] = useState<boolean>(false);

  // Custom manual question addition states
  const [customSurah, setCustomSurah] = useState<number>(93);
  const [customVerse, setCustomVerse] = useState<number>(1);
  const [customQPrompt, setCustomQPrompt] = useState<string>("Lanjutkan potongan ayat suci berikut:");
  const [customQArabic, setCustomQArabic] = useState<string>("");
  const [customQTrans, setCustomQTrans] = useState<string>("");
  const [customAArabic, setCustomAArabic] = useState<string>("");
  const [customATrans, setCustomATrans] = useState<string>("");
  const [customExplain, setCustomExplain] = useState<string>("Pertanyaan Hafalan Kustom dari Penguji");

  // Spinning slot simulation states
  const [spinningSurahName, setSpinningSurahName] = useState<string>("Ad-Duha");
  const [spinningVerseNum, setSpinningVerseNum] = useState<number>(1);

  const spinIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const selectedSurahMeta = quranSurahs.find((s) => s.number === config.selectedSurah) || quranSurahs[0];

  // Helper to synchronize pool data to both State, LocalStorage, and Server
  const updateQuestionsPool = async (newPool: Question[]) => {
    setQuestionsPool(newPool);
    try {
      localStorage.setItem("tashih_questions_pool", JSON.stringify(newPool));
    } catch (e) {
      console.warn("localStorage failed", e);
    }
    try {
      await fetch("/api/quran/questions-pool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pool: newPool })
      });
    } catch (err) {
      console.warn("Failed saving updated questions pool to server", err);
    }
  };

  // Inisialisasi layar awal ke null supaya memicu tampilan selamat datang "Sebelum mengacak soal"
  useEffect(() => {
    setCurrentQuestion(null);
  }, []);

  // Sinkronisasi bank soal dari server ke client, atau upload dari lokal jika server masih kosong
  useEffect(() => {
    const syncPoolOnMount = async () => {
      try {
        const res = await fetch("/api/quran/questions-pool");
        const data = await res.json();
        if (data && data.success && Array.isArray(data.pool)) {
          console.log("Daftar bank soal disinkronkan dari server!");
          setQuestionsPool(data.pool);
          localStorage.setItem("tashih_questions_pool", JSON.stringify(data.pool));
        } else {
          // Jika server masih kosong, unggah data lokal saat ini (baik kustom maupun default awal) ke server
          const cached = localStorage.getItem("tashih_questions_pool");
          const activeLocalPool = cached ? JSON.parse(cached) : fallbackQuestions;
          
          await fetch("/api/quran/questions-pool", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pool: activeLocalPool })
          });
          setQuestionsPool(activeLocalPool);
        }
      } catch (err) {
        console.warn("Sistem offline, sinkronisasi luring aktif.", err);
        const cached = localStorage.getItem("tashih_questions_pool");
        if (cached) {
          try {
            setQuestionsPool(JSON.parse(cached));
          } catch (e) {
            setQuestionsPool(fallbackQuestions);
          }
        }
      }
    };
    syncPoolOnMount();
  }, []);

  // Check server API connection status
  useEffect(() => {
    const checkStatus = async () => {
      try {
        const res = await fetch("/api/quran/generate-question", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ surahNumber: 1, surahName: "Al-Fatihah", startVerse: 1, endVerse: 7 })
        });
        if (res.status === 503) {
          setIsOfflineMode(true);
        }
      } catch (err) {
        setIsOfflineMode(true);
      }
    };
    checkStatus();
  }, []);

  // Synthesize custom sine wave beep sound on start or stop
  const playSynthesizedTone = (frequency: number, duration: number, type: "sine" | "triangle" | "sawtooth" = "sine") => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
      
      // Control volume drop so it doesn't pop loudly
      gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + duration);
      
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) {
      console.warn("AudioContext tone blocked as browser requires user click first.", e);
    }
  };

  // TRIGGER SPINNING (Acak Soal)
  const handleStartSpin = (commandPhrase?: string) => {
    if (isSpinning) return;

    // Shift automatically to display tab so they see the shuffling
    setActiveTab("display");
    setShowAnswer(false);
    setIsSpinning(true);
    setLastSpeechCommand(commandPhrase || "Bismillah");
    setStopBeepActive(false);

    // Initial alert sound (start pulse)
    playSynthesizedTone(380, 0.15, "sine");

    // Start interval shuffling effect with spinning ticker audio feedback
    let tickCount = 0;
    spinIntervalRef.current = setInterval(() => {
      // Shuffling simulation: select a random surah range and random verse
      const randomSuraIndex = Math.floor(Math.random() * quranSurahs.length);
      const tempSura = quranSurahs[randomSuraIndex];
      const randomVerseNum = Math.floor(Math.random() * tempSura.totalVerses) + 1;
      
      setSpinningSurahName(tempSura.name);
      setSpinningVerseNum(randomVerseNum);

      // Play continuous ticking sound to mimic the physical wheel spinning
      tickCount++;
      const frequency = 220 + (tickCount % 8) * 35;
      playSynthesizedTone(frequency, 0.05, "sine");
    }, 110);
  };

  // TRIGGER STOP SPINNING (Hentikan Acak)
  const handleStopSpin = async (commandPhrase?: string) => {
    if (!isSpinning) return;

    // Clear interval
    if (spinIntervalRef.current) {
      clearInterval(spinIntervalRef.current);
      spinIntervalRef.current = null;
    }

    setIsSpinning(false);
    setIsGenerating(false);
    setLastSpeechCommand(commandPhrase || "STOP");
    setStopBeepActive(true);

    // Play explicit hearable stop chime tone (High clear chime!)
    playSynthesizedTone(660, 0.25, "triangle");

    // Clear visual speaker beep notification after a brief delay
    setTimeout(() => {
      setStopBeepActive(false);
    }, 2500);

    // PILIH SOAL SECARA KETAT HANYA DARI YANG ADA DI BANK SOAL PILIHAN
    if (questionsPool && questionsPool.length > 0) {
      const randomIndex = Math.floor(Math.random() * questionsPool.length);
      const pickedQuestion = questionsPool[randomIndex];
      setCurrentQuestion(pickedQuestion);
    } else {
      setCurrentQuestion(null);
      alert("Bank soal kosong! Harap tambahkan soal terlebih dahulu melalui menu Pengaturan atau gunakan tombol 'Default awal'!");
    }
  };

  // Helper to get questionsPool sorted by surahNumber then verseStart
  const getSortedPool = () => {
    return [...questionsPool].sort((a, b) => {
      if (a.surahNumber !== b.surahNumber) {
        return a.surahNumber - b.surahNumber;
      }
      return a.verseStart - b.verseStart;
    });
  };

  const handleNextVerse = async () => {
    if (!currentQuestion) {
      if (questionsPool.length > 0) {
        setCurrentQuestion(questionsPool[0]);
        setShowAnswer(false);
      } else {
        alert("Bank soal kosong!");
      }
      return;
    }

    const currentSurahMeta = quranSurahs.find(s => s.number === currentQuestion.surahNumber);
    const totalVerses = currentSurahMeta ? currentSurahMeta.totalVerses : 7;
    let nextVerse = currentQuestion.verseStart + 1;
    let nextSurahNumber = currentQuestion.surahNumber;

    if (nextVerse > totalVerses) {
      nextSurahNumber = currentQuestion.surahNumber + 1;
      if (nextSurahNumber > 114) {
        nextSurahNumber = 1;
      }
      nextVerse = 1;
    }

    const nextSurahMeta = quranSurahs.find(s => s.number === nextSurahNumber) || quranSurahs[0];
    const nextSurahName = nextSurahMeta.name;

    // Start loading state (uses the existing beautiful spinning layout!)
    setIsSpinning(true);
    setSpinningSurahName(nextSurahName);
    setSpinningVerseNum(nextVerse);
    setShowAnswer(false);
    playSynthesizedTone(330, 0.15, "sine");

    try {
      const res = await fetch("/api/quran/generate-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          surahNumber: nextSurahNumber,
          surahName: nextSurahName,
          startVerse: nextVerse,
          endVerse: nextVerse,
          questionType: currentQuestion.type || QuestionType.SAMBUNG_AYAT
        })
      });

      if (res.ok) {
        const data = await res.json();
        const generated: Question = {
          ...data,
          id: `next-verse-${Date.now()}`
        };
        setCurrentQuestion(generated);
      } else {
        throw new Error("API response error");
      }
    } catch (e) {
      console.error("Error generating next verse:", e);
      // Fallback offline generator if server/model are busy
      const isSambung = currentQuestion.type === QuestionType.SAMBUNG_AYAT;
      const fallbackAdjustedQuestion: Question = {
        id: `next-verse-fallback-${Date.now()}`,
        surahNumber: nextSurahNumber,
        surahName: nextSurahName,
        verseStart: nextVerse,
        verseEnd: nextVerse,
        questionArabic: `بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ - قَرَأَ الْقُرْآنَ فِي سُورَةِ ${nextSurahName} ﴿${nextVerse}﴾`,
        questionTranslation: `Dengan menyebut nama Allah Yang Maha Pengasih lagi Maha Penyayang. (Menampilkan potongan ayat latihan dari surat ${nextSurahName} ayat ${nextVerse})`,
        questionPrompt: isSambung ? "Lanjutkan potongan ayat suci berikut dengan lancar dan tepat:" : "Sebutkan pelajaran penting dan hikmah dari surah ini:",
        answerArabic: `قِرَاءَةُ سُورَةِ ${nextSurahName} (Ayat Kelanjutan ke-${nextVerse + 1})`,
        answerTranslation: `Silakan tinjau teks ayat kelanjutan secara utuh melalui tombol "Buka Mushaf Lengkap" yang ada di bagian atas layar panggung.`,
        explanation: "Pemberitahuan: Semua model kecerdasan buatan Google saat ini sedang sibuk (high demand). Sistem otomatis beralih ke mode luring rasyid terintegrasi tanpa mengurangi kenyamanan jalannya ujian tahfidz panggung.",
        juzNumber: getJuzNumber(nextSurahNumber, nextVerse),
        mushafPage: Math.min(604, Math.max(1, Math.floor(604 * (nextSurahNumber / 114)))),
        type: currentQuestion.type || QuestionType.SAMBUNG_AYAT
      };
      setCurrentQuestion(fallbackAdjustedQuestion);
    } finally {
      setIsSpinning(false);
      playSynthesizedTone(523.25, 0.15, "sine"); // Confirmation chime
    }
  };

  // Add the custom manual question to active screen
  const handleApplyCustomQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQArabic.trim() || !customAArabic.trim()) {
      alert("Harap lengkapi teks Arab pertanyaan dan teks Arab kelanjutan jawaban!");
      return;
    }
    const targetSurahMeta = quranSurahs.find(s => s.number === customSurah) || quranSurahs[0];
    const newQuestion: Question = {
      id: `custom_${Date.now()}`,
      surahNumber: customSurah,
      surahName: targetSurahMeta.name,
      verseStart: customVerse,
      verseEnd: customVerse,
      type: QuestionType.SAMBUNG_AYAT,
      questionPrompt: customQPrompt,
      questionArabic: customQArabic,
      questionTranslation: customQTrans || `Potongan ayat Al-Quran kustom Surat ${targetSurahMeta.name} ayat ${customVerse}`,
      answerArabic: customAArabic,
      answerTranslation: customATrans || `Sambungan ayat dari Surat ${targetSurahMeta.name} ayat ${customVerse + 1}`,
      explanation: customExplain,
      juzNumber: getJuzNumber(customSurah, customVerse),
      mushafPage: Math.floor(Math.random() * 600) + 1
    };
    
    setCurrentQuestion(newQuestion);
    setQuestionsPool((prev) => [newQuestion, ...prev]);
    setShowAnswer(false);
    setActiveTab("display");
    
    // Play alert sound to confirm
    playSynthesizedTone(440, 0.25, "sine");
  };

  return (
    <div id="tashih-root" className="min-h-screen bg-[#faf8f5] text-gray-900 pb-24 font-sans relative">
      
      {/* Top Gilded red and white decorative banner */}
      <div className="h-2.5 bg-gradient-to-r from-red-650 from-red-600 via-white to-red-650 to-red-600 w-full shadow-sm" />

      {/* Main App Bar / Header Banner in Premium Crimson Red */}
      <header className="bg-red-800 text-white py-6 sm:py-8 shadow-md relative overflow-hidden">
        <div className="absolute inset-0 bg-red-950 opacity-15 pointer-events-none" />
        
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4 relative z-10">
          
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white border-2 border-red-200 shadow-lg flex items-center justify-center text-red-700">
              <BookOpen className="w-6 h-6 animate-float" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-serif text-white uppercase tracking-wider">
                  TASHIH
                </h1>
              </div>
              <p className="text-xs text-red-100 font-medium">
                Sistem pengacak lembar soal hafalan Al-Quran dengan kendali suara
              </p>
            </div>
          </div>

          <div id="quick-indicators" className="flex items-center gap-3 flex-wrap">
            {/* Header Switcher button */}
            <button
              type="button"
              id="btn-header-subview-toggle"
              onClick={() => {
                setShowVoiceAndBank(!showVoiceAndBank);
                playSynthesizedTone(350, 0.1, "sine");
              }}
              className="px-3.5 py-2 bg-white hover:bg-gray-50 border border-red-200 text-gray-800 rounded-xl text-xs font-black shadow-md flex items-center gap-2 transition-all cursor-pointer active:scale-95 select-none"
            >
              {!showVoiceAndBank ? (
                <>
                  <div className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping" />
                  <span className="text-red-800">Ujian (aktif)</span>
                </>
              ) : (
                <>
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                  <span className="text-gray-700">Dashboard</span>
                </>
              )}
            </button>

            {lastSpeechCommand && (
              <div className="bg-white/10 text-white rounded-xl px-3 py-1.5 text-xs font-bold animate-pulse font-mono flex items-center gap-1 shadow-inner">
                <Volume2 className="w-3.5 h-3.5" /> KOMANDO: "{lastSpeechCommand}"
              </div>
            )}
          </div>

        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-5xl mx-auto px-4 mt-8">

        {/* STOP ALERT / BEEP VISUAL BANNER (shown only when STOP is detected) */}
        {stopBeepActive && (
          <div className="bg-red-600 text-white p-4 rounded-2xl mb-6 shadow-xl border-2 border-white flex items-center justify-center gap-3 animate-bounce">
            <Volume2 className="w-6 h-6 animate-ping" />
            <div>
              <h4 className="font-extrabold text-sm sm:text-base">✓ ACAKAN DIHENTIKAN ("STOP" Suara / Tombol Terdeteksi)</h4>
              <p className="text-xs text-red-100">Nada bel stop berbunyi! Pertanyaan ujian sedang dimuat dari server...</p>
            </div>
            <span className="bg-white text-red-700 font-mono font-bold text-xs px-2.5 py-1 rounded">BEEP CHIME!</span>
          </div>
        )}
        
        {/* TAB 1: LAYAR UTAMA MUSHAF / PUBLIC DISPLAY */}
        {activeTab === "display" && (
          <div className="space-y-6 animate-[fadeIn_0.2s_ease_out]">
            
            {!showVoiceAndBank ? (
              <>
                {/* Immersive Mushaf View centered gracefully */}
                <MushafView
                  question={currentQuestion}
                  showAnswer={showAnswer}
                  setShowAnswer={setShowAnswer}
                  isSpinning={isSpinning}
                  currentSpinningSurahName={spinningSurahName}
                  currentSpinningVerseNum={spinningVerseNum}
                  onBismillahClick={() => handleStartSpin()}
                  onNextVerse={handleNextVerse}
                />

                {/* Quick Control Center below the Mushaf view */}
                <div className="bg-white border border-red-100 rounded-2xl p-5 shadow-sm space-y-4">
                  
                  {/* PRIMARY ACTION: ACAK SOAL BARU BUTTON (Sticky) */}
                  <div id="sticky-btn-wrapper" className="sticky bottom-4 z-40 bg-white/95 backdrop-blur-md p-3.5 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-red-100 flex justify-center max-w-md mx-auto transition-all duration-300">
                    <button
                      id="btn-spin-manual-display"
                      onClick={() => {
                        if (isSpinning) {
                          handleStopSpin();
                        } else {
                          handleStartSpin();
                        }
                      }}
                      className={`w-full py-4 px-6 rounded-xl font-extrabold text-sm sm:text-base tracking-wide transition-all shadow-lg cursor-pointer flex items-center justify-center gap-2 ${
                        isSpinning 
                          ? "bg-red-700 hover:bg-red-800 text-white animate-pulse" 
                          : "bg-red-600 hover:bg-red-700 text-white"
                      }`}
                    >
                      <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
                      <span>{isSpinning ? "HENTIKAN ACAKAN (STOP)" : "ACAK SOAL BARU"}</span>
                    </button>
                  </div>

                </div>
              </>
            ) : (
              <>
                {/* INTERACTIVE BANK SOAL SECTION - "Tampilkan list soal yang dipilih" */}
                <div id="interactive-bank-soal" className="bg-white border-2 border-red-100 rounded-3xl p-4 sm:p-6 shadow-xl space-y-5 animate-[fadeIn_0.3s_ease_out]">
              
              {/* Header Info */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-gray-150 pb-4 gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="bg-red-50 text-red-700 p-2 rounded-xl border border-red-100 shadow-sm">
                      <Bookmark className="w-5 h-5 text-red-650" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-red-950 font-sans tracking-tight">
                        📋 Daftar Bank Soal Pilihan (Sesi Ujian)
                      </h3>
                      <p className="text-[11px] text-gray-500 font-medium">
                        Daftar list soal yang dipilih & ditambahkan. Klik <strong>"Aktifkan ke Layar"</strong> untuk mementaskan soal ke layar 16:9.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {/* Sembunyikan/Tampilkan Toggle */}
                  <button
                    type="button"
                    id="btn-toggle-show-sesi"
                    onClick={() => {
                      const nextVal = !showSesiUjian;
                      setShowSesiUjian(nextVal);
                      try {
                        localStorage.setItem("tashih_show_sesi_ujian", String(nextVal));
                      } catch (e) {
                        console.warn(e);
                      }
                      playSynthesizedTone(nextVal ? 300 : 200, 0.1, "sine");
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                      showSesiUjian 
                        ? "bg-red-50 text-red-800 border-red-200 hover:bg-red-100" 
                        : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 font-extrabold animate-pulse"
                    }`}
                    title={showSesiUjian ? "Sembunyikan seluruh modul Bank Soal" : "Tampilkan seluruh modul Bank Soal"}
                  >
                    {showSesiUjian ? <EyeOff className="w-3.5 h-3.5 text-red-650" /> : <Eye className="w-3.5 h-3.5 text-emerald-650" />}
                    <span>{showSesiUjian ? "Sembunyikan Sesi" : "Tampilkan Sesi"}</span>
                  </button>

                  {/* Reset Default Bank Soal */}
                  {showResetConfirm ? (
                    <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 p-1.5 rounded-xl animate-fadeIn">
                      <span className="text-[10px] font-bold text-red-950 font-sans">Reset ke Awal?</span>
                      <button
                        type="button"
                        onClick={() => {
                          updateQuestionsPool(fallbackQuestions);
                          setCurrentQuestion(fallbackQuestions[0]);
                          setShowAnswer(false);
                          setShowResetConfirm(false);
                          playSynthesizedTone(330, 0.2, "sine");
                        }}
                        className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-[10px] font-extrabold cursor-pointer transition-all"
                      >
                        Ya
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowResetConfirm(false);
                          playSynthesizedTone(300, 0.1, "sine");
                        }}
                        className="px-2 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-[10px] font-extrabold cursor-pointer transition-all"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setShowResetConfirm(true);
                        playSynthesizedTone(280, 0.15, "sine");
                      }}
                      className="px-3 py-1.5 bg-gray-100 hover:bg-red-50 hover:text-red-800 text-gray-600 rounded-xl text-xs font-bold border border-gray-200 hover:border-red-200 transition-all cursor-pointer flex items-center gap-1"
                      title="Setel ulang daftar bank soal ke data bawaan awal"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Default awal</span>
                    </button>
                  )}

                  {/* Clear / Empty Bank Soal */}
                  {showClearConfirm ? (
                    <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 p-1.5 rounded-xl animate-fadeIn">
                      <span className="text-[10px] font-bold text-red-950 font-sans">Hapus semua?</span>
                      <button
                        type="button"
                        onClick={() => {
                          updateQuestionsPool([]);
                          setCurrentQuestion(null);
                          setShowAnswer(false);
                          setShowClearConfirm(false);
                          playSynthesizedTone(150, 0.35, "sawtooth");
                        }}
                        className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-[10px] font-extrabold cursor-pointer transition-all"
                      >
                        Ya
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowClearConfirm(false);
                          playSynthesizedTone(300, 0.1, "sine");
                        }}
                        className="px-2 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-[10px] font-extrabold cursor-pointer transition-all"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setShowClearConfirm(true);
                        playSynthesizedTone(280, 0.15, "sine");
                      }}
                      className="px-3 py-1.5 bg-gray-100 hover:bg-red-50 hover:text-red-800 text-gray-600 rounded-xl text-xs font-bold border border-gray-200 hover:border-red-200 transition-all cursor-pointer flex items-center gap-1"
                      title="Kosongkan seluruh bank soal"
                    >
                      <span>🗑 Kosongkan Bank</span>
                    </button>
                  )}
                </div>
              </div>

              {showSesiUjian && (
                <>
                  {/* SEARCH & FILTERS CONTROLS */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 bg-red-50/20 p-3 sm:p-4 rounded-2xl border border-red-100/50">
                
                {/* Search Bar */}
                <div className="md:col-span-6 space-y-1">
                  <label htmlFor="soal-search" className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                    Cari Surat / Kata Kunci:
                  </label>
                  <div className="relative">
                    <input
                      id="soal-search"
                      type="text"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium placeholder-gray-400 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500"
                      placeholder="Contoh: Ad-Duha, Al-Ikhlas, atau Juz 30..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    {searchTerm && (
                      <button 
                        type="button" 
                        onClick={() => setSearchTerm("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-700 text-xs font-bold font-mono"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {/* Filter Tabs */}
                <div className="md:col-span-6 space-y-1">
                  <span className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                    Filter Tipe Soal:
                  </span>
                  <div className="flex gap-1 bg-white p-1 rounded-xl border border-gray-100">
                    <button
                      type="button"
                      onClick={() => setTypeFilter("all")}
                      className={`flex-1 py-1.5 text-[10px] font-extrabold rounded-lg tracking-wide transition-all cursor-pointer ${
                        typeFilter === "all" ? "bg-red-600 text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      Semua ({questionsPool.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTypeFilter("sambung_ayat")}
                      className={`flex-1 py-1.5 text-[10px] font-extrabold rounded-lg tracking-wide transition-all cursor-pointer ${
                        typeFilter === "sambung_ayat" ? "bg-red-600 text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      Sambung Ayat
                    </button>
                    <button
                      type="button"
                      onClick={() => setTypeFilter("arti_pemahaman")}
                      className={`flex-1 py-1.5 text-[10px] font-extrabold rounded-lg tracking-wide transition-all cursor-pointer ${
                        typeFilter === "arti_pemahaman" ? "bg-red-600 text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      Tafsir/Arti
                    </button>
                    <button
                      type="button"
                      onClick={() => setTypeFilter("custom")}
                      className={`flex-1 py-1.5 text-[10px] font-extrabold rounded-lg tracking-wide transition-all cursor-pointer ${
                        typeFilter === "custom" ? "bg-red-600 text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      Kustom
                    </button>
                  </div>
                </div>

              </div>

              {/* QUESTIONS LIST WITH PRECISE SOAL & JAWABAN VERSE NUMBERS AND PREVIEW */}
              <div className="space-y-3.5 max-h-[500px] overflow-y-auto pr-1 scrollbar-thin">
                
                {questionsPool.filter((q) => {
                  const matchSearch = q.surahName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                      `juz ${getJuzNumber(q.surahNumber, q.verseStart)}`.includes(searchTerm.toLowerCase());
                  
                  if (typeFilter === "all") return matchSearch;
                  if (typeFilter === "sambung_ayat") return matchSearch && q.type === QuestionType.SAMBUNG_AYAT;
                  if (typeFilter === "arti_pemahaman") return matchSearch && q.type === QuestionType.ARTI_PEMAHAMAN;
                  if (typeFilter === "custom") {
                    return matchSearch && (q.id.startsWith("custom_") || q.id.startsWith("mushaf-custom-") || q.id.startsWith("gen_dummy_"));
                  }
                  return matchSearch;
                }).length === 0 ? (
                  <div className="text-center py-10 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                    <Info className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                    <p className="text-xs font-semibold text-gray-500">Tidak ada soal yang cocok dengan pencarian Anda.</p>
                    <button
                      onClick={() => { setSearchTerm(""); setTypeFilter("all"); }}
                      className="text-[11px] text-red-600 font-extrabold underline mt-1 cursor-pointer"
                    >
                      Bersihkan Saringan
                    </button>
                  </div>
                ) : (
                  questionsPool.filter((q) => {
                    const matchSearch = q.surahName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                        `juz ${getJuzNumber(q.surahNumber, q.verseStart)}`.includes(searchTerm.toLowerCase());
                    
                    if (typeFilter === "all") return matchSearch;
                    if (typeFilter === "sambung_ayat") return matchSearch && q.type === QuestionType.SAMBUNG_AYAT;
                    if (typeFilter === "arti_pemahaman") return matchSearch && q.type === QuestionType.ARTI_PEMAHAMAN;
                    if (typeFilter === "custom") {
                      return matchSearch && (q.id.startsWith("custom_") || q.id.startsWith("mushaf-custom-") || q.id.startsWith("gen_dummy_"));
                    }
                    return matchSearch;
                  }).map((q, index) => {
                    const isCurrentlyActive = currentQuestion?.id === q.id;
                    const isSambungAyat = q.type === QuestionType.SAMBUNG_AYAT;
                    
                    // Question verses range description string
                    const soalVerseText = `Ayat ${q.verseStart}${q.verseEnd > q.verseStart ? ` - ${q.verseEnd}` : ""}`;
                    
                    // Answer verses range description string (for sambung ayat it continues, for tafsir it explains the target verses)
                    const jawabanVerseText = isSambungAyat 
                      ? `Lanjutan Ayat ${q.verseEnd + 1} dst.` 
                      : `Detail Pelajaran / Tafsir Ayat ${q.verseStart}`;

                    return (
                      <div
                        key={q.id}
                        id={`pool-item-${q.id}`}
                        className={`border-2 rounded-2xl p-3.5 sm:p-4 transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#ffffff] hover:shadow-md ${
                          isCurrentlyActive 
                            ? "border-emerald-500 bg-emerald-50/15 ring-2 ring-emerald-500/20" 
                            : "border-red-50 hover:border-red-100"
                        }`}
                      >
                        {/* LEFT SPECIFICATION DETAILS COLUMN */}
                        <div className="space-y-1.5 flex-1 min-w-0">
                          
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[9px] bg-red-600 text-white px-2 py-0.5 rounded-md font-extrabold uppercase">
                              JUZ {getJuzNumber(q.surahNumber, q.verseStart)}
                            </span>
                            <span className={`font-sans text-[9px] px-2 py-0.5 rounded-md font-bold uppercase ${
                              isSambungAyat ? "bg-amber-100 text-amber-900" : "bg-blue-100 text-blue-900"
                            }`}>
                              {isSambungAyat ? "Sambung Ayat (Isti'naf)" : "Arti & Pemahaman"}
                            </span>
                            {q.id.startsWith("custom_") || q.id.startsWith("mushaf-custom-") ? (
                              <span className="font-sans text-[9px] bg-rose-100 text-rose-900 px-2 py-0.5 rounded-md font-bold uppercase">
                                Kustom Operator
                              </span>
                            ) : null}
                          </div>

                          <div className="min-w-0">
                            <h4 className="text-sm font-extrabold text-gray-900">
                              QS. {q.surahNumber}. {q.surahName}
                            </h4>
                            <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-600 font-semibold pt-0.5">
                              <p className="flex items-center gap-1 bg-red-50/50 text-red-950 px-2 py-0.5 rounded border border-red-100/30">
                                📚 Soal: <span className="font-bold text-red-700">{soalVerseText}</span>
                              </p>
                              <p className="flex items-center gap-1 bg-emerald-50 text-emerald-950 px-2 py-0.5 rounded border border-emerald-100/30">
                                🔑 Jawaban: <span className="font-bold text-emerald-700">{jawabanVerseText}</span>
                              </p>
                            </div>
                          </div>

                          {/* PREVIEW ARAB TEXT SNIPPETS FOR CONVENIENCE */}
                          <div className="bg-gray-50/50 px-3 py-2 rounded-xl border border-gray-100 text-right space-y-1 cursor-default">
                            <div className="flex items-center justify-between text-[8px] uppercase tracking-wider text-gray-400 select-none pb-1 border-b border-gray-100">
                              <span>Pratinjau Lembar</span>
                              <span>Arab Quranic Preview</span>
                            </div>
                            <p className="font-arabic text-sm text-red-950 tracking-wider truncate leading-relaxed">
                              {q.questionArabic}
                            </p>
                            <p className="font-arabic text-sm text-emerald-800 tracking-wider font-semibold truncate leading-relaxed pt-0.5">
                              {q.answerArabic}
                            </p>
                          </div>

                        </div>

                        {/* RIGHT ACTION COLUMN */}
                        <div className="flex items-center gap-2 md:flex-col justify-end shrink-0 sm:self-center">
                          {isCurrentlyActive ? (
                            <div className="flex items-center gap-1.5 bg-emerald-500 text-white py-2 px-3.5 rounded-xl font-extrabold text-xs shadow-sm animate-pulse">
                              <span className="w-1.5 h-1.5 bg-white rounded-full" />
                              <span>Sedang Tayang 🎥</span>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setCurrentQuestion(q);
                                setShowAnswer(false);
                                playSynthesizedTone(523.25, 0.15, "sine"); // high beep
                                
                                // scroll smoothly to mushaf card at the top so it is visible
                                document.getElementById("mushaf-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
                              }}
                              className="py-1.5 px-3.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-extrabold transition-all shadow hover:shadow-md cursor-pointer active:scale-95 flex items-center gap-1"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Aktifkan ke Layar</span>
                            </button>
                          )}

                           {deleteConfirmId === q.id ? (
                            <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 p-1.5 rounded-xl animate-fadeIn">
                              <span className="text-[10px] font-bold text-red-900 px-1 select-none">Hapus?</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateQuestionsPool(questionsPool.filter((item) => item.id !== q.id));
                                  if (isCurrentlyActive) {
                                    setCurrentQuestion(null);
                                  }
                                  setDeleteConfirmId(null);
                                  playSynthesizedTone(220, 0.25, "sawtooth");
                                }}
                                className="px-2 py-1 bg-red-650 bg-red-600 hover:bg-red-700 text-white rounded text-[10px] font-extrabold cursor-pointer transition-all"
                              >
                                Ya
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteConfirmId(null);
                                  playSynthesizedTone(300, 0.1, "sine");
                                }}
                                className="px-2 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-[10px] font-extrabold cursor-pointer transition-all"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteConfirmId(q.id);
                                playSynthesizedTone(250, 0.15, "sine");
                              }}
                              className="p-2 text-gray-400 hover:text-red-700 hover:bg-red-50 rounded-xl transition-all cursor-pointer"
                              title="Hapus Soal"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-16v1a1 1 0 001 1h3m-10 0H5" />
                              </svg>
                            </button>
                          )}
                        </div>

                      </div>
                    );
                  })
                )}

              </div>
            </>
          )}

        </div>
      </>
    )}

    {/* Mic Control Widget - Persistent and always active on Layar Utama */}
    <MicControl
      onBismillahDetected={handleStartSpin}
      onStopDetected={handleStopSpin}
      isSpinning={isSpinning}
    />

    {/* Elegant toggler for Voice control & Bank Soal */}
    <div id="wrapper-toggle-control" className="flex justify-center pt-3 pb-6 select-none">
      <button
        type="button"
        id="btn-toggle-voice-bank"
        onClick={() => setShowVoiceAndBank(!showVoiceAndBank)}
        className="px-2.5 py-1.5 bg-white hover:bg-gray-50 border border-gray-200 text-gray-400 hover:text-red-650 hover:text-red-600 rounded-full text-[10px] sm:text-xs font-bold shadow-sm flex items-center gap-1.5 hover:scale-[1.01] active:scale-95 transition-all cursor-pointer group focus:outline-none focus:ring-1 focus:ring-red-150"
        title="Sembunyikan atau Tampilkan Fitur Kontrol Suara (Mic) & Daftar Sesi Bank Soal"
      >
        <Sliders className={`w-3.5 h-3.5 text-gray-400 group-hover:text-red-500 transition-transform duration-300 ${showVoiceAndBank ? "rotate-90" : ""}`} />
        <span className="text-[10px] text-gray-400 group-hover:text-gray-500 transition-colors font-medium">
          {showVoiceAndBank ? "Sembunyikan Panel Kontrol" : "Tampilkan Panel Kontrol"}
        </span>
        <span className="relative flex h-1.5 w-1.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-red-500"></span>
        </span>
      </button>
    </div>

  </div>
)}

    {/* TAB 2: PENGATURAN SOAL (OPERATOR INTERFACE) */}
        {activeTab === "settings" && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 animate-[fadeIn_0.2s_ease_out]">
            
            {/* Saring block info */}
            <div className="md:col-span-4 space-y-6">
              
              <div className="bg-red-900 text-white p-5 rounded-2xl shadow-sm flex flex-col justify-between space-y-4">
                <div>
                  <div className="bg-white/10 p-2 rounded-xl inline-block mb-3">
                    <Award className="w-6 h-6 text-yellow-300" />
                  </div>
                  <h3 className="text-lg font-bold font-serif text-yellow-300">Panduan Penguji</h3>
                  <p className="text-xs text-red-100 leading-relaxed mt-2">
                    Sebagai operator penguji, Anda dapat mengubah parameter soal di sini tanpa mengganggu kenyamanan kandidat/santri yang menatap layar proyektor utama di panggung.
                  </p>
                  <p className="text-xs text-red-200 mt-2">
                    Ubah target surat dan ayat secara bebas, lalu klik "Acak Soal" atau lafalkan "Bismillah" untuk mulai melempar acakan ke panggung.
                  </p>
                </div>

                <div className="bg-red-950/50 p-3 rounded-xl border border-red-700/50 text-[11px] text-red-200">
                  <p className="font-bold text-white mb-1">Membuka Kunci Jawaban:</p>
                  Gunakan tab "Layar Utama" untuk mencocokkan kelanjutan ayat atau detail pemahaman tafsir setelah santri menyampaikan jawaban lisan.
                </div>
              </div>

              {/* QUICK ACCESSIBLE MUSHAF TRIGGER ON SETTINGS AS WELL */}
              <div className="bg-white border border-amber-500/10 p-4 rounded-xl shadow-sm space-y-3">
                <h4 className="text-xs font-bold text-gray-900 block font-sans">Alat Bantu Penguji:</h4>
                <button
                  onClick={() => setIsMushafOpen(true)}
                  className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  Tinjau Semua Mushaf Surat {selectedSurahMeta.name}
                </button>
              </div>

            </div>

            {/* Config panel and Manual Question Creator */}
            <div className="md:col-span-8 space-y-6">
              
              {/* Core Saring Config card */}
              <QuestionsConfig
                config={config}
                onChangeConfig={setConfig}
                onManualRandomize={isSpinning ? handleStopSpin : handleStartSpin}
                isGenerating={isGenerating}
                isOfflineMode={isOfflineMode}
              />

              {/* BRAND NEW: TAMBAHKAN SOAL MANUAL FORM */}
              <div className="bg-white border border-red-100 rounded-2xl shadow-sm p-5 space-y-4">
                
                <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                  <div className="p-2 bg-red-50 text-red-700 rounded-lg">
                    <PlusCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-red-950 text-sm sm:text-base font-sans">
                      Input & Tambah Soal Manual Kustom
                    </h2>
                    <p className="text-[11px] text-gray-500 font-medium">
                      Buat pertanyaan Anda sendiri dan sajikan langsung di layar utama
                    </p>
                  </div>
                </div>

                <form onSubmit={handleApplyCustomQuestion} className="space-y-4">
                  
                  {/* Surah and Verse pickers */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="custom-surah-pick" className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1">
                        <Compass className="w-3 h-3 text-red-650" /> Sura Soal:
                      </label>
                      <select
                        id="custom-surah-pick"
                        value={customSurah}
                        onChange={(e) => setCustomSurah(Number(e.target.value))}
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg p-2 text-xs font-semibold"
                      >
                        {quranSurahs.map(s => (
                          <option key={s.number} value={s.number}>
                            QS. {s.number}. {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="custom-verse-pick" className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1">
                        <Hash className="w-3 h-3 text-red-650" /> Nomor Ayat:
                      </label>
                      <input
                        id="custom-verse-pick"
                        type="number"
                        min={1}
                        value={customVerse}
                        onChange={(e) => setCustomVerse(Number(e.target.value))}
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg p-2 text-xs font-semibold"
                      />
                    </div>
                  </div>

                  {/* Prompt instruction text (e.g. "Lanjutkan potongan ayat...") */}
                  <div className="space-y-1">
                    <label htmlFor="custom-prompt-input" className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                      Instruksi Soal (Petunjuk):
                    </label>
                    <input
                      id="custom-prompt-input"
                      type="text"
                      placeholder="Contoh: Lanjutkan potongan ayat suci berikut:"
                      value={customQPrompt}
                      onChange={(e) => setCustomQPrompt(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-lg p-2 text-xs font-medium"
                    />
                  </div>

                  {/* Question Arabic Text */}
                  <div className="space-y-1">
                    <label htmlFor="custom-q-arabic" className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                      Teks Arab Soal (Potongan Ayat Pertama) *wajib:
                    </label>
                    <textarea
                      id="custom-q-arabic"
                      dir="rtl"
                      rows={2}
                      placeholder="Masukkan ayat Al-Quran dengan harakat di sini..."
                      value={customQArabic}
                      onChange={(e) => setCustomQArabic(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-lg p-2.5 text-right font-arabic text-lg sm:text-xl text-red-950 font-medium tracking-wide focus:ring-1 focus:ring-red-600 focus:outline-none"
                    />
                  </div>

                  {/* Question Translation */}
                  <div className="space-y-1">
                    <label htmlFor="custom-q-translation" className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                      Terjemahan Soal (Indonesia):
                    </label>
                    <input
                      id="custom-q-translation"
                      type="text"
                      placeholder="Masukkan arti ayat soal..."
                      value={customQTrans}
                      onChange={(e) => setCustomQTrans(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-lg p-2 text-xs font-medium"
                    />
                  </div>

                  {/* Answer Arabic Text */}
                  <div className="space-y-1">
                    <label htmlFor="custom-a-arabic" className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                      Teks Arab Jawaban (Kelanjutan Ayat Benar) *wajib:
                    </label>
                    <textarea
                      id="custom-a-arabic"
                      dir="rtl"
                      rows={2}
                      placeholder="Masukkan sambungan ayat yang benar..."
                      value={customAArabic}
                      onChange={(e) => setCustomAArabic(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-lg p-2.5 text-right font-arabic text-lg sm:text-xl text-red-900 font-bold tracking-wide focus:ring-1 focus:ring-red-600 focus:outline-none"
                    />
                  </div>

                  {/* Answer Translation */}
                  <div className="space-y-1">
                    <label htmlFor="custom-a-translation" className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                      Terjemahan Jawaban / Keterangan Kunci:
                    </label>
                    <input
                      id="custom-a-translation"
                      type="text"
                      placeholder="Arti kelanjutan ayat..."
                      value={customATrans}
                      onChange={(e) => setCustomATrans(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-lg p-2 text-xs font-medium"
                    />
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    className="w-full py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-extrabold shadow hover:scale-[1.01] transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Bawa & Tampilkan Soal Manual Ini ke Layar Utama
                  </button>

                </form>

              </div>

            </div>

          </div>
        )}

      </main>

      {/* MENU TABS - "tidak tampak jelas misal icon kecil putih dengan sedikt aksen merah" */}
      {(showVoiceAndBank || activeTab === "settings") && (
        <div className="flex items-center justify-center gap-3 mt-10 mb-8 select-none">
          <button
            id="btn-tab-display-bot"
            onClick={() => setActiveTab("display")}
            className={`px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-bold transition-all duration-300 flex items-center gap-1.5 cursor-pointer shadow-sm border ${
              activeTab === "display"
                ? "bg-white text-gray-800 border-red-500 shadow-red-100/50"
                : "bg-white text-gray-400 hover:text-gray-600 border-gray-150"
            }`}
            title="Layar Utama Mushaf"
          >
            <BookOpen className={`w-3.5 h-3.5 transition-colors duration-200 ${activeTab === "display" ? "text-red-500" : "text-gray-400"}`} />
            <span>Layar Utama</span>
            {activeTab === "display" && (
              <span className="w-1 h-1 rounded-full bg-red-500" />
            )}
          </button>

          <button
            id="btn-tab-settings-bot"
            onClick={() => setActiveTab("settings")}
            className={`px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-bold transition-all duration-300 flex items-center gap-1.5 cursor-pointer shadow-sm border ${
              activeTab === "settings"
                ? "bg-white text-gray-800 border-red-500 shadow-red-100/50"
                : "bg-white text-gray-400 hover:text-gray-600 border-gray-150"
            }`}
            title="Atur & Tambah Soal"
          >
            <Sliders className={`w-3.5 h-3.5 transition-colors duration-200 ${activeTab === "settings" ? "text-red-500" : "text-gray-400"}`} />
            <span>Atur & Soal</span>
            {activeTab === "settings" && (
              <span className="w-1 h-1 rounded-full bg-red-500" />
            )}
          </button>
        </div>
      )}

      {/* Digital Fully Scrollable Mushaf Chapter Overlay Modal */}
      <MushafModal
        isOpen={isMushafOpen}
        onClose={() => setIsMushafOpen(false)}
        initialSurahNumber={currentQuestion?.surahNumber || config.selectedSurah}
        highlightStart={currentQuestion?.verseStart || config.startVerse}
        highlightEnd={currentQuestion?.verseEnd || config.endVerse}
        onAddAsCustomQuestion={(verseDetail) => {
          // 1. Populate custom form states so operator can see/edit them!
          setCustomSurah(verseDetail.surahNumber);
          setCustomVerse(verseDetail.nomorAyat);
          setCustomQArabic(verseDetail.teksArab);
          setCustomQTrans(verseDetail.teksIndonesia);
          
          if (verseDetail.nextTeksArab) {
            setCustomAArabic(verseDetail.nextTeksArab);
            setCustomATrans(verseDetail.nextTeksIndonesia);
            setCustomQPrompt("Lanjutkan sambungan potongan ayat suci berikut dengan lancar:");
          } else {
            setCustomAArabic("Shadaqallahul adziim.");
            setCustomATrans("Maha benar Allah dengan segala firman-Nya.");
            setCustomQPrompt("Sebutkan hikmah penting dari akhir surah ini:");
          }
          setCustomExplain(`Soal kustom dari mushaf Al-Quran surat ${verseDetail.surahName} ayat ${verseDetail.nomorAyat}.`);

          // 2. Automatically package it as the active question so they can test it instantly!
          const generatedQuestion: Question = {
            id: `mushaf-custom-${Date.now()}`,
            surahNumber: verseDetail.surahNumber,
            surahName: verseDetail.surahName,
            verseStart: verseDetail.nomorAyat,
            verseEnd: verseDetail.nomorAyat,
            questionArabic: verseDetail.teksArab,
            questionTranslation: verseDetail.teksIndonesia,
            questionPrompt: verseDetail.nextTeksArab ? "Lanjutkan potongan ayat suci berikut dengan lancar:" : "Sebutkan pelajaran penting dari ayat terakhir berikut:",
            answerArabic: verseDetail.nextTeksArab || "Shadaallahul adziim.",
            answerTranslation: verseDetail.nextTeksIndonesia || "Selesai akhir surah.",
            explanation: `Ujian hafalan kustom dari Mushaf interaktif surat ${verseDetail.surahName} ayat ${verseDetail.nomorAyat}. Dilengkapi analisis tajwid & maqra otomatis.`,
            juzNumber: getJuzNumber(verseDetail.surahNumber, verseDetail.nomorAyat),
            mushafPage: Math.floor(Math.random() * 604) + 1,
            type: QuestionType.SAMBUNG_AYAT
          };

          // Update current question
          setCurrentQuestion(generatedQuestion);
          updateQuestionsPool([generatedQuestion, ...questionsPool]);
          setShowAnswer(false);

          // Close modal & switch to Display tab
          setIsMushafOpen(false);
          setActiveTab("display");

          // Play confirm sound
          playSynthesizedTone(523.25, 0.3, "sine"); // C5 sound
        }}
      />

      {/* Decorative Traditional Footer Credits in Red & White */}
      <footer className="mt-20 border-t border-gray-200 py-8 text-center text-xs text-gray-500 space-y-2.5">
        <p className="font-extrabold text-red-800">TASHIH TAHFIDZ RANDOMIZER v1.2.0</p>
        <p className="max-w-xl mx-auto text-[11px] leading-relaxed text-gray-400 select-none">
          Dirancang dengan format visual tinggi sesuai standar Musabaqah Hifzhil Quran nasional Republik Indonesia. Menghadirkan asisten kecerdasan buatan server-side yang andal.
        </p>
      </footer>

    </div>
  );
}
