import { Input, Math as PhaserMath, Scene } from 'phaser';
import { createRandom, createShipArtwork, drawNebula, drawPlanet, drawStarfield } from '../art';
import { Poki } from '../systems/Poki';
import { Sound } from '../systems/Sound';
import { loadBestScore, saveBestScore } from '../systems/Storage';

interface RingHazard
{
    angle: number;
    radius: number;
    size: number;
    art: Phaser.GameObjects.Graphics;
}

interface EnergyCore
{
    angle: number;
    radius: number;
    art: Phaser.GameObjects.Container;
}

export class Game extends Scene
{
    private centerX = 0;
    private centerY = 0;
    private innerOrbitRadius = 0;
    private outerOrbitRadius = 0;
    private orbitRadius = 0;
    private angle = 0;
    private ship!: Phaser.GameObjects.Container;
    private switchGlow!: Phaser.GameObjects.Arc;
    private switchTrail!: Phaser.GameObjects.Graphics;
    private ringHighlight!: Phaser.GameObjects.Graphics;
    private spaceKey?: Phaser.Input.Keyboard.Key;
    private upKey?: Phaser.Input.Keyboard.Key;
    private muteKey?: Phaser.Input.Keyboard.Key;
    private targetOuterOrbit = false;
    private transitionStartRadius = 0;
    private transitionTargetRadius = 0;
    private transitionElapsed = 0;
    private lastTouchInputAt = Number.NEGATIVE_INFINITY;
    private readonly orbitSpeed = 0.72;
    private readonly transitionDuration = 450;

    private hazards: RingHazard[] = [];
    private cores: EnergyCore[] = [];
    private nextHazardAngle = 0;
    private lastHazardRadius = 0;
    private nextCoreAt = 0;
    private survivedMs = 0;
    private coresCollected = 0;
    private score = 0;
    private bestScore = 0;
    private isAlive = false;
    private random: () => number = Math.random;
    private scoreText!: Phaser.GameObjects.Text;
    private bestText!: Phaser.GameObjects.Text;
    private statusText!: Phaser.GameObjects.Text;

    constructor ()
    {
        super('Game');
    }

    create ()
    {
        const { width, height } = this.scale;
        this.centerX = width / 2;
        this.centerY = height / 2;
        this.innerOrbitRadius = Math.min(width, height) * 0.235;
        this.outerOrbitRadius = this.innerOrbitRadius * 1.57;
        this.orbitRadius = this.innerOrbitRadius;
        this.transitionTargetRadius = this.innerOrbitRadius;
        this.transitionStartRadius = this.innerOrbitRadius;
        this.angle = -Math.PI / 2;
        this.targetOuterOrbit = false;
        this.transitionElapsed = 0;
        this.lastTouchInputAt = Number.NEGATIVE_INFINITY;

        this.hazards = [];
        this.cores = [];
        // Seed the layout from the clock so every run feels different.
        this.random = createRandom(Date.now() % 2147483647);
        this.survivedMs = 0;
        this.coresCollected = 0;
        this.score = 0;
        this.bestScore = loadBestScore();
        this.isAlive = true;
        this.nextHazardAngle = this.angle + 2.7;
        this.lastHazardRadius = this.innerOrbitRadius;
        this.nextCoreAt = 2400;

        this.cameras.main.setBackgroundColor('#050713');
        drawNebula(this, width, height);
        drawStarfield(this, width, height, 1729, 130);
        this.drawOrbitalSystem();
        drawPlanet(this, this.centerX, this.centerY, 62);

        this.switchTrail = this.add.graphics();
        this.ringHighlight = this.add.graphics();
        this.createShip();
        this.setupInput();
        this.positionShip();
        this.drawRingHighlight();
        this.createHud(width, height);

        Sound.play('start');
        Poki.gameplayStart();
    }

