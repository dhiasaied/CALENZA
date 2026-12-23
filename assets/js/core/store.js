import { today } from './dates.js';

export const PROJECT_COLORS = { Studio: '#d9a227', Harbor: '#2f8f83', Orchard: '#c2453d', Personal: '#5b7fb8' };

const byTime = (a, b) => a.time.localeCompare(b.time) || a.position - b.position;

/** Client copy of the workspace. Changes show at once and are undone if the server refuses them. */
export class Store extends EventTarget {
    tasks = new Map();
    sessions = [];

    async load() {
        const data = await this.#request('GET', `/api/workspace?today=${today()}`);
        this.tasks = new Map(data.tasks.map((t) => [t.id, t]));
        this.sessions = data.sessions;
        this.#changed();
    }

    all() { return [...this.tasks.values()]; }
    on(day) { return this.all().filter((t) => t.date === day).sort(byTime); }

    async add(input) {
        const task = await this.#request('POST', '/api/tasks', input);
        this.tasks.set(task.id, task);
        this.#changed();
        return task;
    }

    async update(id, changes) {
        const before = this.tasks.get(id);
        if (!before) return;
        this.tasks.set(id, { ...before, ...changes });
        this.#changed();
        try {
            await this.#request('PATCH', `/api/tasks/${id}`, changes);
        } catch (error) {
            // Undo only the fields this call changed: another edit may have landed since.
            const now = this.tasks.get(id);
            if (now) {
                const undo = Object.fromEntries(Object.keys(changes).map((k) => [k, before[k]]));
                this.tasks.set(id, { ...now, ...undo });
                this.#changed();
            }
            throw error;
        }
    }

    async remove(id) {
        const before = this.tasks.get(id);
        if (!before) return;
        this.tasks.delete(id);
        this.#changed();
        try {
            await this.#request('DELETE', `/api/tasks/${id}`);
        } catch (error) {
            this.tasks.set(id, before);
            this.#changed();
            throw error;
        }
    }

    /** `ids` is the visible board order; hidden notes keep the positions they had. */
    async reorder(ids) {
        const positions = ids.map((id) => this.tasks.get(id).position).sort((a, b) => a - b);
        const before = ids.map((id) => this.tasks.get(id));
        ids.forEach((id, i) => this.tasks.set(id, { ...this.tasks.get(id), position: positions[i] }));
        this.#changed();
        try {
            await this.#request('PUT', '/api/board', { ids });
        } catch (error) {
            before.forEach((t) => {
                const now = this.tasks.get(t.id);
                if (now) this.tasks.set(t.id, { ...now, position: t.position });
            });
            this.#changed();
            throw error;
        }
    }

    async logSession(minutes, taskId) {
        const session = await this.#request('POST', '/api/sessions', { minutes, taskId });
        this.sessions = [session, ...this.sessions];
        this.dispatchEvent(new Event('sessions'));
    }

    #changed() { this.dispatchEvent(new Event('change')); }

    async #request(method, url, body) {
        let response;
        try {
            response = await fetch(url, {
                method,
                headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
                body: body ? JSON.stringify(body) : undefined,
            });
        } catch {
            throw new Error('You seem to be offline. The change was not saved.');
        }
        if (response.status === 204) return null;
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(Object.values(data?.errors ?? {})[0] ?? 'Something went wrong. The change was not saved.');
        return data;
    }
}
