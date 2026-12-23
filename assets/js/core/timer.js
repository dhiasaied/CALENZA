const KEY = 'calenza.timer';

/** Focus timer. It stores its end time, so it stays right after a reload or a sleeping tab. */
export class FocusTimer extends EventTarget {
    minutes = 25;
    left = 25 * 60; // seconds
    running = false;
    taskId = '';
    #endsAt = 0;
    #shown = -1;

    constructor() {
        super();
        try {
            const saved = JSON.parse(localStorage.getItem(KEY));
            if (saved && saved.minutes >= 1 && saved.minutes <= 60) {
                this.minutes = saved.minutes;
                this.taskId = String(saved.taskId ?? '');
                this.running = Boolean(saved.running);
                this.#endsAt = Number(saved.endsAt) || 0;
                this.left = this.running ? this.#remaining() : Math.min(Math.max(1, Number(saved.left) || 0), this.minutes * 60);
            }
        } catch { /* Nothing usable was saved: start fresh. */ }
        setInterval(() => this.#tick(), 200);
    }

    get label() {
        const s = Math.ceil(this.left);
        return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }

    get started() { return this.running || this.left < this.minutes * 60; }

    setMinutes(minutes) {
        if (this.running) this.running = false;
        this.minutes = Math.min(60, Math.max(1, Math.round(minutes)));
        this.left = this.minutes * 60;
        this.#emit();
    }

    setTask(id) {
        this.taskId = id;
        this.#emit();
    }

    toggle() {
        this.running = !this.running;
        if (this.running) this.#endsAt = Date.now() + this.left * 1000;
        this.#emit();
    }

    reset() { this.setMinutes(this.minutes); }

    #remaining() { return Math.max(0, (this.#endsAt - Date.now()) / 1000); }

    #tick() {
        if (!this.running) return;
        this.left = this.#remaining();
        if (this.left <= 0) {
            const { minutes, taskId } = this;
            this.setMinutes(minutes);
            this.dispatchEvent(new CustomEvent('finish', { detail: { minutes, taskId } }));
        } else if (Math.ceil(this.left) !== this.#shown) {
            this.#shown = Math.ceil(this.left);
            this.dispatchEvent(new Event('change'));
        }
    }

    #emit() {
        try {
            localStorage.setItem(KEY, JSON.stringify({ minutes: this.minutes, left: this.left, running: this.running, taskId: this.taskId, endsAt: this.#endsAt }));
        } catch { /* Private mode: the timer still works for this visit. */ }
        this.dispatchEvent(new Event('change'));
    }
}
