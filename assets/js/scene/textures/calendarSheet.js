import { INK, RED, FONT, text, pencilRing, paperGrain } from './draw.js';
import { drawMonthArt, monthInk } from './monthArt.js';
import { MONTHS, WEEKDAYS, monthGrid, parts } from '../../core/dates.js';
import { PROJECT_COLORS } from '../../core/store.js';

/** Sizes in hundredths of a world unit. The compact sheet is taller, with larger type for phones. */
export function calendarLayout(compact) {
    return compact
        ? { w: 1000, h: 1100, art: 262, head: 64, foot: 52, title: 86, day: 35, dayX: 31, small: 27, noteX: 0.7, noteW: 0.56 }
        : { w: 1000, h: 830, art: 228, head: 46, foot: 34, title: 76, day: 21, dayX: 28, small: 15, noteX: 0.63, noteW: 0.66 };
}

export function cellRect(layout, cell) {
    const top = layout.art + layout.head;
    const w = layout.w / 7;
    const h = (layout.h - top - layout.foot) / cell.rows;
    return { x: cell.column * w, y: top + cell.row * h, w, h };
}

/** Draws one month and returns what can be clicked on it. */
export function drawCalendarSheet(ctx, { layout, month, tasks, today, compact }) {
    const { w, h, art, head } = layout;
    const ink = monthInk(month.month);
    const hits = [];

    ctx.fillStyle = '#fdfcf6';
    ctx.fillRect(0, 0, w, h);
    paperGrain(ctx, w, h, month.month + 1);
    drawMonthArt(ctx, art, month.month);

    // Punched holes for the wire binding.
    ctx.fillStyle = 'rgba(40,34,28,.72)';
    for (let i = 0; i < 22; i++) {
        ctx.beginPath();
        ctx.roundRect(19 + i * 45.3 - 7, 7, 25, 11, 3);
        ctx.fill();
    }

    const left = 48;
    const base = compact ? 146 : 112;
    text(ctx, String(month.year), left, base - layout.title * 0.86, { font: FONT.text(compact ? 26 : 17, 600), color: ink, spacing: '3px' });
    text(ctx, MONTHS[month.month], left - 3, base, { font: FONT.display(layout.title), color: ink, spacing: `${-layout.title * 0.03}px` });

    // Paper buttons: previous, today, next.
    const bh = compact ? 56 : 34;
    const by = base + (compact ? 24 : 22);
    const button = (type, label, x, bw) => {
        ctx.fillStyle = 'rgba(255,253,246,.72)';
        ctx.beginPath();
        ctx.roundRect(x, by, bw, bh, bh * 0.3);
        ctx.fill();
        if (label) text(ctx, label, x + bw / 2, by + bh * 0.66, { font: FONT.text(bh * 0.44, 600), color: ink, align: 'center' });
        else {
            const s = (type === 'prev' ? -1 : 1) * bh * 0.12;
            ctx.strokeStyle = ink;
            ctx.lineWidth = bh * 0.065;
            ctx.lineCap = ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(x + bw / 2 - s, by + bh * 0.3);
            ctx.lineTo(x + bw / 2 + s, by + bh * 0.5);
            ctx.lineTo(x + bw / 2 - s, by + bh * 0.7);
            ctx.stroke();
        }
        hits.push({ type, x: x - 5, y: by - 8, w: bw + 10, h: bh + 16 });
    };
    button('prev', '', left, bh * 1.1);
    button('today', 'Today', left + bh * 1.35, bh * 2.3);
    button('next', '', left + bh * 3.9, bh * 1.1);

    WEEKDAYS.forEach((name, i) => text(ctx, name.slice(0, 3), (i + 0.5) * (w / 7), art + head * 0.64, {
        font: FONT.text(layout.small, 700), align: 'center', color: i > 4 ? '#b3373a' : '#46565b',
    }));

    const cells = monthGrid(month);
    const { rows } = cells[0];
    ctx.strokeStyle = 'rgba(60,70,70,.13)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < 7; c++) { ctx.moveTo(c * w / 7, art + head); ctx.lineTo(c * w / 7, h - layout.foot); }
    for (let r = 0; r <= rows; r++) {
        const { y } = cellRect(layout, { column: 0, row: r, rows });
        ctx.moveTo(14, y);
        ctx.lineTo(w - 14, y);
    }
    ctx.stroke();

    for (const cell of cells) {
        const r = cellRect(layout, cell);
        const isToday = cell.day === today;
        if (isToday) {
            ctx.fillStyle = '#f6e8cf';
            ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
        }
        const nx = r.x + layout.dayX;
        const ny = r.y + layout.day * 1.45;
        ctx.globalAlpha = cell.inMonth ? 1 : 0.28;
        text(ctx, String(parts(cell.day).date), nx, ny, {
            font: FONT.text(layout.day, 600), align: 'center', color: isToday || (cell.column > 4 && cell.inMonth) ? RED : INK,
        });
        if (isToday) pencilRing(ctx, nx, ny - layout.day * 0.36, layout.day * (compact ? 0.86 : 1.05), layout.day * 0.78, layout.day * 0.1);

        const onDay = tasks.filter((t) => t.date === cell.day);
        const note = onDay.find((t) => t.pinned);
        onDay.filter((t) => t !== note).slice(0, 6).forEach((t, i) => {
            const d = compact ? 9 : 5;
            ctx.globalAlpha = (cell.inMonth ? 1 : 0.35) * (t.done ? 0.45 : 1);
            ctx.fillStyle = PROJECT_COLORS[t.project];
            ctx.beginPath();
            ctx.arc(r.x + (compact ? 17 : 15) + i * d * 2, r.y + r.h - (compact ? 14 : 11), d / 2 + 0.6, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;
        hits.push({ type: 'day', day: cell.day, ...r, note });
    }

    const foot = compact ? 32 : 21;
    text(ctx, 'Pull to tear', w - 26, h - foot * 0.55, { font: FONT.hand(foot), align: 'right', color: '#58676b' });
    ctx.strokeStyle = '#58676b';
    ctx.lineWidth = foot * 0.07;
    ctx.beginPath();
    const ax = w - 26 - foot * 5.3;
    ctx.moveTo(ax + foot * 0.8, h - foot * 1.25);
    ctx.lineTo(ax + foot * 0.8, h - foot * 0.75);
    ctx.lineTo(ax, h - foot * 0.75);
    ctx.lineTo(ax + foot * 0.24, h - foot * 0.98);
    ctx.moveTo(ax, h - foot * 0.75);
    ctx.lineTo(ax + foot * 0.24, h - foot * 0.52);
    ctx.stroke();

    return hits;
}
