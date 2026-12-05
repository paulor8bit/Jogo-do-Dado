import Phaser from 'phaser';
import { roundedTexture, RoundedOpts, SHADOW_PAD } from './sprites';
import { SoundManager } from './sound';
import type { Card, Relic, Rarity } from './data';

export const FONT = '"Fredoka One", "Fredoka", "Nunito", sans-serif';
export const BODY_FONT = '"Nunito", sans-serif';

export const INK = '#5D3A24';
export const INK_SOFT = '#8B5A3C';

export const RARITY: Record<Rarity, { color: number; hex: string; label: string }> = {
    Common: { color: 0x9CCC65, hex: '#689F38', label: 'Comum' },
    Uncommon: { color: 0x4FC3F7, hex: '#0288D1', label: 'Incomum' },
    Rare: { color: 0xBA68C8, hex: '#8E24AA', label: 'Rara' },
    Legendary: { color: 0xFFC107, hex: '#E65100', label: 'Lendária' },
};

export const POSITIVE = '#2E9E6B';
export const NEGATIVE = '#E0475B';
export const NEUTRAL = '#9C8C80';

// ---------------------------------------------------------------- text

export function txt(
    scene: Phaser.Scene, x: number, y: number, text: string, size: number,
    color = INK, extra: Phaser.Types.GameObjects.Text.TextStyle = {},
) {
    return scene.add.text(x, y, text, {
        fontFamily: FONT,
        fontSize: `${size}px`,
        color,
        align: 'center',
        ...extra,
    }).setOrigin(0.5);
}

// ---------------------------------------------------------------- panels

/** A rounded panel sprite (generated texture) centred at x,y. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, opts: RoundedOpts) {
    const key = roundedTexture(scene, Math.round(w), Math.round(h), opts);
    return scene.add.image(x, y, key).setScale(0.5);
}

// ---------------------------------------------------------------- buttons

export type ButtonStyle = 'green' | 'pink' | 'blue' | 'purple' | 'gold' | 'gray' | 'red';

const BUTTON_COLORS: Record<ButtonStyle, { top: string; bottom: string; edge: string; stroke: string }> = {
    green: { top: '#8EE4C4', bottom: '#4FB89D', edge: '#3B8C78', stroke: '#2E6E5E' },
    pink: { top: '#FFB6CF', bottom: '#F27BA2', edge: '#C9567D', stroke: '#A3405F' },
    blue: { top: '#9BDDFB', bottom: '#4FB3E8', edge: '#2F86B8', stroke: '#1F6690' },
    purple: { top: '#D7A6F0', bottom: '#A970D6', edge: '#7D4BA8', stroke: '#5E3482' },
    gold: { top: '#FFE38A', bottom: '#F7B733', edge: '#C98A06', stroke: '#8A5A00' },
    gray: { top: '#D9CFC7', bottom: '#B0A398', edge: '#857669', stroke: '#5E5149' },
    red: { top: '#FFA8A8', bottom: '#EF6F6F', edge: '#C04848', stroke: '#8F2F2F' },
};

export type Button = Phaser.GameObjects.Container & {
    label: Phaser.GameObjects.Text;
    setEnabled: (enabled: boolean) => Button;
};

export function button(
    scene: Phaser.Scene, x: number, y: number, label: string, onClick: () => void,
    opts: { w?: number; h?: number; style?: ButtonStyle; fontSize?: number; sound?: boolean } = {},
): Button {
    const w = opts.w ?? 220;
    const h = opts.h ?? 58;
    const c = BUTTON_COLORS[opts.style ?? 'green'];
    const container = scene.add.container(x, y) as Button;
    const body = panel(scene, 0, 0, w, h, {
        radius: h / 2, fill: [c.top, c.bottom], edge: c.edge, edgeHeight: 6,
        gloss: true, stroke: '#FFFFFF', strokeWidth: 3, shadow: true,
    });
    const text = txt(scene, 0, -3, label, opts.fontSize ?? 22, '#FFFFFF', {
        stroke: c.stroke, strokeThickness: 5,
    });
    container.add([body, text]);
    container.label = text;
    container.setSize(w, h).setInteractive({ useHandCursor: true });

    let enabled = true;
    container.setEnabled = (value: boolean) => {
        enabled = value;
        container.setAlpha(value ? 1 : 0.5);
        return container;
    };
    container.on('pointerover', () => {
        if (!enabled) return;
        SoundManager.play('hover');
        scene.tweens.add({ targets: container, scale: 1.05, duration: 120, ease: 'Back.easeOut' });
    });
    container.on('pointerout', () => {
        scene.tweens.add({ targets: container, scale: 1, duration: 120 });
    });
    container.on('pointerdown', () => {
        if (!enabled) return;
        if (opts.sound !== false) SoundManager.play('click');
        scene.tweens.add({
            targets: container, scale: 0.93, duration: 70, yoyo: true,
            onComplete: () => onClick(),
        });
    });
    return container;
}

/** Round icon button (used for + / -). */
export function roundButton(
    scene: Phaser.Scene, x: number, y: number, symbol: string, caption: string, style: ButtonStyle, onClick: () => void, size = 84,
) {
    const c = BUTTON_COLORS[style];
    const container = scene.add.container(x, y);
    const body = panel(scene, 0, 0, size, size, {
        radius: size / 2, fill: [c.top, c.bottom], edge: c.edge, edgeHeight: 7,
        gloss: true, stroke: '#FFFFFF', strokeWidth: 4, shadow: true,
    });
    const sym = txt(scene, 0, -6, symbol, 46, '#FFFFFF', { stroke: c.stroke, strokeThickness: 6 });
    const cap = txt(scene, 0, size / 2 + 16, caption, 16, c.stroke, { stroke: '#FFFFFF', strokeThickness: 5 });
    container.add([body, sym, cap]);
    container.setSize(size, size).setInteractive({ useHandCursor: true });
    container.on('pointerover', () => { SoundManager.play('hover'); scene.tweens.add({ targets: container, scale: 1.08, duration: 120, ease: 'Back.easeOut' }); });
    container.on('pointerout', () => scene.tweens.add({ targets: container, scale: 1, duration: 120 }));
    container.on('pointerdown', () => {
        SoundManager.play('click', { pitch: symbol === '+' ? 1.2 : 0.85 });
        burst(scene, x, y, { texture: 'fx_ring', count: 1, speed: [0, 0], scale: [0.4, 1.6], lifespan: 350, tint: [0xFFFFFF] });
        scene.tweens.add({ targets: container, scale: 0.9, duration: 70, yoyo: true, onComplete: () => onClick() });
    });
    return container;
}

