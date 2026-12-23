import * as THREE from 'three';
import { INK, RED, FONT, PaperTexture, random, text } from './draw.js';

export function corkTexture(w, h, density) {
    const t = new PaperTexture(w * 100, h * 100, density / 100);
    t.draw((ctx, cw, ch) => {
        ctx.fillStyle = '#b07f5c';
        ctx.fillRect(0, 0, cw, ch);
        const rnd = random(42);
        const tones = ['#8f6243', '#c4946f', '#9f6f4e', '#d0a27d', '#7a5036', '#ba8963'];
        for (let i = 0; i < (cw * ch) / 34; i++) {
            ctx.globalAlpha = 0.25 + rnd() * 0.5;
            ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
            const x = rnd() * cw;
            const y = rnd() * ch;
            const s = 1 + rnd() ** 3 * 6;
            ctx.beginPath();
            ctx.ellipse(x, y, s, s * (0.4 + rnd() * 0.5), rnd() * 3, 0, Math.PI * 2);
            ctx.fill();
        }
    });
    return t;
}

export function woodTexture(light = '#d9a86c', dark = '#a8743f', seed = 3) {
    const t = new PaperTexture(1024, 256, 1);
    t.draw((ctx, w, h) => {
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, w, h);
        const rnd = random(seed);
        ctx.strokeStyle = dark;
        for (let i = 0; i < 120; i++) {
            const y = rnd() * h;
            const a = 2 + rnd() * 9;
            const f = 1 + Math.floor(rnd() * 3); // Whole waves, so the texture repeats cleanly.
            ctx.globalAlpha = 0.06 + rnd() * 0.2;
            ctx.lineWidth = 0.5 + rnd() * 2.2;
            ctx.beginPath();
            for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y + Math.sin((x / w) * Math.PI * 2 * f + i) * a);
            ctx.stroke();
        }
    });
    t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping;
    return t.texture;
}

/** Plaster wall with the soft colour drift of morning light and faint window bars. */
export function wallTexture() {
    const t = new PaperTexture(2048, 512, 1);
    t.draw((ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, 0);
        ['#eef0e4', '#f4e6d8', '#e6eee6', '#f3e9da', '#e9efe9', '#f5e8da', '#e6ece6'].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        const v = ctx.createLinearGradient(0, 0, 0, h);
        v.addColorStop(0, 'rgba(255,255,255,.35)');
        v.addColorStop(1, 'rgba(190,200,196,.28)');
        ctx.fillStyle = v;
        ctx.fillRect(0, 0, w, h);
        ctx.filter = 'blur(7px)';
        ctx.fillStyle = 'rgba(255,248,226,.5)';
        for (let i = 0; i < 6; i++) {
            const x = 130 + i * 350;
            for (let k = 0; k < 2; k++) {
                ctx.beginPath();
                ctx.moveTo(x + k * 62, 90 + k * 14);
                ctx.lineTo(x + 52 + k * 62, 102 + k * 14);
                ctx.lineTo(x + 122 + k * 62, 330 + k * 14);
                ctx.lineTo(x + 70 + k * 62, 318 + k * 14);
                ctx.fill();
            }
        }
        ctx.filter = 'none';
    });
    return t.texture;
}

export function dialTexture(size) {
    const t = new PaperTexture(1000, 1000, size / 1000);
    t.draw((ctx) => {
        const g = ctx.createRadialGradient(440, 400, 80, 500, 500, 520);
        g.addColorStop(0, '#fffef4');
        g.addColorStop(1, '#e9e8d6');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 1000, 1000);
        ctx.translate(500, 500);
        for (let m = 0; m < 60; m++) {
            const major = m % 5 === 0;
            ctx.save();
            ctx.rotate((m / 60) * Math.PI * 2);
            ctx.fillStyle = m ? INK : RED;
            ctx.beginPath();
            ctx.roundRect(major ? -4 : -2, -492, major ? 8 : 4, major ? 46 : 28, 2);
            ctx.fill();
            ctx.restore();
            if (major) {
                const a = (m / 60) * Math.PI * 2;
                text(ctx, String(m), Math.sin(a) * 402, -Math.cos(a) * 402, { font: FONT.text(56, 600), align: 'center', baseline: 'middle', color: m ? INK : RED });
            }
        }
    });
    return t;
}
