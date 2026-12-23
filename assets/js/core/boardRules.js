import { today } from '../core/dates.js';

/** Which notes the board shows, and in what order. Shared by the 3D board and its HTML twin. */
export const boardFilters = {
    pinned: (t) => t.pinned,
    all: () => true,
    done: (t) => t.done,
};

export const boardSorts = {
    manual: (a, b) => a.position - b.position,
    // What is still ahead comes first, then the past, most recent first.
    next: (a, b) => {
        const past = (t) => t.done || t.date < today();
        if (past(a) !== past(b)) return past(a) ? 1 : -1;
        const order = `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);
        return past(a) ? -order : order;
    },
};
