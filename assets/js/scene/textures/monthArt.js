import { random } from './draw.js';

/**
 * Twelve original landscapes, one per month, drawn as flat colour shapes.
 * Every picture has a sun and one small red traveller. Units: 1000 wide.
 */
const poly = (ctx, points, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fill();
};
const disc = (ctx, x, y, r, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
};
const line = (ctx, points, stroke, width) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
};

const scenery = {
    sun(ctx, w, h, { x, y, r, fill, streak }) {
        disc(ctx, x, y, r, fill);
        for (let i = 0; i < 5; i++) {
            const yy = y - r * 0.5 + i * r * 0.32;
            const side = i % 2 ? 1 : -1;
            line(ctx, [[x + side * r * 0.35, yy], [x + side * r * (1.5 + (i % 3) * 0.25), yy]], streak, 1.8);
        }
    },
    hills(ctx, w, h, { y, amp, seed, fill, freq = 1 }) {
        const points = [[0, h]];
        for (let x = 0; x <= w; x += 8) {
            const t = (x / w) * freq;
            points.push([x, y - amp * (0.5 * Math.sin(t * 7 + seed) + 0.32 * Math.sin(t * 13 + seed * 2.3) + 0.12 * Math.sin(t * 29 + seed * 4))]);
        }
        points.push([w, h]);
        poly(ctx, points, fill);
    },
    peak(ctx, w, h, { x, y, width, height, lit, shade, snow, snowShade, seed = 1 }) {
        const rnd = random(seed);
        const edge = (side) => Array.from({ length: 9 }, (_, i) => {
            const t = i / 8;
            const jag = i && i < 8 ? (rnd() - 0.5) * width * 0.06 : 0;
            return [x + side * width * 0.5 * t ** 0.92 + jag, y - height * (1 - t) + (i % 2 ? height * 0.02 : 0)];
        });
        const left = edge(-1);
        const right = edge(1);
        const spine = Array.from({ length: 9 }, (_, i) => [x + (i % 2 ? 1 : -0.6) * width * 0.035 * (i / 4) + width * 0.05 * (i / 8), y - height * (1 - i / 8)]);
        spine[0] = [x, y - height];
        poly(ctx, [...left, ...[...spine].reverse()], lit);
        poly(ctx, [...right, ...[...spine].reverse()], shade);
        const cap = (side, fill, depth) => {
            const outer = side < 0 ? left : right;
            const down = outer.slice(0, depth);
            const teeth = [];
            const a = down[down.length - 1];
            const b = spine[depth + 1];
            for (let i = 1; i < 8; i++) {
                const t = i / 8;
                teeth.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + (i % 2 ? -1 : 1) * height * (0.07 + rnd() * 0.08)]);
            }
            poly(ctx, [...down, ...teeth, ...spine.slice(0, depth + 2).reverse()], fill);
        };
        cap(-1, snow, 5);
        cap(1, snowShade, 4);
        // Loose snow gullies below the cap.
        for (let i = 0; i < 7; i++) {
            const t = 0.55 + rnd() * 0.3;
            const px = x - width * 0.42 * t * (0.2 + rnd() * 0.7);
            const py = y - height * (1 - t);
            poly(ctx, [[px, py], [px + width * 0.03, py + height * 0.03], [px - width * 0.02, py + height * 0.13]], snow);
        }
    },
    pines(ctx, w, h, { from, to, y, size, fill, seed = 3 }) {
        const rnd = random(seed);
        for (let x = from; x < to; x += size * (0.22 + rnd() * 0.3)) {
            const s = size * (0.55 + rnd() * 0.6);
            for (let k = 0; k < 4; k++) {
                const top = y - s + k * s * 0.2;
                const half = s * (0.09 + k * 0.055);
                poly(ctx, [[x, top], [x + half, top + s * 0.34], [x - half, top + s * 0.34]], fill);
            }
        }
        ctx.fillStyle = fill;
        ctx.fillRect(from, y - 2, to - from, h);
    },
    trees(ctx, w, h, { from, to, y, size, fills, trunk, seed = 5, step = 0.8 }) {
        const rnd = random(seed);
        for (let x = from; x < to; x += size * (step * 0.7 + rnd() * step)) {
            const s = size * (0.7 + rnd() * 0.5);
            const yy = y + rnd() * 8;
            line(ctx, [[x, yy], [x, yy - s * 0.6]], trunk, s * 0.07);
            const fill = fills[Math.floor(rnd() * fills.length)];
            [[-0.2, 0.62, 0.24], [0.2, 0.66, 0.23], [0, 0.86, 0.27]].forEach(([dx, dy, r]) => disc(ctx, x + dx * s, yy - dy * s, r * s, fill));
        }
    },
    birds(ctx, w, h, { x, y, color, n = 5 }) {
        const rnd = random(x);
        for (let i = 0; i < n; i++) {
            const bx = x + i * 13 + rnd() * 10;
            const by = y + rnd() * 26;
            const s = 3.5 + rnd() * 3;
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(bx - s, by - s * 0.5);
            ctx.quadraticCurveTo(bx - s * 0.3, by - s * 0.6, bx, by);
            ctx.quadraticCurveTo(bx + s * 0.3, by - s * 0.6, bx + s, by - s * 0.5);
            ctx.stroke();
        }
    },
    clouds(ctx, w, h, { fill, items }) {
        items.forEach(([x, y, s]) => {
            ctx.fillStyle = fill;
            ctx.beginPath();
            ctx.roundRect(x, y, s * 3, s * 0.42, s * 0.21);
            ctx.roundRect(x + s * 0.6, y - s * 0.34, s * 1.5, s * 0.6, s * 0.3);
            ctx.fill();
        });
    },
    sea(ctx, w, h, { y, fill, glint, sunX }) {
        ctx.fillStyle = fill;
        ctx.fillRect(0, y, w, h - y);
        const rnd = random(11);
        for (let i = 0; i < 46; i++) {
            const t = rnd();
            const near = rnd() < 0.55;
            const x = near ? sunX + (rnd() - 0.5) * 120 * (0.4 + t) : rnd() * w;
            const len = 8 + rnd() * 34 * (0.3 + t);
            line(ctx, [[x - len / 2, y + 4 + t * (h - y)], [x + len / 2, y + 4 + t * (h - y)]], glint, 1.3);
        }
    },
    dunes(ctx, w, h, { fills }) {
        fills.forEach(([light, dark], i) => {
            const y = h * (0.62 + i * 0.13);
            const crest = 300 + ((i * 370) % 600);
            poly(ctx, [[0, h], [0, y + 14], [crest * 0.5, y - 4], [crest, y - 34 + i * 6], [crest + 150, y + 6], [w, y - 10], [w, h]], light);
            ctx.fillStyle = dark;
            ctx.beginPath();
            ctx.moveTo(crest, y - 34 + i * 6);
            ctx.quadraticCurveTo(crest + 40, y + 10, crest - 60, h);
            ctx.lineTo(crest + 320, h);
            ctx.quadraticCurveTo(crest + 230, y + 14, crest, y - 34 + i * 6);
            ctx.fill();
        });
    },
    rows(ctx, w, h, { y, color, from = 0, to = w }) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(from, y, to - from, h - y);
        ctx.clip();
        for (let i = -9; i < 24; i++) line(ctx, [[from + (to - from) * (0.35 + i * 0.035), y], [from + (to - from) * (i * 0.1 - 0.1), h]], color, 3);
        ctx.restore();
    },
    flowers(ctx, w, h, { y, fill, seed = 9 }) {
        const rnd = random(seed);
        for (let i = 0; i < 190; i++) {
            const t = rnd() ** 0.7;
            disc(ctx, rnd() * w, y + t * (h - y), 1.2 + t * 3.8, fill);
        }
    },
    snowfall(ctx, w, h) {
        const rnd = random(21);
        for (let i = 0; i < 110; i++) disc(ctx, rnd() * w, rnd() * h, 0.7 + rnd() * 1.7, 'rgba(255,255,255,.85)');
    },

    // The red travellers.
    cabin(ctx, w, h, { x, y, s, dark }) {
        poly(ctx, [[x - s, y], [x - s, y - s * 0.8], [x + s, y - s * 0.8], [x + s, y]], '#d2322f');
        poly(ctx, [[x - s * 1.3, y - s * 0.7], [x, y - s * 1.75], [x + s * 1.3, y - s * 0.7]], '#fdfaf0');
        poly(ctx, [[x - s, y - s * 0.7], [x, y - s * 1.5], [x + s, y - s * 0.7]], '#a71f27');
        ctx.fillStyle = '#ffd98a';
        ctx.fillRect(x - s * 0.65, y - s * 0.52, s * 0.42, s * 0.3);
        ctx.fillStyle = dark;
        ctx.fillRect(x + s * 0.12, y - s * 0.58, s * 0.4, s * 0.58);
        line(ctx, [[x + s * 0.6, y - s * 1.4], [x + s * 0.75, y - s * 1.9], [x + s * 0.5, y - s * 2.3], [x + s * 0.8, y - s * 2.8]], 'rgba(255,255,255,.8)', s * 0.14);
    },
    balloon(ctx, w, h, { x, y, s, dark }) {
        disc(ctx, x, y, s, '#d2322f');
        poly(ctx, [[x - s * 0.94, y + s * 0.35], [x + s * 0.94, y + s * 0.35], [x + s * 0.24, y + s * 1.35], [x - s * 0.24, y + s * 1.35]], '#d2322f');
        ctx.fillStyle = '#f8ecd0';
        ctx.beginPath();
        ctx.ellipse(x, y, s * 0.36, s * 0.99, 0, 0, Math.PI * 2);
        ctx.fill();
        poly(ctx, [[x - s * 0.34, y + s * 0.35], [x + s * 0.34, y + s * 0.35], [x + s * 0.09, y + s * 1.35], [x - s * 0.09, y + s * 1.35]], '#f8ecd0');
        ctx.fillStyle = 'rgba(120,10,25,.22)';
        ctx.beginPath();
        ctx.ellipse(x + s * 0.68, y + s * 0.05, s * 0.28, s * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        line(ctx, [[x - s * 0.2, y + s * 1.35], [x - s * 0.14, y + s * 1.7]], dark, 1.2);
        line(ctx, [[x + s * 0.2, y + s * 1.35], [x + s * 0.14, y + s * 1.7]], dark, 1.2);
        ctx.fillStyle = dark;
        ctx.fillRect(x - s * 0.2, y + s * 1.68, s * 0.4, s * 0.3);
    },
    train(ctx, w, h, { x, y, s, dark, stone, arches = true, cars = 3 }) {
        ctx.fillStyle = stone;
        ctx.fillRect(x - 40, y, w - x + 40, s * 0.35);
        if (arches) {
            for (let px = x - 20; px < w; px += s * 1.7) {
                ctx.fillStyle = stone;
                ctx.fillRect(px, y, s * 0.36, h - y);
                ctx.beginPath();
                ctx.moveTo(px + s * 0.36, y + s * 0.3);
                ctx.lineTo(px + s * 0.36, y + s * 0.95);
                ctx.quadraticCurveTo(px + s * 1.03, y + s * 0.1, px + s * 1.7, y + s * 0.95);
                ctx.lineTo(px + s * 1.7, y + s * 0.3);
                ctx.fill();
            }
        }
        for (let i = 0; i < cars; i++) {
            const cx = x + i * s * 2.35;
            ctx.fillStyle = i ? '#c62a2c' : '#d93a34';
            ctx.beginPath();
            ctx.roundRect(cx, y - s * 0.92, s * 2.25, s * 0.86, i ? s * 0.12 : [s * 0.6, s * 0.12, s * 0.12, s * 0.12]);
            ctx.fill();
            ctx.fillStyle = '#fdf1cf';
            for (let k = 0; k < 4; k++) ctx.fillRect(cx + s * (0.36 + k * 0.46), y - s * 0.72, s * 0.32, s * 0.3);
            ctx.fillStyle = '#f8ecd0';
            ctx.fillRect(cx + s * 0.05, y - s * 0.3, s * 2.15, s * 0.07);
            ctx.fillStyle = dark;
            ctx.fillRect(cx + s * 0.2, y - s * 0.08, s * 1.8, s * 0.1);
        }
    },
    sailboat(ctx, w, h, { x, y, s, dark }) {
        poly(ctx, [[x, y - s * 2.5], [x + s * 1.25, y - s * 0.4], [x, y - s * 0.4]], '#d2322f');
        poly(ctx, [[x - s * 0.1, y - s * 2.1], [x - s * 0.1, y - s * 0.4], [x - s * 0.9, y - s * 0.4]], '#fbf3df');
        poly(ctx, [[x - s * 1.2, y - s * 0.28], [x + s * 1.4, y - s * 0.28], [x + s, y + s * 0.22], [x - s * 0.85, y + s * 0.22]], dark);
        line(ctx, [[x - s * 0.05, y - s * 2.6], [x - s * 0.05, y - s * 0.28]], dark, 1.8);
    },
    lighthouse(ctx, w, h, { x, y, s, dark }) {
        const at = (t) => s * (0.42 - 0.14 * t);
        for (let i = 0; i < 6; i++) {
            const a = i / 6;
            const b = (i + 1) / 6;
            poly(ctx, [[x - at(a), y - a * s * 3], [x + at(a), y - a * s * 3], [x + at(b), y - b * s * 3], [x - at(b), y - b * s * 3]], i % 2 ? '#fbf3df' : '#d2322f');
        }
        ctx.fillStyle = dark;
        ctx.fillRect(x - s * 0.4, y - s * 3.12, s * 0.8, s * 0.14);
        ctx.fillStyle = '#ffdf8e';
        ctx.fillRect(x - s * 0.2, y - s * 3.5, s * 0.4, s * 0.4);
        poly(ctx, [[x - s * 0.32, y - s * 3.48], [x, y - s * 3.85], [x + s * 0.32, y - s * 3.48]], '#a71f27');
        poly(ctx, [[x - s * 0.2, y - s * 3.38], [x - s * 7, y - s * 3.9], [x - s * 7, y - s * 2.9]], 'rgba(255,236,170,.35)');
    },
    van(ctx, w, h, { x, y, s, dark }) {
        ctx.fillStyle = '#d2322f';
        ctx.beginPath();
        ctx.roundRect(x - s * 1.3, y - s * 1.25, s * 2.6, s * 1.1, [s * 0.34, s * 0.5, s * 0.14, s * 0.14]);
        ctx.fill();
        ctx.fillStyle = '#fbf3df';
        ctx.fillRect(x - s * 1.3, y - s * 0.68, s * 2.6, s * 0.12);
        ctx.fillStyle = '#cfe6e4';
        [-1.08, -0.4, 0.28].forEach((k) => ctx.fillRect(x + k * s, y - s * 1.08, s * 0.54, s * 0.32));
        line(ctx, [[x - s * 0.9, y - s * 1.36], [x + s * 0.7, y - s * 1.36]], dark, s * 0.1);
        [-0.75, 0.75].forEach((k) => { disc(ctx, x + k * s, y - s * 0.14, s * 0.26, dark); disc(ctx, x + k * s, y - s * 0.14, s * 0.1, '#e7dfcc'); });
    },
    plane(ctx, w, h, { x, y, s, dark }) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.12);
        poly(ctx, [[-s * 1.7, -s * 0.16], [s * 1.1, -s * 0.36], [s * 1.35, 0], [s * 1.1, s * 0.3], [-s * 1.6, 0]], '#d2322f');
        poly(ctx, [[-s * 1.72, -s * 0.12], [-s * 1.95, -s * 0.75], [-s * 1.5, -s * 0.7], [-s * 1.2, -s * 0.14]], '#a71f27');
        ctx.fillStyle = '#fbf3df';
        ctx.beginPath();
        ctx.roundRect(-s * 0.35, -s * 0.85, s * 1.3, s * 0.15, s * 0.07);
        ctx.roundRect(-s * 0.45, s * 0.2, s * 1.4, s * 0.15, s * 0.07);
        ctx.fill();
        [-0.15, 0.7].forEach((k) => line(ctx, [[k * s, -s * 0.72], [k * s - 2, s * 0.22]], dark, 1.4));
        line(ctx, [[s * 1.42, -s * 0.5], [s * 1.42, s * 0.5]], dark, 2);
        ctx.restore();
    },
};