// ---------------------------------------------------------------- chips

export function chip(scene: Phaser.Scene, x: number, y: number, w: number, icon: string, value: string, iconTint?: number) {
    const container = scene.add.container(x, y);
    const bg = panel(scene, 0, 0, w, 34, { radius: 17, fill: 'rgba(255,255,255,0.85)', stroke: '#FFFFFF', strokeWidth: 2 });
    const iconText = scene.add.text(-w / 2 + 18, 0, icon, { fontSize: '16px' }).setOrigin(0.5);
    if (iconTint) iconText.setTint(iconTint);
    const valueText = txt(scene, 10, 0, value, 15, INK);
    container.add([bg, iconText, valueText]);
    return { container, valueText };
}

// ---------------------------------------------------------------- cards

export function fitImage(img: Phaser.GameObjects.Image, maxW: number, maxH: number) {
    const s = Math.min(maxW / img.width, maxH / img.height);
    img.setScale(s);
    return img;
}

export const CARD_RATIO = 1.27; // height / width of the card artwork

/**
 * Card sprite: uses the optimized artwork when available, otherwise draws a
 * frame with the emoji. Width w, height derived from the art ratio.
 */
export function cardView(scene: Phaser.Scene, item: Card | Relic, w: number, opts: { glow?: boolean; shadow?: boolean } = {}) {
    const h = Math.round(w * CARD_RATIO);
    const container = scene.add.container(0, 0);
    const rarity = RARITY[item.rarity];

    if (opts.glow && (item.rarity === 'Rare' || item.rarity === 'Legendary')) {
        const glow = scene.add.image(0, 0, 'fx_glow').setTint(rarity.color).setDisplaySize(w * 1.7, h * 1.5).setAlpha(0.7);
        scene.tweens.add({ targets: glow, alpha: 0.35, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        container.add(glow);
    }
    if (opts.shadow !== false) {
        container.add(scene.add.image(0, h / 2 - 2, 'fx_shadow').setDisplaySize(w * 1.1, 22).setAlpha(0.8));
    }

    const texKey = `card_${item.id}`;
    if (scene.textures.exists(texKey)) {
        container.add(fitImage(scene.add.image(0, 0, texKey), w, h));
    } else {
        container.add(panel(scene, 0, 0, w, h, {
            radius: Math.max(8, w * 0.1), fill: ['#FFFDF6', '#FCEFD9'], stroke: Phaser.Display.Color.IntegerToColor(rarity.color).rgba, strokeWidth: 4,
        }));
        container.add(scene.add.text(0, -h * 0.08, item.emoji, { fontSize: `${Math.round(w * 0.42)}px` }).setOrigin(0.5));
        container.add(txt(scene, 0, h * 0.3, item.name, Math.max(9, Math.round(w * 0.1)), INK, { wordWrap: { width: w - 10 } }));
    }

    if (opts.glow && item.rarity === 'Legendary') {
        const sparkles = scene.add.particles(0, 0, 'fx_star', {
            x: { min: -w / 2, max: w / 2 }, y: { min: -h / 2, max: h / 2 },
            scale: { start: 0.35, end: 0 }, alpha: { start: 1, end: 0 },
            rotate: { min: 0, max: 180 }, lifespan: 700, frequency: 140,
            tint: [0xFFF59D, 0xFFFFFF], blendMode: 'ADD',
        });
        container.add(sparkles);
    }

    // Rarity gem
    const gem = scene.add.circle(w / 2 - 6, -h / 2 + 6, Math.max(4, w * 0.055), rarity.color).setStrokeStyle(2, 0xffffff);
    container.add(gem);
    container.setSize(w, h);
    return container;
}

// ---------------------------------------------------------------- effects

export function burst(
    scene: Phaser.Scene, x: number, y: number,
    opts: { texture?: string; tint?: number[]; count?: number; speed?: [number, number]; scale?: [number, number]; lifespan?: number; gravityY?: number; depth?: number } = {},
) {
    const lifespan = opts.lifespan ?? 700;
    const p = scene.add.particles(x, y, opts.texture ?? 'fx_star', {
        speed: { min: opts.speed?.[0] ?? 120, max: opts.speed?.[1] ?? 300 },
        angle: { min: 0, max: 360 },
        scale: { start: opts.scale?.[0] ?? 0.6, end: opts.scale?.[1] ?? 0 },
        rotate: { min: 0, max: 360 },
        lifespan,
        gravityY: opts.gravityY ?? 0,
        tint: opts.tint ?? [0xFFF59D, 0xFFFFFF, 0xF8BBD0],
        blendMode: 'ADD',
        emitting: false,
    });
    p.setDepth(opts.depth ?? 900);
    p.explode(opts.count ?? 16);
    scene.time.delayedCall(lifespan + 300, () => p.destroy());
    return p;
}

export function coinBurst(scene: Phaser.Scene, x: number, y: number, count = 12) {
    const p = scene.add.particles(x, y, 'fx_coin', {
        speed: { min: 150, max: 320 },
        angle: { min: 200, max: 340 },
        scale: { start: 0.55, end: 0.3 },
        gravityY: 700,
        lifespan: 1000,
        alpha: { start: 1, end: 0 },
        emitting: false,
    });
    p.setDepth(950);
    p.explode(count);
    scene.time.delayedCall(1300, () => p.destroy());
}

export function confetti(scene: Phaser.Scene, duration = 1800) {
    const { width } = scene.cameras.main;
    const p = scene.add.particles(0, -20, 'fx_confetti', {
        x: { min: 0, max: width },
        speedY: { min: 180, max: 340 },
        speedX: { min: -80, max: 80 },
        rotate: { start: 0, end: 720 },
        scaleX: { start: 1, end: 0.2 },
        scale: { min: 0.7, max: 1.2 },
        lifespan: 3200,
        quantity: 3,
        frequency: 30,
        tint: [0xF06292, 0x4FC3F7, 0xFFD54F, 0x81C784, 0xBA68C8, 0xFF8A65],
    });
    p.setDepth(980);
    scene.time.delayedCall(duration, () => p.stop());
    scene.time.delayedCall(duration + 3500, () => p.destroy());
    return p;
}

/** Slowly rising paw prints / sparkles in the background. */
export function ambient(scene: Phaser.Scene, texture = 'fx_paw', tint = [0xFFFFFF], alpha = 0.45, depth = 1) {
    const { width, height } = scene.cameras.main;
    const p = scene.add.particles(0, 0, texture, {
        x: { min: 0, max: width },
        y: height + 30,
        speedY: { min: -18, max: -38 },
        speedX: { min: -8, max: 8 },
        scale: { min: 0.18, max: 0.38 },
        rotate: { min: -30, max: 30 },
        alpha: { start: alpha, end: 0 },
        lifespan: 22000,
        frequency: 1100,
        tint,
    });
    p.setDepth(depth);
    p.fastForward(18000);
    return p;
}

export function floatText(scene: Phaser.Scene, x: number, y: number, text: string, color: string, size = 30) {
    const t = txt(scene, x, y, text, size, color, { stroke: '#FFFFFF', strokeThickness: 6 }).setDepth(960).setScale(0.3);
    scene.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: t, y: y - 60, alpha: 0, delay: 650, duration: 700, ease: 'Cubic.easeIn', onComplete: () => t.destroy() });
    return t;
}

