"use client";

/**
 * Service to handle Web Speech API for Text-to-Speech (TTS)
 * and Speech-to-Text (STT).
 */

// ── Web Speech API type declarations ──────────────────────────
interface SpeechRecognitionEvent {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  [index: number]: SpeechRecognitionResult;
  length: number;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

// --- TEXT TO SPEECH (TTS) ---

export interface SpeakOptions {
  onEnd?: () => void;
}

/**
 * Cleans text from markdown markers and special characters for better TTS.
 */
const cleanTextForSpeech = (text: string): string => {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1") // Remove bold markers **
    .replace(/\*(.*?)\*/g, "$1")     // Remove italic markers *
    .replace(/__(.*?)__/g, "$1")     // Remove __
    .replace(/_(.*?)_/g, "$1")      // Remove _
    .replace(/#/g, "")               // Remove headers
    .replace(/`/g, "");              // Remove code markers
};

export const speakText = (text: string, options?: SpeakOptions) => {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    console.warn("Speech Synthesis is not supported in this browser.");
    if (options?.onEnd) options.onEnd();
    return;
  }

  // Cancel any ongoing speech
  window.speechSynthesis.cancel();

  const cleanedText = cleanTextForSpeech(text);
  const utterance = new SpeechSynthesisUtterance(cleanedText);
  utterance.lang = "id-ID";
  utterance.rate = 0.9; // Slightly slower for elderly
  utterance.pitch = 1.1; // Slightly higher/warmer pitch

  if (options?.onEnd) {
    utterance.onend = options.onEnd;
  }

  // Try to find an Indonesian voice (preferably female/warm)
  const voices = window.speechSynthesis.getVoices();
  const idVoice = voices.find((v) => v.lang.includes("id"));
  if (idVoice) {
    utterance.voice = idVoice;
  }

  window.speechSynthesis.speak(utterance);
};

export const stopSpeaking = () => {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
};

// --- SPEECH TO TEXT (STT) ---

export interface SpeechRecognitionOptions {
  onResult: (text: string) => void;
  onError?: (error: unknown) => void;
  onEnd?: (finalText: string) => void;
}

let recognitionInstance: SpeechRecognitionInstance | null = null;
let isStarting = false;

export const startListening = (options: SpeechRecognitionOptions) => {
  if (typeof window === "undefined") return;
  if (isStarting) return;

  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    if (options.onError) {
      options.onError(new Error("Browser ini tidak mendukung fitur suara."));
    }
    return;
  }

  try {
    // Cleanup previous instance if any
    if (recognitionInstance) {
      recognitionInstance.onresult = null;
      recognitionInstance.onend = null;
      recognitionInstance.onerror = null;
      try { recognitionInstance.stop(); } catch { /* ignore */ }
    }

    isStarting = true;
    recognitionInstance = new SpeechRecognition();
    recognitionInstance.lang = "id-ID";
    recognitionInstance.continuous = false;
    recognitionInstance.interimResults = true;

    let finalTranscript = "";
    let currentInterim = "";

    recognitionInstance.onstart = () => {
      isStarting = false;
      console.log("Mulai mendengarkan...");
    };

    recognitionInstance.onresult = (event: SpeechRecognitionEvent) => {
      let interimTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }
      currentInterim = interimTranscript;
      options.onResult(finalTranscript || interimTranscript);
    };

    recognitionInstance.onerror = (event: SpeechRecognitionErrorEvent) => {
      isStarting = false;
      console.error("Speech Recognition Error:", event.error);
      
      let message = "Terjadi kesalahan suara.";
      if (event.error === 'not-allowed') {
        message = "Izin mikrofon ditolak. Mohon izinkan di pengaturan browser Anda.";
      } else if (event.error === 'network') {
        message = "Koneksi internet bermasalah untuk suara.";
      }

      if (options.onError) options.onError(new Error(message));
    };

    recognitionInstance.onend = () => {
      isStarting = false;
      const completeText = finalTranscript || currentInterim;
      if (options.onEnd) options.onEnd(completeText.trim());
    };

    recognitionInstance.start();
  } catch (error) {
    isStarting = false;
    console.error("Gagal memulai recognition:", error);
    if (options.onError) options.onError(error);
  }
};

export const stopListening = () => {
  isStarting = false;
  if (recognitionInstance) {
    try {
      recognitionInstance.stop();
    } catch (e) {
      console.warn("Gagal stop listening:", e);
    }
  }
};
