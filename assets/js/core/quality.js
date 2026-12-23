/**
 * Picks a rendering tier once at boot so every object can scale its cost.
 * `?quality=low|medium|high` overrides the guess.
 */
const coarse = window.matchMedia('(pointer: coarse)').matches;
const small = Math.min(window.innerWidth, window.innerHeight) < 700;
const cores = navigator.hardwareConcurrency || 4;
const memory = navigator.deviceMemory || 8;
const forced = new URLSearchParams(window.location.search).get('quality');

let tier = 'high';
if (coarse || small) tier = cores <= 4 || memory <= 3 ? 'low' : 'medium';
if (['low', 'medium', 'high'].includes(forced)) tier = forced;

const low = tier === 'low';
const dpr = Math.min(window.devicePixelRatio || 1, low ? 1.5 : 2);

// Paper is printed at the size it is seen: sharper only wastes memory, and shrinking a
// texture too far washes out small type.
const perUnit = () => window.innerWidth / (window.innerWidth > 820 ? 15.5 : 9) * dpr * 1.2;
const high = tier === 'high';

export const quality = {
    tier,
    dpr,
    shadowMapSize: high ? 2048 : 1024,
    /** Texture pixels per world unit for the large sheets of paper. */
    get paperDensity() { return Math.round(Math.min(230, Math.max(90, perUnit()))); },
    get noteTexture() { return Math.round(Math.min(640, Math.max(256, perUnit() * 2.8))); },
    segments: low ? 24 : 44,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
};

export function webglAvailable() {
    try {
        return Boolean(document.createElement('canvas').getContext('webgl2'));
    } catch {
        return false;
    }
}
