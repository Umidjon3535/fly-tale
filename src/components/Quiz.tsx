import { motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { countryFlag, countryName } from '../data/countries';
import type { Place, WikiImage } from '../data/types';
import { useI18n } from '../i18n/I18nContext';
import { Icon } from '../lib/icons';
import { makeQuiz, QUIZ_ROUNDS } from '../lib/quiz';
import { fetchWikimediaImages } from '../services/wikimedia';

interface Props {
  places: Place[];
  best: number;
  reducedMotion: boolean;
  onFinish: (score: number) => void;
  onClose: () => void;
  onFlyTo: (p: Place) => void;
}

const firstImage = (p: Place) => fetchWikimediaImages(p.wikimediaQuery, 3).then((imgs) => imgs[0] ?? null).catch(() => null);

export function Quiz({ places, best, reducedMotion, onFinish, onClose, onFlyTo }: Props) {
  const { t, tr, lang } = useI18n();
  const [seed, setSeed] = useState(0);
  const questions = useMemo(() => makeQuiz(places), [places, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [img, setImg] = useState<WikiImage | null | undefined>(undefined);
  const closeRef = useRef<HTMLButtonElement>(null);

  const q = questions[i];

  // Joriy savol rasmini yuklaymiz, keyingisini oldindan tayyorlab qo'yamiz
  useEffect(() => {
    if (!q) return;
    let alive = true;
    setImg(undefined);
    firstImage(q.answer).then((r) => alive && setImg(r));
    const next = questions[i + 1];
    if (next) firstImage(next.answer);
    return () => {
      alive = false;
    };
  }, [q, questions, i]);

  useEffect(() => closeRef.current?.focus(), []);

  const choose = (p: Place) => {
    if (picked) return;
    setPicked(p.id);
    if (p.id === q.answer.id) setScore((s) => s + 1);
  };

  const next = () => {
    if (i + 1 >= questions.length) {
      setFinished(true);
      onFinish(score);
      return;
    }
    setI(i + 1);
    setPicked(null);
  };

  const restart = () => {
    setSeed((s) => s + 1);
    setI(0);
    setPicked(null);
    setScore(0);
    setFinished(false);
  };

  const correct = picked === q?.answer.id;

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-night-950/75 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="quiz-title" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <motion.div
        className="glass-strong scroll-thin max-h-[calc(100dvh-24px)] w-full max-w-md overflow-y-auto rounded-3xl p-4 shadow-2xl"
        initial={reducedMotion ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
      >
        <div className="mb-3 flex items-center gap-2">
          <h2 id="quiz-title" className="font-display text-base">{t.quizTitle}</h2>
          {!finished && (
            <span className="ml-1 rounded-full bg-white/10 px-2 py-0.5 text-xs tabular-nums text-white/75">
              {i + 1} / {questions.length}
            </span>
          )}
          <span className="ml-auto text-xs font-semibold tabular-nums text-gold-light">★ {score}</span>
          <button ref={closeRef} type="button" onClick={onClose} aria-label={t.close} className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10">
            <Icon name="close" size={16} />
          </button>
        </div>

        {finished ? (
          <div className="space-y-4 py-4 text-center">
            <p className="text-5xl" aria-hidden="true">{score >= 9 ? '🏆' : score >= 6 ? '🎉' : '🌍'}</p>
            <p className="font-display text-2xl text-gold-light">{t.quizScore.replace('{n}', String(score)).replace('{of}', String(questions.length))}</p>
            <p className="text-sm text-white/70">{score > best ? t.quizNewBest : t.quizBest.replace('{n}', String(Math.max(best, score)))}</p>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={restart} className="btn-primary">
                <Icon name="dice" size={16} /> {t.quizAgain}
              </button>
              <button type="button" onClick={onClose} className="action-btn">{t.close}</button>
            </div>
          </div>
        ) : (
          q && (
            <>
              <p className="mb-2 text-sm font-semibold text-white">{t.quizQuestion}</p>
              <figure className="relative mb-3 overflow-hidden rounded-2xl bg-white/[0.05]">
                {img === undefined ? (
                  <div className="aspect-[4/3] w-full animate-pulse" aria-hidden="true" />
                ) : img ? (
                  <>
                    <img src={img.thumbUrl} alt={t.quizImageAlt} className="aspect-[4/3] w-full object-cover" />
                    <figcaption className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-3 pb-1.5 pt-4 text-[10px] text-white/75">
                      © {img.author || '—'} · {img.licenseUrl ? <a href={img.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">{img.license}</a> : img.license}
                    </figcaption>
                  </>
                ) : (
                  // Rasm topilmadi — matnli ishora
                  <div className="grid aspect-[4/3] w-full place-items-center p-6 text-center">
                    <p className="text-sm leading-relaxed text-white/80">
                      {t.quizClue}: {t.cat[q.answer.category]} · {tr(q.answer.era)}
                    </p>
                  </div>
                )}
              </figure>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {q.options.map((p) => {
                  const isAnswer = p.id === q.answer.id;
                  const state = !picked ? 'idle' : isAnswer ? 'right' : p.id === picked ? 'wrong' : 'dim';
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={!!picked}
                      onClick={() => choose(p)}
                      className={`rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition ${
                        state === 'right'
                          ? 'border-[#5fd38d] bg-[#5fd38d]/20 text-white'
                          : state === 'wrong'
                            ? 'border-red-400 bg-red-400/15 text-white'
                            : state === 'dim'
                              ? 'border-white/10 text-white/40'
                              : 'border-white/15 bg-white/[0.04] text-white hover:border-turquoise/70 hover:bg-white/[0.08]'
                      }`}
                    >
                      {tr(p.name)}
                    </button>
                  );
                })}
              </div>

              {picked && (
                <div className="mt-3 space-y-3" aria-live="polite">
                  <div className={`rounded-2xl p-3 text-sm ${correct ? 'bg-[#5fd38d]/10' : 'bg-red-400/10'}`}>
                    <p className="font-semibold text-white">
                      {correct ? '✓ ' + t.quizRight : '✗ ' + t.quizWrong} — {countryFlag(q.answer.country)} {tr(q.answer.name)}, {countryName(q.answer.country, lang)}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-white/70">{tr(q.answer.short)}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={next} className="btn-primary flex-1">
                      {i + 1 >= questions.length ? t.quizFinish : t.quizNext} <Icon name="chevronRight" size={16} />
                    </button>
                    <button type="button" onClick={() => onFlyTo(q.answer)} className="action-btn">
                      <Icon name="plane" size={16} /> {t.quizFly}
                    </button>
                  </div>
                </div>
              )}
            </>
          )
        )}
        <p className="mt-3 text-center text-[11px] text-white/40">{t.quizBest.replace('{n}', String(best))} · {QUIZ_ROUNDS} {t.quizRounds}</p>
      </motion.div>
    </div>
  );
}
