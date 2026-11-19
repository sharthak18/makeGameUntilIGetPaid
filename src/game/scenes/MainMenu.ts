import { Scene } from 'phaser';

export class MainMenu extends Scene
{
    constructor ()
    {
        super('MainMenu');
    }

    create ()
    {
        const { width, height } = this.scale;
        this.cameras.main.setBackgroundColor('#050713');
        this.add.text(width / 2, height / 2 - 34, 'ORBIT SHIFT', {
            fontFamily: 'Arial, sans-serif', fontSize: 38, color: '#eafaff',
            fontStyle: 'bold', letterSpacing: 5,
            align: 'center'
        }).setOrigin(0.5);
        this.add.text(width / 2, height / 2 + 22, 'AUTOPILOT INITIALIZING', {
            fontFamily: 'Arial, sans-serif', fontSize: 13, color: '#70dff5',
            letterSpacing: 3, align: 'center'
        }).setOrigin(0.5);
        this.time.delayedCall(1100, () => this.scene.start('Game'));
    }
}
