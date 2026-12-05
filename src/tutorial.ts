import Phaser from 'phaser';
import { BODY_FONT, INK, button, panel, txt, ButtonStyle } from './ui';
import { SoundManager } from './sound';

/** Area to light up on screen (center + size). */
export type Focus = { x: number; y: number; w: number; h: number };

export type CoachStep = {
    text: string;
    /** vertical center of the speech bubble */
    y?: number;
    /** light up this area and darken the rest */
    focus?: Focus;
    /** bouncing arrow pointing down at this point */
    arrow?: { x: number; y: number };
    /**
     * Buttons in the bubble. With buttons the rest of the screen is blocked until one
     * is pressed. Without buttons the bubble only talks: the player acts in the game.
     */
    buttons?: { label: string; style?: ButtonStyle }[];
};

/**
 * The tutorial guide: a cat in a speech bubble that explains the game step by step,
 * with an optional spotlight on part of the screen and an arrow at what to tap.
 */
export class Coach {
    private scene: Phaser.Scene;
    private root?: Phaser.GameObjects.Container;
    private onExit?: () => void;

    /** onExit: adds a small "sair" link to every bubble. */
    constructor(scene: Phaser.Scene, onExit?: () => void) {
        this.scene = scene;
        this.onExit = onExit;
    }

    get active() { return !!this.root; }

    hide() {
        const r = this.root;
        this.root = undefined;
        if (!r) return;
        this.scene.tweens.add({ targets: r, alpha: 0, duration: 150, onComplete: () => r.destroy() });
    }

    /** Show a step. Resolves with the index of the pressed button (at once if it has none). */
    say(step: CoachStep): Promise<number> {
        this.hide();
        const scene = this.scene;
        const { width, height } = scene.cameras.main;
        const cx = width / 2;
        const blocking = !!step.buttons?.length;
        // above the game modals while it blocks, below them while the player acts
        const root = scene.add.container(0, 0).setDepth(blocking ? 1100 : 990);
        this.root = root;

        // --- dim + spotlight
        if (blocking || step.focus) {
            const g = scene.add.graphics();
            const dim = 0x2B1A12;
            const a = blocking ? 0.55 : 0.35;
            if (step.focus) {
                const f = step.focus;
                const l = f.x - f.w / 2, t = f.y - f.h / 2, r = f.x + f.w / 2, b = f.y + f.h / 2;
                g.fillStyle(dim, a);
                g.fillRect(0, 0, width, t);
                g.fillRect(0, b, width, height - b);
                g.fillRect(0, t, l, f.h);
                g.fillRect(r, t, width - r, f.h);
                const ring = scene.add.graphics();
                ring.lineStyle(4, 0xFFE082, 1).strokeRoundedRect(l - 2, t - 2, f.w + 4, f.h + 4, 16);
                ring.lineStyle(2, 0xFFFFFF, 0.9).strokeRoundedRect(l + 2, t + 2, f.w - 4, f.h - 4, 13);
                root.add(g);
                root.add(ring);
                scene.tweens.add({ targets: ring, alpha: 0.35, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            } else {
                g.fillStyle(dim, a).fillRect(0, 0, width, height);
                root.add(g);
            }
        }
        if (blocking) {
            // swallow every tap outside the bubble
            root.addAt(scene.add.zone(0, 0, width, height).setOrigin(0).setInteractive(), 0);
        }

        // --- speech bubble
        const bw = 372;
        const textW = 262;
        const body = scene.add.text(0, 0, step.text, {
            fontFamily: BODY_FONT, fontSize: '15px', fontStyle: '800', color: INK,
            wordWrap: { width: textW }, lineSpacing: 3,
        });
        const btnH = blocking ? 52 : 0;
        const bh = Math.max(96, body.height + 40 + btnH);
        const by = Phaser.Math.Clamp(step.y ?? height / 2, bh / 2 + 8, height - bh / 2 - 8);
        const bubble = scene.add.container(cx, by);
        bubble.add(panel(scene, 0, 0, bw, bh, { radius: 24, fill: ['#FFFFFF', '#FFF4E8'], stroke: '#FFB3C6', strokeWidth: 4, shadow: true }));
        const cat = scene.add.image(-bw / 2 + 44, -bh / 2 + 44, 'gato_meta').setDisplaySize(62, 58);
        scene.tweens.add({ targets: cat, angle: { from: -6, to: 6 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        body.setPosition(-bw / 2 + 86, -bh / 2 + 22);
        bubble.add([cat, body]);
        if (this.onExit) {
            const exit = scene.add.text(bw / 2 - 14, -bh / 2 + 10, 'sair ✕', {
                fontFamily: BODY_FONT, fontSize: '12px', fontStyle: '800', color: '#B0897A',
            }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
            exit.on('pointerdown', () => { SoundManager.play('click'); this.hide(); this.onExit?.(); });
            bubble.add(exit);
        }

        let resolve!: (i: number) => void;
        const done = new Promise<number>(r => { resolve = r; });
        if (blocking) {
            const btns = step.buttons!;
            const bwEach = btns.length > 1 ? 150 : 170;
            btns.forEach((b, i) => {
                const x = btns.length > 1 ? (i - (btns.length - 1) / 2) * (bwEach + 12) : bw / 2 - bwEach / 2 - 16;
                bubble.add(button(scene, x, bh / 2 - 34, b.label, () => {
                    if (this.root !== root) return;
                    this.hide();
                    resolve(i);
                }, { w: bwEach, h: 44, style: b.style ?? 'green', fontSize: 18 }));
            });
        } else {
            resolve(-1);
        }
        bubble.setScale(0.8).setAlpha(0);
        scene.tweens.add({ targets: bubble, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
        root.add(bubble);
        SoundManager.play('open');

        // --- arrow
        if (step.arrow) {
            const arrow = txt(scene, step.arrow.x, step.arrow.y - 18, '👇', 34, INK);
            scene.tweens.add({ targets: arrow, y: step.arrow.y - 4, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            root.add(arrow);
        }
        return done;
    }
}
