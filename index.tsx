import Phaser from 'phaser';
// Fonts bundled with the game (works offline, e.g. in the Android app)
import '@fontsource/fredoka-one';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/800.css';
import { SoundManager } from './src/sound';
import { Coach } from './src/tutorial';
import { generateSprites, dieKey, DIE_SIZE } from './src/sprites';
import {
    Card, Relic, PhaseCondition, CARD_DEFINITIONS, RELIC_DEFINITIONS, STARTING_DECK_IDS, STARTING_ROLLS, FINAL_PHASE,
    CURSE_CONDITIONS, CurseCondition, CONDITION_DESCRIPTIONS, getHighScore, setHighScore, getGoalForPhase,
    getConditionForPhase, isBonus, isCurse,
} from './src/data';
import {
    FONT, BODY_FONT, INK, INK_SOFT, RARITY, POSITIVE, NEGATIVE, NEUTRAL, txt, panel, button, roundButton, chip,
    cardView, burst, coinBurst, confetti, ambient, floatText, banner, enterScene, goTo, backdrop, modal, fitImage, CARD_RATIO,
    shockwave, trail, screenPulse, gradientText, GOLD,
} from './src/ui';

// ============================================================ helpers

/** Resets every value of a run (used by menu, game over and victory). */
function resetRun(registry: Phaser.Data.DataManager) {
    registry.set('totalScore', 0);
    registry.set('currentPhase', 1);
    registry.set('totalRollsLeft', STARTING_ROLLS);
    registry.set('playerDeck', STARTING_DECK_IDS.map(id => CARD_DEFINITIONS[id]));
    registry.set('playerRelics', []);
    registry.set('sevenLivesUsed', false);
    registry.set('tutorial', false);
}

/** Short guided match: fixed dice so the lessons always happen. */
function startTutorial(scene: Phaser.Scene) {
    const r = scene.registry;
    resetRun(r);
    r.set('tutorial', true);
    r.set('totalRollsLeft', 2);
    r.set('stageGoal', 300);
    r.set('previousGoal', 0);
    r.set('cartonBoxUsedThisPhase', false);
    r.set('currentCondition', 'NONE');
    goTo(scene, 'MainGameScene');
}

/** Dice of the tutorial rounds: [white, white, pink]. */
const TUTORIAL_DICE = [[4, 4, 2], [6, 5, 3]];

const isMochi = (card: Card) => card.name.toLowerCase().includes('mochi');

/** Pill with a label and an animated on/off switch. */
function toggleSwitch(scene: Phaser.Scene, x: number, y: number, w: number, icons: [string, string], label: string,
    getState: () => boolean, toggle: () => boolean) {
    const c = scene.add.container(x, y).setDepth(6);
    c.add(panel(scene, 0, 0, w, 44, { radius: 22, fill: ['#FFFBF5', '#FCEFE2'], stroke: '#E9C9AE', strokeWidth: 3, shadow: true }));
    const text = txt(scene, -22, 0, '', 16, INK);
    const track = scene.add.graphics();
    const trackW = 44, trackH = 24, tx = w / 2 - trackW / 2 - 12;
    const knob = scene.add.circle(0, 0, 9, 0xffffff).setStrokeStyle(2, 0xD7C0AE);
    c.add([text, track, knob]);
    const draw = (on: boolean, animate: boolean) => {
        track.clear();
        track.fillStyle(on ? 0x7DD1B6 : 0xE0D3C8, 1).fillRoundedRect(tx - trackW / 2, -trackH / 2, trackW, trackH, trackH / 2);
        text.setText(`${on ? icons[0] : icons[1]} ${label}`);
        const kx = on ? tx + trackW / 2 - 12 : tx - trackW / 2 + 12;
        if (animate) scene.tweens.add({ targets: knob, x: kx, duration: 200, ease: 'Back.easeOut' }); else knob.x = kx;
    };
    draw(getState(), false);
    c.setSize(w, 44).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
        const on = toggle();
        SoundManager.play('click', { pitch: on ? 1.3 : 0.8 });
        draw(on, true);
        scene.tweens.add({ targets: c, scale: 0.94, duration: 70, yoyo: true });
    });
    return c;
}

// ============================================================ Preload

class PreloadScene extends Phaser.Scene {
    constructor() { super('PreloadScene'); }

    preload() {
        generateSprites(this);
        const { width, height } = this.cameras.main;
        this.cameras.main.setBackgroundColor('#FFE9EF');
        this.add.tileSprite(0, 0, width, height, 'bg_dots').setOrigin(0);
        ambient(this, 'fx_paw', [0xF8BBD0], 0.9);

        // Bouncing dice while loading
        const dice = [1, 3, 6].map((v, i) => {
            const d = this.add.image(width / 2 - 60 + i * 60, height / 2 - 40, dieKey(i === 1 ? 'pink' : 'white', v)).setScale(0.38);
            this.tweens.add({ targets: d, y: d.y - 22, angle: { from: -8, to: 8 }, duration: 420, yoyo: true, repeat: -1, delay: i * 140, ease: 'Sine.easeInOut' });
            return d;
        });
        void dice;

        const barW = 260;
        panel(this, width / 2, height / 2 + 40, barW + 12, 30, { radius: 15, fill: '#FFFFFF', stroke: '#F8BBD0', strokeWidth: 3, shadow: true });
        const fill = this.add.graphics();
        const label = this.add.text(width / 2, height / 2 + 82, 'Carregando gatinhos... 0%', {
            fontFamily: 'sans-serif', fontSize: '16px', color: INK,
        }).setOrigin(0.5);

        this.load.on('progress', (p: number) => {
            fill.clear();
            fill.fillStyle(0xF48FB1, 1);
            fill.fillRoundedRect(width / 2 - barW / 2, height / 2 + 31, Math.max(18, barW * p), 18, 9);
            fill.fillStyle(0xFFFFFF, 0.45);
            fill.fillRoundedRect(width / 2 - barW / 2 + 4, height / 2 + 33, Math.max(10, barW * p - 8), 6, 3);
            label.setText(`Carregando gatinhos... ${Math.round(p * 100)}%`);
        });

        this.load.image('fundo', 'assets/fundo.jpg');
        this.load.image('fundo_fase', 'tela/fase/background.png');
        this.load.image('fundo_loja', 'tela/shop/background.png');
        this.load.image('btn_proxima', 'tela/shop/proxima.png');
        this.load.image('gato_meta', 'assets/sprites/gato_meta.png');
        this.load.image('patinha_meta', 'tela/meta/patinha.png');
        this.load.image('btn_baralho', 'tela/fase/baralho.png');

        // Optimized card sprites (generated from the original artwork)
        for (const card of Object.values(CARD_DEFINITIONS)) {
            if (card.image) this.load.image(`card_${card.id}`, `assets/cards/${card.id}.webp`);
        }
    }

    create() {
        this.registry.set('highScore', getHighScore());
        // Wait for the web fonts so Phaser texts don't render with a fallback font.
        const fonts = Promise.all([
            document.fonts.load('32px "Fredoka One"'),
            document.fonts.load('800 16px "Nunito"'),
        ]).catch(() => undefined);
        const timeout = new Promise(resolve => setTimeout(resolve, 2500));
        Promise.race([fonts, timeout]).then(() => goTo(this, 'MainMenuScene'));
    }
}

// ============================================================ Main menu

class MainMenuScene extends Phaser.Scene {
    dice: { die: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; theme: string; baseY: number; baseAngle: number }[] = [];
    rolling = false;

    constructor() { super('MainMenuScene'); }

