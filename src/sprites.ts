import Phaser from 'phaser';

/**
 * Procedural sprite generation.
 * Every texture is drawn once on a canvas (at 2x resolution for crispness)
 * and registered in Phaser's texture manager, so no extra image files are needed.
 */

export const DIE_SIZE = 128; // texture size (displayed ~80-90px)

type DieTheme = { body: [string, string]; edge: string; pip: string; pipOne: string; outline: string };

export const DIE_THEMES: Record<string, DieTheme> = {
    // Regular dice: creamy white with chocolate pips
    white: { body: ['#FFFFFF', '#F3E6D8'], edge: '#D9C2AA', pip: '#5D3A24', pipOne: '#F06292', outline: '#B89A80' },
    // Third die: strawberry pink, white pips
    pink: { body: ['#FFB3C7', '#F48FB1'], edge: '#C9607F', pip: '#FFFFFF', pipOne: '#FFF59D', outline: '#B04A6B' },
};

const PIP_LAYOUT: Record<number, [number, number][]> = {
    1: [[1, 1]],
    2: [[0, 0], [2, 2]],
    3: [[0, 0], [1, 1], [2, 2]],
    4: [[0, 0], [2, 0], [0, 2], [2, 2]],
    5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
    6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
}

function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, Math.ceil(w), Math.ceil(h));
    if (!tex) return;
    const ctx = tex.getContext();
    draw(ctx);
    tex.refresh();
}