const snowPeak = { lit: '#8fb4c9', shade: '#2c5876', snow: '#fdfaf0', snowShade: '#b9cfdd' };

const YEAR = [
    { sky: ['#cfe3ea', '#fbf0dc'], ink: '#16323f', scene: [ // January
        ['sun', { x: 560, y: 92, r: 46, fill: '#e4573d', streak: '#fbf0dc' }],
        ['peak', { x: 700, y: 210, width: 330, height: 172, ...snowPeak, seed: 4 }],
        ['peak', { x: 905, y: 210, width: 260, height: 130, ...snowPeak, seed: 8 }],
        ['hills', { y: 176, amp: 16, seed: 2, fill: '#dfeaee' }],
        ['pines', { from: 0, to: 330, y: 206, size: 52, fill: '#21495a' }],
        ['hills', { y: 206, amp: 10, seed: 5, fill: '#ffffff' }],
        ['cabin', { x: 846, y: 200, s: 22, dark: '#16323f' }], ['snowfall', {}]] },
    { sky: ['#d9cde8', '#fbe3d8'], ink: '#33265a', scene: [ // February
        ['sun', { x: 610, y: 104, r: 50, fill: '#e24b56', streak: '#fbe3d8' }],
        ['peak', { x: 470, y: 214, width: 270, height: 112, lit: '#a99ccb', shade: '#5d5190', snow: '#fff8f2', snowShade: '#cfc3e2', seed: 6 }],
        ['peak', { x: 820, y: 214, width: 380, height: 176, lit: '#a99ccb', shade: '#5d5190', snow: '#fff8f2', snowShade: '#cfc3e2', seed: 12 }],
        ['hills', { y: 186, amp: 18, seed: 1, fill: '#7a6bac' }], ['hills', { y: 212, amp: 14, seed: 4, fill: '#4a3d7c' }],
        ['pines', { from: 0, to: 250, y: 222, size: 46, fill: '#2b2150' }], ['pines', { from: 880, to: 1000, y: 218, size: 60, fill: '#2b2150', seed: 8 }],
        ['plane', { x: 690, y: 48, s: 22, dark: '#2b2150' }]] },
    { sky: ['#fbd9d3', '#fdf0d8'], ink: '#3b3a2c', scene: [ // March
        ['sun', { x: 540, y: 98, r: 48, fill: '#e8604a', streak: '#fdf0d8' }], ['birds', { x: 420, y: 36, color: '#3b3a2c' }],
        ['hills', { y: 158, amp: 26, seed: 3, fill: '#c9d4a4' }], ['hills', { y: 184, amp: 22, seed: 6, fill: '#94b07a' }],
        ['train', { x: 660, y: 170, s: 22, dark: '#33402f', stone: '#e6d3b0' }],
        ['hills', { y: 214, amp: 10, seed: 9, fill: '#5f8560' }],
        ['trees', { from: 20, to: 620, y: 224, size: 46, fills: ['#f7b7c4', '#fbd3d8', '#f39db2'], trunk: '#5a4136', step: 1.5 }]] },
    { sky: ['#cfe9dd', '#fbf6da'], ink: '#1f4038', scene: [ // April
        ['sun', { x: 500, y: 96, r: 42, fill: '#ee6a45', streak: '#fbf6da' }],
        ['clouds', { fill: 'rgba(255,255,255,.85)', items: [[590, 60, 30], [410, 44, 20], [880, 96, 24]] }],
        ['hills', { y: 160, amp: 24, seed: 8, fill: '#a8d1b0' }], ['hills', { y: 186, amp: 20, seed: 2, fill: '#6fb08d' }],
        ['rows', { y: 206, color: '#4b9273', from: 420, to: 1000 }], ['hills', { y: 216, amp: 8, seed: 5, fill: '#2f6e58' }],
        ['balloon', { x: 780, y: 76, s: 40, dark: '#1f4038' }]] },
    { sky: ['#bfe0ea', '#fdf2cf'], ink: '#24404a', scene: [ // May
        ['sun', { x: 620, y: 88, r: 46, fill: '#f0713c', streak: '#fdf2cf' }], ['birds', { x: 440, y: 40, color: '#24404a' }],
        ['hills', { y: 154, amp: 22, seed: 5, fill: '#a9cfae' }], ['hills', { y: 180, amp: 18, seed: 7, fill: '#76ad72' }],
        ['trees', { from: 660, to: 1000, y: 180, size: 36, fills: ['#3f7d58', '#4f9265'], trunk: '#4b3b2c' }],
        ['hills', { y: 196, amp: 9, seed: 1, fill: '#568f55' }], ['flowers', { y: 192, fill: '#df3c34' }],
        ['van', { x: 800, y: 203, s: 24, dark: '#22333a' }]] },
    { sky: ['#a9dbe4', '#fdeecb'], ink: '#123f4d', scene: [ // June
        ['sun', { x: 560, y: 116, r: 48, fill: '#ef5f3e', streak: '#fdeecb' }], ['birds', { x: 660, y: 40, color: '#123f4d' }],
        ['sea', { y: 146, fill: '#2f93a5', glint: '#d8f1ea', sunX: 560 }],
        ['peak', { x: 965, y: 206, width: 330, height: 140, lit: '#e9c79b', shade: '#b98560', snow: '#f7e3bd', snowShade: '#cf9f74', seed: 3 }],
        ['sailboat', { x: 710, y: 184, s: 26, dark: '#123f4d' }], ['hills', { y: 228, amp: 10, seed: 3, fill: '#125366' }]] },
    { sky: ['#fbd48c', '#fbeccb'], ink: '#4c2a22', scene: [ // July
        ['sun', { x: 560, y: 108, r: 56, fill: '#e2442f', streak: '#fbeccb' }], ['clouds', { fill: 'rgba(255,250,235,.8)', items: [[660, 52, 24], [420, 74, 18]] }],
        ['sea', { y: 152, fill: '#2a7f8c', glint: '#ffe2a6', sunX: 560 }],
        ['peak', { x: 880, y: 232, width: 360, height: 72, lit: '#d59a63', shade: '#8f573c', snow: '#edbd80', snowShade: '#b5764c', seed: 5 }],
        ['lighthouse', { x: 872, y: 168, s: 33, dark: '#3b2420' }], ['hills', { y: 230, amp: 9, seed: 6, fill: '#1c5a68' }]] },
    { sky: ['#f7b98a', '#fde6bd'], ink: '#5a2417', scene: [ // August
        ['sun', { x: 590, y: 100, r: 58, fill: '#d93a2b', streak: '#fde6bd' }], ['birds', { x: 430, y: 48, color: '#5a2417' }],
        ['dunes', { fills: [['#eeb271', '#c67c49'], ['#e39a57', '#a95e38'], ['#c97a42', '#83432b']] }],
        ['balloon', { x: 800, y: 58, s: 33, dark: '#5a2417' }]] },
    { sky: ['#f3dca6', '#fbf0d6'], ink: '#46301c', scene: [ // September
        ['sun', { x: 540, y: 94, r: 46, fill: '#df5a33', streak: '#fbf0d6' }],
        ['hills', { y: 152, amp: 26, seed: 4, fill: '#cfb679' }], ['hills', { y: 178, amp: 20, seed: 8, fill: '#a9924f' }],
        ['rows', { y: 196, color: '#8a7a3a', from: 380, to: 1000 }], ['hills', { y: 210, amp: 7, seed: 2, fill: '#6c6a37' }],
        ['trees', { from: 40, to: 520, y: 224, size: 40, fills: ['#8a8a3d', '#b08d3a', '#6b7437'], trunk: '#4a3420', step: 1.2 }],
        ['van', { x: 790, y: 210, s: 26, dark: '#33261a' }]] },
    { sky: ['#f6c79b', '#fbe9cc'], ink: '#4a2216', scene: [ // October
        ['sun', { x: 520, y: 92, r: 48, fill: '#d63d2b', streak: '#fbe9cc' }], ['birds', { x: 610, y: 40, color: '#4a2216' }],
        ['hills', { y: 150, amp: 30, seed: 9, fill: '#c98a55' }], ['hills', { y: 178, amp: 22, seed: 3, fill: '#a35a39' }],
        ['train', { x: 640, y: 158, s: 23, dark: '#3b1d16', stone: '#e9cfa5', cars: 4 }],
        ['trees', { from: 0, to: 1000, y: 226, size: 44, fills: ['#d9772b', '#e59a35', '#b84a26', '#c9602a'], trunk: '#4a2216', step: 0.8 }]] },
    { sky: ['#f0c3b4', '#f9dcc8'], ink: '#2c2448', scene: [ // November
        ['sun', { x: 640, y: 80, r: 52, fill: '#c9203a', streak: '#f9dcc8' }], ['birds', { x: 430, y: 44, color: '#2c2448' }],
        ['peak', { x: 500, y: 212, width: 250, height: 96, lit: '#9a84b8', shade: '#5a4487', snow: '#fbeee6', snowShade: '#c3add0', seed: 14 }],
        ['peak', { x: 830, y: 214, width: 360, height: 168, lit: '#9a84b8', shade: '#4c3879', snow: '#fbeee6', snowShade: '#c3add0', seed: 9 }],
        ['hills', { y: 178, amp: 22, seed: 7, fill: '#6c5599' }], ['hills', { y: 206, amp: 14, seed: 2, fill: '#40316c' }],
        ['pines', { from: 0, to: 300, y: 224, size: 50, fill: '#221c40' }], ['pines', { from: 800, to: 1000, y: 222, size: 62, fill: '#221c40', seed: 6 }],
        ['balloon', { x: 520, y: 58, s: 25, dark: '#2c2448' }]] },
    { sky: ['#f5e2a4', '#fbf1d2'], ink: '#17363f', scene: [ // December
        ['sun', { x: 530, y: 84, r: 52, fill: '#dd3429', streak: '#fbf1d2' }], ['birds', { x: 400, y: 36, color: '#17363f' }],
        ['peak', { x: 500, y: 212, width: 230, height: 92, ...snowPeak, seed: 5 }],
        ['peak', { x: 690, y: 214, width: 380, height: 184, ...snowPeak, seed: 2 }],
        ['peak', { x: 920, y: 214, width: 240, height: 118, ...snowPeak, seed: 17 }],
        ['hills', { y: 176, amp: 20, seed: 7, fill: '#5f93ae' }],
        ['train', { x: 730, y: 166, s: 23, dark: '#122d38', stone: '#e8dcbc' }],
        ['hills', { y: 206, amp: 14, seed: 2, fill: '#2b5f7d' }],
        ['pines', { from: 0, to: 1000, y: 226, size: 30, fill: '#143746' }]] },
];

export const monthInk = (month) => YEAR[month].ink;

/** Paints a month's picture into a 1000-unit-wide strip of height `h`. */
export function drawMonthArt(ctx, h, month) {
    const w = 1000;
    const { sky, scene } = YEAR[month];
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, sky[0]);
    gradient.addColorStop(1, sky[1]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.translate(0, h - 232); // Scenes are composed on a 232-unit strip and sit on its base.
    for (const [name, options] of scene) scenery[name](ctx, w, 232, options);
    ctx.restore();
}
