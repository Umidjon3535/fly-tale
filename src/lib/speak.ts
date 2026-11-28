import type { Lang } from '../data/types';
import { SPEECH_LANG } from '../i18n/translations';

export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/**
 * Matnni ovoz chiqarib o'qiydi va tugagach resolve bo'ladi (audio gid uchun).
 * Hech qachon reject qilmaydi; maxMs dan keyin baribir davom etadi.
 */
export function speakAsync(text: string, lang: Lang, maxMs = 90_000): Promise<void> {
  if (!speechSupported() || !text.trim()) return Promise.resolve();
  return new Promise((resolve) => {
    speechSynthesis.cancel();
    const code = SPEECH_LANG[lang];
    const voices = speechSynthesis.getVoices();
    const voice = voices.find((v) => v.lang === code) ?? voices.find((v) => v.lang.toLowerCase().startsWith(lang));
    const chunks = text.match(/[^.!?]+[.!?]*/g) ?? [text];
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, maxMs);
    chunks.forEach((chunk, i) => {
      const u = new SpeechSynthesisUtterance(chunk.trim());
      u.lang = code;
      if (voice) u.voice = voice;
      u.rate = 0.98;
      if (i === chunks.length - 1) {
        u.onend = finish;
        u.onerror = finish;
      }
      speechSynthesis.speak(u);
    });
  });
}

export const stopSpeaking = () => {
  if (speechSupported()) speechSynthesis.cancel();
};
