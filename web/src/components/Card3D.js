'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';

export default function Card3D({
  children,
  className = '',
  maxTilt = 10,
  glareColor = 'rgba(255, 240, 200, 0.55)',
  ornate = true,
  glass = false,
  href,
  onClick,
}) {
  const ref = useRef(null);
  const [style, setStyle] = useState({
    transform: 'perspective(950px) rotateX(0deg) rotateY(0deg) translateY(0px) scale3d(1,1,1)',
    transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 360ms ease',
  });
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });
  const [hovered, setHovered] = useState(false);

  const handleMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * maxTilt * 2;
    const ry = (px - 0.5) * maxTilt * 2;

    setHovered(true);
    setStyle({
      transform: `perspective(950px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-6px) scale3d(1.025, 1.025, 1.025)`,
      transition: 'transform 80ms ease-out, box-shadow 260ms ease',
    });
    setGlare({ x: px * 100, y: py * 100, opacity: 1 });
  };

  const handleLeave = () => {
    setHovered(false);
    setStyle({
      transform: 'perspective(950px) rotateX(0deg) rotateY(0deg) translateY(0px) scale3d(1,1,1)',
      transition: 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 380ms ease',
    });
    setGlare((g) => ({ ...g, opacity: 0 }));
  };

  const baseClass = `min-w-0 ${glass ? 'card-glass-3d' : ornate ? 'card-ornate-3d' : 'card-3d'} ${hovered ? 'is-hovered' : ''} ${className}`;

  const inner = (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={onClick}
      style={{ ...style, transformStyle: 'preserve-3d', willChange: 'transform' }}
      className={baseClass}
    >
      {/* Dynamic cursor-tracking specular golden sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300"
        style={{
          opacity: glare.opacity,
          background: `radial-gradient(260px circle at ${glare.x}% ${glare.y}%, ${glareColor}, rgba(255,255,255,0) 70%)`,
          transform: 'translateZ(2px)',
        }}
      />

      {/* Delicate antique-gold corner brackets */}
      {(ornate || glass) && (
        <>
          <span aria-hidden="true" className="corner-bracket left-2 top-2 border-l-2 border-t-2" />
          <span aria-hidden="true" className="corner-bracket right-2 top-2 border-r-2 border-t-2" />
          <span aria-hidden="true" className="corner-bracket bottom-2 left-2 border-b-2 border-l-2" />
          <span aria-hidden="true" className="corner-bracket bottom-2 right-2 border-b-2 border-r-2" />
        </>
      )}

      {/* Layered 3D content container */}
      <div className="relative z-10 h-full" style={{ transformStyle: 'preserve-3d' }}>
        {children}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block min-w-0 focus:outline-none">
        {inner}
      </Link>
    );
  }
  return inner;
}
