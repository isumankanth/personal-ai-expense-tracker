"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

function subscribeNoop() {
  return () => {};
}

function getSpeechSupportSnapshot() {
  if (typeof window === "undefined") return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * Browser Speech Recognition hook supporting Tamil (ta-IN), English (en-IN),
 * and automatic language selection, keeping transcription separate from AI parsing.
 */
export function useVoiceRecognition(defaultLanguage = "auto") {
  const supported = useSyncExternalStore(
    subscribeNoop,
    getSpeechSupportSnapshot,
    () => false
  );

  const [language, setLanguage] = useState(defaultLanguage);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState("");

  const recognitionRef = useRef(null);
  const cancelledRef = useRef(false);

  const resolveRecognitionLang = useCallback((choice) => {
    if (choice === "ta-IN" || choice === "en-IN") return choice;
    if (typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("ta")) {
      return "ta-IN";
    }
    return "en-IN";
  }, []);

  const stopListening = useCallback(() => {
    cancelledRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
    setIsListening(false);
    setInterimTranscript("");
  }, []);

  const cancelListening = useCallback(() => {
    cancelledRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
    }
    setIsListening(false);
    setInterimTranscript("");
    setTranscript("");
    setError("");
  }, []);

  const startListening = useCallback(
    (overrideLang) => {
      if (!supported) {
        setError(
          "Speech recognition is not supported in this browser. Please type your expense or use Manual entry."
        );
        return;
      }

      const SpeechRecognitionCtor =
        window.SpeechRecognition || window.webkitSpeechRecognition;

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }

      cancelledRef.current = false;
      setError("");
      setInterimTranscript("");

      const recognition = new SpeechRecognitionCtor();
      recognition.lang = resolveRecognitionLang(overrideLang || language);
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        if (cancelledRef.current) return;
        let finalAddition = "";
        let interimText = "";

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            finalAddition += piece;
          } else {
            interimText += piece;
          }
        }

        if (finalAddition.trim()) {
          setTranscript((prev) =>
            prev ? `${prev.trim()} ${finalAddition.trim()}` : finalAddition.trim()
          );
        }
        setInterimTranscript(interimText);
      };

      recognition.onerror = (event) => {
        if (cancelledRef.current) return;
        const code = event?.error;
        if (code === "not-allowed" || code === "service-not-allowed") {
          setError(
            "Microphone permission was denied. Please allow microphone access or type your expense manually."
          );
        } else if (code === "no-speech") {
          setError("No speech was detected. Tap the microphone and speak clearly.");
        } else if (code === "audio-capture") {
          setError("No microphone was found on this device.");
        } else if (code === "network") {
          setError("Speech recognition requires network access in this browser.");
        } else {
          setError("Voice recognition stopped unexpectedly. You can edit text below.");
        }
        setIsListening(false);
        setInterimTranscript("");
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript("");
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        setError("Could not start microphone. Please try again.");
        setIsListening(false);
      }
    },
    [supported, language, resolveRecognitionLang]
  );

  const reset = useCallback(() => {
    cancelListening();
  }, [cancelListening]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore unmount cleanup
        }
      }
    };
  }, []);

  return {
    supported,
    isListening,
    transcript,
    interimTranscript,
    language,
    setLanguage,
    effectiveLang: resolveRecognitionLang(language),
    error,
    setTranscript,
    startListening,
    stopListening,
    cancelListening,
    reset,
  };
}
