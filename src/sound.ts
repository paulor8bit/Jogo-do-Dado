// --- Sound engine: synthesized SFX (Web Audio) + background music ---
//
// Signal chain:  voices -> sfxBus -> (dry + reverb send) -> compressor -> destination
// The music is an <audio> element whose volume is faded/ducked from code.

export type SfxType =
    | 'click' | 'hover' | 'open' | 'close' | 'swoosh' | 'card' | 'deal'
    | 'roll' | 'land' | 'tick' | 'coin' | 'buy' | 'denied'
    | 'win' | 'perfect' | 'lose' | 'activate' | 'heartbeat'
    | 'fanfare' | 'victory' | 'gameover' | 'revive' | 'whoosh';

export type PlayOpts = { pitch?: number; volume?: number };

const MUSIC_PREF_KEY = 'diceGameMusicOn';
const SFX_PREF_KEY = 'diceGameSfxOn';
const MUSIC_VOLUME = 0.3;

const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;

// Musical helpers (C major pentatonic feels cute and never clashes)
const NOTE = (semitonesFromA4: number) => 440 * Math.pow(2, semitonesFromA4 / 12);
const C5 = NOTE(3), D5 = NOTE(5), E5 = NOTE(7), G5 = NOTE(10), A5 = NOTE(12), C6 = NOTE(15), E6 = NOTE(19), G6 = NOTE(22);
const PENTA = [C5, D5, E5, G5, A5, C6, NOTE(17), E6, G6, NOTE(24), NOTE(27)];

class SoundEngine {
    context: AudioContext | null = AudioCtx ? new AudioCtx() : null;
    music = new Audio('assets/gamemusic.mp3');
    musicEnabled = localStorage.getItem(MUSIC_PREF_KEY) !== '0';
    sfxEnabled = localStorage.getItem(SFX_PREF_KEY) !== '0';
    isMusicPlaying = false;

    private bus?: GainNode;
    private reverbSend?: GainNode;
    private noiseBuffer?: AudioBuffer;
    private musicFade?: number;
    private duckTimer?: number;
    private lastPlayed: Record<string, number> = {};

    constructor() {
        const ctx = this.context;
        if (!ctx) return;
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.ratio.value = 4;
        compressor.connect(ctx.destination);

        this.bus = ctx.createGain();
        this.bus.gain.value = 0.9;
        this.bus.connect(compressor);

        // Synthetic room reverb (decaying stereo noise impulse)
        const convolver = ctx.createConvolver();
        const len = Math.floor(ctx.sampleRate * 1.4);
        const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
            const d = impulse.getChannelData(ch);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
        }
        convolver.buffer = impulse;
        this.reverbSend = ctx.createGain();
        this.reverbSend.gain.value = 0.22;
        this.reverbSend.connect(convolver).connect(compressor);

        // Shared white-noise buffer
        const nlen = ctx.sampleRate;
        this.noiseBuffer = ctx.createBuffer(1, nlen, ctx.sampleRate);
        const nd = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;

