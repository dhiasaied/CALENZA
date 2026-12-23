import { sound } from '../core/sound.js';
import { today } from '../core/dates.js';
import { $, $$, bind, el, toast } from './dom.js';

/** Paper card beside the dial, plus the small timer in the calendar panel. */
export function createFocusCard(ctx) {
    const { timer, store } = ctx;
    const select = bind('focus-task')[0];
    const range = $('#minutes');
    const mini = bind('mini-dial')[0];
    if (ctx.world) ctx.world.miniCanvas = mini;

    function renderTime() {
        bind('time').forEach((n) => { n.textContent = timer.label; });
        document.body.classList.toggle('is-timing', timer.running);
        const label = timer.running ? 'Pause focus' : timer.started ? 'Resume focus' : 'Start focus';
        bind('timer-label')[0].textContent = label;
        $('.play').setAttribute('aria-label', label);
        range.value = timer.minutes;
        range.disabled = timer.running;
        range.setAttribute('aria-valuetext', `${timer.minutes} minutes`);
        $$('[data-minutes]').forEach((b) => {
            b.setAttribute('aria-pressed', String(Number(b.dataset.minutes) === timer.minutes));
            b.disabled = timer.running;
        });
        bind('dial-hint')[0].textContent = timer.running ? 'Pause to adjust the dial' : 'Turn the dial to set your time';
        if (ctx.world) {
            ctx.world.stations[3].refresh();
            ctx.world.miniStale = true;
            // The knob takes a moment to arrive: draw the small copy again once it has.
            setTimeout(() => { ctx.world.miniStale = true; }, 600);
        }
    }

    function renderTasks() {
        const now = today();
        const open = store.all().filter((t) => !t.done && (t.date >= now || t.id === timer.taskId))
            .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).slice(0, 40);
        select.replaceChildren(el('option', { value: '' }, 'Open session'), ...open.map((t) => el('option', { value: t.id }, t.date === now ? `${t.title} · Today` : t.title)));
        select.value = open.some((t) => t.id === timer.taskId) ? timer.taskId : '';
    }

    function renderSessions() {
        const list = store.sessions.slice(0, 5).map((s) => el('li', {},
            el('span', {}, s.task), el('small', {}, `${s.minutes} min · ${new Date(s.finishedAt).toLocaleString('en', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })}`)));
        bind('sessions')[0].replaceChildren(...(list.length ? list : [el('li', { class: 'is-empty' }, 'Finished sessions will appear here.')]));
    }

    timer.addEventListener('change', renderTime);
    timer.addEventListener('finish', ({ detail }) => {
        sound.bell();
        toast(`${detail.minutes} minutes of focus done. Take a break.`);
        ctx.attempt(() => store.logSession(detail.minutes, detail.taskId));
    });
    store.addEventListener('change', renderTasks);
    store.addEventListener('sessions', renderSessions);
    select.addEventListener('change', () => timer.setTask(select.value));
    range.addEventListener('input', () => timer.setMinutes(Number(range.value)));
    $$('[data-minutes]').forEach((b) => b.addEventListener('click', () => { sound.click(); timer.setMinutes(Number(b.dataset.minutes)); }));

    const mute = $('[data-action="sound"]');
    const renderMute = () => mute.setAttribute('aria-pressed', String(sound.muted));
    mute.addEventListener('click', () => { sound.toggle(); renderMute(); sound.click(); });

    renderTime();
    renderTasks();
    renderSessions();
    renderMute();
}
