import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import './Chart.scss';

/* ---------- helpers ---------- */

// Smooth curve through points (Catmull-Rom -> cubic bezier)
const buildSmoothPath = (points) => {
    if (points.length < 2) return '';
    const t = 0.18;
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i - 1] || points[i];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[i + 2] || p2;
        d += ` C ${p1.x + (p2.x - p0.x) * t} ${p1.y + (p2.y - p0.y) * t}, ${p2.x - (p3.x - p1.x) * t} ${p2.y - (p3.y - p1.y) * t}, ${p2.x} ${p2.y}`;
    }
    return d;
};

// Picks a "nice" step (1, 2, 2.5, 5 x 10^n) so grid rows land on round values
const niceStep = (rawStep) => {
    const exp = Math.floor(Math.log10(rawStep));
    const base = 10 ** exp;
    const f = rawStep / base;
    const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return nice * base;
};

// Grid rows + the top of the scale, derived from the data
const buildScale = (data, targetRows = 4) => {
    const maxVal = Math.max(...data, 0);
    if (maxVal <= 0) return { niceMax: 1, ticks: [1] };
    const step = niceStep(maxVal / targetRows);
    const count = Math.ceil(maxVal / step - 1e-9);
    const ticks = Array.from({ length: count }, (_, i) => +(step * (i + 1)).toFixed(10));
    return { niceMax: ticks[ticks.length - 1], ticks };
};

const BAR_PUSH = 4; // px that neighbouring bars move away from the hovered bar
const MAX_BAR_LEVEL = 4; // distance at which bars fall back to the base shade
const MIN_LABEL_SPACING = 32; // px needed between x-axis labels

const NO_POINTS = [];

/* ---------- component ---------- */

