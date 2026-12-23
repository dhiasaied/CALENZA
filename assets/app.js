import './styles/app.css';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import { quality, webglAvailable } from './js/core/quality.js';
import { addDays, monthOf, parts, today, weekStart } from './js/core/dates.js';
import { Store } from './js/core/store.js';
import { FocusTimer } from './js/core/timer.js';
import { sound } from './js/core/sound.js';
import { loadFonts } from './js/scene/textures/draw.js';
import { $, $$, toast } from './js/ui/dom.js';
import { createAgenda } from './js/ui/agenda.js';
import { createEditor } from './js/ui/editor.js';
import { createLists } from './js/ui/lists.js';
import { createFocusCard } from './js/ui/focusCard.js';
import { createBoardBar } from './js/ui/boardBar.js';
import { createSearch } from './js/ui/search.js';
import { createWeekBar } from './js/ui/weekBar.js';

const STATIONS = ['calendar', 'week', 'pinboard', 'focus'];
const TITLES = ['Calendar', 'Week', 'Pinboard', 'Focus'];
const URLS = $$('.tabs a').map((a) => a.getAttribute('href'));
const body = document.body;

/** Everything the 3D objects and the panels share. */
const listeners = {};
const ctx = {
    store: new Store(),
    timer: new FocusTimer(),
    sound,
    world: null,
    day: today(),
    wake: (seconds, shadows) => ctx.world?.wake(seconds, shadows),
    on: (name, fn) => (listeners[name] ??= []).push(fn),
    emit: (name, data) => listeners[name]?.forEach((fn) => fn(data)),
    /** Runs a store change and reports a refusal instead of failing silently. */
    async attempt(work) {
        try { return await work(); } catch (error) { toast(error.message); return null; }
    },
};

// ── Scrolling: the page is a tall track, and its position moves the camera ──────────
const lenis = quality.reducedMotion ? null : new Lenis({ lerp: 0.11 });
let stopLength = 1;
let trackWidth = 0;
let snapTimer = 0;
let lastWheel = -1000;
let touching = false;
let restingAt = STATIONS.indexOf(body.dataset.view);

function measureTrack() {
    if (trackWidth === window.innerWidth) return; // Phone address bars change only the height.
    const progress = trackWidth ? window.scrollY / stopLength : STATIONS.indexOf(body.dataset.view);
    trackWidth = window.innerWidth;
    stopLength = Math.round(window.innerHeight * 1.15);
    $('.track').style.height = `calc(${stopLength * (STATIONS.length - 1)}px + 100vh)`;
    lenis?.resize();
    const top = Math.round(progress * stopLength);
    if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
    else window.scrollTo(0, top);
}

const scrollProgress = () => Math.min(STATIONS.length - 1, Math.max(0, window.scrollY / stopLength));

ctx.goto = (name) => {
    restingAt = STATIONS.indexOf(name);
    const top = restingAt * stopLength;
    if (lenis) {
        const stops = Math.abs(top - window.scrollY) / stopLength;
        lenis.scrollTo(top, { duration: 0.9 + stops * 0.45, easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2) });
    } else window.scrollTo(0, top);
};

/** When scrolling rests between two stops, carry on in the same direction: one flick, one stop. */
function planSnap(wait = 170) {
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => {
        if (touching || body.classList.contains('is-writing')) return;
        // With the wheel, judge where the page is heading instead of waiting for it to arrive.
        const p = (lenis?.targetScroll ?? window.scrollY) / stopLength;
        const travelled = p - restingAt;
        const steps = Math.abs(travelled) < 0.09 ? 0 : Math.sign(travelled) * Math.max(1, Math.round(Math.abs(travelled)));
        const next = Math.min(STATIONS.length - 1, Math.max(0, restingAt + steps));
        restingAt = next;
        if (Math.abs(p - next) > 0.004) ctx.goto(STATIONS[next]);
    }, wait);
}

window.addEventListener('scroll', () => {
    if (ctx.world) ctx.world.rig.target = scrollProgress();
    else showStation(STATIONS[Math.round(scrollProgress())]);
    if (performance.now() - lastWheel > 700) planSnap();
}, { passive: true });
window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.target.closest?.('[data-lenis-prevent]')) return;
    lastWheel = performance.now();
    planSnap(110);
}, { passive: true });
window.addEventListener('touchstart', () => { touching = true; }, { passive: true });
for (const end of ['touchend', 'touchcancel']) window.addEventListener(end, () => { touching = false; planSnap(); }, { passive: true });

// ── Navigation ──────────────────────────────────────────────────────────────────────
function movePill() {
    const tab = $('.tabs a[aria-current]');
    const pill = $('.tabs__pill');
    pill.style.width = `${tab.offsetWidth}px`;
    pill.style.transform = `translateX(${tab.offsetLeft}px)`;
}

