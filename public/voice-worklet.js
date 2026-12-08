// AudioWorklet processor: captures mic Float32 audio, downmixes stereo to
// mono, downsamples to 16kHz, converts to Int16 PCM, and posts ~32ms buffers
// to the main thread.

class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 16000;
    // 32ms chunks at 16kHz = 512 samples — within Google's recommended 20–40ms.
    this.chunkMs = 32;
    this.buffer = [];
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) return true;

    const frames = input[0].length;
    const numCh = input.length;
    const mixed = new Float32Array(frames);
    for (let c = 0; c < numCh; c++) {
      const ch = input[c];
      for (let i = 0; i < frames; i++) mixed[i] += ch[i];
    }
    if (numCh > 1) for (let i = 0; i < frames; i++) mixed[i] /= numCh;

    for (let i = 0; i < frames; i++) this.buffer.push(mixed[i]);

    const sourceRate = sampleRate;
    const ratio = sourceRate / this.targetRate;
    const sourceChunkSize = Math.floor((sourceRate * this.chunkMs) / 1000);

    while (this.buffer.length >= sourceChunkSize) {
      const slice = this.buffer.splice(0, sourceChunkSize);
      const outLen = Math.floor(slice.length / ratio);
      const out = new Int16Array(outLen);
      for (let i = 0; i < outLen; i++) {
        const srcIdx = i * ratio;
        const lo = Math.floor(srcIdx);
        const hi = Math.min(lo + 1, slice.length - 1);
        const frac = srcIdx - lo;
        const sample = slice[lo] * (1 - frac) + slice[hi] * frac;
        const clipped = Math.max(-1, Math.min(1, sample));
        out[i] = clipped < 0 ? clipped * 0x8000 : clipped * 0x7fff;
      }
      this.port.postMessage(out.buffer, [out.buffer]);
    }
    return true;
  }
}

registerProcessor("capture-processor", CaptureProcessor);
