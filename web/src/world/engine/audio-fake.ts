// A tiny AudioContext stand-in for jsdom tests: records the nodes made, their connections, starts and stops.
class FakeParam {
  constructor(public value = 0) {}
  setValueAtTime(v: number) { this.value = v; return this; }
  linearRampToValueAtTime(v: number) { this.value = v; return this; }
  exponentialRampToValueAtTime(v: number) { this.value = v; return this; }
  setTargetAtTime(v: number) { this.value = v; return this; }
  cancelScheduledValues() { return this; }
}
export class FakeNode {
  out: unknown[] = [];
  disconnected = false;
  started = false; stopped = false; stopAt = -1;
  threshold = new FakeParam(0); ratio = new FakeParam(1); attack = new FakeParam(0); release = new FakeParam(0);
  gain = new FakeParam(1); frequency = new FakeParam(440); detune = new FakeParam(0); Q = new FakeParam(1); playbackRate = new FakeParam(1); pan = new FakeParam(0);
  type = ""; buffer: unknown = null; loop = false; onended: (() => void) | null = null;
  constructor(public kind: string) {}
  connect(n: unknown) { this.out.push(n); return n; }
  disconnect() { this.out = []; this.disconnected = true; }
  start() { this.started = true; }
  stop(when = 0) { this.stopped = true; this.stopAt = when; }
}
export class FakeAudioContext {
  currentTime = 0; sampleRate = 4000; state: "suspended" | "running" | "closed" = "suspended";
  destination = new FakeNode("destination");
  nodes: FakeNode[] = [];
  buffers = 0;
  private make(kind: string) { const n = new FakeNode(kind); this.nodes.push(n); return n; }
  createGain() { return this.make("gain"); }
  createBiquadFilter() { return this.make("filter"); }
  createOscillator() { return this.make("osc"); }
  createBufferSource() { return this.make("source"); }
  createConvolver() { return this.make("convolver"); }
  createStereoPanner() { return this.make("panner"); }
  createDynamicsCompressor() { return this.make("compressor"); }
  createBuffer(channels: number, length: number) { this.buffers++; const d = Array.from({ length: channels }, () => new Float32Array(length)); return { numberOfChannels: channels, length, duration: length / this.sampleRate, getChannelData: (c: number) => d[c] }; }
  resume() { this.state = "running"; return Promise.resolve(); }
  suspend() { this.state = "suspended"; return Promise.resolve(); }
  close() { this.state = "closed"; return Promise.resolve(); }
  /** sources and oscillators that were started and not stopped */
  playing() { return this.nodes.filter((n) => (n.kind === "source" || n.kind === "osc") && n.started && !n.stopped); }
  started(kind: "source" | "osc") { return this.nodes.filter((n) => n.kind === kind && n.started).length; }
}