    update (_time: number, delta: number)
    {
        // A long stall (tab in background, slow GC) must not teleport hazards
        // through the ship, so clamp the frame step used for simulation.
        const step = Math.min(delta, 50);

        // Everything below is skipped once dead: the ship has been handed over to
        // the death tween, and calling positionShip() would overwrite the tween's
        // angle every frame (Phaser's `angle` and `rotation` are the same
        // property), so the wreck would never spin.
        if (!this.isAlive) {
            return;
        }

        this.handleInput();
        this.survivedMs += step;
        // Kept unwrapped: spawn and cull logic compare angles by plain
        // subtraction, which only works on a monotonic value.
        this.angle += this.angularSpeed() * step / 1000;
        this.updateScore();
        this.spawnHazards();
        this.spawnCores();
        this.cullSpawned();

        this.updateOrbitTransition(step);
        this.positionShip();
        this.updateSwitchTrail();

        // Collide against the position the ship was actually drawn at this frame,
        // otherwise every hit test lags one frame behind the visuals.
        this.checkCollisions();
        this.syncHud();
    }

    /* ---------------------------------------------------------------- input */

    private setupInput ()
    {
        const keyboard = this.input.keyboard;

        if (keyboard) {
            this.spaceKey = keyboard.addKey(Input.Keyboard.KeyCodes.SPACE);
            this.upKey = keyboard.addKey(Input.Keyboard.KeyCodes.UP);
            this.muteKey = keyboard.addKey(Input.Keyboard.KeyCodes.M);
        }

        // Phaser's unified pointer event covers mouse and touch without separate
        // listeners that could switch twice for the same tap.
        this.input.on('pointerdown', this.handlePointerDown, this);
    }

    private handleInput ()
    {
        if (this.muteKey && Input.Keyboard.JustDown(this.muteKey)) {
            this.toggleMute();
        }

        // Read both edges every frame so simultaneous key presses are consumed
        // together and produce only one orbit switch.
        const spacePressed = this.spaceKey ? Input.Keyboard.JustDown(this.spaceKey) : false;
        const upPressed = this.upKey ? Input.Keyboard.JustDown(this.upKey) : false;

        if (spacePressed || upPressed) {
            this.switchOrbit();
        }
    }

    private handlePointerDown (pointer: Phaser.Input.Pointer)
    {
        if (!this.isAlive) {
            return;
        }

        if (pointer.wasTouch) {
            this.lastTouchInputAt = this.time.now;
        } else if (this.time.now - this.lastTouchInputAt < 500) {
            // Ignore a compatibility mouse event synthesized after a touch.
            return;
        }

        this.switchOrbit();
    }

    private toggleMute ()
    {
        const muted = Sound.toggleMute();
        this.statusText.setText(muted ? 'SOUND OFF' : '');
    }

    private switchOrbit ()
    {
        this.targetOuterOrbit = !this.targetOuterOrbit;
        this.transitionStartRadius = this.orbitRadius;
        this.transitionTargetRadius = this.targetOuterOrbit
            ? this.outerOrbitRadius
            : this.innerOrbitRadius;
        this.transitionElapsed = 0;

        const glowColor = this.targetOuterOrbit ? 0xb46dff : 0x50dfff;
        this.switchGlow.setStrokeStyle(2, glowColor, 0.8);
        this.tweens.killTweensOf(this.switchGlow);
        this.switchGlow.setAlpha(0.7).setScale(0.8);
        this.tweens.add({
            targets: this.switchGlow,
            alpha: 0,
            scale: 1.55,
            duration: this.transitionDuration,
            ease: 'Linear'
        });

        this.drawRingHighlight();
        Sound.play('switch');
    }

    /* ------------------------------------------------------------ difficulty */

    /**
     * 0 at the start of a run, 1 at full difficulty.
     *
     * The ramp deliberately keeps climbing for two minutes. A short ramp that
     * caps out turns a long run into a static treadmill where every dodge has the
     * same timing forever, so scores stop separating and the run never ends.
     */
    private difficulty (): number
    {
        return Math.min(1, this.survivedMs / 120000);
    }

