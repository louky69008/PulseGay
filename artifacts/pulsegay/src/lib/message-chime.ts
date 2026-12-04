export type MessageCursor = { kind: string; id: string; created_at: string };
export function compareMessageCursor(a: MessageCursor, b: MessageCursor) {
  return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 :
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
export function advanceMessageCursor(previous: Map<string, MessageCursor> | null, incoming: MessageCursor[]) {
  const next = new Map(previous ?? []);
  let play = false;
  for (const cursor of incoming) {
    const last = next.get(cursor.kind);
    if (!last || compareMessageCursor(cursor, last) > 0) {
      next.set(cursor.kind, cursor);
      play ||= previous !== null;
    }
  }
  return { next, play };
}

// PulseGay's cue: a soft bright ping, a lower tap, and a short higher finish.
export function playMessageChime(context: AudioContext) {
  const start = context.currentTime + 0.015;
  for (const [frequency, offset, duration, level] of [
    [659.25, 0, 0.12, 0.17], [523.25, 0.105, 0.11, 0.13], [880, 0.215, 0.18, 0.16],
  ]) {
    const oscillator = context.createOscillator();
    const overtone = context.createOscillator();
    const tone = context.createGain();
    const harmonic = context.createGain();
    const at = start + offset;
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    overtone.type = "sine";
    overtone.frequency.value = 2 * frequency;
    harmonic.gain.value = 0.18;
    overtone.connect(harmonic).connect(tone);
    oscillator.connect(tone).connect(context.destination);
    tone.gain.setValueAtTime(0.0001, at);
    tone.gain.exponentialRampToValueAtTime(level, at + 0.018);
    tone.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    oscillator.start(at);
    overtone.start(at);
    oscillator.stop(at + duration);
    overtone.stop(at + duration);
    oscillator.onended = () => { oscillator.disconnect(); overtone.disconnect(); harmonic.disconnect(); tone.disconnect(); };
  }
}
