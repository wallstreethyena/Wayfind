import { useEffect, useState } from "react";

export function localSantaVoice(synthesis) {
  const english = synthesis?.getVoices().filter((voice) => voice.localService && /^en(?:[-_]|$)/i.test(voice.lang)) || [];
  return english.find((voice) => voice.default) || english.find((voice) => voice.lang === "en-US") || english[0] || null;
}

export function useLocalSantaVoice(enabled = true) {
  const [voice, setVoice] = useState(null);

  useEffect(() => {
    if (!enabled || typeof window.SpeechSynthesisUtterance !== "function" || !window.speechSynthesis) return undefined;
    const synthesis = window.speechSynthesis;
    const update = () => setVoice(localSantaVoice(synthesis));
    update();
    synthesis.addEventListener("voiceschanged", update);
    return () => synthesis.removeEventListener("voiceschanged", update);
  }, [enabled]);

  return enabled ? voice : null;
}