function showStation(name) {
    const index = STATIONS.indexOf(name);
    body.dataset.view = name;
    $$('[data-station]').forEach((s) => {
        const on = s.dataset.station === name;
        s.classList.toggle('is-on', on);
        s.inert = !on;
    });
    $$('.tabs a').forEach((a, i) => (i === index ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    movePill();
    document.title = `${TITLES[index]} · CALENZA`;
    history.replaceState(null, '', URLS[index] + location.search);
}

ctx.select = (day) => {
    ctx.day = day;
    ctx.world?.stations[0].goTo(monthOf(day));
    ctx.emit('day', day);
};

// ── Wiring ──────────────────────────────────────────────────────────────────────────
function connect() {
    const editor = createEditor(ctx);
    const lists = createLists(ctx);
    createAgenda(ctx);
    createFocusCard(ctx);
    createBoardBar(ctx);
    createWeekBar(ctx);
    const search = createSearch(ctx);

    ctx.on('station', showStation);
    ctx.on('travel', (on) => body.classList.toggle('is-travelling', on));
    ctx.on('toast', toast);
    ctx.on('select', ctx.select);
    ctx.on('open', ({ day, task }) => {
        if (day !== ctx.day) { ctx.day = day; ctx.emit('day', day); }
        editor.open({ day, task });
    });
    ctx.on('toggle', (task) => {
        sound.pencil();
        ctx.attempt(() => ctx.store.update(task.id, { done: !ctx.store.tasks.get(task.id).done }));
    });
    ctx.on('reorder', (ids) => ctx.attempt(() => ctx.store.reorder(ids)));
    // Turning to another month moves the agenda along, unless the day already belongs to it.
    ctx.on('month', ({ year, month }) => {
        const p = parts(ctx.day);
        if (p.year !== year || p.month !== month) {
            const now = parts(today());
            const first = `${year}-${String(month + 1).padStart(2, '0')}-01`;
            ctx.day = now.year === year && now.month === month ? today() : first;
            ctx.emit('day', ctx.day);
        }
        lists.render();
    });
    ctx.store.addEventListener('change', () => ctx.world?.markDirty(['calendar', 'week', 'pinboard']));

    const actions = {
        new: () => editor.open({ day: body.dataset.view === 'calendar' ? ctx.day : today() }),
        search: () => search.open(),
        timer: () => ctx.timer.toggle(),
        'timer-reset': () => ctx.timer.reset(),
        'day-prev': () => ctx.select(addDays(ctx.day, -1)),
        'day-next': () => ctx.select(addDays(ctx.day, 1)),
        'week-prev': () => ctx.turnWeek(-7),
        'week-next': () => ctx.turnWeek(7),
        'week-today': () => ctx.showWeek(weekStart(today())),
    };
    document.addEventListener('click', (e) => {
        const link = e.target.closest('[data-goto]');
        if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
            e.preventDefault();
            ctx.goto(link.dataset.goto);
        }
        actions[e.target.closest('[data-action]')?.dataset.action]?.();
    });
    document.addEventListener('keydown', (e) => {
        if (body.classList.contains('is-writing') || e.altKey) return;
        const typing = e.target.closest?.('input, select, textarea');
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search.open(); }
        else if (!typing && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n' && !$('.search').open) { e.preventDefault(); actions.new(); }
    });
}

ctx.lock = (on) => {
    body.classList.toggle('is-writing', on);
    if (on) lenis?.stop();
    else lenis?.start();
};

async function boot() {
    showStation(body.dataset.view);
    measureTrack();
    const loaded = await Promise.all([ctx.attempt(() => ctx.store.load().then(() => true)), loadFonts()]);
    if (!loaded[0]) toast('Your tasks could not be loaded. Refresh the page to try again.');

    if (webglAvailable()) {
        try {
            const { World } = await import('./js/scene/World.js');
            ctx.world = new World($('canvas.studio'), ctx, {
                compact: () => window.matchMedia('(max-width: 820px) and (orientation: portrait), (max-width: 600px)').matches,
                rect: (name) => $(`[data-frame="${name}"]`).getBoundingClientRect(),
            });
        } catch (error) {
            console.error('The 3D studio could not start:', error);
        }
    }
    body.classList.toggle('no-webgl', !ctx.world);
    connect();
    ctx.emit('day', ctx.day);

    const { world } = ctx;
    if (world) {
        const progress = scrollProgress();
        Object.assign(world.rig, { target: progress, progress, intro: quality.reducedMotion ? 0 : 1 });
        world.index = Math.round(progress);
        // Panels animate with transforms, so measure them only after layout has settled.
        const resize = () => { measureTrack(); movePill(); world.resize(); };
        window.addEventListener('resize', resize);
        window.visualViewport?.addEventListener('resize', () => {
            document.documentElement.style.setProperty('--visible', `${window.visualViewport.height}px`);
            if (body.classList.contains('is-writing')) world.resize();
        });
        world.resize();
        await world.prepare();
        gsap.to(world.rig, { intro: 0, duration: 2.2, delay: 0.15, ease: 'power3.inOut', onUpdate: () => world.wake(0.1) });
    }
    movePill();
    body.classList.remove('is-loading');

    let last = performance.now();
    gsap.ticker.add((time) => {
        lenis?.raf(time * 1000);
        const now = performance.now();
        world?.tick((now - last) / 1000);
        last = now;
    });
    window.__calenza = ctx;
    document.documentElement.dataset.ready = '1';
}

boot();
