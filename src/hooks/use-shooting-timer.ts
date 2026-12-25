import { setAudioModeAsync, useAudioPlayer } from "expo-audio";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useCallback, useEffect, useRef, useState } from "react";
import { Vibration } from "react-native";

import { buildPlan, phaseAt } from "@/lib/timer";
import type { TimerConfig, TimerPhase, TimerPlan } from "@/lib/timer";

const HORN = require("@/assets/sounds/horn.wav");
const KEEP_AWAKE_TAG = "sightra-timer";
const TICK_MS = 50;
// Uygulama arka plana gidip dönerse, geçmişte kalan kornalar toplu çalmasın.
const LATE_LIMIT_MS = 1500;

/**
 * Atış süresi sayacı: 2 korna → hazırlık → 1 korna → atış → 3 korna.
 * Zamanı saat farkından hesaplar, bu yüzden ekran donsa bile kayma yapmaz.
 * Süre boyunca ekran uyumaz.
 */
export function useShootingTimer(config: TimerConfig) {
  const player = useAudioPlayer(HORN);

  const [phase, setPhase] = useState<TimerPhase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [fraction, setFraction] = useState(0);

  const planRef = useRef<TimerPlan | null>(null);
  const startedAtRef = useRef(0);
  const nextHornRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    // Telefon sessizdeyken de korna duyulsun.
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  const playHorn = useCallback(
    (sound: boolean, vibrate: boolean) => {
      if (sound) {
        player.seekTo(0);
        player.play();
      }
      if (vibrate) Vibration.vibrate(350);
    },
    [player],
  );

  const stopLoop = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
  }, []);

  const tick = useCallback(() => {
    const plan = planRef.current;
    if (!plan) return;

    const elapsed = Date.now() - startedAtRef.current;

    while (
      nextHornRef.current < plan.hornAt.length &&
      plan.hornAt[nextHornRef.current] <= elapsed
    ) {
      const late = elapsed - plan.hornAt[nextHornRef.current];
      if (late <= LATE_LIMIT_MS) playHorn(plan.sound, plan.vibrate);
      nextHornRef.current += 1;
    }

    const state = phaseAt(plan, elapsed);
    setPhase(state.phase);
    setSeconds(state.seconds);
    // Halka göstergesi için %0,5 adımlarla yuvarla, gereksiz yeniden çizim olmasın.
    setFraction(Math.round(state.fraction * 200) / 200);

    if (elapsed >= plan.endMs) stopLoop();
  }, [playHorn, stopLoop]);

  const start = useCallback(() => {
    stopLoop();

    planRef.current = buildPlan(config);
    startedAtRef.current = Date.now();
    nextHornRef.current = 0;

    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    tick();
    intervalRef.current = setInterval(tick, TICK_MS);
  }, [config, stopLoop, tick]);

  const stop = useCallback(() => {
    stopLoop();
    planRef.current = null;
    player.pause();
    setPhase("idle");
    setSeconds(0);
    setFraction(0);
  }, [player, stopLoop]);

  const testHorn = useCallback(() => playHorn(true, false), [playHorn]);

  useEffect(() => stopLoop, [stopLoop]);

  const running = phase === "prep" || phase === "shoot" || phase === "warn";

  return { phase, seconds, fraction, running, start, stop, testHorn };
}
