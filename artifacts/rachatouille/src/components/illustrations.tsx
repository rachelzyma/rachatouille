import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

/** The house croissant — the only "emoji" of Rachatouille, drawn by hand. */
export function Croissant({ size = 28, muted = false, ...rest }: P & { muted?: boolean }) {
  const a = muted ? 'hsl(34 30% 82%)' : 'hsl(36 88% 62%)';
  const b = muted ? 'hsl(34 25% 74%)' : 'hsl(28 78% 48%)';
  const c = muted ? 'hsl(34 30% 88%)' : 'hsl(44 95% 76%)';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden {...rest}>
      <path d="M6 30c-2-6 2-11 6-11l4 12c-4 3-8 3-10-1z" fill={a} stroke={b} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M42 30c2-6-2-11-6-11l-4 12c4 3 8 3 10-1z" fill={a} stroke={b} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 19c2-4 6-6 8-6l2 18c-3 1-5 1-6 0z" fill={a} stroke={b} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M36 19c-2-4-6-6-8-6l-2 18c3 1 5 1 6 0z" fill={a} stroke={b} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M20 13c2-2 6-2 8 0l-1 19c-2 1-4 1-6 0z" fill={c} stroke={b} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M22.5 17c1 .6 2 .6 3 0M22.3 22c1.1.6 2.3.6 3.4 0" stroke={b} strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Flower({ size = 22, color = 'hsl(354 76% 72%)', ...rest }: P & { color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...rest}>
      {[0, 72, 144, 216, 288].map((r) => (
        <ellipse key={r} cx="12" cy="6.5" rx="3.6" ry="5" fill={color} transform={`rotate(${r} 12 12)`} opacity=".9" />
      ))}
      <circle cx="12" cy="12" r="3" fill="hsl(48 92% 64%)" />
    </svg>
  );
}

/** Three little flowers in palette colours — the decorative accent of Rachatouille. */
export function Bouquet({ size = 44, ...rest }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden {...rest}>
      {[
        { x: 8, y: 12, c: 'hsl(354 76% 74%)', r: 0 },
        { x: 22, y: 6, c: 'hsl(248 48% 76%)', r: 20 },
        { x: 20, y: 22, c: 'hsl(160 45% 66%)', r: 40 },
      ].map((f, i) => (
        <g key={i} transform={`translate(${f.x} ${f.y}) rotate(${f.r} 8 8) scale(.68)`}>
          {[0, 72, 144, 216, 288].map((r) => (
            <ellipse key={r} cx="12" cy="6.5" rx="3.6" ry="5" fill={f.c} transform={`rotate(${r} 12 12)`} opacity=".92" />
          ))}
          <circle cx="12" cy="12" r="3" fill="hsl(48 90% 68%)" />
        </g>
      ))}
    </svg>
  );
}

/** A small Tour Eiffel with pastel flowers at its feet, for empty states. */
export function TourEiffel({ size = 56, ...rest }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 56" aria-hidden fill="none" {...rest}>
      <path d="M13 50C17 36 21 22 22.5 8h3C27 22 31 36 35 50z" fill="hsl(248 50% 90%)" />
      <path d="M13 50C17 36 21 22 22.5 8M35 50C31 36 27 22 25.5 8M22.5 8h3M24 8V2.5M17 36h14M20 23h8M18.5 50c1-6 10-6 11 0" stroke="hsl(268 32% 40%)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <Flower size={12} x={4} y={44} color="hsl(354 76% 74%)" />
      <Flower size={10} x={35} y={46} color="hsl(160 45% 66%)" />
    </svg>
  );
}

/* ---------- Tab icons: French things, 1.7px rounded strokes ---------- */
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** Les Petits Plaisirs — la Tour Eiffel. */
export function IconEiffel({ size = 26, active }: { size?: number; active?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden>
      <path d="M7.5 25.5C10 18 12 11 13 4h2c1 7 3 14 5.5 21.5z" fill={active ? 'hsl(354 72% 70% / .28)' : 'none'} stroke="none" />
      <path d="M7.5 25.5C10 18 12 11 13 4M20.5 25.5C18 18 16 11 15 4M13 4h2M14 4V1.5M9.8 18h8.4M11.8 11h4.4M11 25.5c.6-3.5 5.4-3.5 6 0" {...S} />
    </svg>
  );
}
/** La Carte des Desserts — un macaron. */
export function IconMacaron({ size = 26, active }: { size?: number; active?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden>
      <path d="M4.5 11.5C4.5 7.5 8.5 5 14 5s9.5 2.5 9.5 6.5z" {...S} fill={active ? 'hsl(160 45% 66% / .35)' : 'none'} />
      <path d="M4 14c1.7 1.2 3.3-1.2 5 0s3.3 1.2 5 0 3.3-1.2 5 0 3.3 1.2 5 0" {...S} />
      <path d="M4.5 16.5h19c0 4-4 6.5-9.5 6.5s-9.5-2.5-9.5-6.5z" {...S} fill={active ? 'hsl(160 45% 66% / .35)' : 'none'} />
    </svg>
  );
}
/** L’Addition — une chaise de bistrot parisien. */
export function IconChaise({ size = 26, active }: { size?: number; active?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden>
      <path d="M9 14V8a5 5 0 0110 0v6" {...S} fill={active ? 'hsl(48 86% 70% / .4)' : 'none'} />
      <path d="M12 8.5v5.5M16 8.5v5.5" {...S} />
      <path d="M6.5 14.5h15c0 1.2-3.4 2-7.5 2s-7.5-.8-7.5-2z" {...S} />
      <path d="M8 16l-1.3 9M20 16l1.3 9M11.5 16.5l-.4 8.5M16.5 16.5l.4 8.5M8.2 21.5h11.6" {...S} />
    </svg>
  );
}
/** Mon Carnet — un béret. */
export function IconBeret({ size = 26, active }: { size?: number; active?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden>
      <path d="M3.5 15.5C3.5 11 8.5 8 14.5 8S25 10.5 25 14c0 2.6-3.8 4.3-10.5 4.3S3.5 18 3.5 15.5z" {...S} fill={active ? 'hsl(248 50% 76% / .4)' : 'none'} />
      <path d="M7.5 18c.6 2 3.8 3 7 3s6.2-1 7-3" {...S} />
      <path d="M14.5 8c0-1.6.8-2.8 2.2-3.4" {...S} />
    </svg>
  );
}
