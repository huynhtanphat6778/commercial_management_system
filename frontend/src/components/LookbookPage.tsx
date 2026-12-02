import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { api } from '../api/mockApi';
import type { LookbookLook, LookPiece, StylingBag } from '../api/types';
import { EmptyState, ErrorState, LoadingState } from './ui';
import './LookbookRunway.css';

function money(amount: number) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const wrapN = (v: number, n: number) => ((v % n) + n) % n;
const wrapSigned = (v: number, n: number) => {
  const m = wrapN(v, n);
  return m > n / 2 ? m - n : m;
};

function getPiecePinPos(piece: LookPiece, idx: number): { left: number; top: number } {
  if (piece.kind === 'bottom') {
    return {
      left: clamp(piece.pin?.left ?? 52, 34, 66),
      top: clamp(piece.pin?.top ?? 64, 54, 78),
    };
  }
  return {
    left: clamp(piece.pin?.left ?? 48, 34, 66),
    top: clamp(piece.pin?.top ?? (idx === 0 ? 28 : 42), 20, 44),
  };
}

function getGarmentClass(piece: LookPiece): string {
  if (piece.kind === 'bottom') return 'rw__garment rw__garment--bottom';
  if (piece.kind === 'dress') return 'rw__garment rw__garment--full';
  return 'rw__garment rw__garment--top';
}

