import { useRef, useState } from "react";

const Box = () => {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const start = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      className="box"
      style={{ transform: `translate(${position.x}px, ${position.y}px)` }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = { x: event.clientX - position.x, y: event.clientY - position.y };
      }}
      onPointerMove={(event) => {
        if (start.current) setPosition({ x: event.clientX - start.current.x, y: event.clientY - start.current.y });
      }}
      onPointerUp={() => (start.current = null)}
    />
  );
};

export const App = () => (
  <main>
    <img className="logo" src="/logo.svg" alt="React Scan" />
    <h1 className="headline">Instantly edit CSS visually. Any website. No setup.</h1>
    <p className="subheadline">
      Try your design ideas in seconds with a universal visual CSS editor that generates code for you. Say hello to
      speed, joy, and stunning designs in just a few clicks with CSS Pro's browser extension.
    </p>
    <Box />
  </main>
);