        this.music.loop = true;
        this.music.volume = 0;
    }

    private out(node: AudioNode, reverb = true) {
        node.connect(this.bus!);
        if (reverb) node.connect(this.reverbSend!);
    }

    /** One enveloped oscillator voice. */
    private tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.15,
        opts: { slideTo?: number; attack?: number; vibrato?: number; reverb?: boolean; detune?: number } = {}) {
        const ctx = this.context!;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        if (opts.detune) osc.detune.value = opts.detune;
        if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, start + dur);
        if (opts.vibrato) {
            const lfo = ctx.createOscillator();
            const lfoGain = ctx.createGain();
            lfo.frequency.value = 6;
            lfoGain.gain.value = opts.vibrato;
            lfo.connect(lfoGain).connect(osc.frequency);
            lfo.start(start);
            lfo.stop(start + dur + 0.05);
        }
        const a = opts.attack ?? 0.008;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(vol, start + a);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        this.out(gain, opts.reverb !== false);
        osc.start(start);
        osc.stop(start + dur + 0.05);
    }

    /** Bell-like tone: sine + soft inharmonic partial. */
    private bell(freq: number, start: number, dur = 0.5, vol = 0.12) {
        this.tone(freq, start, dur, 'sine', vol);
        this.tone(freq * 2.76, start, dur * 0.4, 'sine', vol * 0.25);
        this.tone(freq * 5.4, start, dur * 0.2, 'sine', vol * 0.1);
    }

    /** Filtered noise burst. */
    private noise(start: number, dur: number, vol = 0.12, freq = 2500, q = 1, type: BiquadFilterType = 'bandpass', sweepTo?: number) {
        const ctx = this.context!;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer!;
        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.frequency.setValueAtTime(freq, start);
        if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, start + dur);
        filter.Q.value = q;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(vol, start + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        src.connect(filter).connect(gain);
        this.out(gain, false);
        src.start(start, Math.random() * 0.5);
        src.stop(start + dur + 0.02);
    }

    play(type: SfxType, opts: PlayOpts = {}) {
        if (!this.sfxEnabled || !this.context || !this.bus) return;
        try {
            const ctx = this.context;
            if (ctx.state === 'suspended') ctx.resume();
            // throttle very frequent sounds
            const now = performance.now();
            const minGap = type === 'tick' ? 35 : type === 'hover' ? 60 : 0;
            if (minGap && now - (this.lastPlayed[type] ?? 0) < minGap) return;
            this.lastPlayed[type] = now;

            const t = ctx.currentTime + 0.005;
            const p = opts.pitch ?? 1;
            const v = opts.volume ?? 1;
            switch (type) {
                case 'hover': this.tone(1800 * p, t, 0.04, 'sine', 0.025 * v, { reverb: false }); break;
                case 'click':
                    this.tone(900 * p, t, 0.07, 'triangle', 0.14 * v, { slideTo: 1500 * p, reverb: false });
                    this.noise(t, 0.02, 0.08 * v, 5000);
                    break;
                case 'open':
                    this.noise(t, 0.18, 0.08 * v, 600, 0.8, 'bandpass', 3000);
                    this.bell(E6 * p, t + 0.05, 0.35, 0.06 * v);
                    break;
                case 'close': this.noise(t, 0.14, 0.07 * v, 3000, 0.8, 'bandpass', 500); break;
                case 'swoosh':
                case 'whoosh':
                    this.noise(t, type === 'whoosh' ? 0.45 : 0.22, 0.16 * v, 300, 1.2, 'bandpass', type === 'whoosh' ? 4000 : 2500);
                    break;
                case 'card':
                    this.noise(t, 0.09, 0.18 * v, 4000, 0.7, 'highpass');
                    this.tone(520 * p, t, 0.06, 'triangle', 0.05 * v, { slideTo: 780 * p, reverb: false });
                    break;
                case 'deal': this.noise(t, 0.07, 0.14 * v, 3500 * p, 1, 'bandpass', 6000 * p); break;
                case 'roll':
                    // dice rattling in the hand
                    for (let i = 0; i < 9; i++) {
                        const tt = t + i * 0.055 + Math.random() * 0.025;
                        this.noise(tt, 0.035, 0.22 * v, 1500 + Math.random() * 2500, 4);
                        this.tone(700 + Math.random() * 900, tt, 0.03, 'square', 0.015 * v, { reverb: false });
                    }
                    break;
                case 'land':
                    // wooden "toc" + body thump, pitch varies per die
                    this.tone(220 * p, t, 0.12, 'sine', 0.25 * v, { slideTo: 110 * p, reverb: false });
                    this.tone(1250 * p, t, 0.04, 'triangle', 0.1 * v);
                    this.noise(t, 0.05, 0.25 * v, 1800 * p, 2);
                    break;
                case 'tick': this.tone(1200 * p, t, 0.035, 'square', 0.03 * v, { reverb: false }); break;
                case 'coin':
                    this.tone(1568 * p, t, 0.08, 'square', 0.045 * v);
                    this.tone(2093 * p, t + 0.06, 0.22, 'square', 0.045 * v);
                    break;
                case 'buy':
                    this.noise(t, 0.12, 0.12 * v, 7000, 1, 'highpass');
                    [C6, E6, G6].forEach((f, i) => this.bell(f, t + i * 0.06, 0.5, 0.1 * v));
                    this.tone(NOTE(-9), t, 0.3, 'triangle', 0.1 * v); // low "ka"
                    break;
                case 'denied':
                    this.tone(220, t, 0.12, 'square', 0.06 * v, { reverb: false });
                    this.tone(196, t + 0.13, 0.18, 'square', 0.06 * v, { reverb: false });
                    break;
                case 'win':
                    [C5, E5, G5, C6].forEach((f, i) => this.tone(f * p, t + i * 0.06, 0.25, 'triangle', 0.12 * v));
                    this.bell(E6 * p, t + 0.24, 0.6, 0.07 * v);
                    break;
                case 'perfect':
                    // glittering arpeggio up the pentatonic scale
                    PENTA.forEach((f, i) => this.bell(f, t + i * 0.045, 0.6, 0.07 * v));
                    this.tone(C5, t, 0.8, 'sawtooth', 0.03 * v, { attack: 0.05 });
                    this.tone(G5, t, 0.8, 'sawtooth', 0.025 * v, { attack: 0.05, detune: 7 });
                    break;
                case 'lose':
                    this.tone(NOTE(-2), t, 0.2, 'sawtooth', 0.07 * v, { slideTo: NOTE(-5) });
                    this.tone(NOTE(-7), t + 0.18, 0.35, 'sawtooth', 0.07 * v, { slideTo: NOTE(-12), vibrato: 8 });
                    break;
                case 'activate':
                    this.noise(t, 0.3, 0.06 * v, 2000, 1, 'bandpass', 9000);
                    this.tone(800 * p, t, 0.25, 'sine', 0.1 * v, { slideTo: 2400 * p });
                    this.bell(C6 * p, t + 0.12, 0.5, 0.08 * v);
                    this.bell(G6 * p, t + 0.2, 0.5, 0.06 * v);
                    break;
                case 'heartbeat':
                    this.tone(70, t, 0.14, 'sine', 0.35 * v, { slideTo: 45, reverb: false });
                    this.tone(70, t + 0.2, 0.18, 'sine', 0.28 * v, { slideTo: 45, reverb: false });
                    break;
                case 'revive':
                    this.noise(t, 0.8, 0.07 * v, 800, 1, 'bandpass', 8000);
                    [C5, E5, G5, C6, E6, G6].forEach((f, i) => this.bell(f, t + i * 0.08, 0.9, 0.08 * v));
                    break;
                case 'fanfare':
                    this.duckMusic(1800);
                    [[C5, 0], [E5, 0.1], [G5, 0.2], [C6, 0.3], [G5, 0.45], [C6, 0.55]].forEach(([f, d]) => {
                        this.tone(f, t + d, 0.35, 'triangle', 0.13 * v);
                        this.tone(f / 2, t + d, 0.35, 'square', 0.03 * v);
                    });
                    [C6, E6, G6].forEach(f => this.tone(f, t + 0.7, 0.9, 'triangle', 0.07 * v, { vibrato: 6 }));
                    this.noise(t + 0.7, 0.6, 0.05 * v, 8000, 1, 'highpass'); // cymbal
                    break;
                case 'victory':
                    this.duckMusic(3500);
                    [C5, E5, G5, C6, E6, G6, NOTE(27)].forEach((f, i) => this.bell(f, t + i * 0.09, 1.2, 0.09 * v));
                    [[C5, E5, G5], [NOTE(5), A5, C6], [G5, NOTE(14), D5 * 2], [C6, E6, G6]].forEach((chord, i) =>
                        chord.forEach(f => this.tone(f, t + 0.7 + i * 0.4, 0.55, 'triangle', 0.06 * v, { vibrato: 5 })));
                    this.noise(t + 1.9, 1.2, 0.06 * v, 9000, 1, 'highpass');
                    break;
                case 'gameover':
                    this.duckMusic(2600);
                    // "sad trombone"
                    [NOTE(-2), NOTE(-3), NOTE(-4)].forEach((f, i) => this.tone(f, t + i * 0.35, 0.33, 'sawtooth', 0.07 * v, { vibrato: 3 }));
                    this.tone(NOTE(-5), t + 1.05, 1.1, 'sawtooth', 0.07 * v, { vibrato: 10, slideTo: NOTE(-6) });
                    break;
            }
        } catch (e) {
            console.error('Could not play sound', e);
        }
    }

    /** Plays a note of the pentatonic scale (used for rising combos). */
    playScaleNote(step: number, vol = 0.07) {
        if (!this.sfxEnabled || !this.context) return;
        const f = PENTA[Math.min(step, PENTA.length - 1)];
        this.bell(f, this.context.currentTime + 0.005, 0.35, vol);
    }

    // ---------------------------------------------------------- music

    private fadeMusicTo(target: number, ms: number, onDone?: () => void) {
        if (this.musicFade) cancelAnimationFrame(this.musicFade);
        const from = this.music.volume;
        const t0 = performance.now();
        const step = () => {
            const k = Math.min(1, (performance.now() - t0) / ms);
            this.music.volume = Math.max(0, Math.min(1, from + (target - from) * k));
            if (k < 1) this.musicFade = requestAnimationFrame(step);
            else onDone?.();
        };
        this.musicFade = requestAnimationFrame(step);
    }

    /** Temporarily lowers the music under a jingle. */
    duckMusic(ms: number) {
        if (!this.isMusicPlaying) return;
        this.fadeMusicTo(MUSIC_VOLUME * 0.25, 150);
        clearTimeout(this.duckTimer);
        this.duckTimer = window.setTimeout(() => this.isMusicPlaying && this.fadeMusicTo(MUSIC_VOLUME, 900), ms);
    }

    playMusic() {
        if (this.isMusicPlaying) return;
        this.isMusicPlaying = true;
        this.music.play()
            .then(() => this.fadeMusicTo(MUSIC_VOLUME, 1500))
            .catch(e => { this.isMusicPlaying = false; console.error('Error playing music:', e); });
    }

    pauseMusic() {
        this.isMusicPlaying = false;
        this.fadeMusicTo(0, 400, () => { if (!this.isMusicPlaying) this.music.pause(); });
    }

    /** Toggles music and remembers the choice. Returns the new state. */
    toggleMusic(): boolean {
        this.musicEnabled = !this.musicEnabled;
        localStorage.setItem(MUSIC_PREF_KEY, this.musicEnabled ? '1' : '0');
        if (this.musicEnabled) this.playMusic(); else this.pauseMusic();
        return this.musicEnabled;
    }

    /** Toggles sound effects and remembers the choice. Returns the new state. */
    toggleSfx(): boolean {
        this.sfxEnabled = !this.sfxEnabled;
        localStorage.setItem(SFX_PREF_KEY, this.sfxEnabled ? '1' : '0');
        return this.sfxEnabled;
    }
}

export const SoundManager = new SoundEngine();

// Browsers only allow audio after a user gesture.
document.body.addEventListener('pointerdown', () => {
    if (SoundManager.context?.state === 'suspended') SoundManager.context.resume();
    if (SoundManager.musicEnabled) SoundManager.playMusic();
}, { once: true });

// Pause the music when the tab is hidden.
document.addEventListener('visibilitychange', () => {
    if (document.hidden) { SoundManager.music.pause(); SoundManager.context?.suspend(); }
    else if (SoundManager.isMusicPlaying) { SoundManager.music.play().catch(() => undefined); SoundManager.context?.resume(); }
});
