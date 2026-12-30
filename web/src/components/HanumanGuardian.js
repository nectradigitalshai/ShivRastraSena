'use client';

export default function HanumanGuardian({ side = 'left' }) {
  const isRight = side === 'right';
  const sparks = isRight
    ? [
        { left: '22%', bottom: '28%', delay: '0.6s', dur: '5.6s', size: 4 },
        { left: '74%', bottom: '42%', delay: '1.9s', dur: '6.4s', size: 3.5 },
        { left: '46%', bottom: '62%', delay: '3.1s', dur: '5.2s', size: 4.5 },
        { left: '62%', bottom: '18%', delay: '2.4s', dur: '6.8s', size: 3 },
        { left: '34%', bottom: '76%', delay: '0.2s', dur: '5.9s', size: 3.5 },
      ]
    : [
        { left: '76%', bottom: '24%', delay: '0s', dur: '5.8s', size: 4 },
        { left: '24%', bottom: '44%', delay: '1.5s', dur: '6.2s', size: 3.5 },
        { left: '54%', bottom: '60%', delay: '2.8s', dur: '5.1s', size: 4.5 },
        { left: '38%', bottom: '20%', delay: '3.6s', dur: '6.7s', size: 3 },
        { left: '66%', bottom: '74%', delay: '0.9s', dur: '6.0s', size: 3.5 },
      ];

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none hidden lg:flex flex-col items-center justify-end absolute bottom-3 z-0 w-36 xl:w-48 2xl:w-56 hanuman-enter ${
        isRight ? 'right-1 xl:right-3 hanuman-delay-right' : 'left-1 xl:left-3'
      }`}
    >
      {/* Breathing saffron-gold ambient divine aura behind figure */}
      <div className={`hanuman-aura ${isRight ? 'hanuman-phase-b' : ''}`} />

      {/* Delicate rotating golden sun-ray chakra halo aligned behind crown */}
      <div className={`hanuman-halo ${isRight ? 'hanuman-halo-reverse' : ''}`}>
        <svg viewBox="0 0 200 200" className="h-full w-full">
          <defs>
            <radialGradient id={`haloGrad-${side}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FD7102" stopOpacity="0.28" />
              <stop offset="55%" stopColor="#E2BB80" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#E2BB80" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="100" cy="100" r="88" fill={`url(#haloGrad-${side})`} />
          <circle cx="100" cy="100" r="64" fill="none" stroke="#C89236" strokeWidth="0.9" strokeDasharray="3 5" opacity="0.55" />
          <circle cx="100" cy="100" r="76" fill="none" stroke="#D96A14" strokeWidth="0.7" strokeDasharray="2 7" opacity="0.45" />
          {Array.from({ length: 24 }).map((_, i) => {
            const angle = (i * 15 * Math.PI) / 180;
            const x1 = 100 + Math.cos(angle) * 52;
            const y1 = 100 + Math.sin(angle) * 52;
            const len = i % 2 === 0 ? 92 : 82;
            const x2 = 100 + Math.cos(angle) * len;
            const y2 = 100 + Math.sin(angle) * len;
            return (
              <line
                key={i}
                x1={x1.toFixed(1)}
                y1={y1.toFixed(1)}
                x2={x2.toFixed(1)}
                y2={y2.toFixed(1)}
                stroke={i % 2 === 0 ? '#D96A14' : '#C8A15A'}
                strokeWidth={i % 2 === 0 ? '1.1' : '0.8'}
                strokeLinecap="round"
                opacity="0.48"
              />
            );
          })}
        </svg>
      </div>

      {/* Rising golden diya-spark particles */}
      {sparks.map((s, idx) => (
        <span
          key={idx}
          className="hanuman-spark"
          style={{
            left: s.left,
            bottom: s.bottom,
            width: `${s.size}px`,
            height: `${s.size}px`,
            animationDelay: s.delay,
            animationDuration: s.dur,
          }}
        />
      ))}

      {/* Floating solid-opaque transparent Hanuman Ji PNG — halo stays 100% BEHIND head & body! */}
      <img
        src="/hanuman-ji.webp"
        alt="Lord Hanuman Ji"
        className={`relative z-20 w-full object-contain opacity-95 hanuman-float ${
          isRight ? 'hanuman-float-right' : ''
        }`}
      />

      {/* Subtle grounded shadow breathing opposite to levitation */}
      <div className={`hanuman-ground-shadow ${isRight ? 'hanuman-phase-b' : ''}`} />
    </div>
  );
}