/** Fills a text with a vertical gradient (e.g. gold titles). */
export function gradientText(t: Phaser.GameObjects.Text, stops: string[]) {
    const g = t.context.createLinearGradient(0, 0, 0, t.height);
    stops.forEach((c, i) => g.addColorStop(i / Math.max(1, stops.length - 1), c));
    t.setFill(g);
    return t;
}

export const GOLD = ['#FFF3B0', '#FFD54F', '#F7A400'];

/** Expanding ring. */
export function shockwave(scene: Phaser.Scene, x: number, y: number, tint = 0xFFFFFF, size = 2.4, depth = 940) {
    const ring = scene.add.image(x, y, 'fx_ring').setTint(tint).setScale(0.2).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: ring, scale: size, alpha: 0, duration: 550, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
}

/** Glowing trail that follows a moving object. Call stop() on the result. */
export function trail(scene: Phaser.Scene, target: Phaser.GameObjects.Image, tint: number[], depth = 6) {
    const p = scene.add.particles(0, 0, 'fx_glow', {
        follow: target, scale: { start: 0.9, end: 0 }, alpha: { start: 0.5, end: 0 },
        lifespan: 260, frequency: 16, tint, blendMode: 'ADD',
    });
    p.setDepth(depth);
    return {
        stop: () => { p.stop(); scene.time.delayedCall(400, () => p.destroy()); },
    };
}

