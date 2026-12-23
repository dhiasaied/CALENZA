import { $, $$, bind } from './dom.js';

const EMPTY = {
    pinned: 'No pinned notes here. Pin a task from its note to see it on the board.',
    all: 'No tasks here yet. Add one with “New task”.',
    done: 'Nothing completed here yet.',
};

/** Filters, order and paging for the pinboard. */
export function createBoardBar(ctx) {
    const board = () => ctx.world?.stations[2];
    const set = (changes) => board()?.setView(changes);

    $$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
        $$('[data-filter]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
        set({ filter: b.dataset.filter });
        ctx.emit('boardfilter', b.dataset.filter);
    }));
    $$('[data-board]').forEach((s) => s.addEventListener('change', () => set({ [s.dataset.board]: s.value })));
    const turn = (step) => {
        const { view, pages } = board();
        set({ page: Math.min(pages - 1, Math.max(0, view.page + step)) });
    };
    $('[data-action="board-prev"]').addEventListener('click', () => turn(-1));
    $('[data-action="board-next"]').addEventListener('click', () => turn(1));

    ctx.on('board', ({ total, page, pages }) => {
        bind('board-count')[0].textContent = total;
        bind('board-page')[0].textContent = `${page + 1} / ${pages}`;
        $('.pager').hidden = pages < 2;
        $('[data-action="board-prev"]').disabled = page === 0;
        $('[data-action="board-next"]').disabled = page === pages - 1;
        const empty = bind('board-empty')[0];
        empty.hidden = total > 0;
        empty.textContent = EMPTY[board().view.filter];
        $('[data-board="sort"]').value = board().view.sort;
    });
}
