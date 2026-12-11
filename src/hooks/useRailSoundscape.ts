import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { ROUTE_STOPS, type StopId } from "../data/routeStops";

export type AudioCueType =
  | "none"
  | "ankara-whistle"
  | "kayseri-crossing"
  | "sivas-viaduct"
  | "erzincan-canyon"
  | "erzurum-summit"
  | "kars-bell";

const STOP_AUDIO_CUES: Record<StopId, Exclude<AudioCueType, "none">> = {
  ankara: "ankara-whistle",
  kayseri: "kayseri-crossing",
  sivas: "sivas-viaduct",
  erzincan: "erzincan-canyon",
  erzurum: "erzurum-summit",
  kars: "kars-bell",
};

interface UseRailSoundscapeOptions {
  activeStopIndex: number;
  scrollVelocityRef: RefObject<number>;
}

interface CityAmbienceProfile {
  windFreq: number;
  windQ: number;
  windGain: number;
  lfoRate: number;
  lfoDepth: number;
  airFreq: number;
  airGain: number;
  waterFreq: number;
  waterGain: number;
  stationGain: number;
  stationBaseFreq: number;
}

const CITY_AMBIENCE_PROFILES: Record<StopId, CityAmbienceProfile> = {
  ankara: {
    windFreq: 250,
    windQ: 0.7,
    windGain: 0.16,
    lfoRate: 0.14,
    lfoDepth: 35,
    airFreq: 1850,
    airGain: 0.05,
    waterFreq: 520,
    waterGain: 0.0001,
    stationGain: 0.14,
    stationBaseFreq: 110,
  },
  kayseri: {
    windFreq: 310,
    windQ: 1.4,
    windGain: 0.28,
    lfoRate: 0.18,
    lfoDepth: 65,
    airFreq: 1950,
    airGain: 0.08,
    waterFreq: 520,
    waterGain: 0.0001,
    stationGain: 0.0001,
    stationBaseFreq: 110,
  },
  sivas: {
    windFreq: 470,
    windQ: 2.2,
    windGain: 0.32,
    lfoRate: 0.28,
    lfoDepth: 110,
    airFreq: 2600,
    airGain: 0.12,
    waterFreq: 520,
    waterGain: 0.09,
    stationGain: 0.0001,
    stationBaseFreq: 110,
  },
  erzincan: {
    windFreq: 260,
    windQ: 0.8,
    windGain: 0.14,
    lfoRate: 0.12,
    lfoDepth: 30,
    airFreq: 2100,
    airGain: 0.06,
    waterFreq: 740,
    waterGain: 0.34,
    stationGain: 0.0001,
    stationBaseFreq: 110,
  },
  erzurum: {
    windFreq: 560,
    windQ: 2.6,
    windGain: 0.44,
    lfoRate: 0.38,
    lfoDepth: 170,
    airFreq: 3100,
    airGain: 0.16,
    waterFreq: 600,
    waterGain: 0.0001,
    stationGain: 0.0001,
    stationBaseFreq: 110,
  },
  kars: {
    windFreq: 330,
    windQ: 1.1,
    windGain: 0.22,
    lfoRate: 0.16,
    lfoDepth: 50,
    airFreq: 2150,
    airGain: 0.11,
    waterFreq: 560,
    waterGain: 0.0001,
    stationGain: 0.13,
    stationBaseFreq: 130.81,
  },
};

interface SoundNodes {
  ctx: AudioContext;
  masterGain: GainNode;
  pinkBrownBuffer: AudioBuffer;
  whiteNoiseBuffer: AudioBuffer;
  // Wind / weather bus
  windFilter: BiquadFilterNode;
  windGain: GainNode;
  windLfo: OscillatorNode;
  windLfoGain: GainNode;
  // Frost / air shimmer bus
  airFilter: BiquadFilterNode;
  airGain: GainNode;
  // River / water bus
  waterFilter: BiquadFilterNode;
  waterGain: GainNode;
  // Station dusk idle drone bus
  stationOscRoot: OscillatorNode;
  stationOscFifth: OscillatorNode;
  stationGain: GainNode;
  // Scroll-driven rail motion buses
  railRumbleFilter: BiquadFilterNode;
  railRumbleGain: GainNode;
  clackBusGain: GainNode;
}

const TARGET_VOLUME = 0.28;

function createPinkBrownNoiseBuffer(
  ctx: AudioContext,
  durationSec: number
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const output = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    output[i] = (b0 + b1 + b2 + white * 0.015) * 1.4;
  }

  return buffer;
}

function createWhiteNoiseBuffer(
  ctx: AudioContext,
  durationSec: number
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const output = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    output[i] = Math.random() * 2 - 1;
  }

  return buffer;
}

