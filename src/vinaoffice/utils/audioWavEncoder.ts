/**
 * Pure client-side Web Audio PCM -> 16kHz Mono 16-bit RIFF/WAVE encoder.
 *
 * Guarantees valid, non-corrupted `audio/wav` payloads across Chrome, Safari,
 * Edge, Firefox, iOS, Android, and cross-origin iframes (eliminating MediaRecorder
 * fragmented WebM/Opus 400 INVALID_ARGUMENT failures).
 */

export const TARGET_SPEECH_SAMPLE_RATE = 16000;

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

/**
 * Downsamples Float32 PCM from `inputSampleRate` to `targetSampleRate`
 * using box-filter averaging (anti-aliased for speech).
 */
export function downsamplePcm(
  samples: Float32Array,
  inputSampleRate: number,
  targetSampleRate = TARGET_SPEECH_SAMPLE_RATE
): Float32Array {
  if (!samples.length || inputSampleRate <= 0) return new Float32Array(0);
  if (Math.abs(inputSampleRate - targetSampleRate) < 100) {
    return samples;
  }
  const ratio = inputSampleRate / targetSampleRate;
  const newLength = Math.max(1, Math.round(samples.length / ratio));
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.min(samples.length, Math.round((offsetResult + 1) * ratio));
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer; i += 1) {
      accum += samples[i];
      count += 1;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult += 1;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

/**
 * Concatenates multiple Float32Array chunks into one contiguous buffer.
 */
export function mergeFloat32Chunks(chunks: Float32Array[]): Float32Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/**
 * Computes RMS energy and peak amplitude of Float32 PCM samples.
 */
export function measurePcmEnergy(samples: Float32Array): { rms: number; peak: number } {
  if (!samples.length) return { rms: 0, peak: 0 };
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i];
    const av = Math.abs(v);
    if (av > peak) peak = av;
    sumSq += v * v;
  }
  return { rms: Math.sqrt(sumSq / samples.length), peak };
}

/**
 * Encodes Float32 PCM chunks into a standards-compliant 16-bit PCM RIFF/WAVE ArrayBuffer.
 */
export function encodePcmChunksToWavBuffer(
  chunks: Float32Array[],
  inputSampleRate: number,
  targetSampleRate = TARGET_SPEECH_SAMPLE_RATE
): ArrayBuffer {
  const merged = mergeFloat32Chunks(chunks);
  const resampled = downsamplePcm(merged, inputSampleRate, targetSampleRate);
  const numSamples = resampled.length;
  const dataByteLength = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  // RIFF chunk descriptor
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');

  // fmt sub-chunk
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, 1, true); // NumChannels = 1 (Mono)
  view.setUint32(24, targetSampleRate, true);
  view.setUint32(28, targetSampleRate * 2, true); // ByteRate = SampleRate * Channels * Bits/8
  view.setUint16(32, 2, true); // BlockAlign = Channels * Bits/8
  view.setUint16(34, 16, true); // BitsPerSample = 16

  // data sub-chunk
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const clamped = Math.max(-1, Math.min(1, resampled[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + step, bytes.length)));
  }
  return btoa(binary);
}

export function encodePcmChunksToWavBlob(
  chunks: Float32Array[],
  inputSampleRate: number,
  targetSampleRate = TARGET_SPEECH_SAMPLE_RATE
): Blob {
  const buf = encodePcmChunksToWavBuffer(chunks, inputSampleRate, targetSampleRate);
  return new Blob([buf], { type: 'audio/wav' });
}

/**
 * Decodes an uploaded or recorded audio Blob into a clean 16kHz mono WAV Blob
 * whenever possible (clips <= 150s), eliminating malformed container errors.
 */
export async function transcodeBlobToCleanWav(
  blob: Blob,
  maxDurationSec = 150
): Promise<{ blob: Blob; mimeType: string; durationSec?: number }> {
  const fallbackMime = (blob.type || 'audio/webm').split(';')[0].trim().toLowerCase() || 'audio/webm';
  if (typeof window === 'undefined' || blob.size < 64) {
    return { blob, mimeType: fallbackMime };
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return { blob, mimeType: fallbackMime };
  }

  let ctx: AudioContext | null = null;
  try {
    const rawAb = await blob.arrayBuffer();
    ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(rawAb.slice(0));
    if (!decoded || decoded.length === 0 || decoded.duration < 0.08) {
      return { blob, mimeType: fallbackMime, durationSec: decoded?.duration || 0 };
    }
    if (decoded.duration > maxDurationSec) {
      return { blob, mimeType: fallbackMime, durationSec: decoded.duration };
    }

    // Mix down to mono Float32
    const len = decoded.length;
    const numChannels = decoded.numberOfChannels || 1;
    const mono = new Float32Array(len);
    if (numChannels === 1) {
      mono.set(decoded.getChannelData(0));
    } else {
      for (let ch = 0; ch < numChannels; ch += 1) {
        const chData = decoded.getChannelData(ch);
        for (let i = 0; i < len; i += 1) {
          mono[i] += chData[i] / numChannels;
        }
      }
    }

    const wavBlob = encodePcmChunksToWavBlob([mono], decoded.sampleRate, TARGET_SPEECH_SAMPLE_RATE);
    return { blob: wavBlob, mimeType: 'audio/wav', durationSec: decoded.duration };
  } catch {
    return { blob, mimeType: fallbackMime };
  } finally {
    if (ctx) {
      try {
        await ctx.close();
      } catch {
        // ignore
      }
    }
  }
}
