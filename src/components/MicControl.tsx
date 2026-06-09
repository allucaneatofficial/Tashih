/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { Mic, Volume2, Octagon } from "lucide-react";

interface MicControlProps {
  onBismillahDetected: (command?: string) => void;
  onStopDetected: (command?: string) => void;
  isSpinning: boolean;
}

export const MicControl: React.FC<MicControlProps> = ({
  onBismillahDetected,
  onStopDetected,
  isSpinning
}) => {
  const [isSupported, setIsSupported] = useState<boolean>(true);
  const [isActive, setIsActive] = useState<boolean>(false);
  const [transcript, setTranscript] = useState<string>("");
  const [micError, setMicError] = useState<string>("");
  const recognitionRef = useRef<any>(null);
  const lastTriggeredIndexRef = useRef<number>(-1);

  // Use refs for callbacks to prevent the parent's redraws from constantly re-creating the SpeechRecognition instance
  const onBismillahRef = useRef(onBismillahDetected);
  const onStopRef = useRef(onStopDetected);

  useEffect(() => {
    onBismillahRef.current = onBismillahDetected;
  }, [onBismillahDetected]);

  useEffect(() => {
    onStopRef.current = onStopDetected;
  }, [onStopDetected]);

  useEffect(() => {
    const SpeechRecognition = 
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }

    if (!isActive) {
      if (recognitionRef.current) {
        recognitionRef.current.onend = null;
        try {
          recognitionRef.current.stop();
        } catch (e) {
          // ignore
        }
        recognitionRef.current = null;
      }
      return;
    }

    let recognition: any = null;

    try {
      recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "id-ID"; // Set to Indonesian to match Arabic-derived and general commands

      recognition.onstart = () => {
        setMicError("");
        lastTriggeredIndexRef.current = -1;
      };

      recognition.onresult = (event: any) => {
        const resultIndex = event.results.length - 1;
        if (resultIndex < 0) return;

        const latestResult = event.results[resultIndex];
        const latestTranscript = latestResult[0].transcript;
        const normalizedText = latestTranscript.toLowerCase().trim();
        setTranscript(latestTranscript);

        // Comprehensive voice detection helpers
        const isBismillahCommand = (text: string) => {
          return text.includes("bismillah") || 
                 text.includes("bismilah") || 
                 text.includes("bisme") ||
                 text.includes("basmalah") ||
                 text.includes("mulai") || 
                 text.includes("start") ||
                 text.includes("putar") ||
                 text.includes("acak");
        };

        const isStopCommand = (text: string) => {
          return text.includes("stop") || 
                 text.includes("henti") || 
                 text.includes("berhenti") ||
                 text.includes("stopp") || 
                 text.includes("estop") || 
                 text.includes("top") ||
                 text.includes("selesai") ||
                 text.includes("cukup") ||
                 text.includes("sudah");
        };

        if (resultIndex > lastTriggeredIndexRef.current) {
          if (isBismillahCommand(normalizedText)) {
            lastTriggeredIndexRef.current = resultIndex;
            const matchedWord = "Bismillah";
            onBismillahRef.current(matchedWord);
            setTranscript(`✓ Perintah "${matchedWord}" didengar!`);
          } else if (isStopCommand(normalizedText)) {
            lastTriggeredIndexRef.current = resultIndex;
            const matchedWord = "STOP";
            onStopRef.current(matchedWord);
            setTranscript(`✓ Perintah "${matchedWord}" didengar!`);
          }
        }
      };

      recognition.onerror = (event: any) => {
        console.warn("Speech recognition warning:", event.error);
        if (event.error === "not-allowed") {
          setMicError("Akses mikrofon ditolak oleh browser.");
          setIsActive(false);
        }
      };

      recognition.onend = () => {
        // Automatically restart if still active
        if (isActive && recognition) {
          try {
            recognition.start();
          } catch (e) {
            // Already listening
          }
        }
      };

      recognitionRef.current = recognition;
      recognition.start();

    } catch (err: any) {
      console.error("Speech recognition construction error:", err);
      setIsSupported(false);
    }

    return () => {
      if (recognition) {
        recognition.onend = null;
        try {
          recognition.stop();
        } catch (e) {
          // ignore
        }
      }
    };
  }, [isActive]);

  const toggleListen = () => {
    if (!isSupported) return;
    setIsActive(!isActive);
  };

  return (
    <div id="mic-controller" className="bg-white border border-red-100 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
      
      {/* Title & Status indicator */}
      <div className="flex justify-between items-center bg-red-50/20 p-3 rounded-xl border border-red-100/50">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-lg ${isActive ? "bg-red-650 bg-red-650 bg-red-600 text-white animate-pulse" : "bg-gray-100 text-gray-400"}`}>
            <Mic className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-red-950 font-sans block">Kontrol Suara (Voice Command)</h3>
            <span className="text-[10px] text-gray-500 font-medium">Bicara "Bismillah" / "STOP"</span>
          </div>
        </div>

        {/* Status Badge Toggle */}
        {isSupported ? (
          <button
            id="btn-toggle-mic"
            onClick={toggleListen}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-bold tracking-wider uppercase transition-all flex items-center gap-1.5 cursor-pointer ${
              isActive 
                ? "bg-red-100 text-red-700 hover:bg-red-200 border border-red-200" 
                : "bg-red-600 text-white hover:bg-red-700 shadow"
            }`}
          >
            {isActive ? (
              <>
                <span className="inline-block w-2 h-2 rounded-full bg-red-600 animate-ping" />
                Mic Aktif
              </>
            ) : (
              "Aktifkan Mic"
            )}
          </button>
        ) : (
          <span className="px-2.5 py-1 bg-gray-100 rounded text-[10px] text-gray-500 border border-gray-200 font-bold uppercase">
            Tidak Didukung
          </span>
        )}
      </div>

      {/* Warning if denied */}
      {micError && (
        <p className="text-[10px] bg-red-50 border border-red-200 text-red-700 px-3 py-1.5 rounded-lg font-medium">
          {micError} Izinkan mic di tab browser Anda untuk asisten suara.
        </p>
      )}

      {/* Instructions & Captured Transcript box */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        
        {/* Instructions Block */}
        <div className="space-y-1 bg-gray-50/50 p-2.5 rounded-xl border border-gray-100 text-[11px] text-gray-600 font-medium">
          <div className="flex items-center gap-1 text-red-900 font-bold text-xs">
            <Volume2 className="w-3.5 h-3.5 text-red-600" /> Komando Suara:
          </div>
          <ul className="list-decimal list-inside space-y-0.5 text-gray-500">
            <li>Katakan lantang <strong className="text-red-700 font-extrabold uppercase">"Bismillah"</strong> untuk acak.</li>
            <li>Katakan lantang <strong className="text-red-700 font-extrabold uppercase">"STOP"</strong> untuk menghentikan.</li>
          </ul>
        </div>

        {/* Live captured transcript */}
        <div className="bg-gray-50/50 p-2.5 rounded-xl border border-gray-100 flex flex-col justify-between">
          <div className="text-[11px] font-bold text-gray-400 uppercase select-none">Terdengar di mic:</div>
          <div className="text-xs font-mono font-bold text-red-950 italic min-h-[30px] flex items-center bg-white border border-gray-100 rounded-lg px-2 py-1 mt-1 truncate">
            {transcript ? `"${transcript}"` : "(Menunggu perintah suara...)"}
          </div>
        </div>

      </div>

      {/* 4. Small EMERGENCY STOP Button if Voice Commands FAIL */}
      {isSpinning && (
        <div id="emergency-section" className="bg-red-550 bg-red-50 border border-red-200 rounded-xl p-3 flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-2">
            <Octagon className="w-5 h-5 text-red-600" />
            <div>
              <h4 className="text-xs font-bold text-red-950">Tombol Hentikan Acakan</h4>
              <p className="text-[10px] text-red-700 font-medium">Gunakan tombol kecil ini atau lafalkan "STOP" keras-keras</p>
            </div>
          </div>
          <button
            id="btn-emergency-stop-small"
            onClick={onStopDetected}
            className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold shadow-md hover:scale-[1.03] active:scale-[0.98] flex items-center gap-1 transition-all cursor-pointer"
          >
            <Octagon className="w-3.5 h-3.5 animate-spin" /> MATIKAN ACAK
          </button>
        </div>
      )}

    </div>
  );
};
