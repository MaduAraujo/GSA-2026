import { fireEvent, render } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useHorizontalScroll } from './useHorizontalScroll';

function Row({ onItemClick = () => {} }: { onItemClick?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useHorizontalScroll(ref);
  return (
    <div ref={ref} data-testid="row">
      <button type="button" onClick={onItemClick}>
        Item
      </button>
    </div>
  );
}

const setMetrics = (el: HTMLElement, scrollWidth: number, clientWidth: number) => {
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scrollWidth });
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth });
};

describe('useHorizontalScroll', () => {
  it('turns vertical wheel movement into horizontal scroll when the row overflows', () => {
    const { getByTestId } = render(<Row />);
    const row = getByTestId('row');
    setMetrics(row, 600, 300);
    const event = new WheelEvent('wheel', { deltaY: 80, cancelable: true });
    row.dispatchEvent(event);
    expect(row.scrollLeft).toBe(80);
    expect(event.defaultPrevented).toBe(true);
  });

  it('leaves the wheel alone when the row fits', () => {
    const { getByTestId } = render(<Row />);
    const row = getByTestId('row');
    setMetrics(row, 300, 300);
    const event = new WheelEvent('wheel', { deltaY: 80, cancelable: true });
    row.dispatchEvent(event);
    expect(row.scrollLeft).toBe(0);
    expect(event.defaultPrevented).toBe(false);
  });

  it('scrolls with a mouse drag and does not click the item where the drag started', () => {
    const onItemClick = vi.fn();
    const { getByTestId, getByRole } = render(<Row onItemClick={onItemClick} />);
    const row = getByTestId('row');
    setMetrics(row, 600, 300);
    row.scrollLeft = 100;
    const item = getByRole('button');

    fireEvent.pointerDown(item, { pointerType: 'mouse', button: 0, pointerId: 1, clientX: 200 });
    fireEvent.pointerMove(item, { pointerType: 'mouse', pointerId: 1, clientX: 140 });
    expect(row.scrollLeft).toBe(160);
    fireEvent.pointerUp(item, { pointerType: 'mouse', pointerId: 1, clientX: 140 });
    fireEvent.click(item);
    expect(onItemClick).not.toHaveBeenCalled();
  });

  it('keeps a plain mouse click working', () => {
    const onItemClick = vi.fn();
    const { getByTestId, getByRole } = render(<Row onItemClick={onItemClick} />);
    setMetrics(getByTestId('row'), 600, 300);
    const item = getByRole('button');

    fireEvent.pointerDown(item, { pointerType: 'mouse', button: 0, pointerId: 1, clientX: 200 });
    fireEvent.pointerMove(item, { pointerType: 'mouse', pointerId: 1, clientX: 202 });
    fireEvent.pointerUp(item, { pointerType: 'mouse', pointerId: 1, clientX: 202 });
    fireEvent.click(item);
    expect(onItemClick).toHaveBeenCalledTimes(1);
  });
});
