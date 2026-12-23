/** Small synthesised sounds: no audio files, and silent until the first click or key press. */
let context = null;
let muted = false;
try { muted = localStorage.getItem('calenza.muted') === '1'; } catch { /* Keep the default. */ }

const unlock = () => {
    context ??= new (window.AudioContext || window.webkitAudioContext)();
    context.resume();
};
window.addEventListener('pointerdown', unlock, { passive: true });
window.addEventListener('keydown', unlock);

function noise(duration, frequency, gain, sweep = 1) {
    if (!context || muted) return;
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (0.35 + 0.65 * Math.random() ** 6);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    const now = context.currentTime;
    filter.frequency.setValueAtTime(frequency, now);
    filter.frequency.exponentialRampToValueAtTime(frequency * sweep, now + duration);
    const volume = context.createGain();
    volume.gain.setValueAtTime(0.0001, now);
    volume.gain.exponentialRampToValueAtTime(gain, now + duration * 0.15);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(volume).connect(context.destination);
    source.start();
}

function tone(frequency, duration, gain, delay = 0) {
    if (!context || muted) return;
    const now = context.currentTime + delay;
    const oscillator = context.createOscillator();
    oscillator.frequency.value = frequency;
    const volume = context.createGain();
    volume.gain.setValueAtTime(gain, now);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(volume).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
}

export const sound = {
    get muted() { return muted; },
    toggle() {
        muted = !muted;
        try { localStorage.setItem('calenza.muted', muted ? '1' : '0'); } catch { /* Not remembered. */ }
        return muted;
    },
    tear: () => noise(0.55, 2200, 0.16, 0.45),
    page: () => noise(0.38, 1200, 0.09, 1.8),
    pin: () => { noise(0.05, 900, 0.2); tone(190, 0.09, 0.1); },
    pencil: () => noise(0.12, 3600, 0.05, 0.8),
    click: () => noise(0.025, 3000, 0.09),
    bell: () => [0, 0.28, 0.56].forEach((d) => { tone(1480, 1.4, 0.12, d); tone(2217, 0.9, 0.05, d); }),
};
