import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { buildSpreads, spreadIndexOf, spreadLabel } from './spreads';

const DOUBLE_PAGE_MIN_WIDTH = 768;
const VERTICAL_PADDING = 40;
const NAV_SPACE = 128;
const SWIPE_THRESHOLD_PX = 50;

async function loadPdfjs() {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

function PdfPage({
  doc,
  pageNumber,
  width,
  height,
}: {
  doc: PDFDocumentProxy;
  pageNumber: number;
  width: number;
  height: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: RenderTask | undefined;
    doc
      .getPage(pageNumber)
      .then((page) => {
        const canvas = canvasRef.current;
        if (cancelled || !canvas || width <= 0) return;
        const base = page.getViewport({ scale: 1 });
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: (width / base.width) * pixelRatio });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        renderTask = page.render({ canvas, viewport });
        return renderTask.promise;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [doc, pageNumber, width]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`Página ${pageNumber}`}
      style={{ width, height }}
      className="block bg-white"
    />
  );
}

export function YearbookFlipbook({ url }: { url: string }) {
  const [sourceUrl] = useState(url);
  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [aspect, setAspect] = useState(1 / Math.SQRT2);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let task: PDFDocumentLoadingTask | undefined;
    loadPdfjs()
      .then(async (pdfjs) => {
        if (cancelled) return;
        task = pdfjs.getDocument({ url: sourceUrl, isEvalSupported: false });
        const pdf = await task.promise;
        const first = await pdf.getPage(1);
        const viewport = first.getViewport({ scale: 1 });
        if (cancelled) return;
        setAspect(viewport.width / viewport.height);
        setDoc(pdf);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      void task?.destroy();
    };
  }, [sourceUrl]);

  const numPages = doc?.numPages ?? 0;
  const double = size.width >= DOUBLE_PAGE_MIN_WIDTH;
  const spreads = buildSpreads(numPages, double);
  const index = spreadIndexOf(spreads, page);
  const spread = spreads[index];
  const columns = double ? 2 : 1;
  const pageHeight = Math.max(
    0,
    Math.min(size.height - VERTICAL_PADDING * 2, (size.width - NAV_SPACE) / columns / aspect),
  );
  const pageWidth = pageHeight * aspect;
  const visiblePages = spread ? spread.filter((p): p is number => p !== null) : [];

  const goTo = (target: number) => {
    const next = spreads[target];
    if (next) setPage(next[0] ?? next[1] ?? 1);
  };
  const canGoBack = index > 0;
  const canGoForward = index < spreads.length - 1;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'ArrowLeft' && canGoBack) goTo(index - 1);
      if (e.key === 'ArrowRight' && canGoForward) goTo(index + 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleTouchStart = (e: TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (delta > SWIPE_THRESHOLD_PX && canGoBack) goTo(index - 1);
    if (delta < -SWIPE_THRESHOLD_PX && canGoForward) goTo(index + 1);
  };

  const navButton =
    'absolute top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-white/90 dark:bg-gray-800/90 text-gray-700 dark:text-gray-200 shadow-md flex items-center justify-center transition hover:bg-white dark:hover:bg-gray-800 disabled:opacity-0 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Leitor do anuário"
      aria-roledescription="livro"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative w-full h-[calc(100dvh-14rem)] min-h-120 rounded-2xl bg-[#eef2fa] dark:bg-gray-900 overflow-hidden select-none"
    >
      {failed ? (
        <div
          role="alert"
          className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-gray-600 dark:text-gray-300"
        >
          <p>
            Não foi possível exibir o anuário aqui.{' '}
            <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
              Abra o PDF em uma nova aba
            </a>
            .
          </p>
        </div>
      ) : !doc || !spread || pageWidth <= 0 ? (
        <div role="status" className="absolute inset-0 flex items-center justify-center text-gray-500">
          <Loader2 aria-hidden="true" className="w-6 h-6 animate-spin" />
          <span className="sr-only">Carregando anuário…</span>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            disabled={!canGoBack}
            aria-label="Página anterior"
            className={`${navButton} left-4`}
          >
            <ChevronLeft aria-hidden="true" className="w-5 h-5" />
          </button>

          <div className="absolute inset-0 flex items-center justify-center">
            <motion.div
              key={`${columns}-${index}`}
              initial={reduceMotion ? false : { opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="flex"
            >
              {visiblePages.map((pageNumber, slot) => (
                <div
                  key={pageNumber}
                  style={{ width: pageWidth, height: pageHeight }}
                  className="relative shadow-[0_10px_40px_-10px_rgba(32,33,36,0.35)]"
                >
                  <PdfPage doc={doc} pageNumber={pageNumber} width={pageWidth} height={pageHeight} />
                  {visiblePages.length === 2 && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-y-0 w-8 from-black/15 to-transparent ${
                        slot === 0 ? 'right-0 bg-linear-to-l' : 'left-0 bg-linear-to-r'
                      }`}
                    />
                  )}
                </div>
              ))}
            </motion.div>
          </div>

          <button
            type="button"
            onClick={() => goTo(index + 1)}
            disabled={!canGoForward}
            aria-label="Próxima página"
            className={`${navButton} right-4`}
          >
            <ChevronRight aria-hidden="true" className="w-5 h-5" />
          </button>

          <p
            aria-live="polite"
            className="absolute bottom-2.5 left-1/2 -translate-x-1/2 text-xs font-medium text-gray-500 dark:text-gray-400"
          >
            {spreadLabel(spread, numPages)}
          </p>
        </>
      )}
    </div>
  );
}
