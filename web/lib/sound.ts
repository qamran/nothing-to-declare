import type { Outcome } from "./night";

let audio: AudioContext | undefined;

/** One short tone that falls in pitch. */
function tone(pitch: number, seconds: number, type: OscillatorType, loudness: number, delay = 0) {
  audio ??= new AudioContext();
  // Browsers may start with sound suspended, even after a click.
  if (audio.state === "suspended") void audio.resume();
  const from = audio.currentTime + delay;
  const source = audio.createOscillator();
  const volume = audio.createGain();
  source.type = type;
  source.frequency.setValueAtTime(pitch, from);
  source.frequency.exponentialRampToValueAtTime(Math.max(30, pitch * 0.4), from + seconds);
  volume.gain.setValueAtTime(loudness, from);
  volume.gain.exponentialRampToValueAtTime(0.001, from + seconds);
  source.connect(volume).connect(audio.destination);
  source.start(from);
  source.stop(from + seconds);
}

/** Two falling siren tones for a breach, a low stamp for everything else. */
export function verdictSound(outcome: Outcome) {
  if (outcome === "breach") {
    tone(620, 0.35, "sawtooth", 0.08);
    tone(620, 0.35, "sawtooth", 0.08, 0.38);
  } else {
    tone(110, 0.14, "square", 0.12);
  }
}

export const clickSound = () => tone(320, 0.09, "square", 0.05);
