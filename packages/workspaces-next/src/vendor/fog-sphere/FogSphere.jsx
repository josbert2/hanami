'use client';

// Fog Sphere, replica of the React Bits Pro component (same props and defaults). The WebGL work lives in
// fog-sphere-engine.js; this only mounts it and feeds it the current props.

import { useEffect, useRef } from 'react';
import { mountFogSphere, normalizeFogSphere } from './fog-sphere-engine';
import './FogSphere.css';

const toCss = value => (typeof value === 'number' ? `${value}px` : value);

const FogSphere = ({ width = '100%', height = '100%', className = '', children, style, ...props }) => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const settingsRef = useRef(normalizeFogSphere(props));
  settingsRef.current = normalizeFogSphere(props);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;
    const engine = mountFogSphere(container, canvas, () => settingsRef.current);
    engineRef.current = engine;
    return () => {
      engineRef.current = null;
      engine?.destroy();
    };
  }, []);

  useEffect(() => {
    engineRef.current?.wake();
  });

  return (
    <div
      ref={containerRef}
      className={`fog-sphere${className ? ` ${className}` : ''}`}
      style={{ width: toCss(width), height: toCss(height), background: settingsRef.current.backgroundColor, ...style }}
    >
      <canvas ref={canvasRef} className="fog-sphere-canvas" aria-hidden="true" />
      {children ? <div className="fog-sphere-content">{children}</div> : null}
    </div>
  );
};

export default FogSphere;
