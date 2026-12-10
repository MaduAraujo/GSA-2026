import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

interface GalleryCarouselProps {
  label: string;
  children: ReactNode;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const arrowClass =
  'w-8 h-8 rounded-full border border-gray-200 bg-white text-gray-700 shadow-xs flex items-center justify-center hover:bg-gray-100 disabled:opacity-40 disabled:pointer-events-none transition-colors focus-visible:outline-2 focus-visible:outline-primary';

export function GalleryCarousel({ label, children }: GalleryCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateArrows = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 1);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    updateArrows();
    el.addEventListener('scroll', updateArrows, { passive: true });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateArrows) : null;
    observer?.observe(el);
    return () => {
      el.removeEventListener('scroll', updateArrows);
      observer?.disconnect();
    };
  }, [updateArrows, children]);

  const scroll = (direction: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <div role="region" aria-roledescription="carrossel" aria-label={label} className="relative">
      <div className="absolute -top-11 right-0 flex items-center gap-2">
        <button
          type="button"
          onClick={() => scroll(-1)}
          disabled={!canPrev}
          aria-label={`Anteriores de ${label}`}
          className={arrowClass}
        >
          <ChevronLeft aria-hidden="true" className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => scroll(1)}
          disabled={!canNext}
          aria-label={`Próximos de ${label}`}
          className={arrowClass}
        >
          <ChevronRight aria-hidden="true" className="w-4 h-4" />
        </button>
      </div>

      <div
        ref={trackRef}
        className="flex items-start gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 scrollbar-reveal"
      >
        {Children.map(children, (child) => (
          <div className="shrink-0 snap-start w-[calc((100%-1rem)/2)] sm:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-3rem)/4)]">
            {child}
          </div>
        ))}
      </div>
    </div>
  );
}
