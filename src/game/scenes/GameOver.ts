import { Input, Scene } from 'phaser';
import { drawNebula, drawStarfield } from '../art';
import { Poki } from '../systems/Poki';
import { Sound } from '../systems/Sound';
import { loadBestScore } from '../systems/Storage';

export interface GameOverData
{
    score?: number;
    best?: number;
    isNewBest?: boolean;
    cores?: number;
    survivedMs?: number;
}

export class GameOver extends Scene
{
    private score = 0;
    private best = 0;
    private isNewBest = false;
    private cores = 0;
    private survivedMs = 0;
    private restarted = false;
    private adRunning = false;

    constructor ()
    {
        super('GameOver');
    }

    init (data: GameOverData = {})
    {
        this.score = Math.max(0, Math.floor(data.score ?? 0));
        this.best = Math.max(this.score, Math.floor(data.best ?? loadBestScore()));
        this.isNewBest = Boolean(data.isNewBest);
        this.cores = Math.max(0, Math.floor(data.cores ?? 0));
        this.survivedMs = Math.max(0, Math.floor(data.survivedMs ?? 0));
        this.restarted = false;
    }

    create ()
    {
        const { width, height } = this.scale;

        this.cameras.main.setBackgroundColor('#050713');
        this.cameras.main.fadeIn(240, 5, 7, 19);

        drawNebula(this, width, height);
        drawStarfield(this, width, height, 9321, 120);

        this.add.text(width / 2, 92, 'RUN TERMINATED', {
            fontFamily: 'Arial, sans-serif', fontSize: 12, color: '#8aa9c3',
            letterSpacing: 5
        }).setOrigin(0.5);

        this.add.text(width / 2, 146, 'GAME OVER', {
            fontFamily: 'Arial, sans-serif', fontSize: 46, color: '#ff6b9d',
            fontStyle: 'bold', letterSpacing: 6
        }).setOrigin(0.5);

        this.add.text(width / 2, 208, `${this.score}`, {
            fontFamily: 'Arial, sans-serif', fontSize: 64, color: '#eafaff',
            fontStyle: 'bold', letterSpacing: 2
        }).setOrigin(0.5);

        this.add.text(width / 2, 252, 'POINTS', {
            fontFamily: 'Arial, sans-serif', fontSize: 11, color: '#7fa6c4',
            letterSpacing: 4
        }).setOrigin(0.5);

        if (this.isNewBest && this.score > 0) {
            const badge = this.add.text(width / 2, 292, 'NEW  BEST', {
                fontFamily: 'Arial, sans-serif', fontSize: 13, color: '#6dffd0',
                letterSpacing: 4
            }).setOrigin(0.5);

            this.tweens.add({
                targets: badge,
                alpha: 0.3,
                duration: 620,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut'
            });
        }

        this.createStats(width);

        this.add.text(width / 2, height - 84, 'PRESS SPACE OR TAP TO RETRY', {
            fontFamily: 'Arial, sans-serif', fontSize: 14, color: '#eafaff',
            letterSpacing: 3
        }).setOrigin(0.5);

        this.add.text(width / 2, height - 46, 'ESC RETURNS TO TITLE', {
            fontFamily: 'Arial, sans-serif', fontSize: 10, color: '#5f7c95',
            letterSpacing: 3
        }).setOrigin(0.5);

        const retryKey = this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.SPACE);
        const upKey = this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.UP);
        const enterKey = this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.ENTER);
        const escapeKey = this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.ESC);

        retryKey?.on('down', () => this.retry());
        upKey?.on('down', () => this.retry());
        enterKey?.on('down', () => this.retry());
        escapeKey?.on('down', () => this.toTitle());

        this.input.once('pointerdown', () => this.retry());

        // Poki wants the ad break between runs, not during play. The results
        // screen is the natural slot, so it fires here and input stays locked
        // until it resolves.
        void this.beginAdBreak();
    }

    /**
     * Runs the commercial break that Poki places between runs. When the SDK is
     * absent (local play, other hosts) this resolves instantly, so the screen is
     * never gated behind an unavailable network.
     */
    private async beginAdBreak ()
    {
        this.adRunning = true;
        await Poki.commercialBreak();
        this.adRunning = false;
    }

    private createStats (width: number)
    {
        const rows: Array<[string, string]> = [
            ['BEST', `${this.best}`],
            ['CORES', `${this.cores}`],
            ['TIME', this.formatTime(this.survivedMs)]
        ];

        const startY = 336;

        rows.forEach(([label, value], index) => {
            const y = startY + index * 26;

            this.add.text(width / 2 - 120, y, label, {
                fontFamily: 'Arial, sans-serif', fontSize: 12, color: '#7fa6c4',
                letterSpacing: 3
            }).setOrigin(0, 0.5);

            this.add.text(width / 2 + 120, y, value, {
                fontFamily: 'Arial, sans-serif', fontSize: 13, color: '#cfe6f6',
                letterSpacing: 2
            }).setOrigin(1, 0.5);
        });
    }

    private formatTime (ms: number): string
    {
        const totalSeconds = Math.floor(ms / 1000);
        const seconds = totalSeconds % 60;
        const minutes = Math.floor(totalSeconds / 60);
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }

    private retry ()
    {
        // A key press arriving during the ad must not skip or double-fire it.
        if (this.restarted || this.adRunning) {
            return;
        }

        this.restarted = true;
        Sound.play('start');
        this.scene.start('Game');
    }

    private toTitle ()
    {
        if (this.restarted || this.adRunning) {
            return;
        }

        this.restarted = true;
        this.scene.start('MainMenu');
    }
}
