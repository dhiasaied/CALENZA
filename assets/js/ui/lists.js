import { addDays, iso, longDate, parts, shortDate, today } from '../core/dates.js';
import { boardFilters, boardSorts } from '../core/boardRules.js';
import { $, el, replaceKeepingFocus } from './dom.js';

/**
 * Plain HTML twins of the 3D objects, for screen readers and keyboards. They stay hidden
 * until focused, and take over completely on devices without WebGL.
 */
export function createLists(ctx) {
    let filter = 'pinned';
    const root = (name) => $(`[data-list="${name}"]`);

    const taskRow = (task, showDate) => el('li', {},
        el('label', {}, el('input', { type: 'checkbox', checked: task.done, 'data-key': `c-${task.id}`, onchange: () => ctx.emit('toggle', task) }), ` ${showDate ? `${shortDate(task.date)}, ` : ''}${task.time}`),
        el('button', { type: 'button', 'data-key': `e-${task.id}`, onclick: () => ctx.emit('open', { day: task.date, task }) }, task.title));

    function render() {
        const { year, month } = parts(ctx.day);
        const length = new Date(year, month + 1, 0, 12).getDate();
        replaceKeepingFocus(root('calendar'), [
            el('h3', {}, 'Days of the month'),
            el('div', { class: 'list-view__days' }, ...Array.from({ length }, (_, i) => {
                const day = iso(year, month, i + 1);
                const count = ctx.store.on(day).length;
                return el('button', {
                    type: 'button', 'data-key': day, 'aria-label': `${longDate(day)}, ${count} ${count === 1 ? 'task' : 'tasks'}`,
                    ...(day === today() ? { 'aria-current': 'date' } : {}), onclick: () => ctx.emit('open', { day }),
                }, String(i + 1));
            })),
        ]);

        const start = ctx.week();
        const week = ctx.store.all().filter((t) => t.date >= start && t.date <= addDays(start, 6)).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
        replaceKeepingFocus(root('week'), [el('h3', {}, 'Tasks this week'), el('ul', {}, ...week.map((t) => taskRow(t, true)))]);

        const board = ctx.store.all().filter(boardFilters[filter]).sort(boardSorts.next);
        replaceKeepingFocus(root('pinboard'), [el('h3', {}, 'Notes on the board'), el('ul', {}, ...board.map((t) => taskRow(t, true)))]);
    }

    ctx.store.addEventListener('change', render);
    ctx.on('day', render);
    ctx.on('weekchange', render);
    ctx.on('boardfilter', (f) => { filter = f; render(); });
    return { render };
}
