// --- Sound Manager (Web Audio synth SFX + background music) ---
export type SfxType = 'click' | 'roll' | 'land' | 'buy' | 'win' | 'lose' | 'activate' | 'card' | 'fanfare' | 'hover';

const MUSIC_PREF_KEY = 'diceGameMusicOn';

const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;

export const SoundManager = {
    context: AudioCtx ? new AudioCtx() as AudioContext : null,
    music: new Audio('assets/gamemusic.mp3'),
    musicEnabled: localStorage.getItem(MUSIC_PREF_KEY) !== '0',
    isMusicPlaying: false,

    tone(freq: number, start: number, duration: number, type: OscillatorType = 'sine', volume = 0.18, slideTo?: number) {
        const ctx = this.context;
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.02);
    },

    noise(start: number, duration: number, volume = 0.12, filterFreq = 2500) {
        const ctx = this.context;
        if (!ctx) return;
        const len = Math.floor(ctx.sampleRate * duration);
        const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = filterFreq;
        const gain = ctx.createGain();
        gain.gain.value = volume;
        src.connect(filter).connect(gain).connect(ctx.destination);
        src.start(start);
    },

    play(type: SfxType) {
        try {
            const ctx = this.context;
            if (!ctx) return;
            if (ctx.state === 'suspended') ctx.resume();
            const t = ctx.currentTime;
            switch (type) {
                case 'hover': this.tone(1400, t, 0.04, 'sine', 0.04); break;
                case 'click': this.tone(880, t, 0.06, 'triangle', 0.15, 1320); break;
                case 'card': this.noise(t, 0.08, 0.15, 3500); this.tone(660, t, 0.08, 'triangle', 0.08, 990); break;
                case 'roll':
                    for (let i = 0; i < 7; i++) this.noise(t + i * 0.07 + Math.random() * 0.03, 0.05, 0.2, 1800 + Math.random() * 1500);
                    break;
                case 'land': this.noise(t, 0.09, 0.3, 900); this.tone(180, t, 0.12, 'sine', 0.15, 90); break;
                case 'buy':
                    this.tone(988, t, 0.09, 'square', 0.07);
                    this.tone(1319, t + 0.08, 0.25, 'square', 0.07);
                    break;
                case 'win':
                    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.07, 0.2, 'triangle', 0.14));
                    break;
                case 'lose':
                    this.tone(392, t, 0.18, 'sawtooth', 0.08, 330);
                    this.tone(294, t + 0.15, 0.3, 'sawtooth', 0.08, 220);
                    break;
                case 'activate':
                    this.tone(1200, t, 0.12, 'sine', 0.12, 2400);
                    this.tone(1800, t + 0.06, 0.15, 'sine', 0.08, 3000);
                    break;
                case 'fanfare':
                    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, t + i * 0.1, 0.3, 'triangle', 0.14));
                    break;
            }
        } catch (e) {
            console.error('Could not play sound', e);
        }
    },

    playMusic() {
        if (this.isMusicPlaying) return;
        this.music.loop = true;
        this.music.volume = 0.3;
        this.isMusicPlaying = true;
        this.music.play().catch(e => {
            this.isMusicPlaying = false;
            console.error('Error playing music:', e);
        });
    },

    pauseMusic() {
        this.music.pause();
        this.isMusicPlaying = false;
    },

    /** Toggles music and remembers the choice. Returns the new state. */
    toggleMusic(): boolean {
        this.musicEnabled = !this.musicEnabled;
        localStorage.setItem(MUSIC_PREF_KEY, this.musicEnabled ? '1' : '0');
        if (this.musicEnabled) this.playMusic(); else this.pauseMusic();
        return this.musicEnabled;
    },
};

// Browsers only allow audio after a user gesture.
document.body.addEventListener('pointerdown', () => {
    if (SoundManager.context?.state === 'suspended') SoundManager.context.resume();
    if (SoundManager.musicEnabled) SoundManager.playMusic();
}, { once: true });
