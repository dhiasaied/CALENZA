import { gsap } from 'gsap';
import { MONTHS, WEEKDAYS, parts, today } from '../core/dates.js';
import { PROJECT_COLORS } from '../core/store.js';
import { $, bind, el, replaceKeepingFocus } from './dom.js';

/** Side panel: the tasks of the selected day. */
export function createAgenda(ctx) {
    const list = bind('agenda')[0];

    const row = (task) => {
        const dot = el('i', { class: 'dot' });
        dot.style.background = PROJECT_COLORS[task.project];
        return el('li', { class: task.done ? 'is-done' : '' },
            el('button', {
                class: 'tick', type: 'button', role: 'checkbox', 'aria-checked': String(task.done), 'aria-label': `${task.title}, done`,
                'data-key': `tick-${task.id}`, onclick: () => ctx.emit('toggle', task),
            }),
            el('button', { class: 'agenda__task', type: 'button', 'data-key': `open-${task.id}`, onclick: () => ctx.emit('open', { day: task.date, task }) },
                el('span', {}, task.title), el('small', {}, task.time, dot, task.project)));
    };

    function render(animate = false) {
        const p = parts(ctx.day);
        const isToday = ctx.day === today();
        const tasks = ctx.store.on(ctx.day);
        const done = tasks.filter((t) => t.done).length;
        bind('day-number')[0].textContent = p.date;
        bind('day-name')[0].textContent = isToday ? 'Today' : WEEKDAYS[p.weekday];
        bind('day-month')[0].textContent = isToday ? `${WEEKDAYS[p.weekday]} · ${MONTHS[p.month]}` : `${MONTHS[p.month]} ${p.year}`;
        bind('day-count')[0].textContent = tasks.length ? `${done} of ${tasks.length} done` : 'Nothing planned';
        bind('day-meter')[0].style.transform = `scaleX(${tasks.length ? done / tasks.length : 0})`;
        replaceKeepingFocus(list, tasks.map(row));
        if (animate) {
            if (tasks.length) gsap.fromTo(list.children, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.04, ease: 'power2.out', clearProps: 'all' });
            gsap.fromTo($('.agenda__date'), { y: 10, opacity: 0, filter: 'blur(4px)' }, { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.4, clearProps: 'all' });
        }
    }

    ctx.on('day', () => render(true));
    ctx.store.addEventListener('change', () => render());
}
