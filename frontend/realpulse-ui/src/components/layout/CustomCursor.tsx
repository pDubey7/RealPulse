import { useEffect, useRef } from 'react';
import gsap from 'gsap';

/**
 * Dot + lagging ring cursor. Uses gsap.quickTo for cheap, smooth follow and
 * grows the ring over interactive elements. Disabled when the device has no
 * fine pointer or the user prefers reduced motion.
 */
export default function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduced || !dotRef.current || !ringRef.current) return;

    const dot = dotRef.current;
    const ring = ringRef.current;

    const dotX = gsap.quickTo(dot, 'x', { duration: 0.08, ease: 'power3' });
    const dotY = gsap.quickTo(dot, 'y', { duration: 0.08, ease: 'power3' });
    const ringX = gsap.quickTo(ring, 'x', { duration: 0.35, ease: 'power3' });
    const ringY = gsap.quickTo(ring, 'y', { duration: 0.35, ease: 'power3' });

    const move = (e: MouseEvent) => {
      dotX(e.clientX);
      dotY(e.clientY);
      ringX(e.clientX);
      ringY(e.clientY);
      const target = e.target as HTMLElement;
      const interactive = target.closest('a, button, input, textarea, select, [data-cursor]');
      gsap.to(ring, {
        width: interactive ? 52 : 34,
        height: interactive ? 52 : 34,
        borderColor: interactive ? 'rgba(255,149,0,0.8)' : 'rgba(0,245,255,0.6)',
        duration: 0.2,
      });
    };

    window.addEventListener('mousemove', move);
    return () => window.removeEventListener('mousemove', move);
  }, []);

  return (
    <>
      <div ref={ringRef} className="cursor-ring -ml-[17px] -mt-[17px]" />
      <div ref={dotRef} className="cursor-dot -ml-[3px] -mt-[3px]" />
    </>
  );
}
