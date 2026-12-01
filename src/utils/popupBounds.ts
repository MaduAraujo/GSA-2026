export function getBoundsRect(el: HTMLElement | null): { top: number; left: number; right: number; bottom: number } {
  let node = el?.parentElement || null;
  while (node && node !== document.body) {
    const overflowY = window.getComputedStyle(node).overflowY;
    if (overflowY === 'auto' || overflowY === 'hidden' || overflowY === 'scroll') {
      const rect = node.getBoundingClientRect();
      return { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom };
    }
    node = node.parentElement;
  }
  return { top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight };
}
