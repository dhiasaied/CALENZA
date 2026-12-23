export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const bind = (name) => $$(`[data-bind="${name}"]`);

/** Tiny element builder. Text always goes in as text, so task titles can never inject markup. */
export function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (key === 'class') node.className = value;
        else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
        else if (key in node && typeof value !== 'string') node[key] = value;
        else node.setAttribute(key, value);
    }
    node.append(...children);
    return node;
}

/** Re-renders a list without losing the keyboard position. */
export function replaceKeepingFocus(root, nodes) {
    const key = root.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    root.replaceChildren(...nodes);
    if (key) root.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus();
}

let timer = 0;
export function toast(message) {
    const box = $('.toast');
    box.textContent = message;
    box.classList.add('is-on');
    clearTimeout(timer);
    timer = setTimeout(() => box.classList.remove('is-on'), 4200);
}
