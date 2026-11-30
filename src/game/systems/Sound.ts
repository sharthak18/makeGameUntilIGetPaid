import { loadMuted, saveMuted } from './Storage';

type SfxName = 'switch' | 'collect' | 'crash' | 'start' | 'gameover';

interface ToneOptions
{
    frequency: number;
    endFrequency?: number;
    type?: OscillatorType;
    duration: number;
    volume?: number;
    delay?: number;
}

/**
 * Procedural sound effects built with the Web Audio API.
 *
 * ORBIT SHIFT ships no audio files, so every blip is synthesised on demand. The
 * AudioContext is only created after a real user gesture (browsers block
 * autoplay), and every call is wrapped so a missing or suspended audio stack can
 * never interrupt gameplay.
 */
class SoundManager
{
    private context: AudioContext | null = null;
    private master: GainNode | null = null;
    private muted = loadMuted();
    private unavailable = false;

    get isMuted (): boolean
    {
        return this.muted;
    }

    /**
     * Create or resume the AudioContext. Must be triggered by a user gesture.
     */
    unlock (): void
    {
        if (this.unavailable) {
            return;
        }

        try {
            if (!this.context) {
                const Ctor = window.AudioContext
                    ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

                if (!Ctor) {
                    this.unavailable = true;
                    return;
                }

                this.context = new Ctor();
                this.master = this.context.createGain();
                this.master.gain.value = this.muted ? 0 : 0.24;
                this.master.connect(this.context.destination);
            }

            if (this.context.state === 'suspended') {
                void this.context.resume();
            }
        } catch {
            this.unavailable = true;
        }
    }

    toggleMute (): boolean
    {
        this.muted = !this.muted;
        saveMuted(this.muted);

        if (this.master && this.context) {
            this.master.gain.setTargetAtTime(
                this.muted ? 0 : 0.24,
                this.context.currentTime,
                0.01
            );
        }

        return this.muted;
    }

    play (name: SfxName): void
    {
        if (this.muted) {
            return;
        }

        this.unlock();

        switch (name) {
        case 'switch':
            this.tone({ frequency: 520, endFrequency: 880, duration: 0.14, volume: 0.5, type: 'triangle' });
            break;
        case 'collect':
            this.tone({ frequency: 780, endFrequency: 1180, duration: 0.1, volume: 0.4, type: 'sine' });
            this.tone({ frequency: 1180, endFrequency: 1560, duration: 0.09, volume: 0.28, type: 'sine', delay: 0.07 });
            break;
        case 'crash':
            this.tone({ frequency: 180, endFrequency: 40, duration: 0.55, volume: 0.9, type: 'sawtooth' });
            this.tone({ frequency: 90, endFrequency: 30, duration: 0.7, volume: 0.6, type: 'square' });
            break;
        case 'start':
            this.tone({ frequency: 320, endFrequency: 640, duration: 0.22, volume: 0.45, type: 'triangle' });
            break;
        case 'gameover':
            this.tone({ frequency: 420, endFrequency: 300, duration: 0.3, volume: 0.4, type: 'triangle' });
            this.tone({ frequency: 300, endFrequency: 150, duration: 0.4, volume: 0.35, type: 'triangle', delay: 0.26 });
            break;
        }
    }

    private tone (options: ToneOptions): void
    {
        const context = this.context;
        const master = this.master;

        if (!context || !master) {
            return;
        }

        try {
            const start = context.currentTime + (options.delay ?? 0);
            const end = start + options.duration;
            const gain = context.createGain();
            const oscillator = context.createOscillator();

            oscillator.type = options.type ?? 'sine';
            oscillator.frequency.setValueAtTime(options.frequency, start);

            if (options.endFrequency !== undefined) {
                oscillator.frequency.exponentialRampToValueAtTime(
                    Math.max(options.endFrequency, 1),
                    end
                );
            }

            const peak = options.volume ?? 0.4;
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, end);

            oscillator.connect(gain);
            gain.connect(master);
            oscillator.start(start);
            oscillator.stop(end + 0.02);
        } catch {
            // Drop the sound rather than risk a half built node graph.
        }
    }
}

export const Sound = new SoundManager();
