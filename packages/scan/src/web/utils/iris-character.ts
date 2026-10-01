import {
  IRIS_BLINK_MAX_GAP_MS,
  IRIS_BLINK_MIN_GAP_MS,
  IRIS_BLINK_MS,
  IRIS_JUMP_MS,
  IRIS_LOOK_EASING,
  IRIS_SPARKLE_COUNT,
  IRIS_SPARKLE_LIFE_MS,
} from "~web/constants";

// Iris, the lens's companion: a camera-lens eye. An aperture ring around one iris that follows the cursor,
// blinks, spins its blades while Claude works, turns amber with a "?" when it asks, and hops when it's done.

export type IrisMood = "idle" | "working" | "waiting" | "queued" | "done";

interface Sparkle {
  angle: number;
  speed: number;
  bornAt: number;
}

interface MoodPalette {
  ring: string;
  irisInner: string;
  irisOuter: string;
}

const PALETTES: Record<IrisMood, MoodPalette> = {
  idle: { ring: "#8e61e3", irisInner: "#cdb8ff", irisOuter: "#5b3aa8" },
  working: { ring: "#8e61e3", irisInner: "#e4d8ff", irisOuter: "#6d45c9" },
  waiting: { ring: "#f59e0b", irisInner: "#fde68a", irisOuter: "#b45309" },
  queued: { ring: "#6b6b6b", irisInner: "#c4c4c4", irisOuter: "#4a4a4a" },
  done: { ring: "#3ecf8e", irisInner: "#bbf7d0", irisOuter: "#15803d" },
};

const APERTURE_BLADES = 6;
const BODY_RADIUS = 0.42;
const RING_WIDTH = 0.075;
const IRIS_RADIUS = 0.22;
const PUPIL_RADIUS = 0.1;
const LOOK_REACH = 0.075;

const easeOutCubic = (progress: number) => 1 - (1 - progress) ** 3;

export class IrisCharacter {
  mood: IrisMood = "idle";
  private lookX = 0;
  private lookY = 0;
  private targetLookX = 0;
  private targetLookY = 0;
  private bladeAngle = 0;
  private nextBlinkAt = 0;
  private blinkStartedAt = -Infinity;
  private jumpStartedAt = -Infinity;
  private sparkles: Array<Sparkle> = [];

  setMood(mood: IrisMood, now: number) {
    if (mood === this.mood) return;
    this.mood = mood;
    if (mood === "done") this.celebrate(now);
  }

  // Where to look, as -1…1 on each axis relative to the character.
  lookAt(horizontal: number, vertical: number) {
    this.targetLookX = Math.max(-1, Math.min(1, horizontal));
    this.targetLookY = Math.max(-1, Math.min(1, vertical));
  }

  celebrate(now: number) {
    this.jumpStartedAt = now;
    this.sparkles = Array.from({ length: IRIS_SPARKLE_COUNT }, (_, sparkleIndex) => ({
      angle: (sparkleIndex / IRIS_SPARKLE_COUNT) * Math.PI * 2 + Math.random() * 0.4,
      speed: 0.5 + Math.random() * 0.4,
      bornAt: now,
    }));
  }

  // True while something moves on its own; when false the caller can stop asking for frames.
  isAnimating(now: number) {
    return (
      this.mood === "working" ||
      this.mood === "waiting" ||
      now - this.jumpStartedAt < IRIS_JUMP_MS ||
      this.sparkles.length > 0 ||
      now - this.blinkStartedAt < IRIS_BLINK_MS ||
      Math.abs(this.targetLookX - this.lookX) > 0.01 ||
      Math.abs(this.targetLookY - this.lookY) > 0.01
    );
  }

  msUntilNextBlink(now: number) {
    return Math.max(0, this.nextBlinkAt - now);
  }

  update(now: number, elapsedMs: number) {
    if (this.nextBlinkAt === 0) this.scheduleBlink(now);
    if (now >= this.nextBlinkAt && this.mood !== "done") {
      this.blinkStartedAt = now;
      this.scheduleBlink(now);
    }
    const isScanning = this.mood === "working";
    const scanX = isScanning ? Math.sin(now / 420) * 0.8 : this.targetLookX;
    const scanY = isScanning ? Math.sin(now / 900) * 0.25 : this.targetLookY;
    this.lookX += (scanX - this.lookX) * IRIS_LOOK_EASING;
    this.lookY += (scanY - this.lookY) * IRIS_LOOK_EASING;
    if (this.mood === "working") this.bladeAngle += elapsedMs * 0.004;
    this.sparkles = this.sparkles.filter((sparkle) => now - sparkle.bornAt < IRIS_SPARKLE_LIFE_MS);
  }

