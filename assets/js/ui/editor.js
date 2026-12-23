import { monthOf, compareMonths } from '../core/dates.js';
import { $, $$, toast } from './dom.js';

/**
 * Writing a note. The visible note is a 3D object; a transparent text field lies exactly
 * on top of it, so typing, selection, phone keyboards and screen readers all keep working.
 */
export function createEditor(ctx) {
    const root = $('.editor');
    const field = $('textarea', root);
    const form = $('form', root);
    const save = $('[type="submit"]', form);
    const remove = $('[data-action="delete"]', form);
    const inputs = form.elements;
    let task = null;
    let day = '';
    let busy = false;
    let returnFocus = null;

    const scene = () => ctx.world?.editor;
    const value = () => field.value.replace(/\s*\n\s*/g, ' ');

    function placeField() {
        if (!ctx.world) return;
        const r = scene().noteRect(ctx.world.size.w, ctx.world.size.h);
        Object.assign(field.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, fontSize: `${Math.max(16, r.width * 0.16)}px` });
    }

    function open(next) {
        if (!root.hidden || busy) return;
        task = next.task ? ctx.store.tasks.get(next.task.id) : null;
        day = task?.date ?? next.day;
        returnFocus = document.activeElement;
        const color = task?.color ?? 'yellow';
        field.value = task?.title ?? '';
        $$('[name="color"]', form).forEach((r) => { r.checked = r.value === color; });
        inputs.date.value = day;
        inputs.time.value = task?.time ?? '09:00';
        inputs.project.value = task?.project ?? 'Personal';
        inputs.details.value = task?.details ?? '';
        inputs.pinned.checked = task?.pinned ?? true;
        remove.hidden = !task;
        save.disabled = !value().trim();
        root.hidden = false;
        ctx.lock(true);
        ctx.world?.resize(); // The frame has a size only now that the editor is displayed.
        placeField();
        ctx.world?.focusOn(ctx.world.station.name === 'calendar' ? ctx.world.station.dayPoint(day) : null);
        scene()?.show({ day, count: ctx.store.on(day).length, value: field.value, color, pinned: inputs.pinned.checked });
        requestAnimationFrame(() => root.classList.add('is-on'));
        field.focus({ preventScroll: true });
        field.setSelectionRange(field.value.length, field.value.length);
    }

    function close(flyTo) {
        root.classList.remove('is-on');
        root.hidden = true;
        ctx.lock(false);
        ctx.world?.unfocus();
        scene()?.hide(flyTo);
        field.blur();
        if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    }

    /** A pinned note flies to its square when that square is in view. */
    function landing(date, pinned) {
        const { world } = ctx;
        if (!world || !pinned || world.station.name !== 'calendar' || compareMonths(world.station.month, monthOf(date))) return null;
        const point = world.station.dayPoint(date);
        return point && world.screenPoint(point);
    }

    async function submit() {
        const title = value().trim();
        if (!title || busy) return;
        if (!form.reportValidity()) return;
        const data = {
            title, date: inputs.date.value, time: inputs.time.value, project: inputs.project.value,
            details: inputs.details.value.trim(), color: inputs.color.value, pinned: inputs.pinned.checked,
        };
        busy = true;
        save.disabled = true;
        const known = Boolean(task);
        try {
            if (known) await ctx.store.update(task.id, data);
            else await ctx.store.add(data);
            close(landing(data.date, data.pinned));
            if (data.date !== ctx.day) ctx.select(data.date);
        } catch (error) {
            toast(error.message); // The note stays open, so nothing written is lost.
        } finally {
            busy = false;
            save.disabled = !value().trim();
        }
    }

    field.addEventListener('input', () => {
        save.disabled = !value().trim();
        scene()?.write(value());
    });
    field.addEventListener('focus', () => { if (scene()) scene().focused = true; });
    field.addEventListener('blur', () => { if (scene()) scene().focused = false; });
    field.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(); }
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    form.addEventListener('change', (e) => {
        if (e.target.name === 'color') { scene()?.recolor(e.target.value); ctx.sound.page(); }
        if (e.target.name === 'pinned') scene()?.setPinned(e.target.checked);
        if (e.target.name === 'date' && e.target.value) { day = e.target.value; scene()?.relabel(day, ctx.store.on(day).length); }
    });
    $('[data-action="cancel"]', form).addEventListener('click', () => close());
    remove.addEventListener('click', () => {
        const { id } = task;
        close();
        ctx.attempt(() => ctx.store.remove(id));
    });
    // A click beside the card closes it, as long as nothing would be lost.
    root.addEventListener('pointerdown', (e) => {
        if (e.target === root && value().trim() === (task?.title ?? '')) close();
    });
    root.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.preventDefault(); close(); return; }
        if (e.key !== 'Tab') return;
        const stops = $$('textarea, input:not([type="radio"]), input:checked, select, button', root).filter((n) => !n.disabled && !n.hidden);
        const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
        if (document.activeElement === edge) { e.preventDefault(); stops[e.shiftKey ? stops.length - 1 : 0].focus(); }
    });
    for (const target of [window, window.visualViewport]) target?.addEventListener('resize', () => { if (!root.hidden) requestAnimationFrame(placeField); });

    return { open };
}
