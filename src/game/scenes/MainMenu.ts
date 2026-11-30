import { Input, Scene } from 'phaser';
import { createShipArtwork, drawNebula, drawPlanet, drawStarfield } from '../art';
import { Poki } from '../systems/Poki';
import { Sound } from '../systems/Sound';
import { loadBestScore } from '../systems/Storage';

export class MainMenu extends Scene
{
    private started = false;
    private prompt!: Phaser.GameObjects.Text;

    constructor ()
    {
        super('MainMenu');
    }

    create ()
    {
        const { width, height } = this.scale;

        this.started = false;
        this.cameras.main.setBackgroundColor('#050713');
        this.cameras.main.fadeIn(260, 5, 7, 19);

        drawNebula(this, width, height);
        drawStarfield(this, width, height, 4831, 140);
        drawPlanet(this, width / 2, height / 2 - 10, 74);

        this.add.text(width / 2, height / 2 - 150, 'ORBIT SHIFT', {
            fontFamily: 'Arial, sans-serif', fontSize: 44, color: '#eafaff',
            fontStyle: 'bold', letterSpacing: 7, align: 'center'
        }).setOrigin(0.5);

        this.add.text(width / 2, height / 2 - 104, 'SURVIVE THE RINGS', {
            fontFamily: 'Arial, sans-serif', fontSize: 13, color: '#70dff5',
            letterSpacing: 4, align: 'center'
        }).setOrigin(0.5);

        this.createOrbitPreview();

        const best = loadBestScore();
        this.add.text(width / 2, height - 96, best > 0 ? `BEST  ${best}` : 'NO RUNS YET', {
            fontFamily: 'Arial, sans-serif', fontSize: 12, color: '#7fa6c4',
            letterSpacing: 3
        }).setOrigin(0.5);

        this.prompt = this.add.text(width / 2, height - 58, 'PRESS SPACE OR TAP TO START', {
            fontFamily: 'Arial, sans-serif', fontSize: 14, color: '#eafaff',
            letterSpacing: 3, align: 'center'
        }).setOrigin(0.5);

        this.tweens.add({
            targets: this.prompt,
            alpha: 0.35,
            duration: 900,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        this.add.text(width / 2, height - 26, 'SPACE / TAP SWITCHES ORBIT   ·   M MUTES AUDIO', {
            fontFamily: 'Arial, sans-serif', fontSize: 10, color: '#5f7c95',
            letterSpacing: 2, align: 'center'
        }).setOrigin(0.5);

        this.input.keyboard?.addKey(Input.Keyboard.KeyCodes.M)
            .on('down', () => Sound.toggleMute());

        // Explicit bindings so mute (M) and other keys cannot accidentally start
        // a run.
        const startKeys = [
            Input.Keyboard.KeyCodes.SPACE,
            Input.Keyboard.KeyCodes.UP,
            Input.Keyboard.KeyCodes.ENTER
        ];

        for (const code of startKeys) {
            this.input.keyboard?.addKey(code).on('down', () => this.begin());
        }

        this.input.once('pointerdown', () => this.begin());

        // The title screen is interactive, so any pre-roll ad can end here.
        Poki.gameLoadingFinished();
    }

    /**
     * A ship circling a ring, purely decorative, to show the core verb before the
     * player reads any instructions.
     */
    private createOrbitPreview ()
    {
        const { width, height } = this.scale;
        const radius = Math.min(width, height) * 0.42;

        this.add.circle(width / 2, height / 2 - 10, radius)
            .setStrokeStyle(2, 0x50dfff, 0.35);

        const ship = this.add.container(0, 0, [
            this.add.circle(0, 0, 17, 0x50dfff, 0),
            createShipArtwork(this)
        ]);

        this.tweens.addCounter({
            from: 0,
            to: Math.PI * 2,
            duration: 5200,
            repeat: -1,
            onUpdate: (tween) => {
                const angle = tween.getValue() ?? 0;
                ship.setPosition(
                    width / 2 + Math.cos(angle) * radius,
                    height / 2 - 10 + Math.sin(angle) * radius
                );
                ship.setRotation(angle + Math.PI / 2);
            }
        });
    }

    private begin ()
    {
        if (this.started) {
            return;
        }

        this.started = true;
        Sound.play('start');
        this.cameras.main.fadeOut(220, 5, 7, 19);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Game'));
    }
}