  draw(context: CanvasRenderingContext2D, size: number, now: number) {
    const palette = PALETTES[this.mood];
    const center = size / 2;
    context.clearRect(0, 0, size, size);

    const jumpProgress = (now - this.jumpStartedAt) / IRIS_JUMP_MS;
    const jumpOffset =
      jumpProgress >= 0 && jumpProgress < 1 ? -Math.sin(jumpProgress * Math.PI) * size * 0.14 : 0;
    const bobOffset = this.mood === "waiting" ? Math.sin(now / 260) * size * 0.03 : 0;
    const centerY = center + jumpOffset + bobOffset;

    this.drawSparkles(context, size, center, centerY, now);

    // Body and aperture ring.
    context.beginPath();
    context.arc(center, centerY, size * BODY_RADIUS, 0, Math.PI * 2);
    context.fillStyle = "#0d0b14";
    context.fill();
    context.lineWidth = size * RING_WIDTH;
    context.strokeStyle = palette.ring;
    context.stroke();
    this.drawBlades(context, size, center, centerY);

    // Iris and pupil, squashed while blinking.
    const blinkProgress = (now - this.blinkStartedAt) / IRIS_BLINK_MS;
    const blinkScale =
      blinkProgress >= 0 && blinkProgress < 1 ? Math.abs(1 - blinkProgress * 2) : 1;
    const lidScale = this.mood === "queued" ? 0.45 : 1;
    const openness = Math.max(0.08, blinkScale * lidScale);
    const irisX = center + this.lookX * size * LOOK_REACH;
    const irisY = centerY + this.lookY * size * LOOK_REACH;

    if (this.mood === "done") {
      this.drawHappyEye(context, size, irisX, irisY, palette);
      return;
    }

    context.save();
    context.translate(irisX, irisY);
    context.scale(1, openness);
    const gradient = context.createRadialGradient(0, 0, size * 0.02, 0, 0, size * IRIS_RADIUS);
    gradient.addColorStop(0, palette.irisInner);
    gradient.addColorStop(1, palette.irisOuter);
    context.beginPath();
    context.arc(0, 0, size * IRIS_RADIUS, 0, Math.PI * 2);
    context.fillStyle = gradient;
    context.fill();
    const pupilPulse = this.mood === "working" ? 0.85 + Math.sin(now / 180) * 0.12 : 1;
    context.beginPath();
    context.arc(0, 0, size * PUPIL_RADIUS * pupilPulse, 0, Math.PI * 2);
    context.fillStyle = "#050308";
    context.fill();
    context.beginPath();
    context.arc(-size * 0.07, -size * 0.07, size * 0.035, 0, Math.PI * 2);
    context.fillStyle = "rgba(255, 255, 255, 0.85)";
    context.fill();
    context.restore();

    if (this.mood === "waiting") this.drawQuestionBadge(context, size, centerY);
  }

  private scheduleBlink(now: number) {
    this.nextBlinkAt =
      now + IRIS_BLINK_MIN_GAP_MS + Math.random() * (IRIS_BLINK_MAX_GAP_MS - IRIS_BLINK_MIN_GAP_MS);
  }

  // Short arcs over the ring that read as aperture blades; they spin while working.
  private drawBlades(
    context: CanvasRenderingContext2D,
    size: number,
    centerX: number,
    centerY: number,
  ) {
    if (this.mood !== "working" && this.mood !== "waiting") return;
    context.save();
    context.lineWidth = size * RING_WIDTH * 0.55;
    context.lineCap = "round";
    context.strokeStyle = "rgba(255, 255, 255, 0.55)";
    for (let bladeIndex = 0; bladeIndex < APERTURE_BLADES; bladeIndex++) {
      const start = this.bladeAngle + (bladeIndex / APERTURE_BLADES) * Math.PI * 2;
      context.beginPath();
      context.arc(centerX, centerY, size * BODY_RADIUS, start, start + 0.32);
      context.stroke();
    }
    context.restore();
  }

  private drawHappyEye(
    context: CanvasRenderingContext2D,
    size: number,
    eyeX: number,
    eyeY: number,
    palette: MoodPalette,
  ) {
    context.beginPath();
    context.arc(eyeX, eyeY + size * 0.05, size * 0.15, Math.PI * 1.15, Math.PI * 1.85);
    context.lineWidth = size * 0.07;
    context.lineCap = "round";
    context.strokeStyle = palette.irisInner;
    context.stroke();
  }

  private drawQuestionBadge(context: CanvasRenderingContext2D, size: number, centerY: number) {
    const badgeX = size * 0.82;
    const badgeY = centerY - size * 0.3;
    context.beginPath();
    context.arc(badgeX, badgeY, size * 0.15, 0, Math.PI * 2);
    context.fillStyle = "#f59e0b";
    context.fill();
    context.fillStyle = "#1a1203";
    context.font = `700 ${Math.round(size * 0.22)}px ui-monospace, monospace`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("?", badgeX, badgeY + size * 0.01);
  }

  private drawSparkles(
    context: CanvasRenderingContext2D,
    size: number,
    centerX: number,
    centerY: number,
    now: number,
  ) {
    for (const sparkle of this.sparkles) {
      const life = (now - sparkle.bornAt) / IRIS_SPARKLE_LIFE_MS;
      const distance = size * (0.3 + easeOutCubic(life) * sparkle.speed * 0.45);
      const sparkleX = centerX + Math.cos(sparkle.angle) * distance;
      const sparkleY = centerY + Math.sin(sparkle.angle) * distance;
      const sparkleSize = size * 0.05 * (1 - life);
      context.save();
      context.translate(sparkleX, sparkleY);
      context.rotate(Math.PI / 4);
      context.fillStyle = `rgba(110, 231, 183, ${1 - life})`;
      context.fillRect(-sparkleSize / 2, -sparkleSize * 1.5, sparkleSize, sparkleSize * 3);
      context.fillRect(-sparkleSize * 1.5, -sparkleSize / 2, sparkleSize * 3, sparkleSize);
      context.restore();
    }
  }
}
