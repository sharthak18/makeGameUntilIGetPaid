const BEST_SCORE_KEY = 'orbit-shift:best-score';
const MUTED_KEY = 'orbit-shift:muted';

/**
 * localStorage can throw (private mode, blocked cookies, sandboxed iframes), so
 * every access is guarded and the game simply falls back to in-memory defaults.
 */
const read = (key: string): string | null =>
{
    try {
        return window.localStorage.getItem(key);
    } catch {
        return null;
    }
};

const write = (key: string, value: string): void =>
{
    try {
        window.localStorage.setItem(key, value);
    } catch {
        // Persistence is a nice to have; never break the game over it.
    }
};

export const loadBestScore = (): number =>
{
    const raw = read(BEST_SCORE_KEY);
    const parsed = raw === null ? 0 : Number.parseInt(raw, 10);

    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

export const saveBestScore = (score: number): void =>
{
    if (!Number.isFinite(score) || score <= 0) {
        return;
    }

    write(BEST_SCORE_KEY, `${Math.floor(score)}`);
};

export const loadMuted = (): boolean => read(MUTED_KEY) === '1';

export const saveMuted = (muted: boolean): void => write(MUTED_KEY, muted ? '1' : '0');