    private angularSpeed (): number
    {
        // Caps at ~1.47 rad/s, so the ship never outruns a human's ability to
        // read the next hazard.
        return this.orbitSpeed + 0.75 * this.difficulty();
    }

    private hazardGap (): number
    {
        // Shrinks from 1.5 rad to 0.85 rad. At full difficulty that is roughly a
        // 0.58s reaction window at max speed, which is tight but reactable.
        return 1.5 - 0.65 * this.difficulty();
    }

    /* --------------------------------------------------------------- hazards */

    private spawnHazards ()
    {
        // Only ever keep two hazards queued ahead of the ship: one is being
        // reacted to, the next is already readable.
        while (this.nextHazardAngle - this.angle < 2.7) {
            if (this.hazards.length >= 6) {
                return;
            }

            const radius = this.pickHazardRing();
            this.addHazard(this.nextHazardAngle, radius);
            this.lastHazardRadius = radius;
            this.nextHazardAngle += this.hazardGap() + this.random() * 0.12;
        }
    }

    /**
     * Bias consecutive hazards onto the opposite ring so the player has to weave
     * instead of camping one orbit.
     */
    private pickHazardRing (): number
    {
        if (this.lastHazardRadius === 0) {
            return this.random() > 0.5 ? this.innerOrbitRadius : this.outerOrbitRadius;
        }

        const switchRing = this.random() < 0.82;

        if (switchRing) {
            return this.lastHazardRadius === this.innerOrbitRadius
                ? this.outerOrbitRadius
                : this.innerOrbitRadius;
        }

        return this.lastHazardRadius;
    }

    private addHazard (angle: number, radius: number)
    {
        const size = 11 + this.random() * 6 + this.difficulty() * 4;
        const art = this.createAsteroidArtwork(size);
        const x = this.centerX + Math.cos(angle) * radius;
        const y = this.centerY + Math.sin(angle) * radius;

        art.setPosition(x, y);
        art.setRotation(this.random() * Math.PI * 2);

        this.tweens.add({
            targets: art,
            rotation: art.rotation + (this.random() > 0.5 ? 1 : -1) * 1.4,
            duration: 3200 + this.random() * 1800,
            repeat: -1
        });

        this.hazards.push({ angle, radius, size, art });
    }

    private createAsteroidArtwork (size: number): Phaser.GameObjects.Graphics
    {
        const points: PhaserMath.Vector2[] = [];
        const slices = 9;

        for (let i = 0; i < slices; i++) {
            const theta = (i / slices) * Math.PI * 2;
            const variance = 0.72 + this.random() * 0.42;
            points.push(new PhaserMath.Vector2(
                Math.cos(theta) * size * variance,
                Math.sin(theta) * size * variance
            ));
        }

        const art = this.add.graphics();
        art.fillStyle(0x1b2748, 1);
        art.fillPoints(points, true);
        art.lineStyle(1.5, 0x6f9dc8, 0.85);
        art.strokePoints([...points, points[0]], true);
        art.fillStyle(0x8fb6d8, 0.25);
        art.fillCircle(-size * 0.22, -size * 0.18, size * 0.3);
        art.fillStyle(0x0a1024, 0.55);
        art.fillCircle(size * 0.26, size * 0.22, size * 0.22);

        return art;
    }

    /* ----------------------------------------------------------------- cores */

