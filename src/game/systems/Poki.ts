/**
 * Poki SDK integration.
 *
 * Every call is a safe no-op when the SDK is absent, so the same build runs
 * standalone (local dev, itch.io, plain static hosting) and on Poki without a
 * second code path. The SDK script is only injected when the page is served
 * from a real host, which keeps local development offline and error-free.
 */

interface PokiSdk
{
    init: () => Promise<void>;
    gameLoadingFinished: () => void;
    gameplayStart: () => void;
    gameplayStop: () => void;
    commercialBreak: () => Promise<void>;
    rewardedBreak: () => Promise<boolean>;
}

const SDK_URL = 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js';
const LOAD_TIMEOUT_MS = 4000;

const getSdk = (): PokiSdk | null =>
{
    const candidate = (window as unknown as { PokiSDK?: PokiSdk }).PokiSDK;
    return candidate && typeof candidate.init === 'function' ? candidate : null;
};

const isLocalHost = (): boolean =>
{
    const host = window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '' || host === '[::1]';
};

/**
 * Poki hosts the game on its own domain, so anything non-local is a candidate.
 * `?poki=1` forces the load for testing a real build on a staging host.
 */
const shouldLoad = (): boolean =>
{
    if (getSdk()) {
        return false;
    }

    const forced = new URLSearchParams(window.location.search).get('poki');
    return forced === '1' || (forced !== '0' && !isLocalHost());
};

let ready = false;
let pending: Promise<void> | null = null;

const injectScript = (): Promise<void> =>
{
    return new Promise((resolve) => {
        let settled = false;

        const finish = () => {
            if (settled) {
                return;
            }
            settled = true;
            resolve();
        };

        const script = document.createElement('script');
        script.src = SDK_URL;
        script.async = true;
        script.onload = finish;
        script.onerror = finish;
        document.head.appendChild(script);

        // Never let a blocked or slow CDN stall the boot sequence.
        window.setTimeout(finish, LOAD_TIMEOUT_MS);
    });
};

export const Poki = {
    /**
     * Resolves once the SDK is initialised, or immediately when unavailable.
     * Safe to await during boot: it can never reject and never blocks longer
     * than the timeout.
     */
    async init (): Promise<void>
    {
        if (ready) {
            return;
        }

        if (pending) {
            return pending;
        }

        pending = (async () => {
            if (shouldLoad()) {
                await injectScript();
            }

            const sdk = getSdk();

            if (!sdk) {
                ready = true;
                return;
            }

            try {
                await sdk.init();
            } catch {
                // A failed init must not stop the game from starting.
            }

            ready = true;
        })();

        return pending;
    },

    /** The title screen is interactive: pre-roll can end here. */
    gameLoadingFinished (): void
    {
        try {
            getSdk()?.gameLoadingFinished();
        } catch {
            // Ignore SDK failures entirely.
        }
    },

    /** A run has started and the player has control. */
    gameplayStart (): void
    {
        try {
            getSdk()?.gameplayStart();
        } catch {
            // Ignore.
        }
    },

    /** The run has ended. Must be called before any ad break. */
    gameplayStop (): void
    {
        try {
            getSdk()?.gameplayStop();
        } catch {
            // Ignore.
        }
    },

    /**
     * Fire and forget ad break. Resolves immediately when the SDK is absent, so
     * the results screen never waits on an unavailable network.
     */
    async commercialBreak (): Promise<void>
    {
        const sdk = getSdk();

        if (!sdk) {
            return;
        }

        try {
            await sdk.commercialBreak();
        } catch {
            // A failed ad must never trap the player.
        }
    },

    /** Returns false when no SDK is present, so callers fall back gracefully. */
    async rewardedBreak (): Promise<boolean>
    {
        const sdk = getSdk();

        if (!sdk) {
            return false;
        }

        try {
            return await sdk.rewardedBreak();
        } catch {
            return false;
        }
    }
};