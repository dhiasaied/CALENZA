/** Calendar days are plain "YYYY-MM-DD" strings, so time zones never shift them. */
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const pad = (n) => String(n).padStart(2, '0');

export const iso = (year, month, day) => {
    const d = new Date(year, month, day, 12);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export function parts(day) {
    const [year, month, date] = day.split('-').map(Number);
    const weekday = (new Date(year, month - 1, date, 12).getDay() + 6) % 7; // Monday = 0
    return { year, month: month - 1, date, weekday };
}

export const today = () => {
    const d = new Date();
    return iso(d.getFullYear(), d.getMonth(), d.getDate());
};

export function addDays(day, n) {
    const p = parts(day);
    return iso(p.year, p.month, p.date + n);
}

export function addMonths({ year, month }, n) {
    const d = new Date(year, month + n, 1, 12);
    return { year: d.getFullYear(), month: d.getMonth() };
}

export const monthOf = (day) => {
    const { year, month } = parts(day);
    return { year, month };
};

export const compareMonths = (a, b) => (a.year - b.year) * 12 + a.month - b.month;

/** Whole weeks covering a month, Monday first; at least five rows so sheets keep their rhythm. */
export function monthGrid({ year, month }) {
    const lead = parts(iso(year, month, 1)).weekday;
    const length = new Date(year, month + 1, 0, 12).getDate();
    const rows = Math.max(5, Math.ceil((lead + length) / 7));
    return Array.from({ length: rows * 7 }, (_, i) => {
        const day = iso(year, month, 1 - lead + i);
        return { day, inMonth: parts(day).month === month, column: i % 7, row: Math.floor(i / 7), rows };
    });
}

export const weekStart = (day) => addDays(day, -parts(day).weekday);

export function weekLabel(start) {
    const a = parts(start);
    const b = parts(addDays(start, 6));
    if (a.year !== b.year) return `${MONTHS[a.month]} ${a.date}, ${a.year} – ${MONTHS[b.month]} ${b.date}, ${b.year}`;
    const end = a.month === b.month ? b.date : `${MONTHS[b.month]} ${b.date}`;
    return `${MONTHS[a.month]} ${a.date} – ${end}, ${b.year}`;
}

export const shortDate = (day) => {
    const p = parts(day);
    return `${MONTHS[p.month].slice(0, 3)} ${p.date}`;
};

export const longDate = (day) => {
    const p = parts(day);
    return `${WEEKDAYS[p.weekday]}, ${MONTHS[p.month]} ${p.date}, ${p.year}`;
};
