import { Math as PhaserMath, Scene } from 'phaser';

export class Game extends Scene
{
    private centerX = 0;
    private centerY = 0;
    private orbitRadius = 0;
    private angle = 0;
    private ship!: Phaser.GameObjects.Container;
    private readonly orbitSpeed = 0.72;

    constructor ()
    {
        super('Game');
    }

    create ()
    {
        const { width, height } = this.scale;
        this.centerX = width / 2;
        this.centerY = height / 2;
        this.orbitRadius = Math.min(width, height) * 0.235;
        this.angle = -Math.PI / 2;
        this.cameras.main.setBackgroundColor('#050713');

        this.drawSpace(width, height);
        this.drawOrbitalSystem();
        this.createShip();
        this.positionShip();

        this.add.text(width / 2, 28, 'ORBIT SHIFT', {
            fontFamily: 'Arial, sans-serif', fontSize: 15, color: '#9ebbd2',
            fontStyle: 'bold', letterSpacing: 4
        }).setOrigin(0.5);
    }

    update (_time: number, delta: number)
    {
        this.angle = PhaserMath.Angle.Wrap(this.angle + this.orbitSpeed * delta / 1000);
        this.positionShip();
    }

    private drawSpace (width: number, height: number)
    {
        const nebula = this.add.graphics();
        nebula.fillStyle(0x17204b, 0.12);
        nebula.fillCircle(width * 0.18, height * 0.28, height * 0.43);
        nebula.fillStyle(0x143346, 0.12);
        nebula.fillCircle(width * 0.82, height * 0.76, height * 0.38);

        const stars = this.add.graphics();
        let seed = 1729;
        const random = () => {
            seed = (seed * 16807) % 2147483647;
            return (seed - 1) / 2147483646;
        };
        for (let i = 0; i < 115; i++) {
            const x = random() * width;
            const y = random() * height;
            const radius = random() > 0.92 ? 1.5 : 0.65;
            stars.fillStyle(0xbdeeff, 0.18 + random() * 0.55);
            stars.fillCircle(x, y, radius);
        }
    }

    private drawOrbitalSystem ()
    {
        const rings = this.add.graphics();
        rings.lineStyle(1, 0x54dcff, 0.09);
        rings.strokeCircle(this.centerX, this.centerY, this.orbitRadius + 14);
        rings.lineStyle(2, 0x50dfff, 0.55);
        rings.strokeCircle(this.centerX, this.centerY, this.orbitRadius);
        rings.lineStyle(1, 0x50dfff, 0.2);
        rings.strokeCircle(this.centerX, this.centerY, this.orbitRadius - 4);
        rings.lineStyle(2, 0xb46dff, 0.42);
        rings.strokeCircle(this.centerX, this.centerY, this.orbitRadius * 1.57);
        rings.lineStyle(1, 0xb46dff, 0.12);
        rings.strokeCircle(this.centerX, this.centerY, this.orbitRadius * 1.57 + 7);

        const planet = this.add.graphics();
        planet.fillStyle(0x33d9ef, 0.12);
        planet.fillCircle(this.centerX, this.centerY, 75);
        planet.fillStyle(0x111a39, 1);
        planet.fillCircle(this.centerX, this.centerY, 62);
        planet.lineStyle(2, 0x54def3, 0.8);
        planet.strokeCircle(this.centerX, this.centerY, 62);
        planet.lineStyle(1, 0x6a9ce3, 0.42);
        planet.strokeCircle(this.centerX, this.centerY, 54);
        planet.fillStyle(0x63dff4, 0.32);
        planet.fillEllipse(this.centerX - 7, this.centerY - 22, 47, 12);
        planet.fillStyle(0x8e75d9, 0.24);
        planet.fillEllipse(this.centerX + 11, this.centerY + 13, 36, 9);
        planet.fillStyle(0x070b1d, 0.85);
        planet.fillCircle(this.centerX + 21, this.centerY - 12, 15);
        planet.fillStyle(0x70f2fa, 0.9);
        planet.fillCircle(this.centerX - 24, this.centerY + 18, 3);
        planet.fillCircle(this.centerX + 5, this.centerY + 31, 2);
    }

    private createShip ()
    {
        const art = this.add.graphics();
        art.fillStyle(0x42e8fa, 0.16);
        art.fillCircle(0, 0, 19);
        art.fillStyle(0xd9fbff, 1);
        art.fillPoints([
            new PhaserMath.Vector2(13, 0),
            new PhaserMath.Vector2(-8, -8),
            new PhaserMath.Vector2(-4, 0),
            new PhaserMath.Vector2(-8, 8)
        ], true);
        art.lineStyle(1, 0x54e9ff, 1);
        art.strokePoints([
            new PhaserMath.Vector2(13, 0),
            new PhaserMath.Vector2(-8, -8),
            new PhaserMath.Vector2(-4, 0),
            new PhaserMath.Vector2(-8, 8),
            new PhaserMath.Vector2(13, 0)
        ], true);
        art.fillStyle(0x58e7fb, 0.9);
        art.fillTriangle(-8, -3, -15, 0, -8, 3);
        this.ship = this.add.container(0, 0, [art]);
    }

    private positionShip ()
    {
        this.ship.setPosition(
            this.centerX + Math.cos(this.angle) * this.orbitRadius,
            this.centerY + Math.sin(this.angle) * this.orbitRadius
        );
        this.ship.setRotation(this.angle + Math.PI / 2);
    }
}