/** Pulsing coloured screen edge (danger / celebration). */
export function screenPulse(scene: Phaser.Scene, color: number, times = 2, alpha = 0.55) {
    const { width, height } = scene.cameras.main;
    const v = scene.add.image(0, 0, 'bg_vignette').setOrigin(0).setDisplaySize(width, height).setTint(color).setDepth(890).setAlpha(0);
    scene.tweens.add({ targets: v, alpha, duration: 220, yoyo: true, repeat: times - 1, onComplete: () => v.destroy() });
}

/** Big banner text in the middle of the screen (META ATINGIDA!, etc). */
export function banner(scene: Phaser.Scene, text: string, color: string, sub?: string) {
    const { width, height } = scene.cameras.main;
    const c = scene.add.container(width / 2, height / 2).setDepth(970);
    const rays = scene.add.image(0, 0, 'fx_rays').setScale(2.2).setAlpha(0.6).setTint(Phaser.Display.Color.HexStringToColor(color).color);
    scene.tweens.add({ targets: rays, angle: 360, duration: 9000, repeat: -1 });
    const strip = panel(scene, 0, 0, width + 40, sub ? 120 : 96, { radius: 0, fill: 'rgba(255,255,255,0.92)' });
    const t = txt(scene, 0, sub ? -14 : 0, text, 46, color, { stroke: '#FFFFFF', strokeThickness: 10 });
    t.setShadow(0, 4, 'rgba(93,58,36,0.35)', 0, true, false);
    if (color === '#F7B733') gradientText(t, GOLD);
    c.add([rays, strip, t]);
    shockwave(scene, width / 2, height / 2, Phaser.Display.Color.HexStringToColor(color).color, 4, 969);
    if (sub) c.add(txt(scene, 0, 34, sub, 18, INK));
    c.setScale(0, 1);
    scene.tweens.add({ targets: c, scaleX: 1, duration: 380, ease: 'Back.easeOut' });
    return c;
}

// ---------------------------------------------------------------- transitions

/** Pink curtain with a big paw print, used between scenes. */
function curtain(scene: Phaser.Scene) {
    const { width, height } = scene.cameras.main;
    const c = scene.add.container(width / 2, height / 2).setDepth(5000);
    const bg = scene.add.graphics();
    bg.fillStyle(0xF8BBD0, 1).fillRoundedRect(-width / 2 - 20, -height / 2 - 60, width + 40, height + 120, 60);
    bg.fillStyle(0xFFFFFF, 0.25);
    for (let y = -height / 2; y < height / 2; y += 40) for (let x = -width / 2; x < width / 2; x += 40) bg.fillCircle(x + ((y / 40) % 2 ? 20 : 0), y, 3);
    const paw = scene.add.image(0, 0, 'fx_paw').setScale(2.6).setTint(0xFFFFFF).setAlpha(0.95);
    c.add([bg, paw]);
    return { c, paw, height };
}