function drawDie(ctx: CanvasRenderingContext2D, value: number, theme: DieTheme) {
    const s = DIE_SIZE;
    const pad = 6;
    const edgeH = 12;
    const r = 26;
    const w = s - pad * 2;
    const h = s - pad * 2 - edgeH;

    // 3D bottom edge
    ctx.fillStyle = theme.edge;
    roundRectPath(ctx, pad, pad + edgeH, w, h, r);
    ctx.fill();

    // Body gradient
    const grad = ctx.createLinearGradient(0, pad, 0, pad + h);
    grad.addColorStop(0, theme.body[0]);
    grad.addColorStop(1, theme.body[1]);
    ctx.fillStyle = grad;
    roundRectPath(ctx, pad, pad, w, h, r);
    ctx.fill();

    // Outline
    ctx.lineWidth = 3;
    ctx.strokeStyle = theme.outline;
    roundRectPath(ctx, pad, pad, w, h + edgeH, r);
    ctx.stroke();

    // Gloss
    const gloss = ctx.createLinearGradient(0, pad, 0, pad + h * 0.5);
    gloss.addColorStop(0, 'rgba(255,255,255,0.85)');
    gloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss;
    roundRectPath(ctx, pad + 8, pad + 5, w - 16, h * 0.45, r - 8);
    ctx.fill();

    // Pips
    const cell = w / 3;
    const pipR = value === 1 ? 15 : 10.5;
    for (const [cx, cy] of PIP_LAYOUT[value]) {
        const px = pad + cell * cx + cell / 2;
        const py = pad + (h / 3) * cy + h / 6;
        const color = value === 1 ? theme.pipOne : theme.pip;
        // inner shadow for an engraved look
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.arc(px, py + 2, pipR, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(px, py, pipR, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.arc(px - pipR * 0.3, py - pipR * 0.35, pipR * 0.35, 0, Math.PI * 2); ctx.fill();
    }
}

export const dieKey = (theme: string, value: number) => `die_${theme}_${value}`;

export type RoundedOpts = {
    radius?: number;
    fill: string | [string, string];
    stroke?: string;
    strokeWidth?: number;
    shadow?: boolean;
    edge?: string;      // 3D bottom edge colour
    edgeHeight?: number;
    gloss?: boolean;
};

export const SHADOW_PAD = 14;

/** Creates (once) a rounded rectangle texture with optional shadow/edge/gloss. Returns the key. */
export function roundedTexture(scene: Phaser.Scene, w: number, h: number, opts: RoundedOpts): string {
    const key = `rr_${w}x${h}_${JSON.stringify(opts)}`;
    const pad = opts.shadow ? SHADOW_PAD : 2;
    const scale = 2;
    canvasTexture(scene, key, (w + pad * 2) * scale, (h + pad * 2) * scale, ctx => {
        ctx.scale(scale, scale);
        const r = opts.radius ?? 16;
        const edgeH = opts.edge ? (opts.edgeHeight ?? 5) : 0;
        const bodyH = h - edgeH;
        if (opts.shadow) {
            ctx.save();
            ctx.shadowColor = 'rgba(60, 30, 20, 0.28)';
            ctx.shadowBlur = 12;
            ctx.shadowOffsetY = 5;
            ctx.fillStyle = 'rgba(0,0,0,1)';
            roundRectPath(ctx, pad, pad, w, h, r);
            ctx.fill();
            ctx.restore();
        }
        if (opts.edge) {
            ctx.fillStyle = opts.edge;
            roundRectPath(ctx, pad, pad + edgeH, w, bodyH, r);
            ctx.fill();
        }
        if (Array.isArray(opts.fill)) {
            const g = ctx.createLinearGradient(0, pad, 0, pad + bodyH);
            g.addColorStop(0, opts.fill[0]);
            g.addColorStop(1, opts.fill[1]);
            ctx.fillStyle = g;
        } else {
            ctx.fillStyle = opts.fill;
        }
        roundRectPath(ctx, pad, pad, w, bodyH, r);
        ctx.fill();
        if (opts.gloss) {
            const g = ctx.createLinearGradient(0, pad, 0, pad + bodyH * 0.55);
            g.addColorStop(0, 'rgba(255,255,255,0.55)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            roundRectPath(ctx, pad + 4, pad + 3, w - 8, bodyH * 0.5, Math.max(2, r - 4));
            ctx.fill();
        }
        if (opts.stroke) {
            ctx.lineWidth = opts.strokeWidth ?? 2;
            ctx.strokeStyle = opts.stroke;
            const sw = ctx.lineWidth / 2;
            roundRectPath(ctx, pad + sw, pad + sw, w - sw * 2, h - sw * 2, r);
            ctx.stroke();
        }
    });
    return key;
}

/** Generates all shared textures. Call once (PreloadScene.create). */
export function generateSprites(scene: Phaser.Scene) {
    // Dice
    for (const theme of Object.keys(DIE_THEMES)) {
        for (let v = 1; v <= 6; v++) {
            canvasTexture(scene, dieKey(theme, v), DIE_SIZE, DIE_SIZE, ctx => drawDie(ctx, v, DIE_THEMES[theme]));
        }
    }

    // Soft drop shadow (used under dice / cards)
    canvasTexture(scene, 'fx_shadow', 128, 48, ctx => {
        const g = ctx.createRadialGradient(64, 24, 4, 64, 24, 60);
        g.addColorStop(0, 'rgba(60,30,20,0.45)');
        g.addColorStop(1, 'rgba(60,30,20,0)');
        ctx.fillStyle = g;
        ctx.save(); ctx.scale(1, 0.4); ctx.beginPath(); ctx.arc(64, 60, 60, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });

    // Glow (particles, highlights)
    canvasTexture(scene, 'fx_glow', 64, 64, ctx => {
        const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.35, 'rgba(255,255,255,0.6)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
    });

    // 4-point sparkle
    canvasTexture(scene, 'fx_star', 48, 48, ctx => {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        const c = 24, R = 23, r = 5;
        for (let i = 0; i < 8; i++) {
            const a = (Math.PI / 4) * i - Math.PI / 2;
            const rad = i % 2 === 0 ? R : r;
            ctx.lineTo(c + Math.cos(a) * rad, c + Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
    });

    // Confetti piece
    canvasTexture(scene, 'fx_confetti', 10, 16, ctx => {
        ctx.fillStyle = '#FFFFFF';
        roundRectPath(ctx, 0, 0, 10, 16, 3);
        ctx.fill();
    });

    // Paw print
    canvasTexture(scene, 'fx_paw', 64, 64, ctx => {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.ellipse(32, 42, 15, 13, 0, 0, Math.PI * 2); ctx.fill();
        const toes: [number, number, number][] = [[13, 26, -0.4], [24, 14, -0.15], [40, 14, 0.15], [51, 26, 0.4]];
        for (const [x, y, rot] of toes) {
            ctx.beginPath(); ctx.ellipse(x, y, 7, 9, rot, 0, Math.PI * 2); ctx.fill();
        }
    });

    // Coin
    canvasTexture(scene, 'fx_coin', 48, 48, ctx => {
        ctx.fillStyle = '#C98A06';
        ctx.beginPath(); ctx.arc(24, 26, 20, 0, Math.PI * 2); ctx.fill();
        const g = ctx.createLinearGradient(0, 4, 0, 44);
        g.addColorStop(0, '#FFE680'); g.addColorStop(1, '#FBBF24');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(24, 23, 20, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#E0A400'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(24, 23, 14, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath(); ctx.ellipse(17, 15, 5, 3, -0.6, 0, Math.PI * 2); ctx.fill();
    });

    // Heart
    canvasTexture(scene, 'fx_heart', 48, 48, ctx => {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(24, 42);
        ctx.bezierCurveTo(4, 28, 2, 12, 14, 8);
        ctx.bezierCurveTo(20, 6, 24, 12, 24, 14);
        ctx.bezierCurveTo(24, 12, 28, 6, 34, 8);
        ctx.bezierCurveTo(46, 12, 44, 28, 24, 42);
        ctx.fill();
    });

    // Light ray (for victory / legendary glow)
    canvasTexture(scene, 'fx_rays', 256, 256, ctx => {
        ctx.translate(128, 128);
        for (let i = 0; i < 12; i++) {
            ctx.rotate(Math.PI / 6);
            const g = ctx.createLinearGradient(0, 0, 0, -128);
            g.addColorStop(0, 'rgba(255,255,255,0.7)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, -128); ctx.lineTo(14, -128); ctx.closePath(); ctx.fill();
        }
    });

    // Ring (shockwaves)
    canvasTexture(scene, 'fx_ring', 128, 128, ctx => {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 8;
        ctx.shadowColor = '#FFFFFF';
        ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(64, 64, 50, 0, Math.PI * 2); ctx.stroke();
    });

    // Menu background gradient
    canvasTexture(scene, 'bg_menu', 400, 700, ctx => {
        const g = ctx.createLinearGradient(0, 0, 0, 700);
        g.addColorStop(0, '#FFD3E2');
        g.addColorStop(0.55, '#FFE6EC');
        g.addColorStop(1, '#FFE9D2');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 400, 700);
    });

    // Polka dot overlay tile
    canvasTexture(scene, 'bg_dots', 40, 40, ctx => {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.arc(10, 10, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(30, 30, 2.5, 0, Math.PI * 2); ctx.fill();
    });

    // Vignette
    canvasTexture(scene, 'bg_vignette', 400, 700, ctx => {
        const g = ctx.createRadialGradient(200, 350, 200, 200, 350, 480);
        g.addColorStop(0, 'rgba(60,30,20,0)');
        g.addColorStop(1, 'rgba(60,30,20,0.35)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 400, 700);
    });
}
