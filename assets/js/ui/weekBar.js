import { addDays, today, weekLabel, weekStart } from '../core/dates.js';
import { $, $$, bind } from './dom.js';

/** Title and page controls above the week planner. */
export function createWeekBar(ctx) {
    let start = weekStart(today());

    const render = () => {
        bind('week-label')[0].textContent = weekLabel(start);
        $('[data-action="week-today"]').disabled = start === weekStart(today());
    };
    ctx.week = () => start;
    ctx.showWeek = (day) => {
        start = weekStart(day);
        ctx.world?.stations[1].goTo(start);
        render();
        ctx.emit('weekchange', start);
    };
    ctx.turnWeek = (days) => ctx.showWeek(addDays(start, days));

    ctx.showSide = (side) => {
        $$('[data-side]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.side === side)));
        if (!ctx.world || ctx.world.stations[1].side === side) return;
        ctx.world.stations[1].side = side;
        ctx.world.reframe();
    };
    $$('[data-side]').forEach((b) => b.addEventListener('click', () => ctx.showSide(b.dataset.side)));
    // On phones, open on the page that holds today.
    if (today() >= addDays(start, 4)) ctx.showSide('right');
    render();
}
