import { useRef, useState } from "react";
import { DictateIcon } from "./composer-icons";

interface SpeechResultList {
  length: number;
  [index: number]: { [alternative: number]: { transcript: string } };
}

interface SpeechRecognizer {
  lang: string;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  addEventListener: ((type: "result", listener: (event: { results: SpeechResultList }) => void) => void) & ((type: "end", listener: () => void) => void);
}

interface SpeechRecognizerConstructor {
  new (): SpeechRecognizer;
}

const speechRecognitionApi = (): SpeechRecognizerConstructor | null => {
  const candidate = Reflect.get(window, "SpeechRecognition") ?? Reflect.get(window, "webkitSpeechRecognition");
  return typeof candidate === "function" ? candidate : null;
};

// Only where the browser has speech recognition; what you say is appended to the draft.
export const DictateButton = ({ onTranscript }: { onTranscript: (transcript: string) => void }) => {
  const recognitionRef = useRef<SpeechRecognizer | null>(null);
  const [isListening, setIsListening] = useState(false);
  const SpeechApi = speechRecognitionApi();

  const toggle = () => {
    if (recognitionRef.current) return recognitionRef.current.stop();
    if (!SpeechApi) return;
    const recognition = new SpeechApi();
    recognition.lang = navigator.language || "es-CL";
    recognition.interimResults = false;
    recognition.addEventListener("result", (event) => {
      const transcript = Array.from({ length: event.results.length }, (_, resultIndex) => event.results[resultIndex]?.[0]?.transcript ?? "").join(" ").trim();
      onTranscript(transcript);
    });
    recognition.addEventListener("end", () => {
      recognitionRef.current = null;
      setIsListening(false);
    });
    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  return (
    <button type="button" className="dictate" id="dictate" aria-label="Dictar" aria-pressed={isListening} hidden={!SpeechApi} onClick={toggle}>
      <DictateIcon />
      <span className="dictate-bars" aria-hidden="true">
        <i></i>
        <i></i>
        <i></i>
      </span>
    </button>
  );
};