export function useRailSoundscape({
  activeStopIndex,
  scrollVelocityRef,
}: UseRailSoundscapeOptions) {
  const [isEnabled, setIsEnabled] = useState(false);
  const [lastAudioCue, setLastAudioCue] = useState<AudioCueType>("none");

  const activeStop = ROUTE_STOPS[activeStopIndex] ?? ROUTE_STOPS[0];
  const activeCityAmbience = activeStop.id;

  const nodesRef = useRef<SoundNodes | null>(null);
  const activeStopRef = useRef(activeStopIndex);
  const isEnabledRef = useRef(false);
  const prevChimeStopRef = useRef(activeStopIndex);
  const motionRafRef = useRef<number>(0);
  const smoothedSpeedRef = useRef<number>(0);
  const nextClackAtRef = useRef<number>(0);

  useEffect(() => {
    activeStopRef.current = activeStopIndex;
  }, [activeStopIndex]);

  const applyCityAmbience = useCallback(
    (stopId: StopId, timeConstantSec: number) => {
      const nodes = nodesRef.current;
      if (!nodes) return;

      const profile = CITY_AMBIENCE_PROFILES[stopId];
      const now = nodes.ctx.currentTime;

      nodes.windFilter.frequency.setTargetAtTime(
        profile.windFreq,
        now,
        timeConstantSec
      );
      nodes.windFilter.Q.setTargetAtTime(profile.windQ, now, timeConstantSec);
      nodes.windGain.gain.setTargetAtTime(profile.windGain, now, timeConstantSec);
      nodes.windLfo.frequency.setTargetAtTime(
        profile.lfoRate,
        now,
        timeConstantSec
      );
      nodes.windLfoGain.gain.setTargetAtTime(
        profile.lfoDepth,
        now,
        timeConstantSec
      );

      nodes.airFilter.frequency.setTargetAtTime(
        profile.airFreq,
        now,
        timeConstantSec
      );
      nodes.airGain.gain.setTargetAtTime(profile.airGain, now, timeConstantSec);

      nodes.waterFilter.frequency.setTargetAtTime(
        profile.waterFreq,
        now,
        timeConstantSec
      );
      nodes.waterGain.gain.setTargetAtTime(
        profile.waterGain,
        now,
        timeConstantSec
      );

      nodes.stationOscRoot.frequency.setTargetAtTime(
        profile.stationBaseFreq,
        now,
        timeConstantSec
      );
      nodes.stationOscFifth.frequency.setTargetAtTime(
        profile.stationBaseFreq * 1.5,
        now,
        timeConstantSec
      );
      nodes.stationGain.gain.setTargetAtTime(
        profile.stationGain,
        now,
        timeConstantSec
      );
    },
    []
  );

  const playAnkaraDepartureWhistle = useCallback(() => {
    const nodes = nodesRef.current;
    if (!nodes || !isEnabledRef.current || nodes.ctx.state !== "running") {
      return;
    }

    const { ctx, masterGain, whiteNoiseBuffer } = nodes;
    const baseTime = ctx.currentTime + 0.02;

    // 1937 Ankara Historic Station: Two-blast warm brass locomotive departure whistle + steam puff
    const blasts = [
      { offset: 0, duration: 0.42, gain: 0.92 },
      { offset: 0.56, duration: 1.28, gain: 1.05 },
    ];
    const chord = [
      { freq: 293.66, weight: 0.095 }, // D4
      { freq: 369.99, weight: 0.08 }, // F#4
      { freq: 440.0, weight: 0.075 }, // A4
    ];

    blasts.forEach((blast) => {
      const t0 = baseTime + blast.offset;
      const tEnd = t0 + blast.duration;

      const blastFilter = ctx.createBiquadFilter();
      blastFilter.type = "lowpass";
      blastFilter.frequency.setValueAtTime(860, t0);
      blastFilter.frequency.linearRampToValueAtTime(1320, t0 + 0.14);
      blastFilter.frequency.exponentialRampToValueAtTime(760, tEnd + 0.18);
      blastFilter.Q.setValueAtTime(1.3, t0);

      const blastGain = ctx.createGain();
      blastGain.gain.setValueAtTime(0.0001, t0);
      blastGain.gain.linearRampToValueAtTime(blast.gain, t0 + 0.085);
      blastGain.gain.setValueAtTime(blast.gain * 0.94, Math.max(t0 + 0.12, tEnd - 0.14));
      blastGain.gain.exponentialRampToValueAtTime(0.0001, tEnd + 0.24);

      blastFilter.connect(blastGain);
      blastGain.connect(masterGain);

      chord.forEach((voice) => {
        const oscSaw = ctx.createOscillator();
        const oscTri = ctx.createOscillator();
        const voiceGain = ctx.createGain();

        oscSaw.type = "sawtooth";
        oscTri.type = "triangle";

        // Slight pressurized-air pitch scoop on whistle onset
        oscSaw.frequency.setValueAtTime(voice.freq * 0.976, t0);
        oscSaw.frequency.exponentialRampToValueAtTime(voice.freq, t0 + 0.09);
        oscTri.frequency.setValueAtTime(voice.freq * 0.978, t0);
        oscTri.frequency.exponentialRampToValueAtTime(voice.freq * 1.002, t0 + 0.09);

        voiceGain.gain.setValueAtTime(voice.weight, t0);

        const sawAtten = ctx.createGain();
        sawAtten.gain.setValueAtTime(0.42, t0);

        oscSaw.connect(sawAtten);
        sawAtten.connect(voiceGain);
        oscTri.connect(voiceGain);
        voiceGain.connect(blastFilter);

        oscSaw.start(t0);
        oscTri.start(t0);
        oscSaw.stop(tEnd + 0.28);
        oscTri.stop(tEnd + 0.28);
      });

      // Breathy steam hiss layered under the whistle
      const steam = ctx.createBufferSource();
      steam.buffer = whiteNoiseBuffer;
      steam.loop = true;

      const steamFilter = ctx.createBiquadFilter();
      steamFilter.type = "bandpass";
      steamFilter.frequency.setValueAtTime(1550, t0);
      steamFilter.Q.setValueAtTime(0.95, t0);

      const steamGain = ctx.createGain();
      steamGain.gain.setValueAtTime(0.0001, t0);
      steamGain.gain.linearRampToValueAtTime(0.065 * blast.gain, t0 + 0.07);
      steamGain.gain.exponentialRampToValueAtTime(0.0001, tEnd + 0.2);

      steam.connect(steamFilter);
      steamFilter.connect(steamGain);
      steamGain.connect(masterGain);

      steam.start(t0);
      steam.stop(tEnd + 0.25);
    });
  }, []);

  const playKayseriMidnightCrossing = useCallback(() => {
    const nodes = nodesRef.current;
    if (!nodes || !isEnabledRef.current || nodes.ctx.state !== "running") {
      return;
    }

    const { ctx, masterGain, pinkBrownBuffer, whiteNoiseBuffer } = nodes;
    const baseTime = ctx.currentTime + 0.02;

    // Midnight crossing beneath Mount Erciyes: 4 Doppler-fading railway crossing bells + cold steppe wind swell
    const strikes = [
      { offset: 0.0, scale: 1.0, detune: 1.008 },
      { offset: 0.36, scale: 0.86, detune: 1.0 },
      { offset: 0.72, scale: 0.64, detune: 0.992 },
      { offset: 1.08, scale: 0.42, detune: 0.985 },
    ];
    const partials = [
      { freq: 1174.66, gain: 0.13, decay: 0.95 }, // D6 prime
      { freq: 2349.32, gain: 0.085, decay: 0.65 }, // octave
      { freq: 2819.0, gain: 0.06, decay: 0.48 }, // bright metallic ring
      { freq: 3524.0, gain: 0.038, decay: 0.32 }, // frost shimmer
    ];

    strikes.forEach((s) => {
      const t0 = baseTime + s.offset;
      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(p.freq * s.detune, t0);

        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(p.gain * s.scale, t0 + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + p.decay);

        osc.connect(gain);
        gain.connect(masterGain);

        osc.start(t0);
        osc.stop(t0 + p.decay + 0.05);
      });

      // Crisp steel striker ping
      const ping = ctx.createBufferSource();
      ping.buffer = whiteNoiseBuffer;
      const pingFilter = ctx.createBiquadFilter();
      pingFilter.type = "bandpass";
      pingFilter.frequency.setValueAtTime(4100, t0);
      pingFilter.Q.setValueAtTime(2.6, t0);

      const pingGain = ctx.createGain();
      pingGain.gain.setValueAtTime(0.0001, t0);
      pingGain.gain.linearRampToValueAtTime(0.07 * s.scale, t0 + 0.002);
      pingGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.016);

      ping.connect(pingFilter);
      pingFilter.connect(pingGain);
      pingGain.connect(masterGain);
      ping.start(t0);
      ping.stop(t0 + 0.025);
    });

    // Moonlit steppe wind swell sweeping behind the crossing bells
    const gust = ctx.createBufferSource();
    gust.buffer = pinkBrownBuffer;
    gust.loop = true;

    const gustFilter = ctx.createBiquadFilter();
    gustFilter.type = "bandpass";
    gustFilter.frequency.setValueAtTime(290, baseTime);
    gustFilter.frequency.exponentialRampToValueAtTime(560, baseTime + 0.72);
    gustFilter.frequency.exponentialRampToValueAtTime(260, baseTime + 1.9);
    gustFilter.Q.setValueAtTime(2.1, baseTime);

    const gustGain = ctx.createGain();
    gustGain.gain.setValueAtTime(0.0001, baseTime);
    gustGain.gain.linearRampToValueAtTime(0.24, baseTime + 0.62);
    gustGain.gain.exponentialRampToValueAtTime(0.0001, baseTime + 2.0);

    gust.connect(gustFilter);
    gustFilter.connect(gustGain);
    gustGain.connect(masterGain);

    gust.start(baseTime);
    gust.stop(baseTime + 2.05);
  }, []);

  const playSivasBridgeEcho = useCallback(() => {
    const nodes = nodesRef.current;
    if (!nodes || !isEnabledRef.current || nodes.ctx.state !== "running") {
      return;
    }

    const { ctx, masterGain, pinkBrownBuffer } = nodes;
    const baseTime = ctx.currentTime + 0.02;

    // Predawn Kızılırmak Stone Bridge: Hollow stone-arch viaduct resonance + 3-note Anatolian dawn motif
    const viaduct = ctx.createBufferSource();
    viaduct.buffer = pinkBrownBuffer;
    viaduct.loop = true;

    const viaductFilter = ctx.createBiquadFilter();
    viaductFilter.type = "bandpass";
    viaductFilter.frequency.setValueAtTime(140, baseTime);
    viaductFilter.frequency.linearRampToValueAtTime(205, baseTime + 0.65);
    viaductFilter.frequency.exponentialRampToValueAtTime(125, baseTime + 1.75);
    viaductFilter.Q.setValueAtTime(3.0, baseTime);

    const viaductGain = ctx.createGain();
    viaductGain.gain.setValueAtTime(0.0001, baseTime);
    viaductGain.gain.linearRampToValueAtTime(0.28, baseTime + 0.35);
    viaductGain.gain.exponentialRampToValueAtTime(0.0001, baseTime + 1.85);

    viaduct.connect(viaductFilter);
    viaductFilter.connect(viaductGain);
    viaductGain.connect(masterGain);
    viaduct.start(baseTime);
    viaduct.stop(baseTime + 1.9);

    // Three muffled stone-arch bridge thuds
    [0.06, 0.42, 0.78].forEach((offset, idx) => {
      const t0 = baseTime + offset;
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = "triangle";
      thud.frequency.setValueAtTime(92 - idx * 4, t0);
      thud.frequency.exponentialRampToValueAtTime(48, t0 + 0.18);

      thudGain.gain.setValueAtTime(0.0001, t0);
      thudGain.gain.linearRampToValueAtTime(0.16, t0 + 0.02);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);

      thud.connect(thudGain);
      thudGain.connect(masterGain);
      thud.start(t0);
      thud.stop(t0 + 0.25);
    });

    // Haunting predawn Anatolian 3-note chime echoing across the frozen river mist (E4 -> A4 -> B4)
    const motif = [
      { offset: 0.16, freq: 329.63, gain: 0.11, decay: 1.4 },
      { offset: 0.56, freq: 440.0, gain: 0.125, decay: 1.55 },
      { offset: 1.0, freq: 493.88, gain: 0.14, decay: 1.85 },
    ];

    motif.forEach((note) => {
      const t0 = baseTime + note.offset;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1450, t0);

      const noteGain = ctx.createGain();
      noteGain.gain.setValueAtTime(0.0001, t0);
      noteGain.gain.linearRampToValueAtTime(note.gain, t0 + 0.06);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, t0 + note.decay);

      filter.connect(noteGain);
      noteGain.connect(masterGain);

      [1, 1.5, 2].forEach((mult, hIdx) => {
        const osc = ctx.createOscillator();
        const hGain = ctx.createGain();
        osc.type = hIdx === 1 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(note.freq * mult, t0);
        hGain.gain.setValueAtTime(hIdx === 0 ? 1.0 : hIdx === 1 ? 0.26 : 0.18, t0);

        osc.connect(hGain);
        hGain.connect(filter);
        osc.start(t0);
        osc.stop(t0 + note.decay + 0.08);
      });
    });
  }, []);

  const playErzincanCanyonEcho = useCallback(() => {
    const nodes = nodesRef.current;
    if (!nodes || !isEnabledRef.current || nodes.ctx.state !== "running") {
      return;
    }

    const { ctx, masterGain, pinkBrownBuffer } = nodes;
    const baseTime = ctx.currentTime + 0.02;

    // Karasu Canyon: Mountain-pass horn blast bouncing off gorge cliffs (2 slap-back echoes) + icy river cascade
    const echoes = [
      { offset: 0.0, gain: 1.0, cutoff: 1180, dur: 0.54, detune: 1.0 },
      { offset: 0.52, gain: 0.46, cutoff: 760, dur: 0.5, detune: 0.996 },
      { offset: 1.06, gain: 0.23, cutoff: 480, dur: 0.46, detune: 0.992 },
    ];

    echoes.forEach((e) => {
      const t0 = baseTime + e.offset;
      const tEnd = t0 + e.dur;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(e.cutoff, t0);
      filter.Q.setValueAtTime(1.1, t0);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.11 * e.gain, t0 + 0.07);
      env.gain.setValueAtTime(0.095 * e.gain, Math.max(t0 + 0.1, tEnd - 0.12));
      env.gain.exponentialRampToValueAtTime(0.0001, tEnd + 0.22);

      filter.connect(env);
      env.connect(masterGain);

      // Open-fifth mountain pass horn interval (F4 + C5)
      [349.23, 523.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const vGain = ctx.createGain();
        osc.type = idx === 0 ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(freq * e.detune * 0.985, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * e.detune, t0 + 0.06);
        vGain.gain.setValueAtTime(idx === 0 ? 0.55 : 0.7, t0);

        osc.connect(vGain);
        vGain.connect(filter);
        osc.start(t0);
        osc.stop(tEnd + 0.26);
      });
    });

    // Rushing jade Karasu River rapids swell + crisp ice-shimmer pings
    const rapids = ctx.createBufferSource();
    rapids.buffer = pinkBrownBuffer;
    rapids.loop = true;

    const rapidsFilter = ctx.createBiquadFilter();
    rapidsFilter.type = "bandpass";
    rapidsFilter.frequency.setValueAtTime(640, baseTime);
    rapidsFilter.frequency.exponentialRampToValueAtTime(1180, baseTime + 0.7);
    rapidsFilter.frequency.exponentialRampToValueAtTime(620, baseTime + 1.9);
    rapidsFilter.Q.setValueAtTime(1.2, baseTime);

    const rapidsGain = ctx.createGain();
    rapidsGain.gain.setValueAtTime(0.0001, baseTime);
    rapidsGain.gain.linearRampToValueAtTime(0.24, baseTime + 0.52);
    rapidsGain.gain.exponentialRampToValueAtTime(0.0001, baseTime + 2.0);

    rapids.connect(rapidsFilter);
    rapidsFilter.connect(rapidsGain);
    rapidsGain.connect(masterGain);
    rapids.start(baseTime);
    rapids.stop(baseTime + 2.05);

    [
      { offset: 0.34, freq: 1567.98 },
      { offset: 0.76, freq: 2093.0 },
      { offset: 1.2, freq: 2637.02 },
    ].forEach((drop) => {
      const t0 = baseTime + drop.offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(drop.freq, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.045, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.46);
    });
  }, []);

  const playErzurumSummitStop = useCallback(() => {
    const nodes = nodesRef.current;
    if (!nodes || !isEnabledRef.current || nodes.ctx.state !== "running") {
      return;
    }

    const { ctx, masterGain, whiteNoiseBuffer, pinkBrownBuffer } = nodes;
    const baseTime = ctx.currentTime + 0.02;

    // 1,890m Palandöken Summit Stop: Pneumatic air-brake release hiss + ascending frosted crystal chimes + alpine wind
    const brake = ctx.createBufferSource();
    brake.buffer = whiteNoiseBuffer;
    brake.loop = true;

    const brakeFilter = ctx.createBiquadFilter();
    brakeFilter.type = "bandpass";
    brakeFilter.frequency.setValueAtTime(2650, baseTime);
    brakeFilter.frequency.exponentialRampToValueAtTime(920, baseTime + 0.72);
    brakeFilter.Q.setValueAtTime(1.5, baseTime);

    const brakeGain = ctx.createGain();
    brakeGain.gain.setValueAtTime(0.0001, baseTime);
    brakeGain.gain.linearRampToValueAtTime(0.18, baseTime + 0.022);
    brakeGain.gain.exponentialRampToValueAtTime(0.0001, baseTime + 0.76);

    brake.connect(brakeFilter);
    brakeFilter.connect(brakeGain);
    brakeGain.connect(masterGain);
    brake.start(baseTime);
    brake.stop(baseTime + 0.8);

    // Sparkling frosted alpine chimes (D5 -> F#5 -> A5 -> D6) with crystalline overtone
    const chimes = [
      { offset: 0.32, freq: 587.33, gain: 0.11 },
      { offset: 0.54, freq: 739.99, gain: 0.115 },
      { offset: 0.76, freq: 880.0, gain: 0.125 },
      { offset: 1.0, freq: 1174.66, gain: 0.145 },
    ];

    chimes.forEach((c) => {
      const t0 = baseTime + c.offset;
      [
        { mult: 1.0, weight: 1.0, decay: 1.35 },
        { mult: 2.756, weight: 0.28, decay: 0.55 },
      ].forEach((partial) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(c.freq * partial.mult, t0);

        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(c.gain * partial.weight, t0 + 0.007);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + partial.decay);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(t0);
        osc.stop(t0 + partial.decay + 0.06);
      });
    });

    // Crisp high-altitude Palandöken ridge gust
    const alpineWind = ctx.createBufferSource();
    alpineWind.buffer = pinkBrownBuffer;
    alpineWind.loop = true;

    const alpineFilter = ctx.createBiquadFilter();
    alpineFilter.type = "bandpass";
    alpineFilter.frequency.setValueAtTime(760, baseTime + 0.15);
    alpineFilter.frequency.exponentialRampToValueAtTime(1120, baseTime + 0.9);
    alpineFilter.frequency.exponentialRampToValueAtTime(640, baseTime + 1.85);
    alpineFilter.Q.setValueAtTime(2.6, baseTime + 0.15);

    const alpineGain = ctx.createGain();
    alpineGain.gain.setValueAtTime(0.0001, baseTime + 0.15);
    alpineGain.gain.linearRampToValueAtTime(0.15, baseTime + 0.75);
    alpineGain.gain.exponentialRampToValueAtTime(0.0001, baseTime + 1.9);

    alpineWind.connect(alpineFilter);
    alpineFilter.connect(alpineGain);
    alpineGain.connect(masterGain);
    alpineWind.start(baseTime + 0.15);
    alpineWind.stop(baseTime + 1.95);
  }, []);

  const playKarsArrivalBell = useCallback(() => {
    const nodes = nodesRef.current;
    if (!nodes || !isEnabledRef.current || nodes.ctx.state !== "running") {
      return;
    }

    const { ctx, masterGain, whiteNoiseBuffer } = nodes;
    const baseTime = ctx.currentTime + 0.02;

    // Resonant bronze locomotive/station arrival bell: 3 distinct strikes
    const strikeOffsets = [0, 0.62, 1.24];
    const partials = [
      { freq: 523.25, gain: 0.14, decay: 2.2 }, // hum
      { freq: 1046.5, gain: 0.16, decay: 1.85 }, // prime
      { freq: 1255.8, gain: 0.095, decay: 1.4 }, // minor-third tierce
      { freq: 1569.75, gain: 0.075, decay: 1.05 }, // fifth
      { freq: 2197.6, gain: 0.055, decay: 0.7 }, // bright overtone
    ];

    strikeOffsets.forEach((offset, strikeIndex) => {
      const t0 = baseTime + offset;
      const strikeScale = strikeIndex === 2 ? 1.08 : 0.94;

      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(p.freq, t0);

        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(p.gain * strikeScale, t0 + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + p.decay);

        osc.connect(gain);
        gain.connect(masterGain);

        osc.start(t0);
        osc.stop(t0 + p.decay + 0.08);
      });

      // Crisp metallic clapper transient
      const clapper = ctx.createBufferSource();
      clapper.buffer = whiteNoiseBuffer;
      const clapperFilter = ctx.createBiquadFilter();
      clapperFilter.type = "bandpass";
      clapperFilter.frequency.setValueAtTime(2800, t0);
      clapperFilter.Q.setValueAtTime(2.2, t0);

      const clapperGain = ctx.createGain();
      clapperGain.gain.setValueAtTime(0.0001, t0);
      clapperGain.gain.linearRampToValueAtTime(0.09 * strikeScale, t0 + 0.003);
      clapperGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.018);

      clapper.connect(clapperFilter);
      clapperFilter.connect(clapperGain);
      clapperGain.connect(masterGain);

      clapper.start(t0);
      clapper.stop(t0 + 0.03);
    });
  }, []);

  const triggerRailJointStrike = useCallback((speedNorm: number, isForward: boolean) => {
    const nodes = nodesRef.current;
    if (!nodes || !isEnabledRef.current || nodes.ctx.state !== "running") {
      return;
    }

    const { ctx, clackBusGain, whiteNoiseBuffer } = nodes;
    const now = ctx.currentTime;
    const dirScale = isForward ? 1.0 : 0.65;
    const energy = (0.35 + speedNorm * 0.85) * dirScale;

    // Authentic double-beat rail-joint cadence ("da-dum")
    const offsets = [0, 0.135];
    offsets.forEach((offset, idx) => {
      const t0 = now + offset;
      const beatScale = idx === 0 ? 1.0 : 0.72;

      // Low wooden-sleeper thump
      const thumpOsc = ctx.createOscillator();
      const thumpFilter = ctx.createBiquadFilter();
      const thumpGain = ctx.createGain();

      thumpOsc.type = "triangle";
      thumpOsc.frequency.setValueAtTime(idx === 0 ? 90 : 76, t0);
      thumpOsc.frequency.exponentialRampToValueAtTime(42, t0 + 0.085);

      thumpFilter.type = "lowpass";
      thumpFilter.frequency.setValueAtTime(240, t0);

      thumpGain.gain.setValueAtTime(0.0001, t0);
      thumpGain.gain.linearRampToValueAtTime(0.24 * energy * beatScale, t0 + 0.009);
      thumpGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.092);

      thumpOsc.connect(thumpFilter);
      thumpFilter.connect(thumpGain);
      thumpGain.connect(clackBusGain);

      thumpOsc.start(t0);
      thumpOsc.stop(t0 + 0.105);

      // Crisp steel-rail joint click
      const clickSrc = ctx.createBufferSource();
      clickSrc.buffer = whiteNoiseBuffer;

      const clickFilter = ctx.createBiquadFilter();
      clickFilter.type = "bandpass";
      clickFilter.frequency.setValueAtTime(1150, t0);
      clickFilter.Q.setValueAtTime(1.8, t0);

      const clickGain = ctx.createGain();
      clickGain.gain.setValueAtTime(0.0001, t0);
      clickGain.gain.linearRampToValueAtTime(0.11 * energy * beatScale, t0 + 0.003);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.024);

      clickSrc.connect(clickFilter);
      clickFilter.connect(clickGain);
      clickGain.connect(clackBusGain);

      clickSrc.start(t0);
      clickSrc.stop(t0 + 0.032);
    });
  }, []);

  const stopMotionLoop = useCallback(() => {
    if (motionRafRef.current) {
      cancelAnimationFrame(motionRafRef.current);
      motionRafRef.current = 0;
    }
    smoothedSpeedRef.current = 0;
    nextClackAtRef.current = 0;
  }, []);

  const startMotionLoop = useCallback(() => {
    if (motionRafRef.current) {
      return;
    }

    let lastFrameMs = performance.now();

    const step = (nowMs: number) => {
      const nodes = nodesRef.current;
      if (!isEnabledRef.current || !nodes || document.hidden) {
        motionRafRef.current = 0;
        return;
      }

      const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      const rawVel = scrollVelocityRef.current ?? 0;
      const targetSpeed = Math.min(36, Math.abs(rawVel));

      // Fast attack on scroll start, ~0.55s natural coast-down on stop
      const rate = targetSpeed > smoothedSpeedRef.current ? 14 : 4.2;
      smoothedSpeedRef.current +=
        (targetSpeed - smoothedSpeedRef.current) * Math.min(1, dt * rate);

      const smoothedSpeed = smoothedSpeedRef.current;
      const speedNorm = Math.max(0, Math.min(1, smoothedSpeed / 24));
      const isForward = rawVel >= 0;

      if (nodes.ctx.state === "running") {
        const audioNow = nodes.ctx.currentTime;
        const rumbleTarget =
          smoothedSpeed > 0.04
            ? (0.04 + speedNorm * 0.34) * (isForward ? 1 : 0.72)
            : 0.0001;
        nodes.railRumbleGain.gain.setTargetAtTime(rumbleTarget, audioNow, 0.09);
        nodes.railRumbleFilter.frequency.setTargetAtTime(
          105 + speedNorm * 125,
          audioNow,
          0.1
        );

        if (smoothedSpeed > 0.04 && nowMs >= nextClackAtRef.current) {
          triggerRailJointStrike(speedNorm, isForward);
          const intervalMs = 880 - speedNorm * (880 - 310);
          nextClackAtRef.current = nowMs + intervalMs;
        } else if (smoothedSpeed <= 0.04) {
          nextClackAtRef.current = nowMs + 40;
        }
      }

      motionRafRef.current = requestAnimationFrame(step);
    };

    motionRafRef.current = requestAnimationFrame(step);
  }, [scrollVelocityRef, triggerRailJointStrike]);

  const ensureAudioGraph = useCallback((): SoundNodes | null => {
    if (nodesRef.current) {
      return nodesRef.current;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioCtx) {
      return null;
    }

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.connect(ctx.destination);

    const pinkBrownBuffer = createPinkBrownNoiseBuffer(ctx, 4.0);
    const whiteNoiseBuffer = createWhiteNoiseBuffer(ctx, 0.4);

    // 1. Wind / weather bus + gust LFO
    const windSource = ctx.createBufferSource();
    windSource.buffer = pinkBrownBuffer;
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.setValueAtTime(250, ctx.currentTime);
    windFilter.Q.setValueAtTime(0.7, ctx.currentTime);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.16, ctx.currentTime);

    const windLfo = ctx.createOscillator();
    windLfo.type = "sine";
    windLfo.frequency.setValueAtTime(0.14, ctx.currentTime);

    const windLfoGain = ctx.createGain();
    windLfoGain.gain.setValueAtTime(35, ctx.currentTime);

    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);

    windSource.start();
    windLfo.start();

    // 2. Frost / air shimmer bus
    const airSource = ctx.createBufferSource();
    airSource.buffer = pinkBrownBuffer;
    airSource.loop = true;

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = "bandpass";
    airFilter.frequency.setValueAtTime(1850, ctx.currentTime);
    airFilter.Q.setValueAtTime(1.1, ctx.currentTime);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.05, ctx.currentTime);

    airSource.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(masterGain);
    airSource.start();

    // 3. River / canyon water bus + gentle wave LFO
    const waterSource = ctx.createBufferSource();
    waterSource.buffer = pinkBrownBuffer;
    waterSource.loop = true;

    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = "bandpass";
    waterFilter.frequency.setValueAtTime(520, ctx.currentTime);
    waterFilter.Q.setValueAtTime(0.95, ctx.currentTime);

    const waterLfo = ctx.createOscillator();
    waterLfo.type = "sine";
    waterLfo.frequency.setValueAtTime(0.24, ctx.currentTime);

    const waterLfoGain = ctx.createGain();
    waterLfoGain.gain.setValueAtTime(85, ctx.currentTime);

    const waterGain = ctx.createGain();
    waterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

    waterLfo.connect(waterLfoGain);
    waterLfoGain.connect(waterFilter.frequency);
    waterSource.connect(waterFilter);
    waterFilter.connect(waterGain);
    waterGain.connect(masterGain);

    waterSource.start();
    waterLfo.start();

    // 4. Warm station dusk idle hum bus
    const stationOscRoot = ctx.createOscillator();
    stationOscRoot.type = "sine";
    stationOscRoot.frequency.setValueAtTime(110, ctx.currentTime);

    const stationOscFifth = ctx.createOscillator();
    stationOscFifth.type = "triangle";
    stationOscFifth.frequency.setValueAtTime(165, ctx.currentTime);

    const stationFifthAtten = ctx.createGain();
    stationFifthAtten.gain.setValueAtTime(0.32, ctx.currentTime);

    const stationFilter = ctx.createBiquadFilter();
    stationFilter.type = "lowpass";
    stationFilter.frequency.setValueAtTime(220, ctx.currentTime);

    const stationGain = ctx.createGain();
    stationGain.gain.setValueAtTime(0.14, ctx.currentTime);

    stationOscRoot.connect(stationFilter);
    stationOscFifth.connect(stationFifthAtten);
    stationFifthAtten.connect(stationFilter);
    stationFilter.connect(stationGain);
    stationGain.connect(masterGain);

    stationOscRoot.start();
    stationOscFifth.start();

    // 5. Scroll-driven rolling rail rumble bed
    const railRumbleSource = ctx.createBufferSource();
    railRumbleSource.buffer = pinkBrownBuffer;
    railRumbleSource.loop = true;

    const railRumbleFilter = ctx.createBiquadFilter();
    railRumbleFilter.type = "bandpass";
    railRumbleFilter.frequency.setValueAtTime(105, ctx.currentTime);
    railRumbleFilter.Q.setValueAtTime(0.9, ctx.currentTime);

    const railRumbleGain = ctx.createGain();
    railRumbleGain.gain.setValueAtTime(0.0001, ctx.currentTime);

    railRumbleSource.connect(railRumbleFilter);
    railRumbleFilter.connect(railRumbleGain);
    railRumbleGain.connect(masterGain);
    railRumbleSource.start();

    // 6. Clackety-clack rail joint bus
    const clackBusGain = ctx.createGain();
    clackBusGain.gain.setValueAtTime(0.9, ctx.currentTime);
    clackBusGain.connect(masterGain);

    const nodes: SoundNodes = {
      ctx,
      masterGain,
      pinkBrownBuffer,
      whiteNoiseBuffer,
      windFilter,
      windGain,
      windLfo,
      windLfoGain,
      airFilter,
      airGain,
      waterFilter,
      waterGain,
      stationOscRoot,
      stationOscFifth,
      stationGain,
      railRumbleFilter,
      railRumbleGain,
      clackBusGain,
    };

    nodesRef.current = nodes;
    return nodes;
  }, []);

  const lastCueTriggerRef = useRef<{ stopId: StopId | null; timeMs: number }>({
    stopId: null,
    timeMs: 0,
  });

  const playStopCue = useCallback(
    (stopId: StopId) => {
      if (!isEnabledRef.current || !nodesRef.current) {
        return;
      }

      const nowMs = performance.now();
      if (
        lastCueTriggerRef.current.stopId === stopId &&
        nowMs - lastCueTriggerRef.current.timeMs < 240
      ) {
        return;
      }
      lastCueTriggerRef.current = { stopId, timeMs: nowMs };

      switch (stopId) {
        case "ankara":
          playAnkaraDepartureWhistle();
          break;
        case "kayseri":
          playKayseriMidnightCrossing();
          break;
        case "sivas":
          playSivasBridgeEcho();
          break;
        case "erzincan":
          playErzincanCanyonEcho();
          break;
        case "erzurum":
          playErzurumSummitStop();
          break;
        case "kars":
          playKarsArrivalBell();
          break;
      }

      setLastAudioCue(STOP_AUDIO_CUES[stopId]);
    },
    [
      playAnkaraDepartureWhistle,
      playErzincanCanyonEcho,
      playErzurumSummitStop,
      playKarsArrivalBell,
      playKayseriMidnightCrossing,
      playSivasBridgeEcho,
    ]
  );

  // Cross-fade per-city ambience & trigger each destination's signature sound effect
  useEffect(() => {
    const nodes = nodesRef.current;
    if (!nodes || !isEnabledRef.current) {
      prevChimeStopRef.current = activeStopIndex;
      return;
    }

    const stop = ROUTE_STOPS[activeStopIndex] ?? ROUTE_STOPS[0];
    applyCityAmbience(stop.id, 0.85);

    if (prevChimeStopRef.current !== activeStopIndex) {
      prevChimeStopRef.current = activeStopIndex;
      playStopCue(stop.id);
    }
  }, [activeStopIndex, applyCityAmbience, playStopCue]);

  const toggleSound = useCallback((): boolean => {
    const nextEnabled = !isEnabledRef.current;

    if (nextEnabled) {
      const nodes = ensureAudioGraph();
      if (!nodes) {
        return false;
      }

      isEnabledRef.current = true;
      setIsEnabled(true);
      prevChimeStopRef.current = activeStopRef.current;

      const currentStop = ROUTE_STOPS[activeStopRef.current] ?? ROUTE_STOPS[0];
      applyCityAmbience(currentStop.id, 0.35);

      void nodes.ctx
        .resume()
        .then(() => {
          if (!isEnabledRef.current) return;
          const now = nodes.ctx.currentTime;
          nodes.masterGain.gain.cancelScheduledValues(now);
          nodes.masterGain.gain.setTargetAtTime(TARGET_VOLUME, now, 0.22);
          startMotionLoop();
          playStopCue(currentStop.id);
        })
        .catch(() => {
          // Graceful fallback if audio device cannot resume in headless environments
        });

      return true;
    }

    isEnabledRef.current = false;
    setIsEnabled(false);
    stopMotionLoop();

    const nodes = nodesRef.current;
    if (nodes) {
      const now = nodes.ctx.currentTime;
      nodes.railRumbleGain.gain.setTargetAtTime(0.0001, now, 0.08);
      nodes.masterGain.gain.cancelScheduledValues(now);
      nodes.masterGain.gain.setTargetAtTime(0.0001, now, 0.14);
      window.setTimeout(() => {
        if (!isEnabledRef.current && nodesRef.current?.ctx.state === "running") {
          void nodesRef.current.ctx.suspend().catch(() => {});
        }
      }, 420);
    }

    return false;
  }, [
    applyCityAmbience,
    ensureAudioGraph,
    playStopCue,
    startMotionLoop,
    stopMotionLoop,
  ]);

  // Automatically fade and suspend on tab hide / window blur, resume smoothly on return
  useEffect(() => {
    const pauseIfActive = () => {
      const nodes = nodesRef.current;
      if (!nodes || !isEnabledRef.current) return;
      stopMotionLoop();
      const now = nodes.ctx.currentTime;
      nodes.railRumbleGain.gain.setTargetAtTime(0.0001, now, 0.08);
      nodes.masterGain.gain.cancelScheduledValues(now);
      nodes.masterGain.gain.setTargetAtTime(0.0001, now, 0.12);
      window.setTimeout(() => {
        if (document.hidden && nodesRef.current?.ctx.state === "running") {
          void nodesRef.current.ctx.suspend().catch(() => {});
        }
      }, 300);
    };

    const resumeIfActive = () => {
      const nodes = nodesRef.current;
      if (!nodes || !isEnabledRef.current || document.hidden) return;
      void nodes.ctx
        .resume()
        .then(() => {
          if (!isEnabledRef.current || document.hidden) return;
          const now = nodes.ctx.currentTime;
          nodes.masterGain.gain.cancelScheduledValues(now);
          nodes.masterGain.gain.setTargetAtTime(TARGET_VOLUME, now, 0.22);
          startMotionLoop();
        })
        .catch(() => {});
    };

    const handleVisibility = () => {
      if (document.hidden) {
        pauseIfActive();
      } else {
        resumeIfActive();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", pauseIfActive);
    window.addEventListener("focus", resumeIfActive);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", pauseIfActive);
      window.removeEventListener("focus", resumeIfActive);
    };
  }, [startMotionLoop, stopMotionLoop]);

  // Full cleanup on unmount
  useEffect(() => {
    return () => {
      stopMotionLoop();
      const nodes = nodesRef.current;
      if (nodes) {
        void nodes.ctx.close().catch(() => {});
        nodesRef.current = null;
      }
    };
  }, [stopMotionLoop]);

  return {
    isSoundEnabled: isEnabled,
    toggleSound,
    playStopCue,
    activeCityAmbience,
    lastAudioCue,
  };
}
