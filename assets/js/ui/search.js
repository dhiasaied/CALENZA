import { shortDate } from '../core/dates.js';
import { NOTE_COLORS } from '../scene/textures/noteFace.js';
import { $, el } from './dom.js';

/** Quick search over every task (Ctrl K). */
export function createSearch(ctx) {
    const dialog = $('.search');
    const input = $('input', dialog);
    const list = $('ul', dialog);

    const open = (task) => {
        dialog.close();
        ctx.emit('open', { day: task.date, task });
    };

    function render() {
        const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const found = ctx.store.all()
            .filter((t) => words.every((w) => `${t.title} ${t.details} ${t.project}`.toLowerCase().includes(w)))
            .sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date)).slice(0, 30);
        list.replaceChildren(...(found.length ? found.map((t) => {
            const chip = el('i');
            chip.style.background = NOTE_COLORS[t.color].hex;
            return el('li', {}, el('button', { type: 'button', class: t.done ? 'is-done' : '', onclick: () => open(t) }, chip, el('span', {}, t.title), el('small', {}, `${shortDate(t.date)} · ${t.project}`)));
        }) : [el('li', { class: 'is-empty' }, 'No task matches this search.')]));
    }

    input.addEventListener('input', render);
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('keydown', (e) => {
        const items = [input, ...list.querySelectorAll('button')];
        const at = items.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
        } else if (e.key === 'Enter' && at === 0) {
            e.preventDefault();
            items[1]?.click();
        }
    });
    return { open() { if (dialog.open) return; input.value = ''; render(); dialog.showModal(); input.focus(); } };
}
