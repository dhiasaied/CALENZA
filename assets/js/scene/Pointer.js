const SLOP = 7; // pixels a finger may drift before a tap becomes a drag
const HOLD = 230; // ms a finger rests on a note before it can be dragged

/**
 * Turns pointer events into hover, tap and drag on the station in view. On touch screens the page
 * keeps scrolling unless the finger grabbed something: at once on the corner or dial, after a short hold on notes.
 */
export class Pointer {
    #start = null;
    #timer = 0;

    constructor(canvas, world) {
        this.canvas = canvas;
        this.world = world;
        canvas.addEventListener('pointerdown', (e) => this.#down(e));
        canvas.addEventListener('pointermove', (e) => this.#move(e));
        canvas.addEventListener('pointerup', (e) => this.#up(e, false));
        canvas.addEventListener('pointercancel', (e) => this.#up(e, true));
        canvas.addEventListener('pointerleave', () => { if (!this.#start) this.#hover(null, null); });
        // Fired after pointerdown, so we already know whether something was grabbed.
        const hold = (e) => { if (this.#start?.pressed && e.cancelable) e.preventDefault(); };
        canvas.addEventListener('touchstart', hold, { passive: false });
        canvas.addEventListener('touchmove', hold, { passive: false });
        canvas.addEventListener('contextmenu', (e) => { if (e.pointerType === 'touch') e.preventDefault(); });
    }

    get dragging() { return Boolean(this.#start?.pressed); }

    #hover(station, hit) {
        if (this.station && this.station !== station) this.station.hover?.(null);
        this.station = station;
        station?.hover?.(hit);
        this.canvas.style.cursor = hit?.cursor ?? '';
    }

    #down(e) {
        if (!e.isPrimary || e.button !== 0) return;
        const station = this.world.reachable;
        const point = station && this.world.pointOn(station, e.clientX, e.clientY);
        const hit = point && station.pick(point);
        if (!hit) return;
        const start = { station, hit, x: e.clientX, y: e.clientY, last: point, pressed: false, moved: false };
        this.#start = start;
        this.canvas.setPointerCapture(e.pointerId);
        const press = () => {
            start.pressed = true;
            station.press?.(hit, start.last);
            if (hit.cursor === 'grab') this.canvas.style.cursor = 'grabbing';
        };
        if (hit.drag === 'now' || (hit.drag && e.pointerType === 'mouse')) press();
        else if (hit.drag) this.#timer = setTimeout(() => { press(); start.moved = true; station.drag(start.last); navigator.vibrate?.(12); }, HOLD);
    }

    #move(e) {
        const start = this.#start;
        if (!start) {
            if (e.pointerType !== 'mouse') return;
            const station = this.world.reachable;
            const point = station && this.world.pointOn(station, e.clientX, e.clientY);
            this.#hover(station, point ? station.pick(point) : null);
            return;
        }
        if (!e.isPrimary) return;
        start.last = this.world.pointOn(start.station, e.clientX, e.clientY) ?? start.last;
        if (!start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > SLOP) {
            start.moved = true;
            if (!start.pressed) clearTimeout(this.#timer);
        }
        if (start.pressed && start.moved) start.station.drag?.(start.last);
    }

    #up(e, cancelled) {
        const start = this.#start;
        if (!start || !e.isPrimary) return;
        clearTimeout(this.#timer);
        this.#start = null;
        this.canvas.style.cursor = '';
        if (start.pressed) start.station.release?.(cancelled || !start.moved);
        if (!cancelled && !start.moved) start.station.tap?.(start.hit);
    }
}
