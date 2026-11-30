import type { Scene } from 'phaser';
import { Math as PhaserMath } from 'phaser';

/**
 * Small deterministic PRNG (Lehmer / Park-Miller).
 *
 * Everything in ORBIT SHIFT is drawn procedurally, so a seeded generator keeps
 * the starfield and asteroid silhouettes stable without shipping textures.
 */
export const createRandom = (seed: number): (() => number) =>
{
    let state = Math.abs(Math.floor(seed)) % 2147483647;

    if (state === 0) {
        state = 1729;
    }

    return () => {
        state = (state * 16807) % 2147483647;
        return (state - 1) / 2147483646;
    };
};

export const drawNebula = (scene: Scene, width: number, height: number): Phaser.GameObjects.Graphics =>
{
    const nebula = scene.add.graphics();
    nebula.fillStyle(0x17204b, 0.12);
    nebula.fillCircle(width * 0.18, height * 0.28, height * 0.43);
    nebula.fillStyle(0x143346, 0.12);
    nebula.fillCircle(width * 0.82, height * 0.76, height * 0.38);
    return nebula;
};

export const drawStarfield = (
    scene: Scene,
    width: number,
    height: number,
    seed = 1729,
    count = 115
): Phaser.GameObjects.Graphics =>
{
    const stars = scene.add.graphics();
    const random = createRandom(seed);

    for (let i = 0; i < count; i++) {
        const x = random() * width;
        const y = random() * height;
        const radius = random() > 0.92 ? 1.5 : 0.65;
        stars.fillStyle(0xbdeeff, 0.18 + random() * 0.55);
        stars.fillCircle(x, y, radius);
    }

    return stars;
};

/**
 * A hand drawn planet. All offsets were authored against a radius of 62 and are
 * scaled here so the same art works on the menu, in game and on the game over
 * screen.
 */
export const drawPlanet = (
    scene: Scene,
    x: number,
    y: number,
    radius: number
): Phaser.GameObjects.Graphics =>
{
    const scale = radius / 62;
    const planet = scene.add.graphics();

    planet.fillStyle(0x33d9ef, 0.12);
    planet.fillCircle(x, y, radius * 1.21);
    planet.fillStyle(0x111a39, 1);
    planet.fillCircle(x, y, radius);
    planet.lineStyle(2, 0x54def3, 0.8);
    planet.strokeCircle(x, y, radius);
    planet.lineStyle(1, 0x6a9ce3, 0.42);
    planet.strokeCircle(x, y, radius * 0.87);
    planet.fillStyle(0x63dff4, 0.32);
    planet.fillEllipse(x - 7 * scale, y - 22 * scale, 47 * scale, 12 * scale);
    planet.fillStyle(0x8e75d9, 0.24);
    planet.fillEllipse(x + 11 * scale, y + 13 * scale, 36 * scale, 9 * scale);
    planet.fillStyle(0x070b1d, 0.85);
    planet.fillCircle(x + 21 * scale, y - 12 * scale, 15 * scale);
    planet.fillStyle(0x70f2fa, 0.9);
    planet.fillCircle(x - 24 * scale, y + 18 * scale, 3 * scale);
    planet.fillCircle(x + 5 * scale, y + 31 * scale, 2 * scale);

    return planet;
};

/**
 * The player ship, drawn pointing along its local +X axis.
 */
export const createShipArtwork = (scene: Scene): Phaser.GameObjects.Graphics =>
{
    const hull = [
        new PhaserMath.Vector2(13, 0),
        new PhaserMath.Vector2(-8, -8),
        new PhaserMath.Vector2(-4, 0),
        new PhaserMath.Vector2(-8, 8)
    ];

    const art = scene.add.graphics();
    art.fillStyle(0x42e8fa, 0.16);
    art.fillCircle(0, 0, 19);
    art.fillStyle(0xd9fbff, 1);
    art.fillPoints(hull, true);
    art.lineStyle(1, 0x54e9ff, 1);
    art.strokePoints([...hull, hull[0]], true);
    art.fillStyle(0x58e7fb, 0.9);
    art.fillTriangle(-8, -3, -15, 0, -8, 3);

    return art;
};
