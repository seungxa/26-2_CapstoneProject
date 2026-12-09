/** Seconds of server work per second of audio, measured on the team server (2 cores, int8; ADR 0009). */
const RTF: Record<string, number> = { tiny: 0.05, base: 0.09, small: 0.24, medium: 0.6 };
/** Upload, decode and model warm-up on top of the transcription itself */
const OVERHEAD_SEC = 1.5;

/** Rough wait for one recording, or null when the model is unknown (the pen then loops instead of pacing to the wait). */
export function estimateTranscribeSec(audioSec: number, model: string | null | undefined): number | null {
  const rtf = model ? RTF[model] : undefined;
  if (!rtf || !(audioSec > 0)) return null;
  return Math.max(2, Math.round(OVERHEAD_SEC + audioSec * rtf));
}
