import { useEffect, useRef } from "preact/hooks";

// Little resting-mood particles that drift down out of the compact island while nothing is going on:
// hearts for love, stars for pride, notes for happy, sparks for a wink and z's when it falls asleep.
export type RestingMood = "love" | "proud" | "happy" | "wink" | "sleepy" | "water";

export interface MoodParticle {
  id: number;
  mood: RestingMood;
  originX: number;
  originY: number;
  index: number;
}

const COLORS: Record<RestingMood, string> = {
  love: "#FF4D6D",
  proud: "#F7B32B",
  happy: "#9DD4FF",
  wink: "#FFFFFF",
  sleepy: "rgb(209, 219, 235)",
  water: "#38bdf8",
};

const PARTICLE_LIFE_MS = 2400;
const HEART_PATH =
  "M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z";

const starPoints = (innerRatio: number) =>
  Array.from({ length: 10 }, (_, pointIndex) => {
    const radius = pointIndex % 2 === 0 ? 11 : 11 * innerRatio;
    const angle = (Math.PI / 5) * pointIndex - Math.PI / 2;
    return `${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`;
  }).join(" ");

const ParticleShape = ({ mood, size }: { mood: RestingMood; size: number }) => {
  const color = COLORS[mood];
  if (mood === "love") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path d={HEART_PATH} fill={color} />
      </svg>
    );
  }
  if (mood === "water") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 2.5c3.2 4.3 6.5 8 6.5 11.7a6.5 6.5 0 0 1-13 0C5.5 10.5 8.8 6.8 12 2.5z"
          fill={color}
        />
      </svg>
    );
  }
  if (mood === "proud" || mood === "wink") {
    return (
      <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
        <polygon points={starPoints(mood === "proud" ? 0.45 : 0.2)} fill={color} />
      </svg>
    );
  }
  return (
    <span style={{ color, font: `700 ${size}px system-ui, sans-serif`, lineHeight: 1 }}>
      {mood === "sleepy" ? "z" : "♪"}
    </span>
  );
};

const Particle = ({
  particle,
  onDone,
}: {
  particle: MoodParticle;
  onDone: (id: number) => void;
}) => {
  const refParticle = useRef<HTMLSpanElement>(null);
  const refOnDone = useRef(onDone);
  refOnDone.current = onDone;
  const isSleepy = particle.mood === "sleepy";
  const size = isSleepy ? 12 + particle.index * 3 : 12 + Math.random() * 6;

  // A particle never changes once born, so it animates once, from its own data.
  useEffect(() => {
    const element = refParticle.current;
    if (!element) return;
    const isSleepy = particle.mood === "sleepy";
    // z's drift steadily to one side like a snore; the rest scatter.
    const driftX = isSleepy ? 14 + particle.index * 8 : (Math.random() - 0.5) * 44;
    const driftY = 22 + Math.random() * 18 + (isSleepy ? particle.index * 6 : 0);
    const rotation = isSleepy ? -12 : (Math.random() - 0.5) * 50;
    const animation = element.animate(
      [
        { opacity: 0, transform: "translate(0, 0) scale(0.4) rotate(0deg)" },
        {
          opacity: 1,
          transform: `translate(${driftX * 0.3}px, ${driftY * 0.3}px) scale(1) rotate(${rotation * 0.4}deg)`,
          offset: 0.25,
        },
        {
          opacity: 0,
          transform: `translate(${driftX}px, ${driftY}px) scale(0.85) rotate(${rotation}deg)`,
        },
      ],
      {
        duration: PARTICLE_LIFE_MS,
        delay: particle.index * (isSleepy ? 380 : 140),
        easing: "cubic-bezier(.2, .7, .3, 1)",
        fill: "both",
      },
    );
    animation.onfinish = () => refOnDone.current(particle.id);
    return () => animation.cancel();
  }, [particle]);

  return (
    <span
      ref={refParticle}
      aria-hidden="true"
      className="absolute pointer-events-none"
      // The island sits over any page, light ones included: a soft shadow keeps white and pale particles visible.
      style={{
        left: particle.originX - size / 2,
        top: particle.originY,
        filter: "drop-shadow(0 1px 2px rgba(0, 0, 0, 0.45))",
      }}
    >
      <ParticleShape mood={particle.mood} size={size} />
    </span>
  );
};

export const MoodParticles = ({
  particles,
  onDone,
}: {
  particles: Array<MoodParticle>;
  onDone: (id: number) => void;
}) => (
  <>
    {particles.map((particle) => (
      <Particle key={particle.id} particle={particle} onDone={onDone} />
    ))}
  </>
);

// Sleepy wins once the user has been away; otherwise a cheerful one, "happy" twice as likely.
export const pickRestingMood = (awayMs: number, absenceMs: number): RestingMood => {
  if (awayMs >= absenceMs) return "sleepy";
  const pool: Array<RestingMood> = ["love", "happy", "happy", "wink", "proud"];
  return pool[Math.floor(Math.random() * pool.length)];
};
