"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Clock3, PhoneCall, Play, RotateCcw, Square, Volume2, VolumeX, X } from "lucide-react";
import {
  CPR_BEAT_INTERVAL_MS,
  CPR_BPM,
  CPR_STEPS,
  beatIndexAt,
  formatElapsed,
  msUntilNextBeat,
} from "@/lib/aed/cpr";
import { cn } from "@/lib/aed/format";
import { t } from "@/lib/aed/i18n";
import type { Lang } from "@/lib/aed/types";

interface EmergencyModalProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
}

export default function EmergencyModal({ open, onClose, lang }: EmergencyModalProps) {
  const [activeStep, setActiveStep] = useState(0);
  const [running, setRunning] = useState(false);
  const [beats, setBeats] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [voiceOn, setVoiceOn] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState(false);

  const audioRef = useRef<AudioContext | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const runningRef = useRef(false);
  const voiceOnRef = useRef(false);
  voiceOnRef.current = voiceOn;

  const ensureAudio = useCallback((): AudioContext | null => {
    if (typeof window === "undefined") return null;
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      if (!audioRef.current) audioRef.current = new Ctor();
      if (audioRef.current.state === "suspended") void audioRef.current.resume();
      return audioRef.current;
    } catch {
      return null;
    }
  }, []);

  const playBeat = useCallback(() => {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Sharp click (guidance) — short square blip.
      const click = ctx.createOscillator();
      const clickGain = ctx.createGain();
      click.type = "square";
      click.frequency.setValueAtTime(1150, now);
      clickGain.gain.setValueAtTime(0.0001, now);
      clickGain.gain.exponentialRampToValueAtTime(0.22, now + 0.004);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      click.connect(clickGain).connect(ctx.destination);
      click.start(now);
      click.stop(now + 0.06);

      // Low thump (chest compression feel).
      const thump = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thump.type = "sine";
      thump.frequency.setValueAtTime(150, now);
      thump.frequency.exponentialRampToValueAtTime(70, now + 0.09);
      thumpGain.gain.setValueAtTime(0.0001, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.28, now + 0.008);
      thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      thump.connect(thumpGain).connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.12);
    } catch {
      // Audio is a progressive enhancement — the visual beat still works.
    }
  }, [ensureAudio]);

  const clearTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const scheduleNext = useCallback(() => {
    const tick = () => {
      if (!runningRef.current) return;
      playBeat();
      setBeats((b) => b + 1);
      const elapsed = performance.now() - startedAtRef.current;
      setElapsedMs(elapsed);
      const wait = msUntilNextBeat(elapsed, CPR_BPM);
      timeoutRef.current = window.setTimeout(tick, wait);
    };
    const elapsed = performance.now() - startedAtRef.current;
    const wait = msUntilNextBeat(elapsed, CPR_BPM);
    timeoutRef.current = window.setTimeout(tick, wait);
  }, [playBeat]);

  const stop = useCallback(() => {
    runningRef.current = false;
    clearTimer();
    setRunning(false);
    if (startedAtRef.current > 0) {
      setElapsedMs(performance.now() - startedAtRef.current);
    }
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }, [clearTimer]);

  const start = useCallback(() => {
    if (runningRef.current) return;
    ensureAudio();
    startedAtRef.current = performance.now();
    runningRef.current = true;
    setRunning(true);
    setBeats(1);
    setElapsedMs(0);
    playBeat();
    scheduleNext();
  }, [ensureAudio, playBeat, scheduleNext]);

  const reset = useCallback(() => {
    runningRef.current = false;
    clearTimer();
    startedAtRef.current = 0;
    setRunning(false);
    setBeats(0);
    setElapsedMs(0);
  }, [clearTimer]);

  const speak = useCallback((text: string) => {
    if (typeof window === "undefined") return;
    if (!("speechSynthesis" in window)) {
      setVoiceNotice(true);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "zh-HK";
      utterance.rate = 0.95;
      const voices = window.speechSynthesis.getVoices();
      const voice =
        voices.find((v) => /zh[-_]HK|yue/i.test(v.lang)) ?? voices.find((v) => /zh[-_](TW|CN)/i.test(v.lang));
      if (voice) utterance.voice = voice;
      window.speechSynthesis.speak(utterance);
    } catch {
      setVoiceNotice(true);
    }
  }, []);

  // Reset transient state and lock body scroll while the modal is open.
  useEffect(() => {
    if (!open) return;
    setActiveStep(0);
    reset();
    setVoiceOn(false);
    voiceOnRef.current = false;
    setVoiceNotice(false);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      runningRef.current = false;
      clearTimer();
      try {
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    };
  }, [open, onClose, reset, clearTimer]);

  // Speak the step guidance when voice mode is on.
  useEffect(() => {
    if (!open || !voiceOn) return;
    const step = CPR_STEPS[activeStep];
    if (step) speak(step.speech);
  }, [open, voiceOn, activeStep, speak]);

  // Release audio resources on unmount.
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        try {
          void audioRef.current.close();
        } catch {
          // ignore
        }
        audioRef.current = null;
      }
    };
  }, []);

  if (!open) return null;

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    if (!next) {
      try {
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    } else if (!("speechSynthesis" in window)) {
      setVoiceNotice(true);
    }
  };

  const heartStyle = { "--beat-ms": `${CPR_BEAT_INTERVAL_MS}ms` } as CSSProperties;
  return (
    <div
      data-testid="emergency-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-title"
      className="emergency-backdrop fixed inset-0 z-[2000] flex items-start justify-center overflow-y-auto p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="emergency-panel relative my-2 w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-night-850 sm:my-6">
        {/* Header */}
        <div className="relative bg-gradient-to-r from-aed-700 via-aed-600 to-aed-700 px-4 py-3.5 text-white sm:px-6 sm:py-4">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl shadow-inner">
              🚨
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="emergency-title" className="text-[17px] font-extrabold leading-tight sm:text-[21px]">
                {t(lang, "emergencyTitle")}
              </h2>
              <p className="mt-0.5 text-[11.5px] font-semibold text-aed-50/90 sm:text-[12.5px]">
                {t(lang, "emergencySubtitle")}
              </p>
            </div>
            <button
              type="button"
              data-testid="emergency-close"
              onClick={onClose}
              aria-label={t(lang, "close")}
              title={t(lang, "close")}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 text-white transition-all duration-150 hover:bg-white/25 active:scale-90"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid gap-4 px-3 py-4 sm:px-6 sm:py-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
          {/* Metronome panel */}
          <section
            aria-label="CPR metronome"
            className="flex flex-col items-center gap-3 rounded-2xl border border-aed-100 bg-aed-50/50 p-4 dark:border-aed-500/20 dark:bg-aed-500/5"
          >
            <a
              href="tel:999"
              data-testid="call-999"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-aed-600 to-aed-700 px-4 py-3 text-[16px] font-extrabold text-white shadow-red transition-transform duration-150 hover:brightness-110 active:scale-95"
            >
              <PhoneCall className="h-5 w-5" aria-hidden="true" />
              {t(lang, "call999")}
            </a>

            <div
              data-testid="cpr-heart"
              data-beating={running ? "true" : "false"}
              className={cn("cpr-heart mt-1 select-none", running && "is-beating")}
              style={heartStyle}
            >
              <div className="text-center leading-none">
                <div className="text-[42px] leading-none">🫀</div>
                <div className="mt-1 text-[15px] font-extrabold tabular-nums">{t(lang, "cprBpmLabel")}</div>
              </div>
            </div>

            <div className="grid w-full grid-cols-2 gap-2">
              <div className="rounded-xl bg-white px-2 py-2 text-center shadow-chip dark:bg-night-800">
                <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {t(lang, "cprBeats")}
                </div>
                <div
                  data-testid="cpr-beats"
                  className="text-[22px] font-extrabold leading-tight tabular-nums text-aed-700 dark:text-aed-300"
                >
                  {beats}
                </div>
              </div>
              <div className="rounded-xl bg-white px-2 py-2 text-center shadow-chip dark:bg-night-800">
                <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <Clock3 className="h-3 w-3" aria-hidden="true" />
                  {t(lang, "cprElapsed")}
                </div>
                <div
                  data-testid="cpr-elapsed"
                  className="text-[22px] font-extrabold leading-tight tabular-nums text-ink-900 dark:text-slate-100"
                >
                  {formatElapsed(elapsedMs)}
                </div>
              </div>
            </div>

            <div className="flex w-full flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                data-testid="cpr-toggle"
                onClick={running ? stop : start}
                className={cn(
                  "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[13px] font-extrabold text-white transition-all duration-150 active:scale-95",
                  running
                    ? "bg-slate-800 hover:bg-slate-900 dark:bg-slate-200 dark:text-slate-900"
                    : "bg-gradient-to-r from-emerald-500 to-emerald-700 shadow-green hover:brightness-110",
                )}
              >
                {running ? (
                  <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                )}
                {running ? t(lang, "cprStop") : t(lang, "cprStart")}
              </button>
              <button
                type="button"
                data-testid="cpr-reset"
                onClick={reset}
                aria-label={t(lang, "cprReset")}
                title={t(lang, "cprReset")}
                className="grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-chip transition-all duration-150 hover:text-aed-700 active:scale-90 dark:border-night-600 dark:bg-night-800 dark:text-slate-300"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              data-testid="cpr-voice"
              aria-pressed={voiceOn}
              onClick={toggleVoice}
              className={cn(
                "inline-flex w-full items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-[12px] font-bold transition-all duration-200 active:scale-95",
                voiceOn
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-500/50 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-700 dark:border-night-600 dark:bg-night-800 dark:text-slate-300",
              )}
            >
              {voiceOn ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
              {voiceOn ? t(lang, "cprVoiceOn") : t(lang, "cprVoiceOff")}
            </button>
            {voiceNotice && (
              <p data-testid="voice-notice" className="text-center text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                {t(lang, "cprVoiceUnsupported")}
              </p>
            )}

            <p className="text-center text-[11px] font-medium leading-snug text-slate-500 dark:text-slate-400">
              {t(lang, "cprHint")}
            </p>
            <p className="text-center text-[10.5px] font-bold text-aed-700/80 dark:text-aed-300/80">
              {t(lang, "cprBpmSub")} · beat #{beatIndexAt(elapsedMs, CPR_BPM) + 1}
            </p>
          </section>

          {/* 4 steps */}
          <section aria-label="CPR steps" className="flex flex-col gap-2">
            <p className="px-1 text-[11.5px] font-bold text-slate-500 dark:text-slate-400">{t(lang, "cprStepGuide")}</p>
            {CPR_STEPS.map((s, i) => {
              const active = i === activeStep;
              return (
                <button
                  key={s.id}
                  type="button"
                  data-testid={`cpr-step-${i}`}
                  data-active={active ? "true" : "false"}
                  aria-current={active ? "step" : undefined}
                  onClick={() => setActiveStep(i)}
                  className={cn(
                    "group w-full rounded-2xl border p-3 text-left transition-all duration-200 sm:p-3.5",
                    active
                      ? "border-aed-400 bg-white shadow-lift ring-2 ring-aed-500/25 dark:border-aed-500/60 dark:bg-night-800"
                      : "border-slate-200 bg-white/70 hover:border-aed-300 hover:bg-white dark:border-night-700 dark:bg-night-800/60 dark:hover:border-aed-500/40",
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={cn(
                        "grid h-8 w-8 shrink-0 place-items-center rounded-xl text-[15px] transition-colors duration-200",
                        active
                          ? "bg-gradient-to-br from-aed-500 to-aed-700 text-white shadow-red"
                          : "bg-slate-100 text-slate-500 group-hover:bg-aed-50 group-hover:text-aed-600 dark:bg-night-700 dark:text-slate-300",
                      )}
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wide text-aed-600 dark:text-aed-300">
                          {t(lang, "stepLabel", { n: i + 1 })}
                        </span>
                        <span aria-hidden="true" className="text-[15px]">
                          {s.icon}
                        </span>
                        <h3
                          className={cn(
                            "basis-full text-[14px] font-extrabold leading-snug sm:basis-auto sm:text-[15px]",
                            active ? "text-ink-900 dark:text-white" : "text-ink-800 dark:text-slate-100",
                          )}
                        >
                          {s.title[lang]}
                        </h3>
                      </div>
                      {active && (
                        <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                          {s.body[lang]}
                        </p>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
            <p className="mt-1 rounded-xl bg-slate-50 px-3 py-2 text-[11px] font-medium leading-snug text-slate-500 dark:bg-night-800 dark:text-slate-400">
              ⚠️ {t(lang, "footerNote")}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
