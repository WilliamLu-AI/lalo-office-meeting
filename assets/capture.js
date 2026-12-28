// Chromium resamples the microphone into this 16 kHz AudioContext.
// Batch exactly 100 ms of signed little-endian mono PCM per message.
class MeetingInput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.pcm = new Int16Array(1600);
    this.offset = 0;
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (channel) for (const sample of channel) {
      this.pcm[this.offset++] = Math.round(Math.min(1, Math.max(-1,sample)) * 32767);
      if (this.offset === this.pcm.length) {
        const buffer = this.pcm.buffer;
        this.port.postMessage(buffer,[buffer]);
        this.pcm = new Int16Array(1600);
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor('meeting-input',MeetingInput);