// Animates between point sets (x and y in %). Length changes are handled by
// reusing the nearest previous point as the starting position.
const useTweenedPoints = (target, duration = 300) => {
    const [current, setCurrent] = useState(target);
    const [animating, setAnimating] = useState(false);
    const currentRef = useRef(target);

    useEffect(() => {
        const prev = currentRef.current;
        const from = target.map((p, i) => prev[Math.min(i, prev.length - 1)] ?? p);
        const unchanged = from.length === prev.length && from.every((p, i) => p.x === target[i].x && p.y === target[i].y);
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

        if (unchanged || reduced || target.length === 0) {
            currentRef.current = target;
            setCurrent(target);
            setAnimating(false);
            return undefined;
        }

        let raf;
        const start = performance.now();
        setAnimating(true);

        const tick = (now) => {
            const t = Math.min((now - start) / duration, 1);
            const e = 1 - (1 - t) ** 3; // ease-out cubic
            const next = target.map((p, i) => ({
                x: from[i].x + (p.x - from[i].x) * e,
                y: from[i].y + (p.y - from[i].y) * e,
            }));
            currentRef.current = next;
            setCurrent(next);
            if (t < 1) raf = requestAnimationFrame(tick);
            else setAnimating(false);
        };

        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [target, duration]);

    return [current, animating];
};

const Chart = ({
    chartType = 'bar', // 'bar' | 'area' | 'line'
    data = [],
    labels,
    formatValue = (v) => String(v),
    className = '',
}) => {
    const gradientId = useId();
    const canvasRef = useRef(null);
    const [hovered, setHovered] = useState(null);
    const [width, setWidth] = useState(0);

    const isBar = chartType === 'bar';

    useEffect(() => {
        const el = canvasRef.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const { niceMax, ticks } = useMemo(() => buildScale(data), [data]);
    const isHovering = hovered !== null && data[hovered] !== undefined;

    // keep the marker mounted so it can fade out at its last position
    const lastIndexRef = useRef(0);
    if (isHovering) lastIndexRef.current = hovered;
    const markerIndex = lastIndexRef.current;

    // `active` turns on a frame after the marker is repositioned, so it fades in
    // at the pointer instead of gliding from where it last was
    const [active, setActive] = useState(false);
    useEffect(() => {
        if (!isHovering) {
            setActive(false);
            return undefined;
        }
        let id2;
        const id1 = requestAnimationFrame(() => {
            id2 = requestAnimationFrame(() => setActive(true));
        });
        return () => {
            cancelAnimationFrame(id1);
            cancelAnimationFrame(id2);
        };
    }, [isHovering]);

    const handlePointer = useCallback(
        (e) => {
            const el = canvasRef.current;
            if (!el || data.length === 0) return;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0) return;
            const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
            const index = isBar
                ? Math.min(Math.floor(ratio * data.length), data.length - 1)
                : Math.round(ratio * (data.length - 1));
            setHovered(index);
        },
        [isBar, data.length]
    );

    const clearHover = useCallback(() => setHovered(null), []);

    const xAt = useCallback(
        (i) =>
            isBar
                ? ((i + 0.5) / data.length) * 100
                : data.length > 1
                    ? (i / (data.length - 1)) * 100
                    : 50,
        [isBar, data.length]
    );

    const points = useMemo(
        () => data.map((v, i) => ({ x: xAt(i), y: 100 - (v / niceMax) * 100 })),
        [data, niceMax, xAt]
    );

    // curve charts draw from the tweened points; bars animate via CSS instead
    const [tweened, animating] = useTweenedPoints(isBar ? NO_POINTS : points);
    const shown = isBar ? points : tweened;

    /* ----- x axis labels, thinned so they never overlap ----- */

    const axisLabels = useMemo(() => {
        const all = data.map((_, i) => (labels && labels[i] !== undefined ? labels[i] : i));
        const slot = width > 0 && data.length > 0 ? width / data.length : MIN_LABEL_SPACING;
        const every = Math.max(1, Math.ceil(MIN_LABEL_SPACING / slot));
        return all.map((label, i) => ({ label, i })).filter(({ i }) => i % every === 0);
    }, [data, labels, width]);

    /* ----- renderers ----- */

    const renderBars = () => (
        <div className="chart__bars">
            {data.map((v, i) => {
                const level = isHovering ? Math.min(Math.abs(i - hovered), MAX_BAR_LEVEL) : MAX_BAR_LEVEL;
                const push = !isHovering || i === hovered ? 0 : i < hovered ? -BAR_PUSH : BAR_PUSH;
                return (
                    <span
                        key={i}
                        className={`chart__bar chart__bar--l${level}`}
                        style={{ height: `${(v / niceMax) * 100}%`, transform: `translateX(${push}px)` }}
                    />
                );
            })}
        </div>
    );

    const renderArea = () => {
        const line = buildSmoothPath(points);
        return (
            <svg className="chart__area" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop className="chart__stop chart__stop--top" offset="0%" />
                        <stop className="chart__stop chart__stop--bottom" offset="100%" />
                    </linearGradient>
                </defs>
                <path d={`${line} L 100 100 L 0 100 Z`} fill={`url(#${gradientId})`} />
                <path d={line} className="chart__line" vectorEffect="non-scaling-stroke" />
            </svg>
        );
    };

    const renderCurve = (filled) => {
        const line = buildSmoothPath(shown);
        return (
            <svg className="chart__area" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                {filled && (
                    <defs>
                        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                            <stop className="chart__stop chart__stop--top" offset="0%" />
                            <stop className="chart__stop chart__stop--bottom" offset="100%" />
                        </linearGradient>
                    </defs>
                )}
                {filled && <path d={`${line} L 100 100 L 0 100 Z`} fill={`url(#${gradientId})`} />}
                <path d={line} className="chart__line" vectorEffect="non-scaling-stroke" />
            </svg>
        );
    };

    return (
        <div className={`chart chart--${chartType} ${className}`.trim()}>
            <div className="chart__plot">
                <div
                    ref={canvasRef}
                    className="chart__canvas"
                    onPointerMove={handlePointer}
                    onPointerDown={handlePointer}
                    onPointerLeave={clearHover}
                    onPointerCancel={clearHover}
                >
                    <div className="chart__grid" aria-hidden="true">
                        {ticks.map((t) => (
                            <i key={t} style={{ bottom: `${(t / niceMax) * 100}%` }} />
                        ))}
                    </div>

                    {isBar ? renderBars() : renderCurve(chartType === 'area')}

                    {data[markerIndex] !== undefined && shown[markerIndex] && (
                        <div
                            className={[
                                'chart__marker',
                                isHovering && active ? 'chart__marker--visible' : '',
                                animating ? 'chart__marker--follow' : '',
                            ].join(' ').trim()}
                            style={{ left: `${shown[markerIndex].x}%`, bottom: `${100 - shown[markerIndex].y}%` }}
                            aria-hidden="true"
                        >
                            <small className="chart__marker-label">{formatValue(data[markerIndex])}</small>
                            <i className="chart__marker-line" />
                        </div>
                    )}
                </div>
            </div>

            {data.length > 0 && (
                <div className="chart__axis">
                    {axisLabels.map(({ label, i }) => (
                        <small key={i} style={{ left: `${xAt(i)}%` }}>
                            {label}
                        </small>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Chart;