import { useEffect, useRef, useState } from "react";
import { focusBand, focusLabel, focusScore } from "@/lib/tracker/focus";
import { todayKey } from "@/lib/tracker/dates";
import { logFor } from "@/lib/tracker/logic";
import { useTracker } from "@/lib/tracker/store";
import { cn } from "@/lib/utils";

const BAND = {
  deep: "text-emerald-300",
  steady: "text-amber-200",
  drift: "text-rose-300",
} as const;

function clock(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function FocusSession() {
  const logs = useTracker((s) => s.logs);
  const noteFocus = useTracker((s) => s.noteFocus);
  const key = todayKey();
  const saved = logFor(logs, key).focusMinutes ?? 0;
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [idleSec, setIdleSec] = useState(0);
  const [typedRecently, setTypedRecently] = useState(false);
  const [switches, setSwitches] = useState(0);
  const [hint, setHint] = useState("");
  const lastActive = useRef(Date.now());
  const lastType = useRef(0);
  const switchTimes = useRef<number[]>([]);
  const broke = useRef(false);
  const dipped = useRef(false);
  const baseMinutes = useRef(saved);

  const score = focusScore({ typedRecently, idleSec, recentSwitches: switches });
  const band = focusBand(score);
  const shown =
    running || seconds > 0 ? baseMinutes.current + Math.floor(seconds / 60) : saved;

  useEffect(() => {
    if (!running) return;
    const mark = () => {
      lastActive.current = Date.now();
    };
    const typed = () => {
      mark();
      lastType.current = Date.now();
    };
    const away = () => {
      if (document.visibilityState !== "hidden") return;
      const now = Date.now();
      switchTimes.current = [...switchTimes.current, now].filter((t) => now - t < 180_000);
    };
    window.addEventListener("pointerdown", mark);
    window.addEventListener("keydown", typed);
    document.addEventListener("input", typed, true);
    document.addEventListener("visibilitychange", away);
    const timer = window.setInterval(() => {
      const now = Date.now();
      const idle = Math.floor((now - lastActive.current) / 1000);
      const recent = switchTimes.current.filter((t) => now - t < 180_000);
      switchTimes.current = recent;
      const typing = now - lastType.current < 25_000;
      const visible = document.visibilityState === "visible";
      setIdleSec(idle);
      setSwitches(recent.length);
      setTypedRecently(typing);
      if (visible && idle < 90) {
        setSeconds((n) => n + 1);
      }
      const next = focusScore({
        typedRecently: typing,
        idleSec: idle,
        recentSwitches: recent.length,
      });
      const level = focusBand(next);
      if (level === "drift" && !dipped.current) {
        dipped.current = true;
        setHint("Focus dipped. Stay with one thing.");
      }
      if (level === "deep") dipped.current = false;
    }, 1000);
    return () => {
      window.removeEventListener("pointerdown", mark);
      window.removeEventListener("keydown", typed);
      document.removeEventListener("input", typed, true);
      document.removeEventListener("visibilitychange", away);
      window.clearInterval(timer);
    };
  }, [running]);

  useEffect(() => {
    if (!running || seconds === 0 || seconds % 15 !== 0) return;
    const minutes = baseMinutes.current + Math.floor(seconds / 60);
    noteFocus(minutes, score, key);
    if (!broke.current && seconds >= 25 * 60 && score >= 70) {
      broke.current = true;
      setHint("You've been at it. A short break would help.");
    }
  }, [key, noteFocus, running, score, seconds]);

  function persist() {
    const minutes = baseMinutes.current + Math.floor(seconds / 60);
    if (seconds > 0) noteFocus(minutes, score, key);
  }

  function end() {
    persist();
    setRunning(false);
    setSeconds(0);
    setHint("");
    broke.current = false;
  }

  function toggle() {
    if (running) persist();
    else baseMinutes.current = saved;
    setRunning((on) => !on);
  }

  return (
    <section className="rise rise-2 rounded-xl bg-surface p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wide text-subtle uppercase">Focus</p>
          <p className="mt-1 font-sans text-3xl leading-none font-medium tabular-nums text-fg">
            {clock(seconds)}
          </p>
          <p className="mt-2 text-sm text-muted">
            {shown} min today
          </p>
        </div>
        <div className="text-right">
          <p className={cn("font-sans text-3xl leading-none font-medium tabular-nums", BAND[band])}>
            {running ? score : "—"}
          </p>
          <p className={cn("mt-2 text-sm", running ? BAND[band] : "text-muted")}>
            {running ? focusLabel(band) : "Not running"}
          </p>
        </div>
      </div>
      {running ? (
        <p className="mt-3 text-xs text-subtle">
          {typedRecently ? "Typing" : "Quiet"} · idle {idleSec}s · {switches}{" "}
          {switches === 1 ? "switch" : "switches"}
        </p>
      ) : null}
      {hint ? <p className="mt-2 text-sm text-fg">{hint}</p> : null}
      <p className="mt-3 text-xs text-subtle">
        Stays on this phone. What you type is not saved.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={toggle}
          className="rounded-md bg-accent px-3 py-2 text-sm text-accent-fg"
        >
          {running ? "Pause" : seconds > 0 ? "Resume" : "Start"}
        </button>
        {seconds > 0 ? (
          <button
            type="button"
            onClick={end}
            className="rounded-md px-3 py-2 text-sm text-muted"
          >
            End
          </button>
        ) : null}
      </div>
    </section>
  );
}