export function enterScene(scene: Phaser.Scene) {
    const { c, paw, height } = curtain(scene);
    c.y = height / 2;
    scene.tweens.add({ targets: paw, scale: 3.4, angle: 15, duration: 450, ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: c, y: -height * 0.75, duration: 480, delay: 60, ease: 'Cubic.easeIn', onComplete: () => c.destroy() });
}

export function goTo(scene: Phaser.Scene, key: string) {
    const s = scene as any;
    if (s.__leaving) return;
    s.__leaving = true;
    scene.input.enabled = false;
    SoundManager.play('whoosh');
    const { c, paw, height } = curtain(scene);
    c.y = height * 1.6;
    paw.setScale(1.6).setAngle(-15);
    scene.tweens.add({ targets: paw, scale: 2.6, angle: 0, duration: 380, ease: 'Back.easeOut' });
    scene.tweens.add({
        targets: c, y: height / 2, duration: 380, ease: 'Cubic.easeOut',
        onComplete: () => {
            s.__leaving = false;
            scene.input.enabled = true;
            scene.scene.start(key);
        },
    });
}

// ---------------------------------------------------------------- background

/** Standard backdrop: art + polka dots + vignette + floating paws. */
export function backdrop(scene: Phaser.Scene, key: string, opts: { dots?: boolean; paws?: boolean; tint?: number[] } = {}) {
    const { width, height } = scene.cameras.main;
    const bg = scene.add.image(width / 2, height / 2, key);
    bg.setScale(Math.max(width / bg.width, height / bg.height));
    if (opts.dots !== false) scene.add.tileSprite(0, 0, width, height, 'bg_dots').setOrigin(0).setAlpha(0.8);
    scene.add.image(0, 0, 'bg_vignette').setOrigin(0).setDisplaySize(width, height);
    if (opts.paws !== false) ambient(scene, 'fx_paw', opts.tint ?? [0xFFFFFF]);
    // soft floating bokeh lights
    const bokeh = scene.add.particles(0, 0, 'fx_glow', {
        x: { min: 0, max: width }, y: { min: 0, max: height },
        scale: { min: 0.6, max: 1.6 }, alpha: { start: 0, end: 0.35, ease: 'Sine.easeInOut' },
        speedY: { min: -6, max: -14 }, lifespan: 5000, frequency: 450,
        tint: [0xFFFFFF, 0xFFF59D, 0xF8BBD0], blendMode: 'ADD',
    });
    bokeh.setDepth(1);
    bokeh.fastForward(5000);
    return bg;
}

// ---------------------------------------------------------------- modal

export type Modal = {
    root: Phaser.GameObjects.Container;
    box: Phaser.GameObjects.Container;
    close: () => void;
};

/**
 * Opens a modal dialog centred on screen. Add content to `box` using
 * coordinates relative to the dialog centre. `onClose` runs once.
 */
export function modal(scene: Phaser.Scene, w: number, h: number, title: string, accent: number, onClose?: () => void): Modal {
    const { width, height } = scene.cameras.main;
    const root = scene.add.container(width / 2, height / 2).setDepth(1000);
    const blocker = scene.add.rectangle(0, 0, width, height, 0x2B1A12, 0.65).setInteractive();
    root.add(blocker);

    const box = scene.add.container(0, 0);
    const accentHex = Phaser.Display.Color.IntegerToColor(accent).rgba;
    box.add(panel(scene, 0, 0, w, h, { radius: 28, fill: ['#FFFFFF', '#FFF7EC'], stroke: accentHex, strokeWidth: 5, shadow: true }));
    box.add(panel(scene, 0, -h / 2 + 4, Math.min(w - 40, title.length * 15 + 60), 46, {
        radius: 23, fill: [accentHex, accentHex], stroke: '#FFFFFF', strokeWidth: 3, gloss: true, shadow: true,
    }));
    box.add(txt(scene, 0, -h / 2 + 2, title, 20, '#FFFFFF', { stroke: '#00000033', strokeThickness: 4 }));
    root.add(box);

    blocker.setAlpha(0);
    scene.tweens.add({ targets: blocker, alpha: 1, duration: 180 });
    box.setScale(0.6).setAlpha(0);
    scene.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });

    SoundManager.play('open');
    let closed = false;
    const close = () => {
        if (closed) return;
        closed = true;
        SoundManager.play('close');
        scene.tweens.add({
            targets: box, scale: 0.7, alpha: 0, duration: 150, ease: 'Cubic.easeIn',
            onComplete: () => { root.destroy(); onClose?.(); },
        });
        scene.tweens.add({ targets: blocker, alpha: 0, duration: 150 });
    };
    return { root, box, close };
}

export { SHADOW_PAD };
