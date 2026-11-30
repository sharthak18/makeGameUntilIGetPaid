import StartGame from './game/main';

/**
 * True when the page is running inside an iframe, which is how portal sites
 * (Poki included) host games. Used to suppress the standalone-only portrait
 * prompt.
 */
const isEmbedded = (): boolean => {
    try {
        return window.self !== window.top;
    } catch {
        // Cross-origin access to window.top throws, which itself means embedded.
        return true;
    }
};

document.addEventListener('DOMContentLoaded', () => {

    if (isEmbedded()) {
        document.body.classList.add('embedded');
    }

    const game = StartGame('game-container');

    // Dev only: expose the running game so the scene state can be inspected from
    // the console. Stripped from production builds by Vite.
    if (import.meta.env.DEV) {
        (window as unknown as { game: Phaser.Game }).game = game;
    }

});