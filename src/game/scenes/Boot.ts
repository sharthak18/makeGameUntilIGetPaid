import { Scene } from 'phaser';
import { Poki } from '../systems/Poki';

export class Boot extends Scene
{
    constructor ()
    {
        super('Boot');
    }

    async create ()
    {
        // Poki requires the SDK to be initialised before anything else runs.
        // init() resolves immediately when the SDK is unavailable, so local
        // play is never delayed.
        await Poki.init();

        this.scene.start('Preloader');
    }
}