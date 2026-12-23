import * as THREE from 'three';

export const INK = '#1d2f36';
export const RED = '#c8262c';
export const FONT = {
    display: (size, weight = 700) => `${weight} ${size}px "Familjen Grotesk", sans-serif`,
    text: (size, weight = 500) => `${weight} ${size}px "Figtree", sans-serif`,
    hand: (size) => `500 ${size}px "Caveat", cursive`,
};

/** Fonts must be ready before anything is written on a canvas. */
export const loadFonts = () => Promise.all([
    document.fonts.load(FONT.display(40)),
    document.fonts.load(FONT.text(20)),
    document.fonts.load(FONT.hand(20)),
]);

/** Seeded random numbers: the same drawing comes out every time. */
export function random(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** A canvas-backed texture. Drawing code works in `width` × `height` units, whatever the resolution. */
export class PaperTexture {
    constructor(width, height, scale, anisotropy = 8) {
        this.width = width;
        this.height = height;
        this.canvas = document.createElement('canvas');
        this.canvas.width = Math.round(width * scale);
        this.canvas.height = Math.round(height * scale);
        this.ctx = this.canvas.getContext('2d');
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.texture.anisotropy = anisotropy;
    }

    draw(paint) {
        const { ctx, canvas, width, height } = this;
        ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.save();
        const result = paint(ctx, width, height);
        ctx.restore();
        this.texture.needsUpdate = true;
        return result;
    }

    dispose() { this.texture.dispose(); }
}

export function text(ctx, value, x, y, { font, color = INK, align = 'left', baseline = 'alphabetic', spacing = '0px', max } = {}) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.letterSpacing = spacing;
    let shown = value;
    if (max && ctx.measureText(shown).width > max) {
        while (shown.length > 1 && ctx.measureText(`${shown}…`).width > max) shown = shown.slice(0, -1);
        shown = `${shown.trimEnd()}…`;
    }
    ctx.fillText(shown, x, y);
    const { width } = ctx.measureText(shown);
    ctx.letterSpacing = '0px';
    return width;
}

/** Splits text into lines that fit `max`, breaking very long words, and ends with "…" when cut. */
export function wrap(ctx, value, max, maxLines) {
    const lines = [];
    for (const paragraph of value.split('\n')) {
        let line = '';
        for (let word of paragraph.split(' ')) {
            while (ctx.measureText(word).width > max && word.length > 1) {
                let n = word.length - 1;
                while (n > 1 && ctx.measureText(word.slice(0, n)).width > max) n--;
                if (line) lines.push(line);
                lines.push(word.slice(0, n));
                line = '';
                word = word.slice(n);
            }
            const next = line ? `${line} ${word}` : word;
            if (ctx.measureText(next).width > max && line) {
                lines.push(line);
                line = word;
            } else line = next;
        }
        lines.push(line);
    }
    if (lines.length <= maxLines) return lines;
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/.$/, '')}…`;
    return kept;
}

/** Red pencil loop around a number, drawn like a quick human gesture. */
export function pencilRing(ctx, x, y, rx, ry, width = 1.6) {
    ctx.strokeStyle = RED;
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
        const a = -2.2 + (i / 48) * Math.PI * 2.28;
        const wobble = 1 + 0.06 * Math.sin(a * 2 + 1) - 0.1 * (i / 48);
        ctx.lineTo(x + Math.cos(a) * rx * wobble, y + Math.sin(a) * ry * wobble);
    }
    ctx.stroke();
}

export function strike(ctx, x, y, width, color, thickness = 1.4) {
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 2, y + 1);
    ctx.bezierCurveTo(x + width * 0.3, y - 2, x + width * 0.6, y + 2.4, x + width + 2, y - 1);
    ctx.stroke();
}

export function checkbox(ctx, x, y, size, done, color = INK) {
    ctx.strokeStyle = color;
    ctx.lineWidth = size * 0.08;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.globalAlpha *= 0.75;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, size * 0.18);
    ctx.stroke();
    ctx.globalAlpha /= 0.75;
    if (!done) return;
    ctx.lineWidth = size * 0.15;
    ctx.beginPath();
    ctx.moveTo(x + size * 0.22, y + size * 0.52);
    ctx.lineTo(x + size * 0.45, y + size * 0.78);
    ctx.lineTo(x + size * 1.02, y + size * 0.02);
    ctx.stroke();
}

/** Faint fibres that stop large areas of paper from looking like flat plastic. */
export function paperGrain(ctx, w, h, seed = 7, strength = 0.028) {
    const rnd = random(seed);
    for (let i = 0; i < (w * h) / 260; i++) {
        ctx.fillStyle = rnd() > 0.5 ? `rgba(90,80,60,${strength})` : `rgba(255,255,255,${strength * 2})`;
        ctx.fillRect(rnd() * w, rnd() * h, 0.6 + rnd() * 2.4, 0.5);
    }
}
