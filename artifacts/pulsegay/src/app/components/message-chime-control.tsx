import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { advanceMessageCursor, playMessageChime, type MessageCursor } from "../../lib/message-chime";

const preference = "pulsegay:message-sound";
function savedSoundPreference() {
  try { return window.localStorage.getItem(preference) === "on"; } catch { return false; }
}

export function useMessageChime(accountId: string | undefined, preview: boolean) {
  const [enabled, setEnabled] = useState(savedSoundPreference);
  const [feedback, setFeedback] = useState("");
  const audio = useRef<AudioContext | null>(null);
  const unlock = async () => {
    const Audio = window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return null;
    audio.current ??= new Audio();
    if (audio.current.state !== "running") await audio.current.resume();
    return audio.current.state === "running" ? audio.current : null;
  };
  useEffect(() => {
    if (!enabled) return;
    const onGesture = () => {
      if (audio.current?.state !== "running") void unlock().catch(() => undefined);
    };
    document.addEventListener("pointerup", onGesture);
    document.addEventListener("keydown", onGesture);
    return () => {
      document.removeEventListener("pointerup", onGesture);
      document.removeEventListener("keydown", onGesture);
    };
  }, [enabled]);
  useEffect(() => () => { if (audio.current) void audio.current.close().catch(() => undefined); audio.current = null; }, []);
  useEffect(() => {
    if (!enabled || !accountId || preview) return;
    const controller = new AbortController();
    let cursors: Map<string, MessageCursor> | null = null;
    let inFlight = false;
    const refresh = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const response = await fetch("/api/pulse?message-signal", { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const { incoming } = await response.json() as { incoming: MessageCursor[] };
        if (controller.signal.aborted || !Array.isArray(incoming)) return;
        const result = advanceMessageCursor(cursors, incoming);
        cursors = result.next;
        if (result.play && audio.current?.state === "running") playMessageChime(audio.current);
      } catch {
        // An unavailable check must not reset the last confirmed cursor.
      } finally { inFlight = false; }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 6000);
    const onFocus = () => { void refresh(); };
    window.addEventListener("focus", onFocus);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [enabled, accountId, preview]);
  const test = async () => {
    setFeedback("");
    try {
      const context = await unlock();
      if (!context) throw Error();
      playMessageChime(context);
      setFeedback("Son de PulseGay joué.");
    } catch { setFeedback("Son indisponible dans ce navigateur."); }
  };
  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    try { window.localStorage.setItem(preference, next ? "on" : "off"); } catch {}
    if (next) void test();
    else setFeedback("Son désactivé.");
  };
  return { enabled, feedback, test, toggle };
}

export function MessageChimeControl({ sound }: { sound: ReturnType<typeof useMessageChime> }) {
  return <div className="message-chime-control" role="group" aria-label="Son des nouveaux messages">
    <button className="simple-button" type="button" aria-pressed={sound.enabled} onClick={sound.toggle}>
      {sound.enabled ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
      {sound.enabled ? "Désactiver le son" : "Activer le son"}
    </button>
    <button className="simple-button" type="button" onClick={() => void sound.test()}>Tester le son</button>
    <small role="status">{sound.feedback}</small>
  </div>;
}
