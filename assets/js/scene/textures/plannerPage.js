import { INK, RED, FONT, text, pencilRing, strike, checkbox, paperGrain } from './draw.js';
import { NOTE_COLORS } from './noteFace.js';
import { WEEKDAYS, parts } from '../../core/dates.js';

export const PAGE = { w: 740, h: 800 };

/**
 * Shares the page's lines between its days: at least `min` each, more where there are
 * more tasks, and the spare lines spread evenly so the page always looks full.
 */
export function shareLines(counts, total, min) {
    const lines = counts.map((n) => Math.max(min, n));
    let used = lines.reduce((a, b) => a + b, 0);
    while (used > total) {
        const i = lines.indexOf(Math.max(...lines));
        if (lines[i] <= min) break;
        lines[i]--;
        used--;
    }
    for (let i = 0; used < total; i = (i + 1) % lines.length, used++) lines[i]++;
    return lines;
}

/** Draws one page of the week planner and returns what can be clicked on it. */
export function drawPlannerPage(ctx, { days, tasks, today, summary, compact }) {
    const { w, h } = PAGE;
    const hits = [];
    const spineRight = !summary; // The left page has the rings on its right edge.
    ctx.fillStyle = '#fefdf8';
    ctx.fillRect(0, 0, w, h);
    paperGrain(ctx, w, h, summary ? 31 : 17);

    // The page darkens where it dives into the rings.
    const shade = ctx.createLinearGradient(spineRight ? w : 0, 0, spineRight ? w - 90 : 90, 0);
    shade.addColorStop(0, 'rgba(70,60,45,.24)');
    shade.addColorStop(1, 'rgba(70,60,45,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(50,44,38,.7)';
    for (let i = 0; i < 16; i++) {
        ctx.beginPath();
        ctx.arc(spineRight ? w - 17 : 17, 28 + i * 49.6, 6, 0, Math.PI * 2);
        ctx.fill();
    }

    const x0 = summary ? 44 : 16;
    const colDay = compact ? 128 : 112;
    const xRow = x0 + colDay + 16;
    const right = w - (summary ? 26 : 48);
    const line = compact ? 46 : 38;
    const area = h - 26 - (summary ? 170 : 0);
    const lists = days.map((day) => tasks.filter((t) => t.date === day));
    const lines = shareLines(lists.map((l) => l.length), Math.floor((area - 14) / line), 3);

    ctx.strokeStyle = 'rgba(60,80,80,.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0 + colDay, 14);
    ctx.lineTo(x0 + colDay, h - 14);
    ctx.stroke();

    let y = 20;
    days.forEach((day, i) => {
        const height = lines[i] * line;
        const p = parts(day);
        const isToday = day === today;
        const cx = x0 + colDay / 2;
        const tint = isToday ? RED : INK;
        if (i) {
            ctx.strokeStyle = 'rgba(60,80,80,.22)';
            ctx.beginPath();
            ctx.moveTo(x0, y - 5);
            ctx.lineTo(right, y - 5);
            ctx.stroke();
        }
        text(ctx, WEEKDAYS[p.weekday], cx, y + 17, { font: FONT.text(compact ? 21 : 17, 700), align: 'center', color: tint });
        text(ctx, String(p.date), cx, y + (compact ? 63 : 57), { font: FONT.display(compact ? 44 : 38), align: 'center', color: tint });
        if (isToday) pencilRing(ctx, cx, y + (compact ? 49 : 44.5), compact ? 36 : 31, compact ? 25 : 22, 2.4);
        text(ctx, '+', cx, y + (compact ? 104 : 87), { font: FONT.text(compact ? 32 : 24, 400), align: 'center', color: '#46555a' });
        hits.push({ type: 'new', day, x: x0, y, w: colDay, h: height });

        const list = lists[i];
        const hidden = list.length - lines[i];
        const shown = hidden > 0 ? list.slice(0, lines[i] - 1) : list;
        const size = compact ? 34 : 28;
        shown.forEach((task, k) => {
            const top = y + k * line;
            const mid = top + line / 2;
            ctx.strokeStyle = 'rgba(60,80,80,.1)';
            ctx.beginPath();
            ctx.moveTo(xRow, top + line - 4);
            ctx.lineTo(right, top + line - 4);
            ctx.stroke();
            const box = compact ? 23 : 17;
            checkbox(ctx, xRow, mid - box / 2 - 2, box, task.done);
            text(ctx, task.time, xRow + box + 11, mid + 4, { font: FONT.text(compact ? 19 : 15.5, 600), color: '#46555a' });
            const tx = xRow + box + (compact ? 78 : 63);
            const max = right - tx - (compact ? 14 : 86);
            ctx.font = FONT.hand(size);
            const width = Math.min(ctx.measureText(task.title).width, max);
            // Felt-tip highlight, a little uneven like the real thing.
            ctx.globalAlpha = task.done ? 0.35 : 0.85;
            ctx.fillStyle = NOTE_COLORS[task.color].hex;
            ctx.beginPath();
            ctx.moveTo(tx - 6, mid - 8);
            ctx.lineTo(tx + width + 6, mid - 11);
            ctx.lineTo(tx + width + 9, mid + 11);
            ctx.lineTo(tx - 3, mid + 13);
            ctx.fill();
            ctx.globalAlpha = task.done ? 0.68 : 1;
            text(ctx, task.title, tx, mid + 7, { font: FONT.hand(size), max });
            if (task.done) strike(ctx, tx, mid, width, INK);
            ctx.globalAlpha = 1;
            if (!compact) text(ctx, task.project, right, mid + 4, { font: FONT.text(15.5, 600), color: '#46555a', align: 'right' });
            hits.push({ type: 'toggle', task, x: xRow - 10, y: top, w: box + 18, h: line });
            hits.push({ type: 'edit', task, x: xRow + box + 8, y: top, w: right - xRow - box - 8, h: line });
        });
        if (hidden > 0) text(ctx, `${hidden + 1} more…`, xRow, y + (lines[i] - 0.4) * line, { font: FONT.hand(24), color: '#46555a' });
        if (!list.length) text(ctx, 'Add a task', xRow, y + line * 0.66, { font: FONT.hand(25), color: '#617076' });
        const free = shown.length + (hidden > 0 ? 1 : 0);
        if (free < lines[i]) hits.push({ type: 'new', day, x: xRow - 10, y: y + free * line, w: right - xRow + 10, h: (lines[i] - free) * line });
        y += height;
    });

    if (summary) {
        const ratio = summary.total ? summary.done / summary.total : 0;
        const cx = xRow + 52;
        const cy = h - 92;
        ctx.strokeStyle = 'rgba(60,80,80,.22)';
        ctx.beginPath();
        ctx.moveTo(x0, h - 170);
        ctx.lineTo(right, h - 170);
        ctx.stroke();
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#dfe7e1';
        ctx.beginPath();
        ctx.arc(cx, cy, 42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#2d6a52';
        ctx.beginPath();
        ctx.arc(cx, cy, 42, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
        if (ratio) ctx.stroke();
        text(ctx, `${Math.round(ratio * 100)}%`, cx, cy + 9, { font: FONT.hand(30), align: 'center' });
        text(ctx, 'Weekly progress', cx + 64, cy - 2, { font: FONT.text(compact ? 26 : 23, 700) });
        text(ctx, `${summary.done} of ${summary.total} tasks complete`, cx + 64, cy + 24, { font: FONT.text(compact ? 21 : 17.5, 600), color: '#55656a' });
    }
    return hits;
}