function LookFigure({
  look,
  showPins = false,
  hotPin = null,
  onPinClick,
  onZoomClick,
  zoomTabIndex = -1,
  pinTabIndex = -1,
  hitTabIndex = -1,
  onHitClick,
  eager = false,
}: {
  look: LookbookLook;
  showPins?: boolean;
  hotPin?: number | null;
  onPinClick?: (pinNum: number) => void;
  onZoomClick?: () => void;
  zoomTabIndex?: number;
  pinTabIndex?: number;
  hitTabIndex?: number;
  onHitClick?: () => void;
  eager?: boolean;
}) {
  const pieces = look.pieces.slice(0, 3);
  return (
    <>
      <span className="rw__shadow" aria-hidden="true" />
      <div className="rw__figure" style={{ '--rw-ar': '0.5625' } as CSSProperties}>
        <div className="rw__art">
          {pieces.map((piece) => (
            <img
              key={piece.id}
              src={piece.imageUrl}
              alt={piece.name}
              className={getGarmentClass(piece)}
              loading={eager ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
            />
          ))}
          {onHitClick && (
            <button
              type="button"
              className="rw__hit"
              aria-label={`Xem bộ phối: ${look.name}`}
              tabIndex={hitTabIndex}
              onClick={onHitClick}
            />
          )}
          {onZoomClick && (
            <button
              type="button"
              className="rw__zoom"
              data-rw-zoom
              aria-label={`Phóng to bộ phối: ${look.name}`}
              tabIndex={zoomTabIndex}
              onClick={onZoomClick}
            />
          )}
          {showPins && (
            <div className="rw__pins">
              {pieces.map((piece, idx) => {
                const n = idx + 1;
                const pos = getPiecePinPos(piece, idx);
                return (
                  <button
                    key={piece.id}
                    type="button"
                    className={`rw__pin${hotPin === n ? ' is-hot' : ''}`}
                    data-rw-pin={n}
                    data-tip={piece.name}
                    style={
                      {
                        left: `${pos.left}%`,
                        top: `${pos.top}%`,
                        '--pi': n,
                      } as CSSProperties
                    }
                    aria-label={`${n}: ${piece.name}`}
                    tabIndex={pinTabIndex}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPinClick?.(n);
                    }}
                  >
                    <span className="rw__pin-dot">{n}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function ProductOrbit({
  pieces,
  activeIndex,
  onSelect,
}: {
  pieces: LookPiece[];
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  const activePiece = pieces[activeIndex];

  return (
    <div className="rw__product-ring" role="group" aria-label="Sản phẩm xếp vòng tròn">
      {pieces.map((piece, index) => {
        const angle = ((index - activeIndex) / pieces.length) * Math.PI * 2 - Math.PI / 2;
        const left = 50 + Math.cos(angle) * 34;
        const top = 50 + Math.sin(angle) * 34;
        return (
          <button
            key={piece.id}
            type="button"
            className={`rw__product-orbit-item${index === activeIndex ? ' is-active' : ''}`}
            style={{ left: `${left}%`, top: `${top}%` }}
            aria-pressed={index === activeIndex}
            aria-label={`${piece.name}, ${money(piece.price)}`}
            onClick={() => onSelect(index)}
          >
            {piece.imageUrl && <img src={piece.imageUrl} alt="" draggable={false} />}
            <span className="rw__product-kind">{piece.kind === 'bottom' ? 'Quần' : 'Áo'}</span>
            <span className="rw__product-name">{piece.name}</span>
            <strong className="rw__product-price">{money(piece.price)}</strong>
          </button>
        );
      })}
      {activePiece && (
        <div className="rw__product-center" aria-live="polite">
          <span>{activePiece.name}</span>
          <strong>{money(activePiece.price)}</strong>
        </div>
      )}
    </div>
  );
}

interface BodySpring {
  el: HTMLDivElement | null;
  lookIndex: number;
  a: number;
  w: number;
  x: number;
  g: number;
  vel: number;
  from: number;
  prevGoal: number;
  trip: boolean;
  lastBlur: string;
}

export default function LookbookPage({
  notify,
  onNavigateToCatalog,
  onSelectProduct,
}: {
  notify: (message: string) => void;
  onNavigateToCatalog?: () => void;
  onSelectProduct?: (productId: string) => void;
}) {
  const [looks, setLooks] = useState<LookbookLook[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [bag, setBag] = useState<StylingBag | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'products' | 'sets'>('products');
  const [activePieceIndex, setActivePieceIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isStill, setIsStill] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  const [isSweep, setIsSweep] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isReduce, setIsReduce] = useState(false);
  const [hasCursor, setHasCursor] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [hotPin, setHotPin] = useState<number | null>(null);
  const [isBagOpen, setIsBagOpen] = useState(false);

  const [pickingIds, setPickingIds] = useState<Record<string, boolean>>({});
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [touchedPieces, setTouchedPieces] = useState<Record<string, boolean>>({});
  const [loadingPieces, setLoadingPieces] = useState<Record<string, boolean>>({});
  const [addedPieces, setAddedPieces] = useState<Record<string, boolean>>({});
  const [loadingCta, setLoadingCta] = useState(false);
  const [panelMessages, setPanelMessages] = useState<Record<string, string>>({});

  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const cursorRef = useRef<HTMLSpanElement | null>(null);
  const lbStageRef = useRef<HTMLDivElement | null>(null);
  const lbModelRef = useRef<HTMLDivElement | null>(null);
  const lbCloseRef = useRef<HTMLButtonElement | null>(null);
  const bagDialogRef = useRef<HTMLDialogElement | null>(null);
  const heroRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tickRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const panelListRefs = useRef<Record<string, HTMLUListElement | null>>({});
  const cardRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const addBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const runwayLooks = useMemo(() => looks?.slice(0, 6) ?? [], [looks]);
  const runwayPieces = useMemo(
    () => runwayLooks
      .flatMap((look) => look.pieces)
      .filter((piece, index, all) =>
        all.findIndex((candidate) => candidate.productId === piece.productId) === index
      ),
    [runwayLooks],
  );
  const nLooks = runwayLooks.length;
  const nBodies = nLooks > 0 ? nLooks * Math.ceil(8 / nLooks) : 0;
  const activeLook = runwayLooks[activeIndex];
  const activePiece = runwayPieces[activePieceIndex];

  // Physics refs (imperative for 60fps without React re-renders)
  const physRef = useRef({
    index: 0,
    target: 0,
    cur: 0,
    vel: 0,
    still: true,
    dragging: false,
    visible: true,
    playing: false,
    engaged: false,
    panelHover: false,
    zoomed: false,
    isMobile: false,
    isReduce: false,
    W: 800,
    H: 600,
    unit: 240,
    storedVh: typeof window !== 'undefined' ? window.innerHeight : 800,
    storedW: typeof window !== 'undefined' ? window.innerWidth : 1200,
    lastFrame: 0,
    rafId: 0,
    suppressClickUntil: 0,
    wheelAcc: 0,
    wheelLockUntil: 0,
    bodies: [] as BodySpring[],
  });

  const dragRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    dx: number;
    t: number;
    active: boolean;
    samples: Array<{ x: number; time: number }>;
  } | null>(null);

  const cursorStateRef = useRef({
    x: 0,
    y: 0,
    tx: 0,
    ty: 0,
    on: false,
    rafId: 0,
  });

  const autoTimerRef = useRef<number | null>(null);
  const lastMobileTriggerRef = useRef<string | null>(null);

  // Load looks & bag
  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    api
      .getLooks()
      .then((result) => {
        if (!active) return;
        setLooks(result);
        const initSelected: Record<string, string> = {};
        for (const look of result.slice(0, 6)) {
          for (const piece of look.pieces) {
            const firstAvail = piece.variants.find((v) => v.inStock) ?? piece.variants[0];
            if (firstAvail) initSelected[piece.id] = firstAvail.id;
          }
        }
        setSelectedVariants(initSelected);
      })
      .catch((reason: unknown) => {
        if (active) setLoadError(reason instanceof Error ? reason.message : 'Không thể tải bộ phối.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  useEffect(() => {
    let active = true;
    api
      .getStylingBag()
      .then((result) => {
        if (active) setBag(result);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Media queries
  useEffect(() => {
    const rmq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mmq = window.matchMedia('(max-width: 749px)');
    const hfq = window.matchMedia('(hover: hover) and (pointer: fine)');

    const syncMq = () => {
      setIsReduce(rmq.matches);
      setIsMobile(mmq.matches);
      setHasCursor(hfq.matches);
      physRef.current.isReduce = rmq.matches;
      physRef.current.isMobile = mmq.matches;
    };
    syncMq();

    rmq.addEventListener('change', syncMq);
    mmq.addEventListener('change', syncMq);
    hfq.addEventListener('change', syncMq);
    return () => {
      rmq.removeEventListener('change', syncMq);
      mmq.removeEventListener('change', syncMq);
      hfq.removeEventListener('change', syncMq);
    };
  }, []);

  const renderAllBodies = useCallback(() => {
    const p = physRef.current;
    const nB = p.bodies.length;
    if (nB === 0) return;

    const put = (b: BodySpring, x: number, bottom: number, scale: number, opacity: number, blur: number, z: number) => {
      const el = b.el;
      if (!el) return;
      const halfW = (b.w * scale) / 2;
      if (x + halfW < -4 || x - halfW > p.W + 4) opacity = 0;
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
      el.style.opacity = opacity.toFixed(3);
      el.style.zIndex = String(z);
      el.style.visibility = opacity < 0.01 ? 'hidden' : 'visible';
      el.style.pointerEvents = opacity < 0.5 ? 'none' : 'auto';

      const bStr = blur <= 0.05 ? '' : `${blur.toFixed(1)}px`;
      if (bStr !== b.lastBlur) {
        b.lastBlur = bStr;
        el.style.filter = bStr ? `blur(${bStr})` : '';
      }
    };

    if (!p.isMobile) {
      // Desktop 3D Ring
      const W = p.W;
      const H = p.H;
      const cx = 0.5 * W;
      const R = 0.62 * W;
      const P = 1.65 * W;
      const floor = H - 34;
      const horizon = 0.36 * H;
      const step = (2 * Math.PI) / nB;
      const fs = 1.08;

      for (const b of p.bodies) {
        let phi = ((b.a - p.cur) * step) % (2 * Math.PI);
        if (phi <= -Math.PI) phi += 2 * Math.PI;
        if (phi > Math.PI) phi -= 2 * Math.PI;

        const zDepth = R * (1 - Math.cos(phi));
        const persp = P / (P + zDepth);
        const sl = Math.abs(phi) / step;
        const scale = persp * (1 + (fs - 1) * clamp(1 - sl, 0, 1));
        const x = cx + R * Math.sin(phi) * persp;
        const feet = horizon + (floor - horizon) * persp;
        const bottom = H - feet;
        const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
        let opacity = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1);
        if (p.still && sl < 0.02) opacity = 0;
        const z = Math.round(scale * 1000);
        put(b, x, bottom, scale, opacity, blur, z);
      }
    } else {
      // Mobile Classic Diagonal Walk
      const W = p.W;
      const ax = 0.3;
      const ay = 22;
      const sx = 0.32;
      const sy = 22;
      const sr = 0.76;
      const ex = 0.55;
      const d = 4;

      for (const b of p.bodies) {
        const goal = wrapN(b.a - p.target, nB);
        let k = b.x;
        let e = -1;

        if (b.trip) {
          const denom = Math.max(0.0001, Math.abs(goal - b.from));
          const u = clamp(Math.abs(b.x - b.from) / denom, 0, 1);
          if (goal > b.from) {
            if (u < 0.5) e = 2 * u * 1.4;
            else k = goal + 2 * (1 - u);
          } else {
            if (u < 0.5) k = b.from + 2 * u;
            else e = 2 * (1 - u) * 1.4;
          }
        } else if (k < 0) {
          e = Math.min(-k, 1.4);
        }

        if (e >= 0) {
          const x = W * (ax - ex * e);
          const bottom = ay - 22 * e;
          const scale = 1 + 0.14 * e;
          const opacity = Math.max(0, 1 - 1.05 * e);
          const blur = 4 * Math.min(e, 1);
          put(b, x, bottom, scale, opacity, blur, 1100);
        } else {
          const x = W * (ax + sx * k);
          const bottom = ay + sy * k;
          const scale = Math.pow(sr, k);
          let opacity = k <= d - 1 ? 1 - 0.13 * k : Math.max(0, 0.61 * (4 - k));
          if (p.still && Math.abs(k) < 0.02) opacity = 0;
          const blur = Math.min(0.9 * k, 3.2);
          const z = 1000 - Math.round(10 * k);
          put(b, x, bottom, scale, opacity, blur, z);
        }
      }
    }
  }, []);

  const kickLoop = useCallback(() => {
    const p = physRef.current;
    if (p.rafId || !p.visible || document.hidden) return;
    p.lastFrame = 0;

    const step = (ts: number) => {
      p.rafId = 0;
      if (!p.visible || document.hidden) return;

      const dt = p.lastFrame ? Math.min(0.034, (ts - p.lastFrame) / 1000) : 1 / 60;
      p.lastFrame = ts;
      const K = 95;
      const C = 2 * Math.sqrt(K);
      let moving = false;

      if (!p.isMobile) {
        if (p.isReduce) {
          p.cur = p.target;
          p.vel = 0;
        } else {
          const h = dt / 3;
          for (let s = 0; s < 3; s++) {
            const acc = -K * (p.cur - p.target) - C * p.vel;
            p.vel += acc * h;
            p.cur += p.vel * h;
          }
          if (Math.abs(p.cur - p.target) <= 0.0005 && Math.abs(p.vel) <= 0.0005) {
            p.cur = p.target;
            p.vel = 0;
          } else {
            moving = true;
          }
        }
      } else {
        const nB = p.bodies.length;
        for (const b of p.bodies) {
          const goal = wrapN(b.a - p.target, nB);
          if (Math.abs(goal - b.prevGoal) > nB / 2) {
            b.trip = true;
            b.from = b.x;
          }
          b.prevGoal = goal;
          if (p.isReduce) {
            b.g = goal;
            b.x = goal;
            b.vel = 0;
            b.trip = false;
          } else {
            const tau = p.dragging ? 0.016 : b.trip ? 0.1 : 0.03 + 0.04 * Math.min(goal, 4);
            b.g += (goal - b.g) * (1 - Math.exp(-dt / tau));
            const h = dt / 3;
            for (let s = 0; s < 3; s++) {
              const acc = -K * (b.x - b.g) - C * b.vel;
              b.vel += acc * h;
              b.x += b.vel * h;
            }
            if (b.trip && Math.abs(b.x - goal) < 0.02) b.trip = false;
            if (Math.abs(b.x - goal) <= 0.0006 && Math.abs(b.vel) <= 0.0006 && Math.abs(b.g - goal) <= 0.0006) {
              b.x = goal;
              b.g = goal;
              b.vel = 0;
              b.trip = false;
            } else {
              moving = true;
            }
          }
        }
      }

      if (p.dragging) moving = true;
      const nextStill = !moving;
      if (p.still !== nextStill) {
        p.still = nextStill;
        setIsStill(nextStill);
      }

      renderAllBodies();
      if (moving) {
        p.rafId = requestAnimationFrame(step);
      }
    };

    p.rafId = requestAnimationFrame(step);
  }, [renderAllBodies]);

  const measure = useCallback(() => {
    const sec = sectionRef.current;
    const stage = stageRef.current;
    if (!sec || !stage) return;
    const p = physRef.current;

    const curW = window.innerWidth;
    const curH = window.innerHeight;
    if (curW !== p.storedW || Math.abs(curH - p.storedVh) >= 160) {
      p.storedW = curW;
      p.storedVh = curH;
    }

    let frameH: number;
    if (p.isMobile) {
      frameH = Math.round((p.storedVh * 109) / 100);
    } else {
      let headerH = 0;
      document.querySelectorAll('.topbar, .announcement-bar').forEach((el) => {
        const st = getComputedStyle(el);
        if (st.display !== 'none' && st.visibility !== 'hidden') {
          headerH += el.getBoundingClientRect().height;
        }
      });
      frameH = Math.max(460, Math.round(curH - headerH));
    }
    sec.style.setProperty('--rw-frame-h', `${frameH}px`);

    const rect = stage.getBoundingClientRect();
    p.W = rect.width || curW;
    p.H = rect.height || frameH;

    const isRing = !p.isMobile;
    const fs = isRing ? 1.08 : 1;
    sec.style.setProperty('--rw-fs', String(fs));

    const modelH = isRing
      ? Math.max(200, Math.round((p.H - 34 - 18) / 1.08))
      : Math.max(200, Math.round(p.H - 24 - 18));
    stage.style.setProperty('--rw-model-h', `${modelH}px`);

    const hx = isRing ? 0.5 * p.W : 0.3 * p.W;
    const hy = isRing ? 34 : 22;
    stage.style.setProperty('--rw-hx', `${hx}px`);
    stage.style.setProperty('--rw-hy', `${hy}px`);
    sec.style.setProperty('--rw-ax', `${((hx / p.W) * 100).toFixed(2)}%`);

    p.unit = isRing ? Math.max(120, 0.3 * p.W) : Math.max(90, p.W * 0.32 * 1.6);

    for (const b of p.bodies) {
      b.w = b.el?.offsetWidth || Math.round(modelH * 0.5625);
    }

    if (lbStageRef.current && lbModelRef.current) {
      const r = lbStageRef.current.getBoundingClientRect();
      const h = Math.max(160, Math.min(r.height, r.width / 0.5625));
      lbModelRef.current.style.setProperty('--rw-model-h', `${h}px`);
    }

    renderAllBodies();
  }, [renderAllBodies]);

  // Initialize bodies & observers once looks load
  useEffect(() => {
    if (nLooks === 0) return;
    const p = physRef.current;
    const startOffset = p.isReduce ? 0 : 1.15;
    p.target = 0;
    p.cur = -startOffset;
    p.vel = 0;
    p.still = p.isReduce;
    setIsStill(p.isReduce);

    p.bodies = Array.from({ length: nBodies }, (_, a) => {
      const g0 = wrapN(a - p.target, nBodies);
      return {
        el: sectionRef.current?.querySelector(`[data-rw-body="${a}"]`) as HTMLDivElement | null,
        lookIndex: a % nLooks,
        a,
        w: 300,
        x: g0 + startOffset,
        g: g0 + startOffset,
        vel: 0,
        from: 0,
        prevGoal: g0,
        trip: false,
        lastBlur: '',
      };
    });

    measure();
    if (p.isReduce) {
      setIsRevealed(true);
      renderAllBodies();
    } else {
      requestAnimationFrame(() => requestAnimationFrame(() => setIsRevealed(true)));
      kickLoop();
    }

    if (!p.isReduce) {
      p.playing = true;
      setIsPlaying(true);
    }

    const stage = stageRef.current;
    const sec = sectionRef.current;
    let roRaf = 0;
    const ro = stage
      ? new ResizeObserver(() => {
          if (roRaf) cancelAnimationFrame(roRaf);
          roRaf = requestAnimationFrame(() => {
            roRaf = 0;
            measure();
          });
        })
      : null;
    if (ro && stage) ro.observe(stage);

    const io = sec
      ? new IntersectionObserver(
          (entries) => {
            p.visible = entries.some((e) => e.isIntersecting);
            if (p.visible) kickLoop();
          },
          { threshold: 0 }
        )
      : null;
    if (io && sec) io.observe(sec);

    let resizeTimer: number | null = null;
    const onWinResize = () => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => measure(), 120);
    };
    const onVisChange = () => {
      if (!document.hidden && p.visible) {
        p.lastFrame = 0;
        kickLoop();
      }
    };
    window.addEventListener('resize', onWinResize);
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      if (p.rafId) cancelAnimationFrame(p.rafId);
      p.rafId = 0;
      if (roRaf) cancelAnimationFrame(roRaf);
      if (resizeTimer) window.clearTimeout(resizeTimer);
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener('resize', onWinResize);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [nLooks, nBodies, measure, kickLoop, renderAllBodies]);

  const moveTo = useCallback(
    (T: number) => {
      if (nLooks === 0) return;
      const p = physRef.current;
      p.target = T;
      const nextIdx = wrapN(Math.round(T), nLooks);
      const changed = nextIdx !== p.index;
      p.index = nextIdx;

      if (p.isReduce) {
        p.cur = T;
        p.vel = 0;
        for (const b of p.bodies) {
          const g = wrapN(b.a - T, nBodies);
          b.prevGoal = g;
          b.g = g;
          b.x = g;
          b.vel = 0;
          b.trip = false;
        }
        p.still = true;
        setIsStill(true);
        renderAllBodies();
      } else {
        p.still = false;
        setIsStill(false);
        kickLoop();
      }

      if (changed) {
        setZoomed(false);
        p.zoomed = false;
        setHotPin(null);
        setActiveIndex(nextIdx);
        if (!p.isReduce) {
          setIsSweep(false);
          requestAnimationFrame(() => setIsSweep(true));
        }
      }
    },
    [nLooks, nBodies, kickLoop, renderAllBodies]
  );

  const selectPiece = useCallback(
    (index: number) => {
      if (runwayPieces.length === 0) return;
      const nextIndex = wrapN(index, runwayPieces.length);
      setActivePieceIndex(nextIndex);
      const piece = runwayPieces[nextIndex];
      const lookIndex = runwayLooks.findIndex((look) =>
        look.pieces.some((candidate) => candidate.productId === piece.productId)
      );
      if (lookIndex >= 0) {
        setActiveIndex(lookIndex);
      }
      if (lookIndex >= 0 && lookIndex !== physRef.current.index) {
        let distance = wrapN(lookIndex - physRef.current.index, nLooks);
        if (distance > nLooks / 2) distance -= nLooks;
        moveTo(Math.round(physRef.current.target) + distance);
      }
    },
    [nLooks, moveTo, runwayLooks, runwayPieces]
  );

  const nextLook = useCallback(() => {
    if (viewMode === 'products') {
      selectPiece(activePieceIndex + 1);
      return;
    }
    moveTo(Math.round(physRef.current.target) + 1);
  }, [activePieceIndex, moveTo, selectPiece, viewMode]);

  const prevLook = useCallback(() => {
    if (viewMode === 'products') {
      selectPiece(activePieceIndex - 1);
      return;
    }
    moveTo(Math.round(physRef.current.target) - 1);
  }, [activePieceIndex, moveTo, selectPiece, viewMode]);

  const goLook = useCallback(
    (i: number) => {
      if (viewMode === 'products') {
        selectPiece(i);
        return;
      }
      if (nLooks === 0) return;
      let d = wrapN(i - physRef.current.index, nLooks);
      if (d > nLooks / 2) d -= nLooks;
      moveTo(Math.round(physRef.current.target) + d);
    },
    [nLooks, moveTo, selectPiece, viewMode]
  );

  const engage = useCallback(() => {
    physRef.current.engaged = true;
    if (physRef.current.playing) {
      physRef.current.playing = false;
      setIsPlaying(false);
    }
  }, []);

  // Autoplay bar + 5s timer
  useEffect(() => {
    if (autoTimerRef.current) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    tickRefs.current.forEach((t) => t?.classList.remove('is-run'));

    if (!isPlaying || (viewMode === 'products' ? runwayPieces.length === 0 : nLooks === 0)) return;

    const activeTick = tickRefs.current[viewMode === 'products' ? activePieceIndex : activeIndex];
    if (activeTick) {
      void activeTick.offsetWidth;
      activeTick.classList.add('is-run');
    }

    const scheduleNext = () => {
      autoTimerRef.current = window.setTimeout(() => {
        const p = physRef.current;
        if (
          p.playing &&
          p.visible &&
          !p.dragging &&
          !document.hidden &&
          !p.panelHover &&
          !p.zoomed &&
          !p.engaged
        ) {
          nextLook();
        } else if (p.playing) {
          tickRefs.current.forEach((t) => t?.classList.remove('is-run'));
          const tEl = tickRefs.current[viewMode === 'products' ? activePieceIndex : p.index];
          if (tEl) {
            void tEl.offsetWidth;
            tEl.classList.add('is-run');
          }
          scheduleNext();
        }
      }, 5000);
    };

    scheduleNext();
    return () => {
      if (autoTimerRef.current) {
        window.clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
    };
  }, [isPlaying, activeIndex, activePieceIndex, nLooks, nextLook, runwayPieces.length, viewMode]);

  // Custom Cursor
  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = physRef.current;

    if (hasCursor && e.pointerType === 'mouse' && cursorRef.current && stageRef.current) {
      const r = stageRef.current.getBoundingClientRect();
      const cs = cursorStateRef.current;
      cs.tx = e.clientX - r.left;
      cs.ty = e.clientY - r.top;
      if (!cs.on) {
        cs.on = true;
        cs.x = cs.tx;
        cs.y = cs.ty;
        cursorRef.current.style.transform = `translate3d(${cs.x}px, ${cs.y}px, 0)`;
        cursorRef.current.classList.add('is-on');
      }
      const tgt = e.target as HTMLElement | null;
      const isZoom = !p.dragging && !!tgt?.closest('.rw__hero.is-on .rw__zoom');
      const isLink = !p.dragging && !!(tgt?.closest('.rw__pin') || tgt?.closest('.rw__hit'));
      cursorRef.current.classList.toggle('is-view', isZoom);
      cursorRef.current.classList.toggle('is-link', isLink && !isZoom);

      if (!cs.rafId) {
        const lerpTick = () => {
          cs.rafId = 0;
          if (!cursorRef.current || !cs.on) return;
          const factor = p.isReduce ? 1 : 0.18;
          cs.x += (cs.tx - cs.x) * factor;
          cs.y += (cs.ty - cs.y) * factor;
          cursorRef.current.style.transform = `translate3d(${cs.x.toFixed(1)}px, ${cs.y.toFixed(1)}px, 0)`;
          if (Math.hypot(cs.tx - cs.x, cs.ty - cs.y) >= 0.2) {
            cs.rafId = requestAnimationFrame(lerpTick);
          }
        };
        cs.rafId = requestAnimationFrame(lerpTick);
      }
    }

    // Drag check
    const st = dragRef.current;
    if (!st || e.pointerId !== st.id) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      finishDrag();
      return;
    }
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.active) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
        dragRef.current = null;
        return;
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        st.active = true;
        p.dragging = true;
        setIsDragging(true);
        cursorRef.current?.classList.remove('is-view', 'is-link');
        try {
          stageRef.current?.setPointerCapture(e.pointerId);
        } catch {}
      } else {
        return;
      }
    }
    st.dx = dx;
    st.samples.push({ x: e.clientX, time: performance.now() });
    if (st.samples.length > 6) st.samples.shift();
    p.target = st.t - dx / p.unit;
    if (p.still) {
      p.still = false;
      setIsStill(false);
    }
    kickLoop();
  };

  const finishDrag = () => {
    const st = dragRef.current;
    dragRef.current = null;
    if (!st || !st.active) return;
    const p = physRef.current;
    p.dragging = false;
    setIsDragging(false);
    p.suppressClickUntil = performance.now() + 60;

    const first = st.samples[0];
    const last = st.samples[st.samples.length - 1];
    const dt = Math.max(1, last.time - first.time);
    const vx = (last.x - first.x) / dt;
    const sign = -1;
    const from = Math.round(st.t);

    if (p.isMobile) {
      if (Math.abs(st.dx) > 30 || Math.abs(vx) > 0.3) {
        moveTo(from + sign * (st.dx > 0 ? 1 : -1));
      } else {
        moveTo(from);
      }
    } else {
      let i = Math.round(p.target + (sign * vx * 160) / p.unit);
      if (i === from && Math.abs(vx) > 0.3) {
        i = from + sign * (vx > 0 ? 1 : -1);
      }
      i = clamp(i, from - 2, from + 2);
      moveTo(i);
    }
  };

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      t: physRef.current.target,
      active: false,
      samples: [{ x: e.clientX, time: performance.now() }],
    };
  };

  const handleStagePointerLeave = () => {
    const cs = cursorStateRef.current;
    cs.on = false;
    if (cs.rafId) {
      cancelAnimationFrame(cs.rafId);
      cs.rafId = 0;
    }
    cursorRef.current?.classList.remove('is-on', 'is-link', 'is-view');
  };

  const handleStageWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const p = physRef.current;
    const now = performance.now();
    if (now < p.wheelLockUntil) return;
    p.wheelAcc += e.deltaX;
    if (Math.abs(p.wheelAcc) > 45) {
      if (p.wheelAcc > 0) nextLook();
      else prevLook();
      p.wheelAcc = 0;
      p.wheelLockUntil = now + 520;
    }
  };

  const handleSectionKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') {
      const openMobilePieceId = isMobile ? Object.keys(pickingIds).find((k) => pickingIds[k]) : undefined;
      if (openMobilePieceId) {
        e.preventDefault();
        setPickingIds((cur) => ({ ...cur, [openMobilePieceId]: false }));
        addBtnRefs.current[openMobilePieceId]?.focus({ preventScroll: true });
      } else if (zoomed) {
        e.preventDefault();
        closeZoom();
      }
    }
  };

  // Hot linking & scroll reveal
  const handleHotPin = (n: number, scroll: boolean) => {
    setHotPin(n);
    if (!scroll || !activeLook) return;
    const piece = activeLook.pieces[n - 1];
    if (!piece) return;
    const card = cardRefs.current[piece.id];
    const list = panelListRefs.current[activeLook.id];
    const behavior: ScrollBehavior = isReduce ? 'auto' : 'smooth';
    if (card && list) {
      if (list.scrollWidth > list.clientWidth + 2) {
        const targetLeft = list.scrollLeft + (card.getBoundingClientRect().left - list.getBoundingClientRect().left) - 20;
        list.scrollTo({ left: Math.max(0, targetLeft), behavior });
      } else if (list.scrollHeight > list.clientHeight + 2) {
        const targetTop = card.offsetTop - list.offsetTop - 12;
        list.scrollTo({ top: Math.max(0, targetTop), behavior });
      } else {
        const cr = card.getBoundingClientRect();
        if (cr.top < 0 || cr.bottom > window.innerHeight - 140) {
          window.scrollBy({ top: cr.top - 0.3 * window.innerHeight, behavior });
        }
      }
    }
  };

  // Lightbox FLIP open & close
  const openZoom = () => {
    if (zoomed || !activeLook) return;
    engage();
    setHotPin(null);

    const heroEl = heroRefs.current[activeIndex];
    const heroFig = heroEl?.querySelector('.rw__figure');
    const a = heroFig?.getBoundingClientRect();

    setZoomed(true);
    physRef.current.zoomed = true;

    requestAnimationFrame(() => {
      const stageR = lbStageRef.current?.getBoundingClientRect();
      const wrap = lbModelRef.current;
      if (stageR && wrap) {
        const h = Math.max(160, Math.min(stageR.height, stageR.width / 0.5625));
        wrap.style.setProperty('--rw-model-h', `${h}px`);

        const lbFig = wrap.querySelector('.rw__figure');
        if (!isReduce && a && a.height > 0 && lbFig) {
          const b = lbFig.getBoundingClientRect();
          wrap.style.transition = 'none';
          wrap.style.transformOrigin = '0 100%';
          wrap.style.transform = `translate3d(${a.left - b.left}px, ${a.bottom - b.bottom}px, 0) scale(${a.height / b.height})`;
          void wrap.offsetWidth;
          wrap.style.transition = '';
          wrap.style.transform = '';
        }
      }
      lbCloseRef.current?.focus({ preventScroll: true });
    });
  };

  const closeZoom = () => {
    if (!zoomed) return;
    setHotPin(null);
    const wrap = lbModelRef.current;
    const heroFig = heroRefs.current[activeIndex]?.querySelector('.rw__figure');
    const lbFig = wrap?.querySelector('.rw__figure');
    if (wrap && heroFig && lbFig && !isReduce) {
      const a = heroFig.getBoundingClientRect();
      const b = lbFig.getBoundingClientRect();
      if (a.height > 0 && b.height > 0) {
        wrap.style.transformOrigin = '0 100%';
        wrap.style.transform = `translate3d(${a.left - b.left}px, ${a.bottom - b.bottom}px, 0) scale(${a.height / b.height})`;
      }
    }
    const hadFocus = document.activeElement && sectionRef.current?.querySelector('[data-rw-lb]')?.contains(document.activeElement);
    setZoomed(false);
    physRef.current.zoomed = false;
    if (hadFocus) stageRef.current?.focus({ preventScroll: true });
  };

  // Picker & Bag handlers
  const togglePicker = (piece: LookPiece) => {
    if (addedPieces[piece.id] || loadingPieces[piece.id]) return;
    engage();
    const currentlyOpen = !!pickingIds[piece.id];
    if (isMobile) {
      if (currentlyOpen) {
        setPickingIds((cur) => ({ ...cur, [piece.id]: false }));
        addBtnRefs.current[piece.id]?.focus({ preventScroll: true });
      } else {
        lastMobileTriggerRef.current = piece.id;
        setPickingIds({ [piece.id]: true });
      }
      return;
    }
    setPickingIds((cur) => ({ ...cur, [piece.id]: !currentlyOpen }));
  };

  const confirmPiece = async (look: LookbookLook, piece: LookPiece) => {
    if (addedPieces[piece.id] || loadingPieces[piece.id]) return;
    engage();
    setTouchedPieces((cur) => ({ ...cur, [piece.id]: true }));
    setPanelMessages((cur) => ({ ...cur, [look.id]: '' }));

    const variantId = selectedVariants[piece.id];
    if (!variantId) {
      setPanelMessages((cur) => ({ ...cur, [look.id]: 'Vui lòng chọn kích cỡ còn hàng.' }));
      return;
    }

    setLoadingPieces((cur) => ({ ...cur, [piece.id]: true }));
    try {
      const nextBag = await api.addStylingPiece(look.id, piece.id, variantId);
      setBag(nextBag);
      setAddedPieces((cur) => ({ ...cur, [piece.id]: true }));
      setPickingIds((cur) => ({ ...cur, [piece.id]: false }));
      notify(`Đã lưu "${piece.name}" vào túi phối.`);
      if (isMobile && !isReduce && navigator.vibrate) {
        try { navigator.vibrate(12); } catch {}
      }
    } catch (err) {
      setPanelMessages((cur) => ({
        ...cur,
        [look.id]: err instanceof Error ? err.message : 'Không thể thêm vào túi. Vui lòng thử lại.',
      }));
    } finally {
      setLoadingPieces((cur) => ({ ...cur, [piece.id]: false }));
    }
  };

  const handleAddFullLook = async (look: LookbookLook) => {
    const allAdded = look.pieces.length >= 2 && look.pieces.every((p) => addedPieces[p.id]);
    if (allAdded || loadingCta) return;

    engage();
    setPanelMessages((cur) => ({ ...cur, [look.id]: '' }));

    const remaining = look.pieces.filter((p) => !addedPieces[p.id]);
    const ready: LookPiece[] = [];
    const pending: LookPiece[] = [];

    for (const p of remaining) {
      if (touchedPieces[p.id] && selectedVariants[p.id]) {
        ready.push(p);
      } else {
        pending.push(p);
      }
    }

    if (ready.length > 0) {
      setLoadingCta(true);
      const loadingMap: Record<string, boolean> = {};
      ready.forEach((p) => (loadingMap[p.id] = true));
      setLoadingPieces((cur) => ({ ...cur, ...loadingMap }));
      try {
        let latestBag = bag;
        for (const p of ready) {
          latestBag = await api.addStylingPiece(look.id, p.id, selectedVariants[p.id]);
        }
        if (latestBag) setBag(latestBag);
        const addedMap: Record<string, boolean> = {};
        const pickMap: Record<string, boolean> = {};
        ready.forEach((p) => {
          addedMap[p.id] = true;
          pickMap[p.id] = false;
        });
        setAddedPieces((cur) => ({ ...cur, ...addedMap }));
        setPickingIds((cur) => ({ ...cur, ...pickMap }));
        notify(
          ready.length === look.pieces.length
            ? `Đã lưu trọn bộ "${look.name}" vào túi phối.`
            : 'Đã lưu các món đã chọn vào túi phối.'
        );
      } catch (err) {
        setPanelMessages((cur) => ({
          ...cur,
          [look.id]: err instanceof Error ? err.message : 'Không thể thêm vào túi. Vui lòng thử lại.',
        }));
        setLoadingCta(false);
        setLoadingPieces((cur) => {
          const next = { ...cur };
          ready.forEach((p) => (next[p.id] = false));
          return next;
        });
        return;
      } finally {
        setLoadingCta(false);
        setLoadingPieces((cur) => {
          const next = { ...cur };
          ready.forEach((p) => (next[p.id] = false));
          return next;
        });
      }
    }

    if (pending.length > 0) {
      if (isMobile) {
        const first = pending[0];
        lastMobileTriggerRef.current = first.id;
        setPickingIds({ [first.id]: true });
      } else {
        const pickMap: Record<string, boolean> = {};
        pending.forEach((p) => (pickMap[p.id] = true));
        setPickingIds((cur) => ({ ...cur, ...pickMap }));
        const list = panelListRefs.current[look.id];
        const firstCard = cardRefs.current[pending[0].id];
        if (list && firstCard) {
          const top = firstCard.offsetTop - list.offsetTop - 12;
          list.scrollTo({ top: Math.max(0, top), behavior: isReduce ? 'auto' : 'smooth' });
        }
      }
      setPanelMessages((cur) => ({
        ...cur,
        [look.id]: `Chọn size cho: ${pending.map((p) => p.name).join(', ')}`,
      }));
    }
  };

  const openBagDialog = () => {
    setIsBagOpen(true);
    requestAnimationFrame(() => bagDialogRef.current?.showModal());
  };

  const closeBagDialog = () => {
    bagDialogRef.current?.close();
    setIsBagOpen(false);
  };

  const exportShortlist = () => {
    if (!bag?.items.length) return;
    const parts = [
      'LÀNH — DANH SÁCH PHỐI ĐỒ',
      'Giá tham khảo tại cửa hàng; chưa tạo đơn thanh toán.',
      '',
      ...bag.items.map(
        (item) => `${item.productName} · ${item.variantLabel} · SL ${item.quantity} · ${money(item.price)}`
      ),
      `Tổng tạm tính: ${money(bag.total)}`,
    ];
    const blob = new Blob([parts.join('\n\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lanh-styling-shortlist.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const activeSheetEntry = useMemo(() => {
    if (!isMobile || !activeLook) return null;
    const piece = activeLook.pieces.find((p) => pickingIds[p.id]);
    return piece ? { look: activeLook, piece } : null;
  }, [isMobile, activeLook, pickingIds]);

  if (loading) return <LoadingState label="Đang tải bộ phối" />;
  if (loadError) return <ErrorState message={loadError} onRetry={() => setLoadAttempt((v) => v + 1)} />;
  if (runwayLooks.length === 0) {
    return <EmptyState title="Chưa có bộ phối" message="Các bộ phối mới đang được chuẩn bị." />;
  }

  const renderPickerContent = (look: LookbookLook, piece: LookPiece) => {
    const selectedId = selectedVariants[piece.id] ?? '';
    const selectedVar = piece.variants.find((v) => v.id === selectedId);
    const isSoldOut = !selectedVar || !selectedVar.inStock;
    return (
      <>
        <div className="rw__picker-head">
          {piece.imageUrl && <img src={piece.imageUrl} width={160} height={200} alt="" />}
          <div className="rw__picker-meta">
            <span className="rw__picker-title">{piece.name}</span>
            <span className="rw__picker-price">{money(piece.price)}</span>
          </div>
          <button
            type="button"
            className="rw__pick-close"
            aria-label="Đóng"
            onClick={() => {
              setPickingIds((cur) => ({ ...cur, [piece.id]: false }));
              addBtnRefs.current[piece.id]?.focus({ preventScroll: true });
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <path d="M5 5l14 14M19 5L5 19" />
            </svg>
          </button>
        </div>
        <fieldset className="rw__opt">
          <legend className="rw__opt-name">Màu / Kích cỡ</legend>
          <div className="rw__pills">
            {piece.variants.map((variant) => (
              <label key={variant.id} className={`rw__pill${variant.inStock ? '' : ' is-unavailable'}`}>
                <input
                  type="radio"
                  name={`opt-${look.id}-${piece.id}`}
                  value={variant.id}
                  checked={selectedId === variant.id}
                  onChange={() => {
                    engage();
                    setSelectedVariants((cur) => ({ ...cur, [piece.id]: variant.id }));
                    setTouchedPieces((cur) => ({ ...cur, [piece.id]: true }));
                  }}
                />
                <span className="rw__pill-label">{variant.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <button
          type="button"
          className="rw__confirm"
          disabled={isSoldOut}
          onClick={() => confirmPiece(look, piece)}
        >
          <span>{isSoldOut ? 'Hết hàng' : 'Thêm vào túi'}</span>
          <span className="rw__sr"> — {piece.name}</span>
        </button>
      </>
    );
  };

  return (
    <section
      ref={sectionRef}
      className={[
        'rw rw--add-icon rw--popup rw--list has-dividers has-border rw--js',
        isRevealed ? 'is-revealed' : '',
        isStill ? 'rw--still' : '',
        isDragging ? 'is-dragging' : '',
        isPlaying ? 'is-playing' : '',
        hasCursor ? 'rw--cursor' : '',
        zoomed ? 'rw--zoom' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        '--rw-progress': (
          viewMode === 'products'
            ? (activePieceIndex + 1) / Math.max(1, runwayPieces.length)
            : (activeIndex + 1) / nLooks
        ).toFixed(3),
      } as CSSProperties}
      onKeyDown={handleSectionKeyDown}
    >
      <div className="rw__sticky">
        <div className="rw__grid">
          <div className="rw__left">
            <div className="rw__head">
              <div className="rw__intro">
                <h1 className="rw__title">Try the Look.</h1>
                <p className="rw__sub">
                  {viewMode === 'products'
                    ? 'Xem từng sản phẩm trên vòng xoay. Áo 199.000đ · Quần 399.000đ.'
                    : `${nLooks} set phối LÀNH. Áo ở trên, quần ở dưới; chọn một set để xem chi tiết.`}
                </p>
                <div className="rw__view-switch" role="group" aria-label="Chế độ xem Combo">
                  <button
                    type="button"
                    className={viewMode === 'products' ? 'is-active' : ''}
                    aria-pressed={viewMode === 'products'}
                    onClick={() => {
                      setViewMode('products');
                      const pieceIndex = runwayPieces.findIndex((piece) =>
                        activeLook?.pieces.some((candidate) => candidate.productId === piece.productId)
                      );
                      if (pieceIndex >= 0) setActivePieceIndex(pieceIndex);
                    }}
                  >
                    Sản phẩm
                  </button>
                  <button
                    type="button"
                    className={viewMode === 'sets' ? 'is-active' : ''}
                    aria-pressed={viewMode === 'sets'}
                    onClick={() => setViewMode('sets')}
                  >
                    Lưới combo
                  </button>
                </div>
              </div>
              <button
                type="button"
                className="rw__bag-trigger"
                onClick={openBagDialog}
                aria-label="Mở túi phối đồ"
              >
                <svg width="20" height="22" viewBox="0 0 24 26" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
                  <path d="M4 8h16l1 16H3L4 8zM8 8V6a4 4 0 0 1 8 0v2" />
                </svg>
                <span className="rw__bag-count">{bag?.itemCount ?? 0}</span>
              </button>
              <span className="rw__sr" aria-live="polite" aria-atomic="true">
                {viewMode === 'products' && activePiece
                  ? `Sản phẩm ${activePieceIndex + 1}: ${activePiece.name}, ${money(activePiece.price)}`
                  : activeLook ? `Bộ ${activeIndex + 1}: ${activeLook.name}` : ''}
              </span>
            </div>

            <div
              ref={stageRef}
              className={`rw__stage${viewMode === 'products' ? ' is-products' : ''}${isSweep ? ' is-sweep' : ''}`}
              tabIndex={0}
              role="region"
              aria-roledescription="carousel"
              aria-label={viewMode === 'products'
                ? 'Sản phẩm Combo — dùng phím mũi tên để chuyển món'
                : 'Lưới combo — dùng phím mũi tên hoặc kéo để chuyển bộ phối'}
              onPointerDown={viewMode === 'sets' ? handleStagePointerDown : undefined}
              onPointerMove={viewMode === 'sets' ? handleStagePointerMove : undefined}
              onPointerUp={viewMode === 'sets' ? finishDrag : undefined}
              onPointerCancel={viewMode === 'sets' ? finishDrag : undefined}
              onPointerLeave={viewMode === 'sets' ? handleStagePointerLeave : undefined}
              onWheel={viewMode === 'sets' ? handleStageWheel : undefined}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  nextLook();
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  prevLook();
                }
              }}
              onClickCapture={(e) => {
                if (performance.now() < physRef.current.suppressClickUntil) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
            >
              {viewMode === 'products' && (
                <ProductOrbit
                  pieces={runwayPieces}
                  activeIndex={activePieceIndex}
                  onSelect={selectPiece}
                />
              )}

              <div className="rw__actors" aria-hidden={viewMode === 'products'}>
                {Array.from({ length: nBodies }, (_, a) => {
                  const lookIdx = a % nLooks;
                  const look = runwayLooks[lookIdx];
                  const rank = !isMobile
                    ? wrapSigned(a - Math.round(physRef.current.target), nBodies)
                    : wrapN(a - Math.round(physRef.current.target), nBodies);
                  const focusable = viewMode === 'sets'
                    && rank !== 0
                    && Math.abs(rank) <= (isMobile ? 3 : 2);
                  return (
                    <div
                      key={a}
                      className="rw__model"
                      data-rw-body={a}
                      data-index={lookIdx}
                      aria-hidden={focusable ? 'false' : 'true'}
                    >
                      <LookFigure
                        look={look}
                        eager={a < nLooks}
                        hitTabIndex={focusable ? 0 : -1}
                        onHitClick={() => {
                          if (rank === 0) openZoom();
                          else if (Math.abs(rank) < nLooks) moveTo(Math.round(physRef.current.target) + rank);
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="rw__heroes" aria-hidden={viewMode === 'products'}>
                {runwayLooks.map((look, idx) => {
                  const isOn = idx === activeIndex;
                  return (
                    <div
                      key={look.id}
                      ref={(el) => {
                        heroRefs.current[idx] = el;
                      }}
                      className={`rw__hero${isOn ? ' is-on' : ''}`}
                      aria-hidden={isOn ? 'false' : 'true'}
                    >
                      <div className="rw__morph">
                        <LookFigure
                          look={look}
                          eager
                          showPins
                          hotPin={hotPin}
                          zoomTabIndex={viewMode === 'sets' && isOn ? 0 : -1}
                          onZoomClick={openZoom}
                          onPinClick={(n) => {
                            engage();
                            handleHotPin(n, true);
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <span className="rw__sweep" aria-hidden="true" />
              {hasCursor && (
                <span ref={cursorRef} className="rw__cursor" aria-hidden="true">
                  <span className="rw__cursor-in">
                    <span className="rw__cursor-label rw__cursor-drag">Drag</span>
                    <span className="rw__cursor-label rw__cursor-view">View</span>
                  </span>
                </span>
              )}
              <span className="rw__walk" aria-hidden="true">
                <span className="rw__walk-line" />
              </span>
            </div>

            <div className="rw__controls">
              <button
                type="button"
                className="rw__icon"
                data-rw-prev
                aria-label={viewMode === 'products' ? 'Sản phẩm trước' : 'Bộ phối trước'}
                onClick={prevLook}
              >
                <svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M25 7H1M7 1L1 7l6 6" />
                </svg>
              </button>

              <div className="rw__ticks">
                {viewMode === 'products'
                  ? runwayPieces.map((piece, idx) => {
                      const isCurrent = idx === activePieceIndex;
                      const isPast = idx < activePieceIndex;
                      return (
                        <button
                          key={piece.id}
                          ref={(el) => {
                            tickRefs.current[idx] = el;
                          }}
                          type="button"
                          className={`rw__tick${isPast ? ' is-past' : ''}`}
                          aria-current={isCurrent ? 'true' : 'false'}
                          aria-label={`Sản phẩm ${idx + 1}: ${piece.name}`}
                          onClick={() => goLook(idx)}
                        >
                          <span className="rw__tick-bar" />
                          <span className="rw__tick-label">
                            {String(idx + 1).padStart(2, '0')}
                            <span className="rw__tick-name">&nbsp;&nbsp;{piece.name}</span>
                          </span>
                        </button>
                      );
                    })
                  : runwayLooks.map((look, idx) => {
                      const isCurrent = idx === activeIndex;
                      const isPast = idx < activeIndex;
                      return (
                        <button
                          key={look.id}
                          ref={(el) => {
                            tickRefs.current[idx] = el;
                          }}
                          type="button"
                          className={`rw__tick${isPast ? ' is-past' : ''}`}
                          aria-current={isCurrent ? 'true' : 'false'}
                          aria-label={`Bộ ${idx + 1}: ${look.name}`}
                          onClick={() => goLook(idx)}
                        >
                          <span className="rw__tick-bar" />
                          <span className="rw__tick-label">
                            {String(idx + 1).padStart(2, '0')}
                            <span className="rw__tick-name">&nbsp;&nbsp;{look.name}</span>
                          </span>
                        </button>
                      );
                    })}
              </div>

              <button
                type="button"
                className="rw__icon rw__auto"
                aria-pressed={isPlaying ? 'true' : 'false'}
                aria-label={isPlaying ? 'Tạm dừng tự chuyển' : 'Tự động chuyển'}
                onClick={() => {
                  if (!isPlaying) physRef.current.engaged = false;
                  const next = !isPlaying;
                  physRef.current.playing = next;
                  setIsPlaying(next);
                }}
              >
                <svg className="rw__auto-play" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7 4.5v15l12.5-7.5z" />
                </svg>
                <svg className="rw__auto-pause" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z" />
                </svg>
              </button>

              <button
                type="button"
                className="rw__icon"
                data-rw-next
                aria-label={viewMode === 'products' ? 'Sản phẩm tiếp theo' : 'Bộ phối tiếp theo'}
                onClick={nextLook}
              >
                <svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M1 7h24M19 1l6 6-6 6" />
                </svg>
              </button>
            </div>

            {/* View Look Popup */}
            <div
              className="rw__lb"
              data-rw-lb
              role="region"
              aria-label="Xem chi tiết bộ phối"
              aria-hidden={zoomed ? 'false' : 'true'}
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (zoomed && !target.closest('.rw__lb-model') && !target.closest('.rw__lb-top')) {
                  closeZoom();
                }
              }}
            >
              <div ref={lbStageRef} className="rw__lb-stage">
                {zoomed && activeLook && (
                  <div ref={lbModelRef} className="rw__lb-model">
                    <LookFigure
                      look={activeLook}
                      eager
                      showPins
                      hotPin={hotPin}
                      pinTabIndex={0}
                      onPinClick={(n) => {
                        engage();
                        handleHotPin(n, true);
                      }}
                    />
                  </div>
                )}
              </div>
              <div className="rw__lb-top">
                <p className="rw__lb-cap">
                  <span className="rw__lb-kicker">Bộ {String(activeIndex + 1).padStart(2, '0')}</span>
                  <span className="rw__lb-name">{activeLook?.name}</span>
                </p>
                <button
                  ref={lbCloseRef}
                  type="button"
                  className="rw__lb-close"
                  aria-label="Đóng"
                  onClick={closeZoom}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                    <path d="M5 5l14 14M19 5L5 19" />
                  </svg>
                </button>
              </div>
              <p className="rw__lb-hint">Chạm vào ghim để xem món đồ</p>
            </div>
          </div>

          {/* Right Panel */}
          <div
            ref={panelRef}
            className="rw__panel has-rule"
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') physRef.current.panelHover = true;
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') physRef.current.panelHover = false;
            }}
          >
            <div className="rw__panel-inner">
              <div className="rw__panel-head">
                <h2 className="rw__panel-title">Trong bộ phối này</h2>
                <span key={activeLook?.id} className="rw__label is-swap">
                  {activeLook?.pieces.length ?? 0} sản phẩm
                </span>
              </div>

              {runwayLooks.map((look, lookIdx) => {
                const isActive = lookIdx === activeIndex;
                const sumPrice = look.pieces.reduce((s, p) => s + p.price, 0);
                const bundlePrice = Math.round(sumPrice * 0.9);
                const isComplete = look.pieces.length >= 2 && look.pieces.every((p) => addedPieces[p.id]);
                const msg = panelMessages[look.id] || '';

                return (
                  <div
                    key={look.id}
                    className={`rw__look-panel${isActive ? ' is-in' : ''}${isComplete ? ' is-complete' : ''}`}
                    hidden={!isActive}
                  >
                    <div className="rw__mhead">
                      <span className="rw__mhead-title">{look.name}</span>
                      <span className="rw__label">{look.pieces.length} sản phẩm</span>
                    </div>

                    <ul
                      ref={(el) => {
                        panelListRefs.current[look.id] = el;
                      }}
                      className="rw__items"
                      role="list"
                    >
                      {look.pieces.map((piece, idx) => {
                        const n = idx + 1;
                        const isHot = isActive && hotPin === n;
                        const isPicking = !!pickingIds[piece.id];
                        const isLoadingPiece = !!loadingPieces[piece.id];
                        const isAdded = !!addedPieces[piece.id];
                        const showTag = (lookIdx === 1 || lookIdx === 2) && idx === 0;

                        return (
                          <li
                            key={piece.id}
                            ref={(el) => {
                              cardRefs.current[piece.id] = el;
                            }}
                            className={[
                              'rw__item',
                              isHot ? 'is-hot' : '',
                              isPicking ? 'is-picking' : '',
                              isLoadingPiece ? 'is-loading' : '',
                              isAdded ? 'is-added' : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                            style={{ '--i': n } as CSSProperties}
                            onPointerEnter={(e) => {
                              if (e.pointerType === 'mouse' && isActive) setHotPin(n);
                            }}
                            onPointerLeave={(e) => {
                              if (e.pointerType === 'mouse' && isActive) setHotPin(null);
                            }}
                          >
                            {showTag && (
                              <span className="rw__tag">
                                <span className="rw__tag-text">Mới</span>
                              </span>
                            )}
                            <div className="rw__media" aria-hidden="true">
                              {piece.imageUrl && <img src={piece.imageUrl} loading="lazy" decoding="async" alt="" />}
                              <span className="rw__num">{n}</span>
                            </div>
                            <div className="rw__info">
                              <span className="rw__type">LÀNH · {piece.category}</span>
                              <button
                                type="button"
                                className="rw__name"
                                onClick={() => {
                                  engage();
                                  onSelectProduct?.(piece.productId);
                                }}
                              >
                                {piece.name}
                              </button>
                              <span className="rw__price">
                                <span>{money(piece.price)}</span>
                              </span>
                            </div>
                            <button
                              ref={(el) => {
                                addBtnRefs.current[piece.id] = el;
                              }}
                              type="button"
                              className="rw__add"
                              aria-expanded={isAdded ? undefined : isPicking}
                              aria-label={isAdded ? `Đã thêm: ${piece.name}` : `Thêm vào túi: ${piece.name}`}
                              onClick={() => togglePicker(piece)}
                            >
                              <svg className="rw__add-plus" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
                                <path d="M12 4v16M4 12h16" />
                              </svg>
                              <svg className="rw__add-check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M4.5 12.5l5 5L19.5 7" />
                              </svg>
                              <svg className="rw__add-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                                <path d="M12 3a9 9 0 1 1-9 9" />
                              </svg>
                            </button>

                            {!isMobile && (
                              <div className="rw__picker" hidden={!isPicking || isAdded}>
                                {renderPickerContent(look, piece)}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>

                    <div className="rw__bundle has-rule">
                      <p className="rw__msg" role="status" aria-live="polite">
                        {msg}
                      </p>
                      <div className="rw__bundle-row">
                        <div className="rw__bundle-copy">
                          <span className="rw__bundle-title">Đa dạng phong cách</span>
                          <span className="rw__bundle-note">Mua trọn {look.pieces.length} món giảm 10%</span>
                        </div>
                        <div className="rw__bundle-price">
                          <s>{money(sumPrice)}</s>
                          <strong>{money(bundlePrice)}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`rw__cta${loadingCta ? ' is-loading' : ''}`}
                        onClick={() => handleAddFullLook(look)}
                      >
                        <span className="rw__cta-add">Thêm trọn bộ vào túi</span>
                        <span className="rw__cta-m">Thêm trọn bộ — {money(bundlePrice)}</span>
                        <span className="rw__cta-done">Trọn bộ đã nằm trong túi</span>
                        <svg className="rw__cta-arrow" width="22" height="12" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M1 7h24M19 1l6 6-6 6" />
                        </svg>
                        <svg className="rw__cta-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                          <path d="M12 3a9 9 0 1 1-9 9" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Size Sheet Portal */}
      {activeSheetEntry &&
        createPortal(
          <div className="rw-sheet-host is-open">
            <button
              type="button"
              className="rw__pick-scrim"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => {
                setPickingIds({});
                if (lastMobileTriggerRef.current) {
                  addBtnRefs.current[lastMobileTriggerRef.current]?.focus({ preventScroll: true });
                }
              }}
            />
            <div className="rw__picker">{renderPickerContent(activeSheetEntry.look, activeSheetEntry.piece)}</div>
          </div>,
          document.body
        )}

      {/* Styling Bag Dialog */}
      <dialog
        ref={bagDialogRef}
        className="rw-bag-dialog"
        aria-labelledby="rw-bag-title"
        onClose={() => setIsBagOpen(false)}
        onClick={(e) => {
          const dlg = bagDialogRef.current;
          if (!dlg) return;
          const r = dlg.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
            closeBagDialog();
          }
        }}
      >
        <div className="rw-bag-heading">
          <h2 id="rw-bag-title">Túi phối đồ của bạn</h2>
          <button type="button" className="rw-bag-close" aria-label="Đóng túi phối đồ" onClick={closeBagDialog}>
            ×
          </button>
        </div>
        <p className="rw-bag-note">
          Danh sách các món bạn đã chọn phối thử từ LÀNH. Chọn sản phẩm để xem chi tiết hoặc lưu danh sách về máy.
        </p>

        {isBagOpen && !bag?.items.length ? (
          <p className="rw-bag-note">Túi phối đang trống. Chọn kích cỡ bên cạnh từng món để thêm vào danh sách.</p>
        ) : (
          <div>
            {bag?.items.map((item) => (
              <div key={item.id} className="rw-bag-row">
                {item.imageUrl ? <img src={item.imageUrl} alt={item.productName} /> : <div />}
                <div>
                  <h3>{item.productName}</h3>
                  <p>
                    {item.variantLabel} · SL {item.quantity} · {money(item.price)}
                  </p>
                  {onNavigateToCatalog && (
                    <button
                      type="button"
                      className="rw-bag-link"
                      onClick={() => {
                        closeBagDialog();
                        onNavigateToCatalog();
                      }}
                    >
                      Xem trong bộ sưu tập ↗
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="rw-bag-remove"
                  aria-label={`Xóa ${item.productName}`}
                  onClick={() => {
                    api
                      .removeStylingPiece(item.id)
                      .then((next) => {
                        setBag(next);
                        notify('Đã xóa món khỏi túi phối.');
                      })
                      .catch(() => {});
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <p className="rw-bag-total">
          {bag?.items.length ? `Tạm tính tham khảo ${money(bag.total)}` : ''}
        </p>
        <div className="rw-bag-actions">
          <button
            type="button"
            className="rw-bag-export"
            disabled={!bag?.items.length}
            onClick={exportShortlist}
          >
            Tải danh sách phối đồ
          </button>
        </div>
      </dialog>
    </section>
  );
}
