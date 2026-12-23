import { INK, FONT, text, wrap, strike, checkbox, pencilRing } from './draw.js';
import { shortDate } from '../../core/dates.js';

export const NOTE_COLORS = {
    yellow: { light: '#fbf7a4', base: '#f4ec7c', deep: '#dccf52', hex: '#f1e768' },
    pink: { light: '#f9cfe2', base: '#f2acd0', deep: '#dd84b3', hex: '#ee9fc9' },
    green: { light: '#d3f9d2', base: '#aef0b4', deep: '#84d18f', hex: '#a2eaaa' },
    blue: { light: '#d8effb', base: '#b4dcf3', deep: '#8bbedd', hex: '#a9d6f0' },
};

function paper(ctx, color) {
    const c = NOTE_COLORS[color];
    const g = ctx.createLinearGradient(20, 0, 70, 100);
    g.addColorStop(0, c.light);
    g.addColorStop(0.62, c.base);
    g.addColorStop(1, c.deep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 100, 100);
    // The glued strip at the top catches slightly less light.
    ctx.fillStyle = 'rgba(0,0,0,.035)';
    ctx.fillRect(0, 0, 100, 17);
}

function handwriting(ctx, value, { x, y, size, maxLines, max = 80, done = false, align = 'left', color = INK }) {
    ctx.font = FONT.hand(size);
    ctx.globalAlpha = done ? 0.68 : 1;
    const lines = wrap(ctx, value, max, maxLines);
    let last = 0;
    lines.forEach((l, i) => {
        last = text(ctx, l, x, y + i * size * 0.92, { font: FONT.hand(size), align, color });
        if (done) strike(ctx, align === 'center' ? x - last / 2 : x, y + i * size * 0.92 - size * 0.24, last, color, size * 0.06);
    });
    ctx.globalAlpha = 1;
    return { x: x + last, y: y + (lines.length - 1) * size * 0.92, bottom: y + lines.length * size * 0.92 };
}

/** All faces are drawn on a 100 × 100 square. */
export const noteFaces = {
    mini: (task) => (ctx) => {
        paper(ctx, task.color);
        const size = task.title.length > 11 ? 26 : 32;
        ctx.font = FONT.hand(size);
        const lines = wrap(ctx, task.title, 86, 3).length;
        handwriting(ctx, task.title, { x: 50, y: 60 - (lines - 1) * size * 0.42, size, maxLines: 3, max: 86, done: task.done, align: 'center' });
    },

    board: (task, today) => (ctx) => {
        paper(ctx, task.color);
        const small = { font: FONT.text(6, 600), color: 'rgba(29,47,54,.92)' };
        if (task.date === today) {
            text(ctx, 'Today', 15, 16.5, { ...small, align: 'center' });
            pencilRing(ctx, 15, 14.6, 10, 5.2, 0.7);
        } else text(ctx, shortDate(task.date), 8, 16.5, small);
        text(ctx, task.time, 92, 16.5, { ...small, align: 'right' });
        const end = handwriting(ctx, task.title, { x: 8, y: 43, size: 16, maxLines: task.details ? 2 : 3, max: 84, done: task.done });
        if (task.details) {
            ctx.font = FONT.text(6.2);
            ctx.globalAlpha = task.done ? 0.72 : 0.92;
            wrap(ctx, task.details, 82, 3).forEach((l, i) => text(ctx, l, 8, end.bottom - 5 + i * 7.4, { font: FONT.text(6.2) }));
            ctx.globalAlpha = 1;
        }
        text(ctx, task.project, 8, 91, small);
        ctx.fillStyle = 'rgba(29,47,54,.35)';
        ctx.fillRect(8, 92.8, 17, 0.4);
        checkbox(ctx, 81, 81, 10, task.done);
    },

    editor: ({ value, color, caret }) => (ctx) => {
        paper(ctx, color);
        const size = value.length > 34 ? 13 : 18;
        ctx.font = FONT.hand(size);
        if (value) {
            const end = handwriting(ctx, value, { x: 11, y: 36, size, maxLines: 5, max: 78 });
            if (caret) {
                ctx.fillStyle = INK;
                ctx.fillRect(end.x + 1.2, end.y - size * 0.62, 0.6, size * 0.8);
            }
        } else {
            ctx.globalAlpha = 0.42;
            text(ctx, 'Write a', 11, 36, { font: FONT.hand(18) });
            text(ctx, 'note…', 11, 52.5, { font: FONT.hand(18) });
            ctx.globalAlpha = 1;
            if (caret) {
                ctx.fillStyle = INK;
                ctx.fillRect(9, 24, 0.6, 14.4);
            }
        }
    },
};