    private spawnCores ()
    {
        if (this.survivedMs < this.nextCoreAt) {
            return;
        }

        this.nextCoreAt = this.survivedMs + 2600 + this.random() * 1800;

        const angle = this.angle + 2.4;
        const radius = this.pickCoreRing(angle);

        if (radius === 0) {
            return;
        }

        const art = this.add.container(
            this.centerX + Math.cos(angle) * radius,
            this.centerY + Math.sin(angle) * radius
        );
        const glow = this.add.circle(0, 0, 13, 0x6dffd0, 0.16);
        const shard = this.add.graphics();
        shard.fillStyle(0x9dfff0, 0.95);
        shard.fillPoints([
            new PhaserMath.Vector2(0, -8),
            new PhaserMath.Vector2(6, 0),
            new PhaserMath.Vector2(0, 8),
            new PhaserMath.Vector2(-6, 0)
        ], true);
        shard.lineStyle(1, 0x3ff0c4, 1);
        shard.strokePoints([
            new PhaserMath.Vector2(0, -8),
            new PhaserMath.Vector2(6, 0),
            new PhaserMath.Vector2(0, 8),
            new PhaserMath.Vector2(-6, 0),
            new PhaserMath.Vector2(0, -8)
        ], true);
        art.add([glow, shard]);

        this.tweens.add({
            targets: glow,
            scale: 1.5,
            alpha: 0.35,
            duration: 900,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        this.cores.push({ angle, radius, art });
    }

    /**
     * Prefer the ring the ship is already on, but never place a core on top of a
     * hazard. Returns 0 when neither ring is safe at that angle.
     */
    private pickCoreRing (angle: number): number
    {
        const onCurrentRing = this.targetOuterOrbit ? this.outerOrbitRadius : this.innerOrbitRadius;
        const otherRing = this.targetOuterOrbit ? this.innerOrbitRadius : this.outerOrbitRadius;
        const preference = this.random() < 0.65
            ? [onCurrentRing, otherRing]
            : [otherRing, onCurrentRing];

        for (const radius of preference) {
            if (this.isRingClear(angle, radius, 0.55)) {
                return radius;
            }
        }

        return 0;
    }

    private isRingClear (angle: number, radius: number, tolerance: number): boolean
    {
        return !this.hazards.some((hazard) => {
            if (Math.abs(hazard.radius - radius) > 1) {
                return false;
            }

            return Math.abs(hazard.angle - angle) < tolerance;
        });
    }

    /* ------------------------------------------------------------ simulation */

    private updateScore ()
    {
        this.score = Math.floor(this.survivedMs / 100) + this.coresCollected * 25;
    }

    private cullSpawned ()
    {
        // Everything behind the ship is unreachable now, so free it. The ship
        // wraps its own angle only for rendering, keeping the offsets valid.
        for (let i = this.hazards.length - 1; i >= 0; i--) {
            if (this.angle - this.hazards[i].angle > 1) {
                this.destroyHazard(this.hazards[i]);
                this.hazards.splice(i, 1);
            }
        }

        for (let i = this.cores.length - 1; i >= 0; i--) {
            if (this.angle - this.cores[i].angle > 0.35) {
                this.destroyCore(this.cores[i]);
                this.cores.splice(i, 1);
            }
        }
    }

    /**
     * Phaser keeps infinite tweens alive after their target is destroyed, so the
     * spin and pulse tweens have to be killed explicitly or every culled object
     * leaks a tween for the rest of the run.
     */
    private destroyHazard (hazard: RingHazard)
    {
        this.tweens.killTweensOf(hazard.art);
        hazard.art.destroy();
    }

    private destroyCore (core: EnergyCore)
    {
        this.tweens.killTweensOf(core.art.list);
        core.art.destroy();
    }

    private checkCollisions ()
    {
        const shipX = this.ship.x;
        const shipY = this.ship.y;

        for (let i = this.cores.length - 1; i >= 0; i--) {
            const core = this.cores[i];
            const distance = PhaserMath.Distance.Between(shipX, shipY, core.art.x, core.art.y);

            if (distance < 22) {
                this.collectCore(i);
            }
        }

        for (const hazard of this.hazards) {
            const distance = PhaserMath.Distance.Between(
                shipX, shipY, hazard.art.x, hazard.art.y
            );

            if (distance < hazard.size + 10) {
                this.die(hazard);
                return;
            }
        }
    }

    private collectCore (index: number)
    {
        const core = this.cores[index];
        this.cores.splice(index, 1);
        this.coresCollected++;
        this.updateScore();
        Sound.play('collect');

        this.tweens.add({
            targets: core.art,
            scale: 1.9,
            alpha: 0,
            duration: 220,
            ease: 'Quad.easeOut',
            onComplete: () => {
                this.tweens.killTweensOf(core.art.list);
                core.art.destroy();
            }
        });
    }

    private die (hazard: RingHazard)
    {
        if (!this.isAlive) {
            return;
        }

        this.isAlive = false;
        this.hazards = this.hazards.filter((entry) => entry !== hazard);
        Sound.play('crash');

        // Ends the gameplay session before any ad break, as Poki requires.
        Poki.gameplayStop();

        this.cameras.main.shake(260, 0.012);
        this.cameras.main.flash(220, 90, 220, 255);

        this.tweens.killTweensOf(this.switchGlow);
        this.tweens.add({
            targets: this.ship,
            scale: 1.8,
            alpha: 0,
            angle: this.ship.angle + 140,
            duration: 520,
            ease: 'Quad.easeOut'
        });
        this.switchTrail.clear();

        this.statusText.setText('');

        const finalScore = this.score;
        const isNewBest = finalScore > this.bestScore;

        if (isNewBest) {
            this.bestScore = finalScore;
            saveBestScore(finalScore);
        }

        this.bestText.setText(`BEST  ${this.bestScore}`);

        this.time.delayedCall(900, () => {
            this.scene.start('GameOver', {
                score: finalScore,
                best: this.bestScore,
                isNewBest,
                cores: this.coresCollected,
                survivedMs: Math.round(this.survivedMs)
            });
        });
    }

    private updateOrbitTransition (delta: number)
    {
        if (this.orbitRadius === this.transitionTargetRadius) {
            return;
        }

        // Limit a stalled frame so resuming after a hitch cannot move the ship
        // across most of the radial gap in a single update.
        this.transitionElapsed = Math.min(
            this.transitionElapsed + Math.min(delta, 50),
            this.transitionDuration
        );
        const progress = this.transitionElapsed / this.transitionDuration;
        const progressSquared = progress * progress;
        const easedProgress = progressSquared * progress *
            (progress * (progress * 6 - 15) + 10);
        this.orbitRadius = this.transitionStartRadius +
            (this.transitionTargetRadius - this.transitionStartRadius) * easedProgress;

        if (this.transitionElapsed >= this.transitionDuration) {
            this.orbitRadius = this.transitionTargetRadius;
        }
    }

    private updateSwitchTrail ()
    {
        this.switchTrail.clear();
        if (this.orbitRadius === this.transitionTargetRadius) {
            return;
        }

        const direction = Math.sign(this.transitionTargetRadius - this.orbitRadius);
        const tailRadius = this.orbitRadius - direction * 24;
        const innerTailRadius = this.orbitRadius - direction * 5;
        const tailX = this.centerX + Math.cos(this.angle) * tailRadius;
        const tailY = this.centerY + Math.sin(this.angle) * tailRadius;
        const headX = this.centerX + Math.cos(this.angle) * innerTailRadius;
        const headY = this.centerY + Math.sin(this.angle) * innerTailRadius;
        const color = this.targetOuterOrbit ? 0xb46dff : 0x50dfff;

        this.switchTrail.lineStyle(5, color, 0.1);
        this.switchTrail.lineBetween(tailX, tailY, headX, headY);
        this.switchTrail.lineStyle(2, color, 0.34);
        this.switchTrail.lineBetween(tailX, tailY, headX, headY);
    }

    /* ------------------------------------------------------------------- art */

    private drawOrbitalSystem ()
    {
        const rings = this.add.graphics();
        rings.lineStyle(1, 0x54dcff, 0.09);
        rings.strokeCircle(this.centerX, this.centerY, this.innerOrbitRadius + 14);
        rings.lineStyle(2, 0x50dfff, 0.55);
        rings.strokeCircle(this.centerX, this.centerY, this.innerOrbitRadius);
        rings.lineStyle(1, 0x50dfff, 0.2);
        rings.strokeCircle(this.centerX, this.centerY, this.innerOrbitRadius - 4);
        rings.lineStyle(2, 0xb46dff, 0.42);
        rings.strokeCircle(this.centerX, this.centerY, this.outerOrbitRadius);
        rings.lineStyle(1, 0xb46dff, 0.12);
        rings.strokeCircle(this.centerX, this.centerY, this.outerOrbitRadius + 7);
    }

    /**
     * A brighter halo on the orbit the ship is heading for, so the active lane is
     * readable at a glance.
     */
    private drawRingHighlight ()
    {
        if (!this.ringHighlight) {
            return;
        }

        const radius = this.targetOuterOrbit ? this.outerOrbitRadius : this.innerOrbitRadius;
        const color = this.targetOuterOrbit ? 0xb46dff : 0x50dfff;

        this.ringHighlight.clear();
        this.ringHighlight.lineStyle(3, color, 0.22);
        this.ringHighlight.strokeCircle(this.centerX, this.centerY, radius);
        this.ringHighlight.lineStyle(1, color, 0.5);
        this.ringHighlight.strokeCircle(this.centerX, this.centerY, radius + 3);
    }

    private createShip ()
    {
        this.switchGlow = this.add.circle(0, 0, 17, 0x50dfff, 0)
            .setStrokeStyle(2, 0x50dfff, 0.8);
        const art = createShipArtwork(this);
        this.ship = this.add.container(0, 0, [this.switchGlow, art]);
        this.ship.setDepth(10);
    }

    private positionShip ()
    {
        this.ship.setPosition(
            this.centerX + Math.cos(this.angle) * this.orbitRadius,
            this.centerY + Math.sin(this.angle) * this.orbitRadius
        );
        this.ship.setRotation(this.angle + Math.PI / 2);
    }

    private createHud (width: number, height: number)
    {
        this.add.text(width / 2, 28, 'ORBIT SHIFT', {
            fontFamily: 'Arial, sans-serif', fontSize: 15, color: '#9ebbd2',
            fontStyle: 'bold', letterSpacing: 4
        }).setOrigin(0.5).setDepth(20);

        this.scoreText = this.add.text(28, 22, 'SCORE  0', {
            fontFamily: 'Arial, sans-serif', fontSize: 20, color: '#eafaff',
            fontStyle: 'bold', letterSpacing: 2
        }).setDepth(20);

        this.bestText = this.add.text(width - 28, 24, `BEST  ${this.bestScore}`, {
            fontFamily: 'Arial, sans-serif', fontSize: 13, color: '#7fa6c4',
            letterSpacing: 2
        }).setOrigin(1, 0).setDepth(20);

        this.add.text(width / 2, height - 24, 'SPACE / TAP TO SWITCH ORBIT   ·   M TO MUTE', {
            fontFamily: 'Arial, sans-serif', fontSize: 11, color: '#8aa9c3',
            letterSpacing: 2, align: 'center'
        }).setOrigin(0.5).setDepth(20);

        this.statusText = this.add.text(width - 28, height - 24, '', {
            fontFamily: 'Arial, sans-serif', fontSize: 11, color: '#b46dff',
            letterSpacing: 2
        }).setOrigin(1, 0.5).setDepth(20);
    }

    /**
     * Phaser has no render hook, so the score label is refreshed from update.
     * Comparing first avoids re-rasterising the text every single frame.
     */
    private syncHud ()
    {
        const label = `SCORE  ${this.score}`;

        if (this.scoreText.text !== label) {
            this.scoreText.setText(label);
        }
    }
}
