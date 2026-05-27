import { useEffect, useRef } from 'react';
import { useIsFetching } from '@tanstack/react-query';
import gsap from 'gsap';

/** Top progress bar driven by React Query's in-flight request count. */
export default function LoadingBar() {
  const barRef = useRef<HTMLDivElement>(null);
  const fetching = useIsFetching();

  useEffect(() => {
    if (!barRef.current) return;
    const el = barRef.current;
    if (fetching > 0) {
      gsap.killTweensOf(el);
      gsap.set(el, { width: '0%', opacity: 1 });
      gsap.to(el, { width: '80%', duration: 1.6, ease: 'power2.out' });
    } else {
      gsap.to(el, {
        width: '100%',
        duration: 0.3,
        ease: 'power2.out',
        onComplete: () => gsap.to(el, { opacity: 0, duration: 0.25 }),
      });
    }
  }, [fetching]);

  return (
    <div className="fixed left-0 top-0 z-[10001] h-0.5 w-full">
      <div
        ref={barRef}
        className="h-full w-0 bg-accent-cyan shadow-glow-cyan"
        style={{ opacity: 0 }}
      />
    </div>
  );
}