    create() {
        enterScene(this);
        const { width, height } = this.cameras.main;
        const cx = width / 2;
        this.rolling = false;

        // --- Background: warm gradient, dots, soft lights, floating paws
        this.add.image(0, 0, 'bg_menu').setOrigin(0).setDisplaySize(width, height);
        this.add.tileSprite(0, 0, width, height, 'bg_dots').setOrigin(0).setAlpha(0.9);
        const rays = this.add.image(cx, 300, 'fx_rays').setScale(2.6).setAlpha(0.35);
        this.tweens.add({ targets: rays, angle: 360, duration: 40000, repeat: -1 });
        [[60, 120, 0xFFF59D], [350, 260, 0xB3E5FC], [80, 520, 0xF8BBD0], [330, 600, 0xFFE0B2]].forEach(([x, y, t], i) => {
            const g = this.add.image(x, y, 'fx_glow').setTint(t).setScale(3.2).setAlpha(0.55);
            this.tweens.add({ targets: g, x: x + 20, y: y - 15, duration: 3000 + i * 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        });
        ambient(this, 'fx_paw', [0xF48FB1, 0xFFFFFF], 0.55);
        ambient(this, 'fx_star', [0xFFF59D, 0xFFFFFF], 0.8, 2);

        // --- Title: letter by letter, wavy
        this.makeTitleLine('Jogo do', cx, 92, 50, 0);
        this.makeTitleLine('Dado', cx, 160, 96, 7);
        const tagline = txt(this, cx, 222, 'Role os dados, junte gatinhos!', 16, INK_SOFT, { stroke: '#FFFFFF', strokeThickness: 5 });
        tagline.setAlpha(0);
        this.tweens.add({ targets: tagline, alpha: 1, delay: 900, duration: 500 });

        // --- Hero: fan of cards + three big dice you can roll
        const heroY = 360;
        const fan = ['kiko', 'rei_gatinho', 'jujuba'];
        fan.forEach((id, i) => {
            const card = cardView(this, CARD_DEFINITIONS[id], 96, { shadow: false, glow: i === 1 });
            const angle = (i - 1) * 16;
            card.setPosition(cx + (i - 1) * 74, heroY - 30 + Math.abs(i - 1) * 14).setAngle(angle).setDepth(3);
            card.setScale(0);
            this.tweens.add({ targets: card, scale: 1, duration: 500, delay: 300 + i * 120, ease: 'Back.easeOut' });
            this.tweens.add({ targets: card, angle: angle + (i - 1 || 1) * 3, y: card.y - 6, duration: 1800 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 900 });
        });

        this.dice = [];
        [[-92, 'white', -14], [0, 'pink', 6], [92, 'white', 16]].forEach(([dx, theme, ang], i) => {
            const x = cx + (dx as number), y = heroY + 70 + (i === 1 ? 14 : 0);
            const shadow = this.add.image(x, y + 46, 'fx_shadow').setDisplaySize(96, 26).setDepth(4);
            const die = this.add.image(x, y, dieKey(theme as string, [5, 6, 3][i])).setScale(0.72).setAngle(ang as number).setDepth(5);
            die.setScale(0);
            this.tweens.add({ targets: die, scale: 0.72, duration: 500, delay: 650 + i * 120, ease: 'Back.easeOut' });
            this.tweens.add({ targets: die, y: y - 10, duration: 1400 + i * 200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 1200 });
            this.tweens.add({ targets: shadow, displayWidth: 80, duration: 1400 + i * 200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 1200 });
            die.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.rollDice());
            this.dice.push({ die, shadow, theme: theme as string, baseY: y, baseAngle: ang as number });
        });
        const hint = txt(this, cx, heroY + 132, 'toque nos dados 🎲', 13, INK_SOFT, { stroke: '#FFFFFF', strokeThickness: 4 }).setAlpha(0.8);
        this.tweens.add({ targets: hint, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });
        this.time.addEvent({ delay: 6000, loop: true, callback: () => this.rollDice(true) });

        // --- Play
        const play = button(this, cx, 532, '▶  Jogar', () => {
            burst(this, cx, 532, { count: 24, tint: [0xF8BBD0, 0xFFFFFF, 0xFFF59D] });
            resetRun(this.registry);
            goTo(this, 'PhaseIntroScene');
        }, { w: 250, h: 62, style: 'pink', fontSize: 30 }).setDepth(10);
        play.setScale(0);
        this.tweens.add({
            targets: play, scale: 1, duration: 500, delay: 1000, ease: 'Back.easeOut',
            onComplete: () => this.tweens.add({ targets: play, scale: 1.05, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
        });

        const howTo = button(this, cx, 590, '❓  Como jogar', () => startTutorial(this), { w: 200, h: 42, style: 'blue', fontSize: 19 }).setDepth(10);
        howTo.setScale(0);
        this.tweens.add({ targets: howTo, scale: 1, duration: 450, delay: 1150, ease: 'Back.easeOut' });

        // --- Settings & record
        toggleSwitch(this, cx - 88, 638, 170, ['🎵', '🔇'], 'Música', () => SoundManager.musicEnabled, () => SoundManager.toggleMusic());
        toggleSwitch(this, cx + 88, 638, 170, ['🔔', '🔕'], 'Efeitos', () => SoundManager.sfxEnabled, () => SoundManager.toggleSfx());
        const highScore: number = this.registry.get('highScore') ?? 0;
        panel(this, cx, 681, 250, 30, { radius: 17, fill: 'rgba(255,255,255,0.75)', stroke: '#FFFFFF', strokeWidth: 2 });
        txt(this, cx, 681, `👑 Recorde: ${highScore.toLocaleString('pt-BR')} pts  •  Meta: 10.000`, 13, INK);
    }

    /** One line of the logo: every letter is its own text so it can wave. */
    makeTitleLine(text: string, cx: number, y: number, size: number, seed: number) {
        const style: Phaser.Types.GameObjects.Text.TextStyle = { fontFamily: FONT, fontSize: `${size}px`, color: '#FF8FAB', stroke: '#FFFFFF', strokeThickness: Math.round(size * 0.2) };
        const letters = [...text];
        const measure = this.add.text(0, 0, 'x', style).setVisible(false);
        const widths = letters.map(ch => { measure.setText(ch === ' ' ? 'i' : ch); return measure.width - style.strokeThickness! * 0.75; });
        measure.destroy();
        const total = widths.reduce((a, b) => a + b, 0);
        let x = cx - total / 2;
        const colors = [['#FFB3C6', '#FF6F91'], ['#FFD180', '#FF9F43'], ['#B3E5FC', '#4FB3E8'], ['#C5E1A5', '#7CB342'], ['#E1BEE7', '#AB47BC']];
        letters.forEach((ch, i) => {
            const w = widths[i];
            if (ch !== ' ') {
                const lx = x + w / 2;
                // chunky 3D depth
                const depth = this.add.text(lx, y + size * 0.07, ch, { ...style, color: '#C2185B', stroke: '#C2185B' }).setOrigin(0.5).setAlpha(0.35);
                const t = this.add.text(lx, y, ch, style).setOrigin(0.5);
                gradientText(t, colors[(i + seed) % colors.length]);
                const angle = Phaser.Math.Between(-7, 7);
                [depth, t].forEach(o => o.setAngle(angle).setScale(0).setDepth(6));
                this.tweens.add({ targets: [depth, t], scale: 1, duration: 450, delay: 80 + (i + seed) * 60, ease: 'Back.easeOut' });
                this.tweens.add({ targets: [depth, t], y: `-=${size * 0.1}`, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 600 + (i + seed) * 110 });
                t.setInteractive().on('pointerdown', () => {
                    SoundManager.playScaleNote(i + seed);
                    this.tweens.add({ targets: [depth, t], angle: angle + 360, duration: 500, ease: 'Back.easeOut', onComplete: () => [depth, t].forEach(o => o.setAngle(angle)) });
                });
            }
            x += w;
        });
    }

    /** Tumble the three big dice (tap or idle animation). */
    rollDice(quiet = false) {
        if (this.rolling) return;
        this.rolling = true;
        if (!quiet) SoundManager.play('roll');
        const results = this.dice.map(() => Phaser.Math.Between(1, 6));
        this.dice.forEach((d, i) => {
            const swap = this.time.addEvent({ delay: 60, repeat: 9, callback: () => d.die.setTexture(dieKey(d.theme, Phaser.Math.Between(1, 6))) });
            this.tweens.add({
                targets: d.die, angle: d.baseAngle + 720 * (i % 2 ? -1 : 1), duration: 700, delay: i * 80, ease: 'Cubic.easeOut',
                onComplete: () => {
                    swap.remove();
                    d.die.setTexture(dieKey(d.theme, results[i])).setAngle(d.baseAngle);
                    if (!quiet) SoundManager.play('land', { pitch: [0.9, 1.05, 1.25][i] });
                    burst(this, d.die.x, d.die.y + 30, { texture: 'fx_glow', count: 6, speed: [30, 80], scale: [0.5, 0], lifespan: 350, tint: [0xFFFFFF] });
                    if (i === this.dice.length - 1) {
                        this.rolling = false;
                        const sum = results.reduce((a, b) => a + b, 0);
                        if (!quiet && sum >= 6 && sum <= 12) {
                            SoundManager.playScaleNote(sum - 4);
                            floatText(this, this.cameras.main.width / 2, 300, `${sum}! ✔`, POSITIVE, 30);
                        }
                    }
                },
            });
            this.tweens.add({ targets: d.die, y: d.baseY - 60, duration: 300, delay: i * 80, yoyo: true, ease: 'Quad.easeOut' });
        });
    }
}

// ============================================================ Phase intro

class PhaseIntroScene extends Phaser.Scene {
    constructor() { super('PhaseIntroScene'); }

    create() {
        enterScene(this);
        const { width, height } = this.cameras.main;
        const cx = width / 2;

        const bg = this.add.image(cx, height / 2, 'fundo');
        bg.setScale(Math.max(width / bg.width, height / bg.height));
        this.add.rectangle(cx, height / 2, width, height, 0xFFE4EC, 0.84);
        this.add.tileSprite(0, 0, width, height, 'bg_dots').setOrigin(0);
        this.add.image(0, 0, 'bg_vignette').setOrigin(0).setDisplaySize(width, height);
        ambient(this, 'fx_paw', [0xF48FB1]);

        const phase: number = this.registry.get('currentPhase');
        const goal = getGoalForPhase(phase);
        const previousGoal = getGoalForPhase(phase - 1);
        const condition = getConditionForPhase(phase);
        this.registry.set('stageGoal', goal);
        this.registry.set('previousGoal', previousGoal);
        this.registry.set('cartonBoxUsedThisPhase', false);
        this.registry.set('currentCondition', condition);

        // Title
        const titleText = phase === FINAL_PHASE ? 'Fase Final' : `Fase ${phase}`;
        const title = txt(this, cx, 96, titleText, 66, '#FF9F7A', { stroke: '#FFFFFF', strokeThickness: 14 });
        title.setShadow(0, 6, 'rgba(139,90,60,0.35)', 0, true, false);
        title.setScale(0);
        this.tweens.add({ targets: title, scale: 1, duration: 500, delay: 250, ease: 'Back.easeOut', onStart: () => SoundManager.play('swoosh') });
        this.tweens.add({ targets: title, y: 90, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 500 });

        // Run progress
        const trackW = 260;
        panel(this, cx, 152, trackW + 10, 16, { radius: 8, fill: 'rgba(255,255,255,0.8)', stroke: '#FFFFFF', strokeWidth: 2 });
        const runFill = this.add.graphics();
        runFill.fillStyle(0xFF9F7A, 1).fillRoundedRect(cx - trackW / 2, 147, Math.max(10, trackW * phase / FINAL_PHASE), 10, 5);
        txt(this, cx, 174, `${phase} de ${FINAL_PHASE} fases`, 13, INK_SOFT);

        // Main card
        const cardY = 390;
        const card = this.add.container(cx, cardY);
        const isB = isBonus(condition), isC = isCurse(condition);
        const accent = isC ? '#B07CC6' : isB ? '#F7B733' : '#7DD1B6';
        card.add(panel(this, 0, 0, 320, 330, { radius: 30, fill: ['#FFFFFF', '#FFF7EC'], stroke: accent, strokeWidth: 5, shadow: true }));
        card.add(panel(this, 0, -120, 290, 70, { radius: 22, fill: ['#FFF8EE', '#FDEBD6'], stroke: '#F1D9C2', strokeWidth: 2 }));
        card.add(this.add.image(-105, -120, 'gato_meta').setDisplaySize(58, 54));
        card.add(txt(this, 30, -135, 'META DA FASE', 13, INK_SOFT));
        const goalText = txt(this, 30, -110, `${goal.toLocaleString('pt-BR')} pts`, 28, INK);
        card.add(goalText);

        const rays = this.add.image(0, 10, 'fx_rays').setScale(0.9).setAlpha(0.5)
            .setTint(isC ? 0xB07CC6 : isB ? 0xFFD54F : 0xFFE082);
        this.tweens.add({ targets: rays, angle: 360, duration: 14000, repeat: -1 });
        card.add(rays);
        let icon: Phaser.GameObjects.GameObject & { setScale: (s: number) => any };
        if (condition === 'NONE' || isB) {
            icon = fitImage(this.add.image(0, 10, 'patinha_meta'), 120, 120);
        } else {
            icon = this.add.text(0, 10, '💀', { fontSize: '86px' }).setOrigin(0.5);
        }
        card.add(icon as any);
        this.tweens.add({ targets: icon, y: 0, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        const condName = condition === 'NONE' ? 'Fase Neutra' : isB ? '✨ Bônus! ✨' : '☠ Maldição! ☠';
        card.add(txt(this, 0, 92, condName, 24, isC ? '#8E44AD' : isB ? '#E08A00' : INK_SOFT));
        const desc = condition === 'NONE'
            ? 'Nenhuma condição especial.'
            : CONDITION_DESCRIPTIONS[condition].replace(/^(Bônus|Maldição): /, '');
        card.add(txt(this, 0, 128, desc, 15, INK, { fontFamily: BODY_FONT, fontStyle: '800', wordWrap: { width: 270 } }));

        card.setScale(0.6).setAlpha(0);
        this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 450, delay: 150, ease: 'Back.easeOut' });

        // Rolls left
        const rolls = this.registry.get('totalRollsLeft');
        chip(this, cx, 580, 190, '🎲', `${rolls} lançamentos`);

        const btn = button(this, cx, height - 62, 'Começar Fase', () => goTo(this, 'MainGameScene'), { w: 250, h: 62, style: 'green', fontSize: 26 });
        btn.setAlpha(0);
        this.tweens.add({ targets: btn, alpha: 1, y: { from: height, to: height - 62 }, duration: 450, delay: 350, ease: 'Back.easeOut' });

        this.time.delayedCall(700, () => {
            if (isB || isC) {
                burst(this, cx, cardY + 10, { count: 24, tint: isC ? [0xCE93D8, 0x9575CD] : [0xFFE082, 0xFFFFFF] });
                shockwave(this, cx, cardY + 10, isC ? 0xB07CC6 : 0xFFD54F, 2.5);
            }
            if (isC) { SoundManager.play('lose', { volume: 0.6 }); screenPulse(this, 0x7B1FA2, 1, 0.5); }
            else if (isB) SoundManager.play('activate');
            else SoundManager.play('open');
        });
    }
}

// ============================================================ Main game

type RoundContext = {
    initialSum: number;
    operation: 'add' | 'subtract';
    dice3Value: number;
    finalSum: number;
    pointsMultiplier: number;
    flatPoints: number;
    specialCondition: string;
};

type DieSprite = { die: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image };

const DIE_DISPLAY = 70;
const DIE_SCALE = DIE_DISPLAY / DIE_SIZE;
const TRAY_Y = 300;
const DICE_Y = 284;
const DICE_X = [100, 200, 300];

class MainGameScene extends Phaser.Scene {
    dice1Value!: number;
    dice2Value!: number;
    dice3Value!: number;
    currentHand: Card[] = [];
    initialRoundContext!: RoundContext;
    currentRoundContext!: RoundContext;
    playedCardsThisRound: Card[] = [];

    busy = false;
    isChoiceActive = false;
    openModals = 0;
    firstMochiPlayedThisTurn = false;
    pawRerollUsedThisTurn = false;

    // sprites
    dice!: DieSprite[];
    slot3!: Phaser.GameObjects.Container;
    opText1!: Phaser.GameObjects.Text;
    opText2!: Phaser.GameObjects.Text;
    resultText!: Phaser.GameObjects.Text;
    hintText!: Phaser.GameObjects.Text;
    playedRow!: Phaser.GameObjects.Container;
    rerollBtn?: Phaser.GameObjects.Container;
    choiceButtons!: Phaser.GameObjects.Container;
    handLayer!: Phaser.GameObjects.Container;
    teamStrip!: Phaser.GameObjects.Container;
    teamCards!: Phaser.GameObjects.Container;
    relicsRow!: Phaser.GameObjects.Container;

    // HUD
    rollsText!: Phaser.GameObjects.Text;
    scoreText!: Phaser.GameObjects.Text;
    goalText!: Phaser.GameObjects.Text;
    scoreChip!: Phaser.GameObjects.Container;
    progressFill!: Phaser.GameObjects.Graphics;
    progressText!: Phaser.GameObjects.Text;
    progressCat!: Phaser.GameObjects.Image;
    displayedScore = 0;
    streak = 0;
    streakBadge?: Phaser.GameObjects.Container;

    // tutorial
    tutorial = false;
    coach!: Coach;
    tutRound = 0;
    tutForceOp?: 'add' | 'subtract';
    /** card the player may tap (undefined = any, null = none) */
    tutAllowCard?: string | null;
    tutAllowFinish = true;
    handPositions: Record<string, { x: number; y: number }> = {};

    constructor() { super('MainGameScene'); }

    get isModalOpen() { return this.openModals > 0; }

    hasRelic(relicId: string): boolean {
        const relics: Relic[] = this.registry.get('playerRelics') || [];
        return relics.some(r => r.id === relicId);
    }

    init() {
        this.busy = false;
        this.isChoiceActive = false;
        this.playedCardsThisRound = [];
        this.openModals = 0;
        this.firstMochiPlayedThisTurn = false;
        this.pawRerollUsedThisTurn = false;
        this.rerollBtn = undefined;
        this.tutorial = !!this.registry.get('tutorial');
        this.tutRound = 0;
        this.tutForceOp = undefined;
        this.tutAllowCard = undefined;
        this.tutAllowFinish = true;
    }

    create() {
        enterScene(this);
        backdrop(this, 'fundo_fase', { tint: [0xF8BBD0] });
        this.displayedScore = this.registry.get('totalScore');
        this.createHUD();
        this.createBoard();
        this.createTeamStrip();
        this.updateUI();
        this.streak = 0;
        this.streakBadge = undefined;
        this.coach = new Coach(this, () => { resetRun(this.registry); goTo(this, 'MainMenuScene'); });
        if (this.tutorial) {
            this.time.delayedCall(500, () => this.tutIntro());
        } else {
            this.time.delayedCall(550, () => this.startNewRoll());
        }
    }

    // ------------------------------------------------------------ HUD

    createHUD() {
        const { width } = this.cameras.main;
        const cx = width / 2;
        const phase = this.registry.get('currentPhase');
        const condition = this.registry.get('currentCondition') as PhaseCondition;

        panel(this, cx, 58, 384, 110, { radius: 28, fill: ['#FFD9E4', '#FFC2D2'], stroke: '#FFFFFF', strokeWidth: 4, shadow: true }).setDepth(10);
        txt(this, cx, 26, this.tutorial ? '🐾 Treino 🐾' : phase === FINAL_PHASE ? '🐾 Fase Final 🐾' : `🐾 Fase ${phase} 🐾`, 22, INK).setDepth(11);
        // quick mute (music + effects)
        const soundOn = () => SoundManager.musicEnabled || SoundManager.sfxEnabled;
        const muteBtn = this.add.container(width - 34, 26).setDepth(12);
        muteBtn.add(this.add.circle(0, 0, 15, 0xFFFFFF, 0.85).setStrokeStyle(2, 0xFFFFFF));
        const muteIcon = this.add.text(0, 0, soundOn() ? '🔊' : '🔇', { fontSize: '15px' }).setOrigin(0.5);
        muteBtn.add(muteIcon).setSize(30, 30).setInteractive({ useHandCursor: true });
        muteBtn.on('pointerdown', () => {
            const turnOn = !soundOn();
            if (SoundManager.musicEnabled !== turnOn) SoundManager.toggleMusic();
            if (SoundManager.sfxEnabled !== turnOn) SoundManager.toggleSfx();
            SoundManager.play('click');
            muteIcon.setText(turnOn ? '🔊' : '🔇');
            this.tweens.add({ targets: muteBtn, scale: 1.2, duration: 80, yoyo: true });
        });

        const rolls = chip(this, 78, 64, 112, '🎲', '0');
        const score = chip(this, 200, 64, 124, '⭐', '0');
        const goal = chip(this, 322, 64, 112, '🎯', '0');
        [rolls, score, goal].forEach(c => c.container.setDepth(11));
        this.rollsText = rolls.valueText;
        this.scoreText = score.valueText;
        this.goalText = goal.valueText;
        this.scoreChip = score.container;

        let condLabel = 'Fase neutra • sem condição especial';
        let condColor = INK_SOFT;
        if (condition !== 'NONE') {
            condLabel = CONDITION_DESCRIPTIONS[condition];
            condColor = isCurse(condition) ? '#8E44AD' : '#C77700';
        }
        txt(this, cx, 96, condLabel, 12, condColor, { fontFamily: BODY_FONT, fontStyle: '800' }).setDepth(11);

        // Progress bar
        const barY = 136;
        panel(this, cx, barY, 312, 26, { radius: 13, fill: ['#D7F3F8', '#B2EBF2'], stroke: '#FFFFFF', strokeWidth: 3, shadow: true }).setDepth(10);
        this.progressFill = this.add.graphics().setDepth(11);
        this.progressText = txt(this, cx, barY, '0%', 13, INK).setDepth(12);
        this.progressCat = this.add.image(cx - 150, barY, 'gato_meta').setDisplaySize(34, 32).setDepth(13);
    }

    updateUI() {
        const goal = this.registry.get('stageGoal');
        const rollsLeft = this.registry.get('totalRollsLeft');
        this.rollsText.setText(`${rollsLeft}`).setColor(rollsLeft <= 1 ? NEGATIVE : INK);
        this.goalText.setText(goal.toLocaleString('pt-BR'));
        this.scoreText.setText(Math.floor(this.displayedScore).toLocaleString('pt-BR'));
        this.updateProgressBar();
        this.updateTeamUI();
    }

    updateProgressBar() {
        const goal = this.registry.get('stageGoal');
        const previousGoal = this.registry.get('previousGoal');
        const progress = Phaser.Math.Clamp((this.displayedScore - previousGoal) / (goal - previousGoal), 0, 1);
        const cx = this.cameras.main.width / 2;
        const barW = 300, barY = 136;
        this.progressFill.clear();
        if (progress > 0) {
            const w = Math.max(16, barW * progress);
            this.progressFill.fillStyle(0xFFD54F, 1).fillRoundedRect(cx - barW / 2, barY - 8, w, 16, 8);
            this.progressFill.fillStyle(0xFFFFFF, 0.5).fillRoundedRect(cx - barW / 2 + 4, barY - 6, Math.max(8, w - 8), 4, 2);
        }
        this.progressText.setText(`${Math.floor(progress * 100)}%`);
        this.progressCat.x = cx - barW / 2 + barW * progress;
    }

    // ------------------------------------------------------------ board

    createBoard() {
        const { width } = this.cameras.main;
        const cx = width / 2;
        panel(this, cx, TRAY_Y, 370, 190, { radius: 32, fill: ['rgba(255,252,246,0.92)', 'rgba(253,240,226,0.92)'], stroke: '#FFFFFF', strokeWidth: 4, shadow: true }).setDepth(5);
        // felt
        panel(this, cx, TRAY_Y - 14, 340, 120, { radius: 24, fill: ['#FDE7EE', '#F9D3DF'], stroke: '#F4BFD0', strokeWidth: 2 }).setDepth(5);

        this.dice = [0, 1, 2].map(i => ({
            shadow: this.add.image(DICE_X[i], DICE_Y + 36, 'fx_shadow').setDisplaySize(70, 20).setDepth(6).setVisible(false),
            die: this.add.image(DICE_X[i], DICE_Y, dieKey(i === 2 ? 'pink' : 'white', 1)).setScale(DIE_SCALE).setDepth(7).setVisible(false),
        }));

        // Placeholder slot for the 3rd die
        this.slot3 = this.add.container(DICE_X[2], DICE_Y).setDepth(6);
        const slotG = this.add.graphics();
        slotG.lineStyle(3, 0xF48FB1, 0.7);
        slotG.strokeRoundedRect(-32, -32, 64, 64, 16);
        slotG.fillStyle(0xFFFFFF, 0.5).fillRoundedRect(-32, -32, 64, 64, 16);
        this.slot3.add([slotG, txt(this, 0, 0, '?', 34, '#F48FB1')]);
        this.tweens.add({ targets: this.slot3, scale: 1.06, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        this.opText1 = txt(this, (DICE_X[0] + DICE_X[1]) / 2, DICE_Y, '+', 26, INK_SOFT).setDepth(8).setAlpha(0);
        this.opText2 = txt(this, (DICE_X[1] + DICE_X[2]) / 2, DICE_Y, '±', 26, INK_SOFT).setDepth(8).setAlpha(0);
        this.resultText = txt(this, cx, TRAY_Y + 72, '', 26, INK, { stroke: '#FFFFFF', strokeThickness: 6 }).setDepth(8);
        this.playedRow = this.add.container(cx, TRAY_Y - 108).setDepth(9);
        this.hintText = txt(this, cx, 418, '', 17, INK, { stroke: '#FFFFFF', strokeThickness: 5 }).setDepth(8);

        this.choiceButtons = this.add.container(0, 0).setDepth(20);
        const add = roundButton(this, cx - 75, 486, '+', 'Somar', 'green', () => this.handleChoice('add'));
        const sub = roundButton(this, cx + 75, 486, '−', 'Subtrair', 'red', () => this.handleChoice('subtract'));
        this.choiceButtons.add([add, sub]);
        this.choiceButtons.setVisible(false);

        this.handLayer = this.add.container(0, 0).setDepth(30);
    }

    // ------------------------------------------------------------ team strip

    createTeamStrip() {
        const { width, height } = this.cameras.main;
        this.teamStrip = this.add.container(0, 0).setDepth(40);
        this.teamStrip.add(panel(this, width / 2, height - 52, 396, 128, { radius: 30, fill: ['#FFD3DC', '#FFC0CD'], stroke: '#FFFFFF', strokeWidth: 4, shadow: true }));
        this.teamStrip.add(this.add.text(24, height - 106, 'Seu Time', { fontFamily: FONT, fontSize: '16px', color: '#9F1239' }).setOrigin(0, 0.5));

        this.relicsRow = this.add.container(0, 0);
        this.teamCards = this.add.container(0, 0);
        this.teamStrip.add([this.relicsRow, this.teamCards]);

        const deckBtn = this.add.image(width - 44, height - 44, 'btn_baralho').setDisplaySize(64, 56).setInteractive({ useHandCursor: true });
        deckBtn.on('pointerover', () => this.tweens.add({ targets: deckBtn, angle: -6, duration: 120 }));
        deckBtn.on('pointerout', () => this.tweens.add({ targets: deckBtn, angle: 0, duration: 120 }));
        deckBtn.on('pointerdown', () => { if (!this.isModalOpen) this.openDeckViewer(); });
        this.teamStrip.add(deckBtn);
    }

    showTeamStrip(show: boolean) {
        const { height } = this.cameras.main;
        this.tweens.add({ targets: this.teamStrip, y: show ? 0 : height * 0.3, alpha: show ? 1 : 0, duration: 300, ease: show ? 'Back.easeOut' : 'Cubic.easeIn' });
    }

    updateTeamUI() {
        const { width, height } = this.cameras.main;
        this.teamCards.removeAll(true);
        this.relicsRow.removeAll(true);

        const deck: Card[] = this.registry.get('playerDeck') || [];
        const cardW = 48;
        const area = width - 110 - 20;
        const step = deck.length > 1 ? Math.min(cardW + 8, (area - cardW) / (deck.length - 1)) : 0;
        deck.forEach((card, i) => {
            const x = 20 + cardW / 2 + i * step;
            const y = height - 50;
            const view = cardView(this, card, cardW, { shadow: false });
            view.setPosition(x, y).setAngle((i - (deck.length - 1) / 2) * 1.5);
            view.setInteractive({ useHandCursor: true });
            view.on('pointerover', () => this.tweens.add({ targets: view, y: y - 10, duration: 120 }));
            view.on('pointerout', () => this.tweens.add({ targets: view, y, duration: 120 }));
            view.on('pointerdown', () => { if (!this.isModalOpen) this.showInfoModal(card); });
            this.teamCards.add(view);
        });
        if (deck.length === 0) {
            this.teamCards.add(txt(this, 140, height - 50, 'Sem cartas no baralho', 14, '#C2185B'));
        }

        const relics: Relic[] = this.registry.get('playerRelics') || [];
        relics.forEach((relic, i) => {
            const x = 116 + i * 28;
            const y = height - 106;
            const c = this.add.container(x, y);
            c.add(this.add.circle(0, 0, 12, 0xFFFFFF, 0.9).setStrokeStyle(2, RARITY[relic.rarity].color));
            c.add(this.add.text(0, 0, relic.emoji, { fontSize: '13px' }).setOrigin(0.5));
            c.setSize(26, 26).setInteractive({ useHandCursor: true });
            c.on('pointerdown', () => { if (!this.isModalOpen) this.showInfoModal(relic); });
            this.relicsRow.add(c);
        });
    }

    // ------------------------------------------------------------ dice

    /** Tumbling roll animation for one die. */
    animateDie(index: number, finalValue: number, delay: number, onLand?: () => void) {
        const { die, shadow } = this.dice[index];
        const theme = index === 2 ? 'pink' : 'white';
        const targetX = DICE_X[index];
        die.setVisible(true).setPosition(targetX + Phaser.Math.Between(-90, 90), DICE_Y - 170).setScale(DIE_SCALE * 0.6).setAngle(Phaser.Math.Between(-180, 180));
        shadow.setVisible(true).setPosition(die.x, DICE_Y + 36).setAlpha(0.2).setDisplaySize(30, 10);

        this.time.delayedCall(delay + 300, () => SoundManager.play('land', { pitch: 1.3 + index * 0.1, volume: 0.35 }));
        const shuffle = this.time.addEvent({
            delay: 70, repeat: 12, startAt: 0,
            callback: () => die.setTexture(dieKey(theme, Phaser.Math.Between(1, 6))),
        });
        shuffle.paused = true;
        this.time.delayedCall(delay, () => { shuffle.paused = false; });

        let tr: { stop: () => void } | undefined;
        this.time.delayedCall(delay, () => { tr = trail(this, die, index === 2 ? [0xF48FB1, 0xFFFFFF] : [0xFFFFFF, 0xFFF3E0]); });
        this.tweens.add({ targets: die, x: targetX, scale: DIE_SCALE, angle: Phaser.Math.Between(2, 3) * 360 * (Math.random() < 0.5 ? -1 : 1), duration: 850, delay, ease: 'Cubic.easeOut' });
        this.tweens.add({ targets: shadow, x: targetX, alpha: 0.8, displayWidth: 70, displayHeight: 20, duration: 850, delay, ease: 'Cubic.easeOut' });
        this.tweens.add({
            targets: die, y: DICE_Y, duration: 850, delay, ease: 'Bounce.easeOut',
            onComplete: () => {
                shuffle.remove();
                tr?.stop();
                die.setTexture(dieKey(theme, finalValue)).setAngle(0);
                SoundManager.play('land', { pitch: [0.9, 1.05, 1.25][index] });
                this.cameras.main.shake(70, 0.003);
                shockwave(this, targetX, DICE_Y + 20, index === 2 ? 0xF48FB1 : 0xFFFFFF, 1.1, 6);
                burst(this, targetX, DICE_Y + 30, { texture: 'fx_glow', count: 8, speed: [40, 100], scale: [0.5, 0], lifespan: 400, tint: [0xFFFFFF, 0xFCE4EC] });
                this.tweens.add({ targets: die, scaleX: DIE_SCALE * 1.15, scaleY: DIE_SCALE * 0.85, duration: 80, yoyo: true });
                onLand?.();
            },
        });
    }

    resetBoard() {
        this.dice.forEach(d => { d.die.setVisible(false); d.shadow.setVisible(false); });
        this.slot3.setVisible(true).setAlpha(1);
        this.opText1.setAlpha(0);
        this.opText2.setAlpha(0).setText('±');
        this.resultText.setText('');
        this.hintText.setText('');
        this.playedRow.removeAll(true);
        this.handLayer.removeAll(true);
        this.rerollBtn?.destroy();
        this.rerollBtn = undefined;
    }

    startNewRoll(isReroll = false) {
        if (this.busy) return;
        if (this.isModalOpen) {
            // wait for the player to close the dialog instead of freezing the turn
            this.time.delayedCall(200, () => this.startNewRoll(isReroll));
            return;
        }
        this.busy = true;
        if (!isReroll) this.pawRerollUsedThisTurn = false;

        this.choiceButtons.setVisible(false);
        this.isChoiceActive = false;
        this.playedCardsThisRound = [];
        this.firstMochiPlayedThisTurn = false;
        this.resetBoard();
        this.showTeamStrip(true);

        if (!isReroll) this.registry.set('totalRollsLeft', this.registry.get('totalRollsLeft') - 1);
        this.updateUI();

        this.dice1Value = Phaser.Math.Between(1, 6);
        this.dice2Value = Phaser.Math.Between(1, 6);
        if (this.tutorial) [this.dice1Value, this.dice2Value] = TUTORIAL_DICE[Math.min(this.tutRound, TUTORIAL_DICE.length - 1)];
        if (this.hasRelic('cosmic_whisker')) this.dice1Value = 6;

        SoundManager.play('roll');
        if (!isReroll && this.registry.get('totalRollsLeft') === 0) {
            // last chance!
            SoundManager.play('heartbeat');
            this.time.delayedCall(700, () => SoundManager.play('heartbeat', { volume: 0.7 }));
            screenPulse(this, 0xE53935, 2, 0.6);
            floatText(this, this.cameras.main.width / 2, 186, 'ÚLTIMO LANÇAMENTO!', NEGATIVE, 22);
            this.tweens.add({ targets: this.rollsText, scale: 1.5, duration: 160, yoyo: true, repeat: 3 });
        }
        this.animateDie(0, this.dice1Value, 0);
        this.animateDie(1, this.dice2Value, 120, () => {
            this.tweens.add({ targets: this.opText1, alpha: 1, duration: 200 });
            this.busy = false;
            this.showChoiceUI();
        });
    }

    showChoiceUI() {
        const cx = this.cameras.main.width / 2;
        const sum = this.dice1Value + this.dice2Value;
        this.resultText.setText(`Soma: ${sum}`).setColor(INK).setScale(0.5);
        this.tweens.add({ targets: this.resultText, scale: 1, duration: 250, ease: 'Back.easeOut' });
        this.hintText.setText('Somar ou subtrair o 3º dado?');

        if (this.hasRelic('lucky_paw') && !this.pawRerollUsedThisTurn) {
            this.rerollBtn = button(this, cx + 112, TRAY_Y - 108, '🐾 Rolar de novo', () => {
                if (this.isModalOpen || !this.isChoiceActive) return;
                this.pawRerollUsedThisTurn = true;
                this.rerollBtn?.destroy();
                this.rerollBtn = undefined;
                this.startNewRoll(true);
            }, { w: 138, h: 32, style: 'purple', fontSize: 13 }).setDepth(25);
        }

        this.choiceButtons.setVisible(true).setAlpha(0);
        this.tweens.add({ targets: this.choiceButtons, alpha: 1, duration: 200 });
        this.isChoiceActive = true;
        if (this.tutorial) this.tutOnChoice();
    }

    handleChoice(operation: 'add' | 'subtract') {
        if (this.isModalOpen || !this.isChoiceActive) return;
        if (this.tutForceOp && operation !== this.tutForceOp) { this.tutDenied(); return; }
        this.tutForceOp = undefined;
        this.coach.hide();
        this.isChoiceActive = false;
        this.choiceButtons.setVisible(false);
        this.rerollBtn?.destroy();
        this.rerollBtn = undefined;
        this.hintText.setText('');
        this.opText2.setText(operation === 'add' ? '+' : '−').setAlpha(1).setColor(operation === 'add' ? POSITIVE : NEGATIVE);
        this.tweens.add({ targets: this.opText2, scale: { from: 1.8, to: 1 }, duration: 250, ease: 'Back.easeOut' });

        const preliminarySum = this.dice1Value + this.dice2Value;
        this.initialRoundContext = { initialSum: preliminarySum, operation, dice3Value: 0, finalSum: preliminarySum, pointsMultiplier: 1, flatPoints: 0, specialCondition: '' };
        this.rollThirdDice(preliminarySum, operation);
    }

    rollThirdDice(initialSum: number, operation: 'add' | 'subtract', isReroll = false) {
        this.busy = true;
        this.dice3Value = Phaser.Math.Between(1, 6);
        if (this.tutorial && !isReroll) this.dice3Value = TUTORIAL_DICE[Math.min(this.tutRound, TUTORIAL_DICE.length - 1)][2];
        if (this.hasRelic('destiny_yarn') && this.dice3Value === 1) this.dice3Value = 3;

        this.tweens.add({ targets: this.slot3, alpha: 0, duration: 150 });
        SoundManager.play('roll');
        this.animateDie(2, this.dice3Value, 0, () => {
            this.time.delayedCall(250, () => this.calculateRoundResult(initialSum, operation, this.dice3Value, isReroll));
        });
    }

    showEquation(ctx: RoundContext, pop = true) {
        const isWin = ctx.finalSum >= 6 && ctx.finalSum <= 12;
        this.resultText.setText(`= ${ctx.finalSum} ${isWin ? '✔' : '✘'}`).setColor(isWin ? POSITIVE : NEGATIVE);
        if (pop) {
            this.resultText.setScale(0.4);
            this.tweens.add({ targets: this.resultText, scale: 1, duration: 300, ease: 'Back.easeOut' });
        }
        // keep 3rd die in sync with effects that change it (Gatinho Sortudo)
        this.dice[2].die.setTexture(dieKey('pink', Phaser.Math.Clamp(ctx.dice3Value, 1, 6)));
    }

    calculateRoundResult(initialSum: number, operation: 'add' | 'subtract', dice3Value: number, isReroll = false) {
        const finalSum = operation === 'add' ? initialSum + dice3Value : initialSum - dice3Value;
        this.initialRoundContext = {
            initialSum, operation, dice3Value, finalSum,
            pointsMultiplier: 1, flatPoints: 0, specialCondition: 'NONE',
        };
        const isWin = finalSum >= 6 && finalSum <= 12;
        this.showEquation(this.initialRoundContext);
        if (!isReroll) this.resultFeedback(finalSum);
        else if (isWin) SoundManager.playScaleNote(4);
        else SoundManager.play('denied');

        this.time.delayedCall(700, () => {
            if (isReroll) {
                // Keep the hand and the cards already played (Jubileu re-roll)
                this.currentRoundContext = this.calculateFinalContext(this.playedCardsThisRound, this.initialRoundContext);
            } else {
                const deck: Card[] = this.registry.get('playerDeck');
                const handSize = this.hasRelic('extra_hand') ? 6 : 5;
                const pool = this.tutorial ? [...deck] : Phaser.Utils.Array.Shuffle([...deck]);
                this.currentHand = deck.length > 0 ? pool.slice(0, handSize) : [];
                this.currentRoundContext = JSON.parse(JSON.stringify(this.initialRoundContext));
            }
            this.busy = false;
            this.showEquation(this.currentRoundContext, false);
            this.showTeamStrip(false);
            this.presentCardChoice(true);
        });
    }

    /** Juice for the dice result: perfect hits, lucky seven, streaks and misses. */
    resultFeedback(finalSum: number) {
        const cx = this.cameras.main.width / 2;
        const isWin = finalSum >= 6 && finalSum <= 12;
        const perfect = finalSum === 6 || finalSum === 12;
        const lucky = finalSum === 7 && this.registry.get('currentCondition') === 'LUCKY_SEVEN';

        if (!isWin) {
            this.streak = 0;
            this.updateStreakBadge();
            SoundManager.play('denied');
            this.cameras.main.shake(200, 0.007);
            screenPulse(this, 0xE53935, 1, 0.35);
            this.dice.forEach(d => this.tweens.add({ targets: d.die, x: d.die.x + 5, duration: 45, yoyo: true, repeat: 3 }));
            return;
        }

        this.streak++;
        this.updateStreakBadge();
        this.dice.forEach((d, i) => this.tweens.add({ targets: d.die, y: DICE_Y - 16, duration: 140, delay: i * 60, yoyo: true, ease: 'Quad.easeOut' }));
        burst(this, cx, TRAY_Y + 72, { count: 14, tint: [0xA5D6A7, 0xFFFFFF, 0xFFF59D] });

        if (perfect || lucky) {
            SoundManager.play('perfect');
            this.cameras.main.flash(250, 255, 236, 170);
            shockwave(this, cx, DICE_Y, 0xFFD54F, 3.5);
            burst(this, cx, DICE_Y, { count: 36, speed: [180, 420], scale: [0.9, 0], lifespan: 900, tint: [0xFFD54F, 0xFFFFFF, 0xFFF59D] });
            const t = txt(this, cx, DICE_Y - 6, lucky ? 'SORTE!' : 'PERFEITO!', 44, '#F7B733', { stroke: '#FFFFFF', strokeThickness: 10 }).setDepth(960);
            gradientText(t, GOLD).setShadow(0, 4, 'rgba(139,90,60,0.4)', 0, true, false).setScale(0).setAngle(-8);
            this.tweens.add({ targets: t, scale: 1, angle: 0, duration: 380, ease: 'Back.easeOut' });
            this.tweens.add({ targets: t, alpha: 0, y: DICE_Y - 60, delay: 900, duration: 400, onComplete: () => t.destroy() });
        } else {
            SoundManager.playScaleNote(Math.min(2 + this.streak, 9), 0.09);
        }
    }

    updateStreakBadge() {
        this.streakBadge?.destroy();
        this.streakBadge = undefined;
        if (this.streak < 2) return;
        const b = this.add.container(58, TRAY_Y + 72).setDepth(9);
        b.add(panel(this, 0, 0, 74, 28, { radius: 14, fill: ['#FFB74D', '#FF7043'], stroke: '#FFFFFF', strokeWidth: 2, gloss: true }));
        b.add(txt(this, 0, -1, `🔥 x${this.streak}`, 14, '#FFFFFF', { stroke: '#BF360C', strokeThickness: 3 }));
        const fire = this.add.particles(0, -8, 'fx_glow', {
            x: { min: -30, max: 30 }, speedY: { min: -40, max: -80 }, scale: { start: 0.35, end: 0 },
            lifespan: 500, frequency: 60, tint: [0xFFB74D, 0xFF7043, 0xFFF176], blendMode: 'ADD',
        });
        b.addAt(fire, 0);
        b.setScale(0);
        this.tweens.add({ targets: b, scale: 1, duration: 300, ease: 'Back.easeOut' });
        this.streakBadge = b;
    }

    formatPoints(points: number): { text: string, color: string } {
        if (points === 0) return { text: `±0`, color: NEUTRAL };
        return { text: `${points > 0 ? '+' : ''}${points}`, color: points > 0 ? POSITIVE : NEGATIVE };
    }

    /** commit=false is used for previews: it must not consume one-time effects. */
    getPointsForOutcome(context: RoundContext, commit = false, preview = false): number {
        const { finalSum, pointsMultiplier, flatPoints, specialCondition, initialSum } = context;
        const phaseCondition = this.registry.get('currentCondition') as PhaseCondition;

        let pointsChange = 0;
        if (finalSum < 6 || finalSum > 12) { pointsChange = -40; }
        else if (finalSum === 9) { pointsChange = 60; }
        else if (finalSum === 8 || finalSum === 10) { pointsChange = 80; }
        else if (finalSum === 7 || finalSum === 11) { pointsChange = 100; }
        else if (finalSum === 6 || finalSum === 12) { pointsChange = 120; }

        let effectiveCondition = phaseCondition;
        if (specialCondition === 'NEGATE_CURSE' && CURSE_CONDITIONS.includes(phaseCondition as CurseCondition)) {
            effectiveCondition = 'NONE';
        }

        switch (effectiveCondition) {
            case 'DOUBLE_POINTS': if (pointsChange > 0) pointsChange *= 2; break;
            case 'SAFE_ROLL': if (pointsChange < 0) pointsChange = 0; break;
            case 'LUCKY_SEVEN': if (finalSum === 7 && pointsChange > 0) pointsChange = 200; break;
            case 'HALF_POINTS': if (pointsChange > 0) pointsChange = Math.floor(pointsChange / 2); break;
            case 'DOUBLE_PENALTY': if (pointsChange < 0) pointsChange *= 2; break;
            case 'PRECISE_OR_NOTHING': if (finalSum !== 6 && finalSum !== 12 && pointsChange > 0) pointsChange = 0; break;
        }

        // Apply card effects
        if (specialCondition === 'MIRACLE' && pointsChange < 0) { pointsChange = 100; }
        if (specialCondition === 'PROTECTOR' && pointsChange < 0) { pointsChange = 20; }
        if (specialCondition === 'SHAKIRA_9' && finalSum === 9) { pointsChange = 120; }
        if (specialCondition === 'CONVERT_TO_120' && pointsChange > 0) { pointsChange = 120; }

        if (specialCondition === 'ELECTRIC_BOOST' && pointsChange > 0) {
            pointsChange = Math.floor(pointsChange * 1.5);
        }

        pointsChange *= pointsMultiplier;
        if (specialCondition === 'MIRROR' && pointsChange > 0) { pointsChange *= 2; }

        if (pointsChange < 0) {
            if (this.hasRelic('comfy_box') && !this.registry.get('cartonBoxUsedThisPhase')) {
                pointsChange = 0;
                if (commit) this.registry.set('cartonBoxUsedThisPhase', true);
            }
            if (specialCondition === 'SHIELD') pointsChange = 0;
            if (specialCondition === 'CUSHION') pointsChange = Math.floor(pointsChange / 2);
            if (specialCondition === 'NO_NEGATIVE_POINTS' && initialSum === 7) pointsChange = 0;
        }

        pointsChange += flatPoints;

        // Final check for gambler
        if (specialCondition === 'GAMBLER' && initialSum === 7 && !preview) {
            if (pointsChange > 0) {
                return Phaser.Math.Between(0, 1) === 0 ? pointsChange * 3 : 0;
            }
        }

        return pointsChange;
    }

    calculateFinalContext(playedCards: Card[], initialContext: RoundContext): RoundContext {
        let newContext = JSON.parse(JSON.stringify(initialContext));
        if (playedCards.length === 0) return newContext;

        const playedIds = playedCards.map(c => c.id);
        const hasMestreMochi = playedIds.includes('mestre_mochi');
        let professorIsActive = false;

        for (const card of playedCards) {
            let effectMultiplier = 1;
            if (professorIsActive && card.rarity === 'Common') {
                effectMultiplier = 2;
                professorIsActive = false;
            }

            switch (card.id) {
                case 'kiko': if (newContext.finalSum === 6 || newContext.finalSum === 12) newContext.pointsMultiplier *= (2 * effectMultiplier); break; // Simplified for now
                case 'jujuba': {
                    const invertedDice3 = 7 - initialContext.dice3Value;
                    newContext.finalSum = newContext.operation === 'add' ? initialContext.initialSum + invertedDice3 : initialContext.initialSum - invertedDice3;
                    break;
                }
                case 'shin': if (initialContext.initialSum === 7) newContext.finalSum = initialContext.initialSum; break;
                case 'gatinho_mais_1': newContext.finalSum += (1 * effectMultiplier); break;
                case 'gatinho_menos_1': newContext.finalSum -= (1 * effectMultiplier); break;
                case 'gatinho_escudo': newContext.specialCondition = 'SHIELD'; break;
                case 'shakira': if (newContext.finalSum === 9) newContext.specialCondition = 'SHAKIRA_9'; break;
                case 'mochi': newContext.flatPoints += (hasMestreMochi ? 40 : 20) * effectMultiplier; break;
                case 'mochi2': if (newContext.finalSum === 9) newContext.flatPoints += (hasMestreMochi ? 80 : 40) * effectMultiplier; break;
                case 'mochi_bebe': {
                    const deck = this.registry.get('playerDeck') as Card[];
                    const mochisInDeck = deck.filter(c => c.name.toLowerCase().includes('mochi')).length;
                    let points = (mochisInDeck * 5);
                    if (hasMestreMochi) points *= 2;
                    newContext.flatPoints += points * effectMultiplier;
                    break;
                }
                case 'akira': newContext.specialCondition = 'NEGATE_CURSE'; break;
                case 'gatinho_bonus': newContext.flatPoints += 80 * effectMultiplier; break;
                case 'gatinho_contador': newContext.flatPoints += newContext.dice3Value * 30; break;
                case 'gatinho_espelhado': newContext.specialCondition = 'MIRROR'; break;
                case 'gatinho_ajustador': if (initialContext.finalSum < 6 || initialContext.finalSum > 12) newContext.finalSum = 9; break;
                case 'gatinho_amortecedor': newContext.specialCondition = 'CUSHION'; break;
                case 'gatinho_barreira': if (initialContext.finalSum > 12) newContext.finalSum = 12; break;
                case 'gatinho_piso': if (initialContext.finalSum < 6) newContext.finalSum = 6; break;
                case 'gatinho_conversor': newContext.specialCondition = 'CONVERT_TO_120'; break;
                case 'gatinho_trapaceiro': newContext.finalSum = initialContext.initialSum; break;
                case 'gatinho_eletrizante': if (newContext.finalSum === 8 || newContext.finalSum === 10) newContext.specialCondition = 'ELECTRIC_BOOST'; break;
                case 'gatinho_protetor': newContext.specialCondition = 'PROTECTOR'; break;
                case 'gatinho_sortudo':
                    if (initialContext.initialSum === 7) {
                        newContext.dice3Value = 6;
                        newContext.finalSum = newContext.operation === 'add' ? initialContext.initialSum + 6 : initialContext.initialSum - 6;
                    }
                    break;
                case 'gatinho_explosivo': if (newContext.finalSum === 7 || newContext.finalSum === 11) newContext.flatPoints += 250; break;
                case 'gatinho_milagroso': if (initialContext.finalSum < 6 || initialContext.finalSum > 12) newContext.specialCondition = 'MIRACLE'; break;
                case 'gatinho_equilibrio': if (initialContext.initialSum === 7) newContext.specialCondition = 'NO_NEGATIVE_POINTS'; break;
                case 'gatinho_foguinho':
                    if (newContext.finalSum === 6 || newContext.finalSum === 12) {
                        let sixes = 0;
                        if (this.dice1Value === 6) sixes++;
                        if (this.dice2Value === 6) sixes++;
                        if (newContext.dice3Value === 6) sixes++;
                        newContext.flatPoints += sixes * 40;
                    }
                    break;
                case 'gatinho_professor': professorIsActive = true; break;
            }
        }

        // Post-loop synergies
        const mochiCardsPlayed = playedCards.filter(c => c.name.toLowerCase().includes('mochi'));
        if (playedIds.includes('mochi_gigante')) {
            newContext.flatPoints += mochiCardsPlayed.length * 15;
        }
        if (playedIds.includes('gatinho_apostador') && newContext.initialSum === 7) {
            newContext.specialCondition = 'GAMBLER';
        }

        return newContext;
    }

    // ------------------------------------------------------------ card phase

    /**
     * Points the round would give with these cards played (no randomness, no side effects).
     * Includes the Arranhador de Sinergia bonus, like handleRollResult.
     */
    roundTotal(cards: Card[]): { points: number; gamble: boolean } {
        const ctx = this.calculateFinalContext(cards, this.initialRoundContext);
        let points = this.getPointsForOutcome(ctx, false, true);
        const gamble = ctx.specialCondition === 'GAMBLER' && ctx.initialSum === 7 && points > 0;
        if (this.hasRelic('synergy_scratcher') && cards.length >= 3) points += 50;
        return { points, gamble };
    }

    formatDelta(delta: number) {
        if (delta === 0) return { text: '0', color: NEUTRAL };
        return { text: delta > 0 ? `+${delta}` : `−${-delta}`, color: delta > 0 ? POSITIVE : NEGATIVE };
    }

    /**
     * What playing this card ADDS to the round (difference between the round
     * with and without it), plus a detail line for the confirmation dialog.
     */
    previewForCard(card: Card): { text: string; color: string; detail: string } {
        const currentTotalScore = this.registry.get('totalScore');
        const before = this.roundTotal(this.playedCardsThisRound);
        const after = this.roundTotal([...this.playedCardsThisRound, card]);
        const fb = this.formatPoints(before.points).text;
        const fa = this.formatPoints(after.points).text;
        const detail = `Jogada: ${fb} → ${fa}`;
        switch (card.id) {
            case 'jubileu': return { text: '🎲 Rolar', color: '#C77700', detail: 'Rola o 3º dado de novo' };
            case 'sakura': return { text: `+${Math.floor(currentTotalScore * 0.1)} total`, color: POSITIVE, detail: 'Somado direto à sua pontuação' };
            case 'gatinho_supremo': return { text: `+${currentTotalScore} total`, color: POSITIVE, detail: 'Somado direto à sua pontuação' };
            case 'rei_gatinho': return { text: 'VITÓRIA!', color: '#C77700', detail: 'Completa a meta da fase' };
        }
        if (after.gamble && !before.gamble) {
            return { text: '🎰 x3 ou 0', color: '#C77700', detail: `50%: ${this.formatPoints(after.points * 3).text} • 50%: 0` };
        }
        const delta = after.points - before.points;
        const f = this.formatDelta(delta);
        let extraRoll = card.id === 'gatinho_escudo';
        if (card.id === 'zuko') {
            const sim = this.calculateFinalContext([...this.playedCardsThisRound, card], this.initialRoundContext);
            extraRoll = sim.finalSum === 6 || sim.finalSum === 12;
        }
        if (extraRoll) {
            return delta === 0
                ? { text: '+1 🎲', color: '#5E35B1', detail: `+1 lançamento • ${detail}` }
                : { text: `${f.text} +1🎲`, color: f.color, detail: `+1 lançamento • ${detail}` };
        }
        return { ...f, detail: delta === 0 ? `Sem efeito nesta jogada • ${detail}` : detail };
    }

    presentCardChoice(deal = false) {
        if (this.isModalOpen) return;
        const { width, height } = this.cameras.main;
        const cx = width / 2;
        this.handLayer.removeAll(true);

        this.hintText.setText(this.currentHand.length === 0 ? 'Sem cartas para jogar.' : 'Toque numa carta para jogá-la');

        const n = this.currentHand.length;
        const cardW = 92;
        const cardH = Math.round(cardW * CARD_RATIO);
        const area = width - 24;
        const step = n > 1 ? Math.min(cardW + 8, (area - cardW) / (n - 1)) : 0;
        const startX = cx - (step * (n - 1)) / 2;
        const baseY = 512;

        this.currentHand.forEach((card, i) => {
            const x = startX + i * step;
            const angle = (i - (n - 1) / 2) * 4;
            const y = baseY + Math.abs(i - (n - 1) / 2) * 5;
            const holder = this.add.container(x, y);
            this.handPositions[card.id] = { x, y: y - cardH / 2 };
            const view = cardView(this, card, cardW, { glow: true });
            const preview = this.previewForCard(card);
            const tag = this.add.container(0, cardH / 2 + 8);
            tag.add(panel(this, 0, 0, Math.min(step + 6, 84), 24, { radius: 12, fill: '#FFFFFF', stroke: preview.color, strokeWidth: 2 }));
            tag.add(txt(this, 0, 0, preview.text, preview.text.length > 7 ? 11 : 13, preview.color));
            holder.add([view, tag]);
            holder.setAngle(angle).setSize(cardW, cardH).setInteractive({ useHandCursor: true });

            holder.on('pointerover', () => {
                if (this.isModalOpen) return;
                SoundManager.play('hover', { pitch: 0.8 + i * 0.1 });
                this.handLayer.bringToTop(holder);
                this.tweens.add({ targets: holder, y: y - 18, angle: 0, scale: 1.08, duration: 140, ease: 'Back.easeOut' });
            });
            holder.on('pointerout', () => {
                this.tweens.add({ targets: holder, y, angle, scale: 1, duration: 140 });
                this.currentHand.forEach((_, j) => this.handLayer.bringToTop(this.handLayer.list[j] as any));
            });
            holder.on('pointerdown', () => {
                if (this.isModalOpen || this.busy) return;
                if (this.tutAllowCard !== undefined && this.tutAllowCard !== card.id) { this.tutDenied(); return; }
                SoundManager.play('card');
                this.showPlayConfirmationModal(card, preview);
            });

            if (deal) {
                holder.setPosition(cx, height + 100).setAngle(0);
                this.tweens.add({ targets: holder, x, y, angle, duration: 380, delay: i * 70, ease: 'Back.easeOut', onStart: () => SoundManager.play('deal', { pitch: 0.8 + i * 0.12 }) });
            }
            this.handLayer.add(holder);
        });

        const total = this.roundTotal(this.playedCardsThisRound);
        const points = total.points;
        const f = this.formatPoints(points);
        const finishLabel = total.gamble ? `Finalizar  🎰 ${this.formatPoints(points * 3).text} ou 0` : `Finalizar  ${f.text}`;
        const finish = button(this, cx, height - 42, finishLabel, () => {
            if (this.isModalOpen || this.busy) return;
            if (!this.tutAllowFinish) { this.tutDenied(); return; }
            this.coach.hide();
            this.busy = true;
            this.handLayer.removeAll(true);
            this.hintText.setText('');
            this.handleRollResult();
        }, { w: 250, h: 56, style: points > 0 ? 'green' : points < 0 ? 'red' : 'gray', fontSize: 22 });
        this.handLayer.add(finish);
        if (deal) {
            finish.setAlpha(0);
            this.tweens.add({ targets: finish, alpha: 1, duration: 300, delay: n * 70 + 200 });
            if (this.tutorial) this.time.delayedCall(n * 70 + 450, () => this.tutOnHand());
        }

        // Cards already played this round
        this.playedRow.removeAll(true);
        const pw = 28;
        this.playedCardsThisRound.forEach((card, i) => {
            const v = cardView(this, card, pw, { shadow: false });
            v.setPosition(-150 + pw / 2 + i * (pw - 6), 0).setAngle(-4 + i * 2);
            this.playedRow.add(v);
        });
    }

    applyCardAndContinue(card: Card) {
        if (this.isModalOpen) return;
        SoundManager.play('activate');
        // Handle instant effects that don't fit the recalculation model
        switch (card.id) {
            case 'sakura': this.registry.set('totalScore', Math.floor(this.registry.get('totalScore') * 1.1)); break;
            case 'gatinho_supremo': this.registry.set('totalScore', this.registry.get('totalScore') * 2); break;
            case 'rei_gatinho': this.registry.set('totalScore', Math.max(this.registry.get('totalScore'), this.registry.get('stageGoal'))); break;
            case 'zuko': {
                const tempContext = this.calculateFinalContext([...this.playedCardsThisRound, card], this.initialRoundContext);
                if (tempContext.finalSum === 6 || tempContext.finalSum === 12) {
                    this.registry.set('totalRollsLeft', this.registry.get('totalRollsLeft') + 1);
                }
                break;
            }
            case 'gatinho_escudo':
                this.registry.set('totalRollsLeft', this.registry.get('totalRollsLeft') + 1);
                break;
        }

        let consumeCard = true;
        if (this.hasRelic('infinite_mochi_bowl') && isMochi(card) && !this.firstMochiPlayedThisTurn) {
            this.firstMochiPlayedThisTurn = true;
            consumeCard = false;
        }
        if (consumeCard) {
            const deck: Card[] = this.registry.get('playerDeck');
            const idx = deck.findIndex(c => c.id === card.id);
            if (idx > -1) {
                deck.splice(idx, 1);
                this.registry.set('playerDeck', deck);
            }
        }
        const handIdx = this.currentHand.findIndex(c => c.id === card.id);
        if (handIdx > -1) this.currentHand.splice(handIdx, 1);
        this.playedCardsThisRound.push(card);

        // Fly the card onto the table
        const { width, height } = this.cameras.main;
        const flyer = cardView(this, card, 92, { glow: true }).setPosition(width / 2, height / 2).setDepth(950);
        this.tweens.add({
            targets: flyer, x: width / 2 - 150 + 14 + (this.playedCardsThisRound.length - 1) * 22, y: TRAY_Y - 108, scale: 0.3, duration: 380, ease: 'Cubic.easeIn',
            onComplete: () => { burst(this, flyer.x, flyer.y, { count: 14 }); shockwave(this, flyer.x, flyer.y, RARITY[card.rarity].color, 1.2); SoundManager.play('land', { pitch: 1.6, volume: 0.5 }); flyer.destroy(); },
        });

        this.displayedScore = this.registry.get('totalScore');
        this.updateUI();

        if (card.id === 'jubileu') {
            this.handLayer.removeAll(true);
            this.hintText.setText('');
            this.rollThirdDice(this.initialRoundContext.initialSum, this.initialRoundContext.operation, true);
            return;
        }

        this.currentRoundContext = this.calculateFinalContext(this.playedCardsThisRound, this.initialRoundContext);
        this.showEquation(this.currentRoundContext);
        this.presentCardChoice();
        if (this.tutorial) this.time.delayedCall(450, () => this.tutOnPlayed(card));
    }

    handleRollResult() {
        this.showCardActivations(() => {
            const oldScore = this.registry.get('totalScore');
            let pointsChange = this.getPointsForOutcome(this.currentRoundContext, true);
            if (this.hasRelic('synergy_scratcher') && this.playedCardsThisRound.length >= 3) pointsChange += 50;

            const newScore = Math.max(0, oldScore + pointsChange);
            this.registry.set('totalScore', newScore);
            this.animateScoreChange(pointsChange, oldScore, newScore, () => {
                this.updateUI();
                this.checkGameState();
            });
        });
    }

    showCardActivations(onComplete: () => void) {
        const activeCards: { card: Card, text: string }[] = [];
        const context = this.currentRoundContext;
        this.playedCardsThisRound.forEach(card => {
            switch (card.id) {
                case 'kiko': if (context.finalSum === 6 || context.finalSum === 12) activeCards.push({ card, text: 'Ganhos x2!' }); break;
                case 'shin': if (context.initialSum === 7) activeCards.push({ card, text: '3º Dado Anulado!' }); break;
                case 'zuko': if (context.finalSum === 6 || context.finalSum === 12) activeCards.push({ card, text: '+1 Lançamento!' }); break;
                case 'gatinho_foguinho': if (context.finalSum === 6 || context.finalSum === 12) activeCards.push({ card, text: 'Foguinho Ativado!' }); break;
                case 'gatinho_explosivo': if (context.finalSum === 7 || context.finalSum === 11) activeCards.push({ card, text: '+250 Pontos!' }); break;
                case 'gatinho_eletrizante': if (context.finalSum === 8 || context.finalSum === 10) activeCards.push({ card, text: 'Ganhos +50%!' }); break;
            }
        });
        if (activeCards.length === 0) { onComplete(); return; }

        const { width, height } = this.cameras.main;
        activeCards.forEach(({ card, text }, index) => {
            this.time.delayedCall(index * 750, () => {
                SoundManager.play('activate');
                const c = this.add.container(width / 2, height / 2 - 30).setDepth(960).setScale(0.3).setAlpha(0);
                const rays = this.add.image(0, 0, 'fx_rays').setTint(RARITY[card.rarity].color).setScale(1.3).setAlpha(0.7);
                this.tweens.add({ targets: rays, angle: 180, duration: 1200 });
                const v = cardView(this, card, 130, { glow: true });
                const label = txt(this, 0, 110, text, 24, '#C77700', { stroke: '#FFFFFF', strokeThickness: 7 });
                c.add([rays, v, label]);
                burst(this, width / 2, height / 2 - 30, { count: 20 });
                this.tweens.add({
                    targets: c, alpha: 1, scale: 1, duration: 260, ease: 'Back.easeOut',
                    onComplete: () => this.tweens.add({
                        targets: c, alpha: 0, scale: 0.6, delay: 380, duration: 180,
                        onComplete: () => {
                            c.destroy();
                            if (index === activeCards.length - 1) this.time.delayedCall(120, onComplete);
                        },
                    }),
                });
            });
        });
    }

    animateScoreChange(pointsChange: number, oldScore: number, newScore: number, onComplete: () => void) {
        const cx = this.cameras.main.width / 2;
        const target = this.scoreChip;
        if (pointsChange !== 0) {
            SoundManager.play(pointsChange > 0 ? 'win' : 'lose');
            const f = this.formatPoints(pointsChange);
            const ft = floatText(this, cx, TRAY_Y + 20, f.text, f.color, pointsChange >= 200 ? 54 : 44);
            if (pointsChange >= 200) gradientText(ft, GOLD);
            if (pointsChange > 0) {
                // coins flying to the score chip
                const n = Phaser.Math.Clamp(Math.round(pointsChange / 20), 3, 12);
                for (let i = 0; i < n; i++) {
                    const coin = this.add.image(cx + Phaser.Math.Between(-60, 60), TRAY_Y + Phaser.Math.Between(-20, 40), 'fx_coin').setScale(0.5).setDepth(955);
                    this.tweens.add({
                        targets: coin, x: target.x - 30, y: target.y, scale: 0.3, duration: 500, delay: 250 + i * 50, ease: 'Cubic.easeIn',
                        onComplete: () => {
                            coin.destroy();
                            SoundManager.play('coin', { pitch: 1 + i * 0.06, volume: 0.6 });
                            burst(this, target.x - 30, target.y, { count: 4, speed: [40, 90], scale: [0.35, 0], lifespan: 300 });
                            this.tweens.add({ targets: target, scale: 1.12, duration: 60, yoyo: true });
                        },
                    });
                }
            } else {
                this.cameras.main.shake(250, 0.01);
                screenPulse(this, 0xE53935, 1, 0.45);
                this.tweens.add({ targets: target, x: target.x + 6, duration: 50, yoyo: true, repeat: 3 });
                this.scoreText.setColor(NEGATIVE);
                this.time.delayedCall(900, () => this.scoreText.setColor(INK));
            }
        }
        this.tweens.addCounter({
            from: oldScore, to: newScore, duration: 900, delay: pointsChange > 0 ? 300 : 0, ease: 'Cubic.easeOut',
            onUpdate: tw => {
                this.displayedScore = tw.getValue() ?? newScore;
                this.scoreText.setText(Math.floor(this.displayedScore).toLocaleString('pt-BR'));
                this.updateProgressBar();
                if (pointsChange !== 0) SoundManager.play('tick', { pitch: pointsChange > 0 ? 0.8 + tw.progress * 0.8 : 1.2 - tw.progress * 0.5 });
            },
            onComplete: () => {
                this.displayedScore = newScore;
                if (pointsChange > 0) {
                    burst(this, this.progressCat.x, this.progressCat.y, { count: 12, speed: [60, 160], tint: [0xFFD54F, 0xFFFFFF] });
                    this.tweens.add({ targets: this.progressCat, y: this.progressCat.y - 10, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
                }
                this.time.delayedCall(250, onComplete);
            },
        });
    }

    checkGameState() {
        if (this.tutorial) { this.tutOnRoundEnd(); return; }
        const totalScore = this.registry.get('totalScore');
        const goal = this.registry.get('stageGoal');
        const totalRollsLeft = this.registry.get('totalRollsLeft');
        const phase = this.registry.get('currentPhase');

        if (totalScore >= goal) {
            this.busy = true;
            SoundManager.play(phase === FINAL_PHASE ? 'victory' : 'fanfare');
            confetti(this);
            if (phase === FINAL_PHASE) {
                this.cameras.main.flash(500, 255, 215, 0);
                banner(this, 'VITÓRIA!', '#F7B733', 'Você chegou a 10.000 pontos!');
                this.time.delayedCall(2800, () => goTo(this, 'GameWonScene'));
                return;
            }
            this.cameras.main.flash(400, 255, 255, 220);
            banner(this, 'META ATINGIDA!', '#2E9E6B', 'Hora de ir às compras 🛍️');
            this.time.delayedCall(2600, () => goTo(this, 'ShopScene'));
        } else if (totalRollsLeft <= 0) {
            this.busy = true;
            if (this.hasRelic('seven_lives_collar') && !this.registry.get('sevenLivesUsed')) {
                this.registry.set('sevenLivesUsed', true);
                this.registry.set('totalScore', Math.floor(totalScore / 2));
                this.registry.set('totalRollsLeft', STARTING_ROLLS);
                this.cameras.main.flash(500, 255, 255, 255);
                SoundManager.play('revive');
                burst(this, this.cameras.main.width / 2, this.cameras.main.height / 2, { texture: 'fx_heart', count: 24, tint: [0xF06292, 0xF8BBD0], scale: [0.8, 0], lifespan: 1200 });
                banner(this, 'SEGUNDA CHANCE!', '#E0475B', 'A Coleira de Sete Vidas te salvou ❤️');
                this.time.delayedCall(2600, () => goTo(this, 'PhaseIntroScene'));
                return;
            }
            this.cameras.main.shake(400, 0.012);
            SoundManager.play('lose');
            screenPulse(this, 0xE53935, 2, 0.6);
            banner(this, 'FALHOU!', '#E0475B', 'Seus lançamentos acabaram');
            this.time.delayedCall(2300, () => goTo(this, 'GameOverScene'));
        } else {
            this.busy = false;
            this.startNewRoll();
        }
    }

    // ------------------------------------------------------------ tutorial

    tutDenied() {
        SoundManager.play('denied');
        this.cameras.main.shake(120, 0.004);
    }

    async tutIntro() {
        const { width, height } = this.cameras.main;
        const cx = width / 2;
        const next = [{ label: 'Próximo ▶' }];
        await this.coach.say({ y: 330, buttons: [{ label: 'Vamos lá! ▶' }], text: 'Oi! Eu sou o Gato Guia 🐾\nVou te ensinar a jogar numa partida de treino rapidinha.' });
        await this.coach.say({ y: 250, buttons: next, focus: { x: cx, y: 64, w: 380, h: 44 },
            text: 'Aqui em cima ficam:\n🎲 lançamentos que restam\n⭐ seus pontos\n🎯 a meta da fase' });
        await this.coach.say({ y: 260, buttons: next, focus: { x: cx, y: 136, w: 324, h: 34 },
            text: 'Esta barra mostra quanto falta para a meta. Chegue na meta antes de acabarem os lançamentos para passar de fase!' });
        await this.coach.say({ y: 380, buttons: [{ label: 'Rolar os dados 🎲' }], focus: { x: cx, y: height - 52, w: 396, h: 130 },
            text: 'Este é o seu Time: as cartas de gatinho do seu baralho. Toque numa carta a qualquer hora para ver o que ela faz.' });
        this.startNewRoll();
    }

    async tutOnChoice() {
        const cx = this.cameras.main.width / 2;
        const sum = this.dice1Value + this.dice2Value;
        if (this.tutRound === 0) {
            await this.coach.say({ y: 520, buttons: [{ label: 'Próximo ▶' }], focus: { x: cx, y: TRAY_Y, w: 370, h: 190 },
                text: `Os dois dados brancos deram ${this.dice1Value} + ${this.dice2Value} = ${sum}.\nAgora vem o 3º dado (rosa). Você escolhe se ele vai SOMAR ou SUBTRAIR... antes de saber quanto ele vale!` });
            await this.coach.say({ y: 330, buttons: [{ label: 'Entendi ▶' }],
                text: 'O objetivo é terminar entre 6 e 12:\n6 ou 12 → 120 pts\n7 ou 11 → 100 pts\n8 ou 10 → 80 pts\n9 → 60 pts\nMenos de 6 ou mais de 12 → perde 40' });
            this.tutForceOp = 'subtract';
            this.coach.say({ y: 0, arrow: { x: cx + 75, y: 440 },
                text: `Com ${sum}, somar pode passar de 12. Subtrair é mais seguro: toque em Subtrair.` });
        } else {
            this.coach.say({ y: 0,
                text: `Soma ${sum}! Se somar, o resultado provavelmente passa de 12...\nAgora a escolha é sua: Somar ou Subtrair?` });
        }
    }

    async tutOnHand() {
        const { width, height } = this.cameras.main;
        const cx = width / 2;
        const ctx = this.currentRoundContext;
        const sum = ctx.finalSum;
        const handFocus = { x: cx, y: 520, w: 392, h: 150 };
        if (this.tutRound === 0) {
            this.tutAllowCard = null;
            this.tutAllowFinish = false;
            await this.coach.say({ y: 520, buttons: [{ label: 'Próximo ▶' }], focus: { x: cx, y: TRAY_Y, w: 370, h: 190 },
                text: `${ctx.initialSum} − ${ctx.dice3Value} = ${sum}: PERFEITO! 6 e 12 valem o máximo: 120 pontos.` });
            await this.coach.say({ y: 260, buttons: [{ label: 'Próximo ▶' }], focus: handFocus,
                text: 'Depois dos dados você pode usar cartas da sua mão para mudar o resultado.\nA etiqueta embaixo de cada carta mostra quanto ela muda a jogada.' });
            this.tutAllowCard = 'kiko';
            const pos = this.handPositions['kiko'] ?? { x: cx, y: 450 };
            this.coach.say({ y: 0, arrow: { x: pos.x, y: pos.y - 4 },
                text: 'O Kiko dobra os ganhos quando a soma é 6 ou 12: +120 pontos! Toque no Kiko e depois em Usar.' });
        } else {
            this.tutAllowCard = undefined;
            this.tutAllowFinish = true;
            if (sum < 6 || sum > 12) {
                await this.coach.say({ y: 230, buttons: [{ label: 'Próximo ▶' }], focus: handFocus,
                    text: `Ops, deu ${sum}: fora da faixa, perderia 40 pontos 😿\nMas as cartas salvam! O Gatinho Escudo anula a perda e ainda te dá +1 lançamento.` });
                this.coach.say({ y: 0, text: 'Use o Gatinho Escudo (ou outra carta) e toque em Finalizar.' });
            } else {
                await this.coach.say({ y: 230, buttons: [{ label: 'Próximo ▶' }], focus: handFocus,
                    text: `Boa! ${sum} vale ${this.formatPoints(this.roundTotal([]).points).text} pontos.\nOlhe as etiquetas: uma carta com 0 não muda nada, e algumas até tiram pontos. Nem toda carta ajuda!` });
                this.coach.say({ y: 0, text: 'Use uma carta se quiser e toque em Finalizar para marcar os pontos.' });
            }
        }
    }

    tutOnPlayed(card: Card) {
        if (this.tutRound !== 0 || card.id !== 'kiko') return;
        const { height } = this.cameras.main;
        this.tutAllowCard = null;
        this.tutAllowFinish = true;
        this.coach.say({ y: 0, arrow: { x: this.cameras.main.width / 2, y: height - 74 },
            text: 'Carta usada! Atenção: cartas jogadas saem do seu baralho, então use com sabedoria.\nAgora toque em Finalizar para marcar os pontos.' });
    }

    async tutOnRoundEnd() {
        const { width } = this.cameras.main;
        const cx = width / 2;
        const score: number = this.registry.get('totalScore');
        if (this.tutRound === 0) {
            await this.coach.say({ y: 330, buttons: [{ label: 'Próxima rodada 🎲' }], focus: { x: cx, y: 100, w: 384, h: 110 },
                text: `+${score} pontos! A barra andou. Cada rodada gasta 1 🎲 lançamento.\nVamos de novo: desta vez a decisão é sua!` });
            this.tutRound = 1;
            this.tutAllowCard = undefined;
            this.tutAllowFinish = true;
            this.busy = false;
            this.startNewRoll();
            return;
        }
        this.busy = true;
        const goal: number = this.registry.get('stageGoal');
        if (score >= goal) {
            SoundManager.play('fanfare');
            confetti(this);
            await this.coach.say({ y: 330, buttons: [{ label: 'Próximo ▶' }],
                text: `Meta atingida: ${score} de ${goal}! 🎉\nNo jogo de verdade, agora você iria para a próxima fase.` });
        } else {
            await this.coach.say({ y: 330, buttons: [{ label: 'Próximo ▶' }],
                text: `Fez ${score} de ${goal} pontos. Sem problema, é só treino!\nNo jogo de verdade, acabar os lançamentos antes da meta é fim de jogo.` });
        }
        await this.coach.say({ y: 330, buttons: [{ label: 'Próximo ▶' }],
            text: '🛍️ Ao passar de fase você vai à Loja e gasta seus pontos em novas cartas e relíquias.\nRelíquias ficam com você o jogo todo e dão poderes permanentes.' });
        await this.coach.say({ y: 330, buttons: [{ label: 'Próximo ▶' }],
            text: '📜 Algumas fases têm condições especiais, escritas embaixo do placar: bônus (como pontos em dobro) ou maldições (como perder o dobro).' });
        const choice = await this.coach.say({ y: 330, buttons: [{ label: '▶ Jogar', style: 'pink' }, { label: 'Menu', style: 'gray' }],
            text: '🏆 São 35 fases, e a meta final é 10.000 pontos.\nAgora é com você. Boa sorte! 🍀' });
        resetRun(this.registry);
        goTo(this, choice === 0 ? 'PhaseIntroScene' : 'MainMenuScene');
    }

    // ------------------------------------------------------------ modals

    openModal(w: number, h: number, title: string, accent: number) {
        this.openModals++;
        return modal(this, w, h, title, accent, () => { this.openModals--; });
    }

    openDeckViewer() {
        SoundManager.play('click');
        const deck: Card[] = this.registry.get('playerDeck') || [];
        const relics: Relic[] = this.registry.get('playerRelics') || [];
        const m = this.openModal(350, 560, `Seu Baralho (${deck.length})`, 0xF06292);

        const relicH = relics.length > 0 ? 80 : 0;
        const areaW = 300, areaH = 410 - relicH;
        let cols = 4, w = 0;
        for (; cols <= 8; cols++) {
            w = (areaW - (cols - 1) * 8) / cols;
            const rows = Math.ceil(deck.length / cols);
            if (rows * (w * CARD_RATIO + 8) <= areaH) break;
        }
        const h = w * CARD_RATIO;
        const top = -235;
        deck.forEach((card, i) => {
            const col = i % cols, row = Math.floor(i / cols);
            const v = cardView(this, card, w, { shadow: false });
            v.setPosition(-areaW / 2 + w / 2 + col * (w + 8), top + h / 2 + row * (h + 8));
            v.setInteractive({ useHandCursor: true });
            v.on('pointerdown', () => this.showInfoModal(card));
            v.setScale(0);
            this.tweens.add({ targets: v, scale: 1, duration: 220, delay: 120 + i * 25, ease: 'Back.easeOut' });
            m.box.add(v);
        });
        if (deck.length === 0) m.box.add(txt(this, 0, -60, 'Seu baralho está vazio 😿', 18, INK_SOFT));

        if (relics.length > 0) {
            const ry = 175 - relicH / 2 + 10;
            m.box.add(txt(this, 0, ry - 28, 'Relíquias', 16, '#8E24AA'));
            relics.forEach((relic, i) => {
                const x = (i - (relics.length - 1) / 2) * 40;
                const c = this.add.container(x, ry + 6);
                c.add(this.add.circle(0, 0, 17, 0xFFFFFF).setStrokeStyle(3, RARITY[relic.rarity].color));
                c.add(this.add.text(0, 0, relic.emoji, { fontSize: '18px' }).setOrigin(0.5));
                c.setSize(36, 36).setInteractive({ useHandCursor: true });
                c.on('pointerdown', () => this.showInfoModal(relic));
                m.box.add(c);
            });
        }
        m.box.add(button(this, 0, 240, 'Fechar', () => m.close(), { w: 160, h: 48, style: 'pink', fontSize: 20 }));
    }

    itemDetails(box: Phaser.GameObjects.Container, item: Card | Relic, artY: number, descY: number) {
        const rarity = RARITY[item.rarity];
        const art = cardView(this, item, 160, { glow: true });
        art.setPosition(0, artY);
        this.tweens.add({ targets: art, y: artY - 6, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        box.add(art);
        box.add(panel(this, 0, descY - 46, 96, 22, { radius: 11, fill: Phaser.Display.Color.IntegerToColor(rarity.color).rgba }));
        box.add(txt(this, 0, descY - 46, rarity.label.toUpperCase(), 11, '#FFFFFF', { stroke: '#00000040', strokeThickness: 3 }));
        box.add(panel(this, 0, descY, 280, 64, { radius: 16, fill: '#FFF4E6', stroke: '#F1D9C2', strokeWidth: 2 }));
        box.add(txt(this, 0, descY, item.description, 14, INK, { fontFamily: BODY_FONT, fontStyle: '800', wordWrap: { width: 260 } }));
    }

    showInfoModal(item: Card | Relic) {
        SoundManager.play('click');
        const m = this.openModal(320, 470, item.name, RARITY[item.rarity].color);
        this.itemDetails(m.box, item, -70, 132);
        m.box.add(button(this, 0, 205, 'Voltar', () => m.close(), { w: 150, h: 48, style: 'pink', fontSize: 20 }));
    }

    showPlayConfirmationModal(card: Card, preview: { text: string; color: string; detail: string }) {
        const m = this.openModal(320, 500, card.name, RARITY[card.rarity].color);
        this.itemDetails(m.box, card, -90, 112);
        m.box.add(txt(this, 0, 160, `Efeito desta carta: ${preview.text}`, 18, preview.color));
        m.box.add(txt(this, 0, 184, preview.detail, 13, INK_SOFT, { fontFamily: BODY_FONT, fontStyle: '800' }));
        m.box.add(button(this, -74, 226, 'Usar', () => {
            m.close();
            // wait until the dialog is really gone (slow devices finish the close animation later)
            const apply = () => { if (this.isModalOpen) this.time.delayedCall(40, apply); else this.applyCardAndContinue(card); };
            this.time.delayedCall(160, apply);
        }, { w: 130, h: 48, style: 'green', fontSize: 20 }));
        m.box.add(button(this, 74, 226, 'Voltar', () => m.close(), { w: 130, h: 48, style: 'pink', fontSize: 20 }));
    }
}

// ============================================================ Shop

class ShopScene extends Phaser.Scene {
    openModals = 0;
    pointsText!: Phaser.GameObjects.Text;
    coinIcon!: Phaser.GameObjects.Image;

    constructor() { super('ShopScene'); }
    get isModalOpen() { return this.openModals > 0; }

    discount(): number {
        const relics: Relic[] = this.registry.get('playerRelics') || [];
        return relics.some(r => r.id === 'bargain_amulet') ? 0.85 : 1;
    }

    create() {
        this.openModals = 0;
        enterScene(this);
        const { width, height } = this.cameras.main;
        const cx = width / 2;
        backdrop(this, 'fundo_loja', { dots: false, tint: [0xFFE082] });
        this.add.rectangle(cx, height / 2, width, height, 0xFFFFFF, 0.3);

        // Title banner
        const banner = this.add.container(cx, 52);
        banner.add(panel(this, 0, 0, 290, 62, { radius: 22, fill: ['#8FD8FA', '#4FB3E8'], edge: '#2F86B8', edgeHeight: 6, stroke: '#FFFFFF', strokeWidth: 4, gloss: true, shadow: true }));
        banner.add(txt(this, 0, -3, 'Loja de Gatinhos', 30, '#FFFFFF', { stroke: '#1F6690', strokeThickness: 6 }));
        banner.setAngle(-2);
        this.tweens.add({ targets: banner, angle: 2, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        // Wallet
        panel(this, cx - 50, 112, 190, 40, { radius: 20, fill: '#FFFFFF', stroke: '#F1D9C2', strokeWidth: 3, shadow: true });
        this.coinIcon = this.add.image(cx - 125, 112, 'fx_coin').setScale(0.6);
        this.tweens.add({ targets: this.coinIcon, scaleX: 0.15, duration: 600, yoyo: true, repeat: -1, repeatDelay: 1500, ease: 'Sine.easeInOut' });
        this.pointsText = txt(this, cx - 40, 112, '', 18, INK);
        this.refreshPoints();
        const rolls = this.registry.get('totalRollsLeft');
        chip(this, cx + 112, 112, 100, '🎲', `${rolls} +1`);

        // Items
        const items = this.generateShopItems();
        const promoIndex = Phaser.Math.Between(0, items.length - 1);
        items.forEach((card, i) => this.displayShopItem(card, i, i === promoIndex));
        const relic = this.generateShopRelic();
        if (relic) this.displayShopRelic(relic);
        else txt(this, cx, 576, 'Nenhuma relíquia hoje... volte depois! 😸', 14, INK_SOFT, { stroke: '#FFFFFF', strokeThickness: 4 });

        // Next phase
        const next = this.add.image(cx, height - 34, 'btn_proxima').setDisplaySize(160, 62).setInteractive({ useHandCursor: true });
        const base = next.scaleX;
        this.tweens.add({ targets: next, scale: base * 1.05, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        next.on('pointerdown', () => {
            if (this.isModalOpen) return;
            SoundManager.play('click');
            const relics: Relic[] = this.registry.get('playerRelics');
            if (relics.some(r => r.id === 'full_bowl')) this.registry.set('totalScore', this.registry.get('totalScore') + 50);
            this.registry.set('totalRollsLeft', this.registry.get('totalRollsLeft') + 1);
            this.registry.set('currentPhase', this.registry.get('currentPhase') + 1);
            goTo(this, 'PhaseIntroScene');
        });
    }

    refreshPoints() {
        this.pointsText.setText(`${this.registry.get('totalScore').toLocaleString('pt-BR')} pontos`);
    }

    spend(cost: number) {
        const score = this.registry.get('totalScore') - cost;
        this.registry.set('totalScore', score);
        this.refreshPoints();
        this.tweens.add({ targets: this.pointsText, scale: 1.2, duration: 90, yoyo: true });
    }

    generateShopItems(): Card[] {
        const weightedPool: Card[] = [];
        Object.values(CARD_DEFINITIONS).forEach(card => {
            const weight = card.rarity === 'Common' ? 10 : card.rarity === 'Uncommon' ? 5 : card.rarity === 'Rare' ? 2 : 1;
            for (let i = 0; i < weight; i++) weightedPool.push(card);
        });
        const selection: Card[] = [];
        const used = new Set<string>();
        while (selection.length < 4) {
            const c = weightedPool[Phaser.Math.Between(0, weightedPool.length - 1)];
            if (!used.has(c.id)) { selection.push(c); used.add(c.id); }
        }
        return selection;
    }

    generateShopRelic(): Relic | null {
        if (Math.random() < 0.5) return null;
        const owned = new Set((this.registry.get('playerRelics') as Relic[]).map(r => r.id));
        const available = Object.values(RELIC_DEFINITIONS).filter(r => !owned.has(r.id));
        if (available.length === 0) return null;
        const pool: Relic[] = [];
        available.forEach(r => {
            const weight = r.rarity === 'Common' ? 10 : r.rarity === 'Uncommon' ? 5 : r.rarity === 'Rare' ? 2 : 1;
            for (let i = 0; i < weight; i++) pool.push(r);
        });
        return pool[Phaser.Math.Between(0, pool.length - 1)];
    }

    priceTag(x: number, y: number, cost: number, original?: number) {
        const affordable = this.registry.get('totalScore') >= cost;
        const c = this.add.container(x, y);
        c.add(panel(this, 0, 0, 118, 30, {
            radius: 15, fill: affordable ? ['#FFE38A', '#F7B733'] : ['#E8DFD8', '#CFC3BA'],
            edge: affordable ? '#C98A06' : '#A39488', edgeHeight: 4, stroke: '#FFFFFF', strokeWidth: 2, gloss: true,
        }));
        c.add(this.add.image(-42, -2, 'fx_coin').setScale(0.4));
        c.add(txt(this, 8, -2, `${cost}`, 16, affordable ? '#7A4A00' : '#7D7068'));
        if (original && original !== cost) {
            const old = txt(this, 8, -26, `${original}`, 12, NEGATIVE, { stroke: '#FFFFFF', strokeThickness: 4 });
            c.add(old);
            const strike = this.add.rectangle(8, -26, old.width, 2, 0xE0475B);
            c.add(strike);
        }
        return c;
    }

    notEnough(target: Phaser.GameObjects.Container) {
        SoundManager.play('denied');
        floatText(this, target.x, target.y - 40, 'Pontos insuficientes', NEGATIVE, 18);
        this.tweens.add({ targets: target, x: target.x + 6, duration: 50, yoyo: true, repeat: 3 });
    }

    displayShopItem(card: Card, index: number, promo: boolean) {
        const cx = this.cameras.main.width / 2;
        const col = index % 2, row = Math.floor(index / 2);
        const x = cx + (col === 0 ? -86 : 86);
        const y = 238 + row * 178;
        const original = Math.floor(card.cost * this.discount());
        const cost = promo ? Math.floor(original * 0.75) : original;

        const slot = this.add.container(x, y);
        slot.add(panel(this, 0, 14, 156, 172, { radius: 24, fill: 'rgba(255,255,255,0.75)', stroke: '#FFFFFF', strokeWidth: 3, shadow: true }));
        const view = cardView(this, card, 104, { glow: true });
        view.setPosition(0, 0);
        slot.add(view);
        const tag = this.priceTag(0, 84, cost, promo ? original : undefined);
        slot.add(tag);
        if (promo) {
            const b = this.add.container(46, -64).setAngle(12);
            b.add(panel(this, 0, 0, 74, 24, { radius: 8, fill: ['#FF6B6B', '#E0475B'], stroke: '#FFFFFF', strokeWidth: 2 }));
            b.add(txt(this, 0, 0, '-25%!', 13, '#FFFFFF'));
            this.tweens.add({ targets: b, scale: 1.12, duration: 500, yoyo: true, repeat: -1 });
            slot.add(b);
        }
        this.tweens.add({ targets: view, y: -5, duration: 1300 + index * 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        slot.setSize(156, 172).setInteractive({ useHandCursor: true });
        slot.on('pointerover', () => this.tweens.add({ targets: slot, scale: 1.04, duration: 120 }));
        slot.on('pointerout', () => this.tweens.add({ targets: slot, scale: 1, duration: 120 }));
        slot.on('pointerdown', () => {
            if (this.isModalOpen) return;
            if (this.registry.get('totalScore') < cost) { this.notEnough(slot); return; }
            this.showBuyConfirmationModal(card, 'Card', cost, () => {
                SoundManager.play('buy');
                this.spend(cost);
                const deck = this.registry.get('playerDeck');
                deck.push(card);
                this.registry.set('playerDeck', deck);
                coinBurst(this, x, y);
                shockwave(this, x, y, RARITY[card.rarity].color, 2);
                burst(this, x, y, { count: 18 });
                this.markSold(slot, view, tag, 'COMPRADO!');
            });
        });
    }

    markSold(slot: Phaser.GameObjects.Container, art: Phaser.GameObjects.GameObject, tag: Phaser.GameObjects.Container, label: string) {
        slot.disableInteractive();
        this.tweens.killTweensOf(art);
        (art as any).setAlpha(0.4);
        tag.setVisible(false);
        const stamp = txt(this, 0, 10, label, 22, NEGATIVE, { stroke: '#FFFFFF', strokeThickness: 6 }).setAngle(-14).setScale(2.5).setAlpha(0);
        slot.add(stamp);
        this.tweens.add({ targets: stamp, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
        // refresh other price tags (affordability may have changed)
    }

    displayShopRelic(relic: Relic) {
        const cx = this.cameras.main.width / 2;
        const y = 576;
        const cost = Math.floor(relic.cost * this.discount());
        const rarity = RARITY[relic.rarity];
        const c = this.add.container(cx, y);
        c.add(panel(this, 0, 0, 350, 92, { radius: 26, fill: ['#FFFFFF', '#F6ECFA'], stroke: Phaser.Display.Color.IntegerToColor(rarity.color).rgba, strokeWidth: 4, shadow: true }));
        const glow = this.add.image(-130, 0, 'fx_glow').setTint(rarity.color).setDisplaySize(110, 110).setAlpha(0.6);
        this.tweens.add({ targets: glow, alpha: 0.25, duration: 900, yoyo: true, repeat: -1 });
        const icon = this.add.text(-130, 0, relic.emoji, { fontSize: '40px' }).setOrigin(0.5);
        this.tweens.add({ targets: icon, angle: { from: -8, to: 8 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        const badge = this.add.container(0, -46);
        badge.add(panel(this, 0, 0, 150, 24, { radius: 12, fill: Phaser.Display.Color.IntegerToColor(rarity.color).rgba, stroke: '#FFFFFF', strokeWidth: 2 }));
        badge.add(txt(this, 0, 0, `★ RELÍQUIA ${rarity.label.toUpperCase()} ★`, 10, '#FFFFFF', { stroke: '#00000040', strokeThickness: 3 }));
        const name = this.add.text(-86, -18, relic.name, { fontFamily: FONT, fontSize: '16px', color: rarity.hex }).setOrigin(0, 0.5);
        const desc = this.add.text(-86, 6, relic.description, { fontFamily: BODY_FONT, fontSize: '11px', fontStyle: '800', color: INK, wordWrap: { width: 160 } }).setOrigin(0, 0.5);
        const tag = this.priceTag(112, 22, cost);
        tag.setScale(0.85);
        c.add([glow, icon, name, desc, tag, badge]);

        c.setSize(350, 92).setInteractive({ useHandCursor: true });
        c.on('pointerdown', () => {
            if (this.isModalOpen) return;
            if (this.registry.get('totalScore') < cost) { this.notEnough(c); return; }
            this.showBuyConfirmationModal(relic, 'Relic', cost, () => {
                SoundManager.play('buy');
                this.spend(cost);
                const relics = this.registry.get('playerRelics');
                relics.push(relic);
                this.registry.set('playerRelics', relics);
                coinBurst(this, cx, y);
                shockwave(this, cx, y, rarity.color, 3);
                burst(this, cx, y, { count: 24, tint: [rarity.color, 0xFFFFFF] });
                this.markSold(c, icon, tag, 'ADQUIRIDO!');
            });
        });
    }

    showBuyConfirmationModal(item: Card | Relic, itemType: 'Card' | 'Relic', cost: number, onConfirm: () => void) {
        SoundManager.play('card');
        this.openModals++;
        const rarity = RARITY[item.rarity];
        const m = modal(this, 320, 500, item.name, rarity.color, () => { this.openModals--; });
        const art = cardView(this, item, 150, { glow: true }).setPosition(0, -95);
        this.tweens.add({ targets: art, y: -101, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        m.box.add(art);
        m.box.add(panel(this, 0, 60, 96, 22, { radius: 11, fill: Phaser.Display.Color.IntegerToColor(rarity.color).rgba }));
        m.box.add(txt(this, 0, 60, rarity.label.toUpperCase(), 11, '#FFFFFF', { stroke: '#00000040', strokeThickness: 3 }));
        m.box.add(panel(this, 0, 110, 280, 64, { radius: 16, fill: '#FFF4E6', stroke: '#F1D9C2', strokeWidth: 2 }));
        m.box.add(txt(this, 0, 110, item.description, 14, INK, { fontFamily: BODY_FONT, fontStyle: '800', wordWrap: { width: 260 } }));
        m.box.add(this.add.image(-62, 165, 'fx_coin').setScale(0.5));
        m.box.add(txt(this, 8, 165, `${cost} pontos`, 20, '#C77700'));
        m.box.add(button(this, -74, 218, itemType === 'Card' ? 'Comprar' : 'Adquirir', () => { m.close(); onConfirm(); }, { w: 130, h: 48, style: 'green', fontSize: 20, sound: false }));
        m.box.add(button(this, 74, 218, 'Voltar', () => m.close(), { w: 130, h: 48, style: 'pink', fontSize: 20 }));
    }
}

// ============================================================ End screens

function buildEndScreen(scene: Phaser.Scene, won: boolean) {
    enterScene(scene);
    const { width, height } = scene.cameras.main;
    const cx = width / 2;
    backdrop(scene, 'fundo_fase', { tint: won ? [0xFFE082] : [0xB0BEC5] });

    const finalScore: number = scene.registry.get('totalScore');
    const finalPhase: number = scene.registry.get('currentPhase');
    const highScore: number = scene.registry.get('highScore') ?? 0;
    const newHighScore = finalScore > highScore;
    if (newHighScore) {
        setHighScore(finalScore);
        scene.registry.set('highScore', finalScore);
    }

    if (won) {
        SoundManager.play('victory');
        confetti(scene, 4000);
        scene.time.addEvent({ delay: 4500, loop: true, callback: () => confetti(scene, 1500) });
    } else {
        scene.time.delayedCall(350, () => SoundManager.play('gameover'));
    }

    const rays = scene.add.image(cx, 170, 'fx_rays').setScale(1.6).setAlpha(won ? 0.8 : 0.35).setTint(won ? 0xFFD54F : 0xB0BEC5);
    scene.tweens.add({ targets: rays, angle: 360, duration: 16000, repeat: -1 });
    const cat = fitImage(scene.add.image(cx, 170, 'gato_meta'), 130, 130);
    if (won) {
        scene.tweens.add({ targets: cat, y: 150, duration: 450, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
    } else {
        cat.setAngle(-12).setTint(0xD7CCC8);
        scene.tweens.add({ targets: cat, angle: 12, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        // a little tear
        const tear = scene.add.circle(cx + 24, 190, 5, 0x81D4FA);
        scene.tweens.add({ targets: tear, y: 240, alpha: 0, duration: 1200, repeat: -1, repeatDelay: 600 });
    }

    const title = txt(scene, cx, 280, won ? 'VOCÊ VENCEU!' : 'Fim de Jogo', 48, won ? '#F7B733' : '#E0475B', { stroke: '#FFFFFF', strokeThickness: 12 });
    if (won) gradientText(title, GOLD);
    title.setShadow(0, 5, 'rgba(139,90,60,0.3)', 0, true, false).setScale(0);
    scene.tweens.add({ targets: title, scale: 1, duration: 500, ease: 'Back.easeOut' });

    const card = scene.add.container(cx, 420);
    card.add(panel(scene, 0, 0, 320, 180, { radius: 28, fill: ['#FFFFFF', '#FFF7EC'], stroke: won ? '#F7B733' : '#F48FB1', strokeWidth: 5, shadow: true }));
    const rows: [string, string][] = [
        [won ? '🏆 Jogo zerado!' : '🐾 Fase alcançada', won ? `${FINAL_PHASE}/${FINAL_PHASE}` : `${finalPhase}/${FINAL_PHASE}`],
        ['⭐ Pontuação', finalScore.toLocaleString('pt-BR')],
        ['👑 Recorde', Math.max(highScore, finalScore).toLocaleString('pt-BR')],
    ];
    rows.forEach(([label, value], i) => {
        const y = -52 + i * 48;
        card.add(scene.add.text(-130, y, label, { fontFamily: FONT, fontSize: '18px', color: INK_SOFT }).setOrigin(0, 0.5));
        card.add(scene.add.text(130, y, value, { fontFamily: FONT, fontSize: '22px', color: INK }).setOrigin(1, 0.5));
        if (i < rows.length - 1) card.add(scene.add.rectangle(0, y + 24, 270, 2, 0xF1D9C2));
    });
    card.setAlpha(0).setY(460);
    scene.tweens.add({ targets: card, alpha: 1, y: 420, duration: 400, delay: 200, ease: 'Back.easeOut' });

    if (newHighScore) {
        const nr = scene.add.container(cx + 105, 104).setAngle(12);
        nr.add(panel(scene, 0, 0, 140, 34, { radius: 17, fill: ['#FFE38A', '#F7B733'], stroke: '#FFFFFF', strokeWidth: 3, gloss: true, shadow: true }));
        nr.add(txt(scene, 0, -1, 'NOVO RECORDE!', 15, '#FFFFFF', { stroke: '#8A5A00', strokeThickness: 4 }));
        scene.tweens.add({ targets: nr, scale: 1.12, duration: 350, yoyo: true, repeat: -1 });
        scene.time.addEvent({ delay: 900, loop: true, callback: () => burst(scene, nr.x, nr.y, { count: 8, speed: [60, 140] }) });
    }

    button(scene, cx, 570, 'Jogar Novamente', () => { resetRun(scene.registry); goTo(scene, 'PhaseIntroScene'); }, { w: 260, h: 60, style: won ? 'gold' : 'green', fontSize: 24 });
    button(scene, cx, 645, 'Menu Principal', () => goTo(scene, 'MainMenuScene'), { w: 220, h: 50, style: 'pink', fontSize: 20 });
}

class GameOverScene extends Phaser.Scene {
    constructor() { super('GameOverScene'); }
    create() { buildEndScreen(this, false); }
}

class GameWonScene extends Phaser.Scene {
    constructor() { super('GameWonScene'); }
    create() { buildEndScreen(this, true); }
}

// ============================================================ boot

const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 400,
        height: 700,
    },
    parent: 'game',
    backgroundColor: '#FFE9EF',
    render: { antialias: true, roundPixels: false },
    scene: [PreloadScene, MainMenuScene, PhaseIntroScene, MainGameScene, ShopScene, GameOverScene, GameWonScene],
};

const game = new Phaser.Game(config);
if (import.meta.env.DEV) Object.assign(window as any, { game, CARDS: CARD_DEFINITIONS, RELICS: RELIC_DEFINITIONS });
