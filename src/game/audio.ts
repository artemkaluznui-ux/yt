class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainLevel = 0.12
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    const jitter = 0.94 + Math.random() * 0.12;
    osc.frequency.setValueAtTime(Math.max(40, freq * jitter), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq * jitter), now + duration);

    gain.gain.setValueAtTime(gainLevel, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playShoot(kind: string) {
    switch (kind) {
      case 'shotgun':
      case 'tank':
        this.playTone(220, 65, 0.13, 'sawtooth', 0.13);
        break;
      case 'sniper':
        this.playTone(680, 140, 0.16, 'square', 0.11);
        break;
      case 'thrower':
        this.playTone(300, 520, 0.12, 'sine', 0.1);
        break;
      case 'burst':
        this.playTone(480, 190, 0.08, 'triangle', 0.1);
        break;
      default:
        this.playTone(360, 160, 0.1, 'triangle', 0.11);
    }
  }

  public playSuper() {
    this.playTone(240, 740, 0.22, 'sawtooth', 0.16);
    setTimeout(() => this.playTone(180, 55, 0.28, 'square', 0.13), 50);
  }

  public playSuperReady() {
    this.playTone(523, 659, 0.12, 'triangle', 0.11);
    setTimeout(() => this.playTone(784, 1046, 0.18, 'triangle', 0.12), 90);
  }

  public playHit() {
    this.playTone(190, 90, 0.06, 'square', 0.07);
  }

  public playKo() {
    this.playTone(320, 75, 0.24, 'sawtooth', 0.14);
    setTimeout(() => this.playTone(520, 260, 0.18, 'triangle', 0.1), 80);
  }

  public playPickup() {
    this.playTone(520, 880, 0.1, 'sine', 0.12);
    setTimeout(() => this.playTone(780, 1180, 0.12, 'sine', 0.11), 65);
  }

  public playWallBreak() {
    this.playTone(140, 48, 0.19, 'sawtooth', 0.14);
  }

  public playBoxPop() {
    this.playTone(380, 920, 0.18, 'triangle', 0.16);
    setTimeout(() => this.playTone(620, 1280, 0.22, 'sine', 0.14), 100);
  }

  public playButton() {
    this.playTone(460, 620, 0.055, 'triangle', 0.08);
  }

  public playVictory() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.03, 0.18, 'triangle', 0.12), idx * 95);
    });
  }

  public playDefeat() {
    const notes = [330, 294, 247, 196];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 0.96, 0.2, 'sawtooth', 0.09), idx * 110);
    });
  }
}

export const sound = new SoundEngine();
