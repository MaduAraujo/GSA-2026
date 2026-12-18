import { useEffect, type RefObject } from 'react';

const DRAG_THRESHOLD_PX = 5;

export function useHorizontalScroll(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const overflows = () => el.scrollWidth > el.clientWidth;

    const onWheel = (e: WheelEvent) => {
      if (!overflows() || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const maxLeft = el.scrollWidth - el.clientWidth;
      const atStart = el.scrollLeft <= 0 && e.deltaY < 0;
      const atEnd = el.scrollLeft >= maxLeft - 1 && e.deltaY > 0;
      if (atStart || atEnd) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };

    let drag: { pointerId: number; startX: number; startLeft: number; moved: boolean } | null = null;

    const suppressNextClick = () => {
      const block = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
      };
      el.addEventListener('click', block, { capture: true, once: true });
      setTimeout(() => el.removeEventListener('click', block, { capture: true }), 0);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !overflows()) return;
      drag = { pointerId: e.pointerId, startX: e.clientX, startLeft: el.scrollLeft, moved: false };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      const dx = e.clientX - drag.startX;
      if (!drag.moved) {
        if (Math.abs(dx) < DRAG_THRESHOLD_PX) return;
        drag.moved = true;
        el.setPointerCapture?.(e.pointerId);
        el.style.scrollSnapType = 'none';
        el.style.cursor = 'grabbing';
        el.style.userSelect = 'none';
      }
      el.scrollLeft = drag.startLeft - dx;
    };

    const endDrag = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      if (drag.moved) {
        if (e.type === 'pointerup') suppressNextClick();
        el.releasePointerCapture?.(e.pointerId);
        el.style.scrollSnapType = '';
        el.style.cursor = '';
        el.style.userSelect = '';
      }
      drag = null;
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', endDrag);
      el.removeEventListener('pointercancel', endDrag);
    };
  }, [ref]);
}
