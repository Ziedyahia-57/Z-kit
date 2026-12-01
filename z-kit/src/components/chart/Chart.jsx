import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './Chart.scss';

/* ---------- helpers ---------- */

// Smooth curve through points (Catmull-Rom -> cubic bezier)
const buildSmoothPath = (points) => {
    if (points.length < 2) return '';
    const t = 0.18; // tension: 0 = straight lines, 1 = high curvature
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
    const exp = Math.floor(Math.log10(rawStep)); // exponent of 10^n
    const base = 10 ** exp; // 1, 10, 100, ...
    const f = rawStep / base; // fraction of the base
    const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10; // 1, 2, 2.5, 5, 10
    return nice * base; // scale back up to the original magnitude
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
const IDLE_BAR_LEVEL = 1; // shade used when nothing is hovered (--color-500)
const MIN_LABEL_SPACING = 32; // px needed between x-axis labels

// color wheel order; stacked series walk through it from `startColor`
const COLOR_WHEEL = ['pink', 'purple', 'blue', 'lightblue', 'green', 'lime', 'yellow', 'orange', 'red'];

// stable references so default props don't retrigger effects on every render
const EMPTY = [];
const NO_POINTS = [];

// class name that picks the color of series `k`
const seriesColorClass = (k, startColor, multi) => {
    const start = startColor ?? (multi ? 'blue' : undefined);
    if (!start) return '';
    let name;
    if (start === 'gray') {
        name = k === 0 ? 'gray' : COLOR_WHEEL[(k - 1) % COLOR_WHEEL.length];
    } else {
        const i = COLOR_WHEEL.indexOf(start);
        name = i === -1 ? null : COLOR_WHEEL[(i + k) % COLOR_WHEEL.length];
    }
    return name ? `chart__series--${name}` : '';
};

// Animates between sets of series points (x and y in %). When a series gets
// more/fewer points, the nearest previous point is used as the starting position;
// a brand-new series grows out of the one below it.
// When `resetKey` changes (e.g. text direction), the new points are shown
// immediately instead of animating.
const useTweenedPoints = (target, resetKey, duration = 300) => {
    const [current, setCurrent] = useState(target);
    const [animating, setAnimating] = useState(false);
    const currentRef = useRef(target);
    const keyRef = useRef(resetKey);

    useEffect(() => {
        const reset = keyRef.current !== resetKey;
        keyRef.current = resetKey;

        const prev = currentRef.current;
        const from = target.map((pts, k) => {
            const prevPts = prev[k] ?? prev[prev.length - 1] ?? NO_POINTS;
            return pts.map((p, i) => prevPts[Math.min(i, prevPts.length - 1)] ?? p);
        });
        const settled = from.every((pts, k) => pts.every((p, i) => p.x === target[k][i].x && p.y === target[k][i].y));
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

        if (reset || settled || reduced || target.length === 0) {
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
            const next = target.map((pts, k) =>
                pts.map((p, i) => ({
                    x: from[k][i].x + (p.x - from[k][i].x) * e,
                    y: from[k][i].y + (p.y - from[k][i].y) * e,
                }))
            );
            currentRef.current = next;
            setCurrent(next);
            if (t < 1) raf = requestAnimationFrame(tick);
            else setAnimating(false);
        };

        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [target, resetKey, duration]);

    // direction just changed: show the target right away instead of the stale mirrored points
    return [keyRef.current !== resetKey ? target : current, animating];
};

// true when `direction: rtl` applies to the chart (e.g. dir="rtl" on body)
const useIsRtl = (ref) => {
    const read = (el) => getComputedStyle(el ?? document.body).direction === 'rtl';
    const [rtl, setRtl] = useState(() => typeof document !== 'undefined' && read(document.body));

    useLayoutEffect(() => {
        const update = () => setRtl(read(ref.current));
        update();
        const mo = new MutationObserver(update);
        const opts = { attributes: true, attributeFilter: ['dir', 'style', 'class'] };
        mo.observe(document.documentElement, opts);
        mo.observe(document.body, opts);
        return () => mo.disconnect();
    }, [ref]);

    return rtl;
};

/* ---------- radial ---------- */

const RADIAL_START = -100; // degrees from 12 o'clock, clockwise
const RADIAL_END = 100;
const RING_OUT = 96; // viewBox units
const RING_IN = 66;
const CORNER = 4; // corner radius of the arcs
const SEG_GAP = 4; // gap between stacked segments

const polar = (r, deg) => {
    const a = (deg * Math.PI) / 180;
    return [r * Math.sin(a), -r * Math.cos(a)];
};

// Ring sector with rounded corners: the path is inset by CORNER and then
// stroked with a round line-join (strokeWidth = 2 * CORNER) in the fill color.
const sectorPath = (a0, a1, capStart, capEnd) => {
    const ro = RING_OUT - CORNER;
    const ri = RING_IN + CORNER;
    const inset = (cap) => (cap ? CORNER : CORNER + SEG_GAP / 2);
    const toDeg = (len, r) => (len / r) * (180 / Math.PI);
    const s = inset(capStart);
    const e = inset(capEnd);
    const oa0 = a0 + toDeg(s, ro);
    const oa1 = a1 - toDeg(e, ro);
    const ia0 = a0 + toDeg(s, ri);
    const ia1 = a1 - toDeg(e, ri);
    if (oa1 <= oa0 || ia1 <= ia0) return null;
    const [x1, y1] = polar(ro, oa0);
    const [x2, y2] = polar(ro, oa1);
    const [x3, y3] = polar(ri, ia1);
    const [x4, y4] = polar(ri, ia0);
    const largeO = oa1 - oa0 > 180 ? 1 : 0;
    const largeI = ia1 - ia0 > 180 ? 1 : 0;
    return `M ${x1} ${y1} A ${ro} ${ro} 0 ${largeO} 1 ${x2} ${y2} L ${x3} ${y3} A ${ri} ${ri} 0 ${largeI} 0 ${x4} ${y4} Z`;
};

// Pie slice from the arc's centre out to the outer edge: the invisible hit area ("safety cone")
const wedgePath = (a0, a1) => {
    const [x1, y1] = polar(RING_OUT, a0);
    const [x2, y2] = polar(RING_OUT, a1);
    return `M 0 0 L ${x1} ${y1} A ${RING_OUT} ${RING_OUT} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x2} ${y2} Z`;
};

// Animates an array of numbers. Arrays of different length are padded with 0,
// so segments that appear grow from nothing and removed ones shrink away.
// Depends on the values, not the array identity, so a parent re-rendering
// with an equal array doesn't restart the animation.
const useTweenedNumbers = (target, duration = 400) => {
    const [current, setCurrent] = useState(target);
    const currentRef = useRef(target);
    const targetRef = useRef(target);
    targetRef.current = target;
    const key = target.join(',');

    useEffect(() => {
        const to = targetRef.current;
        const len = Math.max(currentRef.current.length, to.length);
        const pad = (arr) => Array.from({ length: len }, (_, i) => arr[i] ?? 0);
        const from = pad(currentRef.current);
        const end = pad(to);
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

        if (reduced || from.every((v, i) => v === end[i])) {
            currentRef.current = to;
            setCurrent((prev) => (prev.join(',') === to.join(',') ? prev : to));
            return undefined;
        }

        let raf;
        const start = performance.now();
        const tick = (now) => {
            const t = Math.min((now - start) / duration, 1);
            const e = 1 - (1 - t) ** 3; // ease-out cubic
            const next = t < 1 ? from.map((v, i) => v + (end[i] - v) * e) : to;
            currentRef.current = next;
            setCurrent(next);
            if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [key, duration]);

    return current;
};

const RadialChart = ({
    data = EMPTY, // number | number[]  (stacked: one number per segment)
    stacked = false,
    startColor,
    max, // value that fills the whole arc (defaults to the total)
    centerLabel, // small text under the number, e.g. "Visitors"
    formatValue = (v) => String(v),
    className = '',
}) => {
    const rootRef = useRef(null);
    const [hovered, setHovered] = useState(null);
    const [pinned, setPinned] = useState(false);

    const values = useMemo(() => {
        const list = Array.isArray(data) ? data : [data];
        const flat = list.map((v) => (Array.isArray(v) ? v.reduce((a, b) => a + b, 0) : v));
        const clean = flat.map((v) => Math.max(0, Number(v) || 0));
        return stacked ? clean : clean.slice(0, 1);
    }, [data, stacked]);

    const total = values.reduce((a, b) => a + b, 0);
    const scale = Math.max(max ?? total, total) || 1;
    const sweep = RADIAL_END - RADIAL_START;

    // scale first, then the segment values
    const animated = useTweenedNumbers([scale, ...values]);

    const { segments, track } = useMemo(() => {
        const drawScale = animated[0] || 1;
        const drawValues = animated.slice(1);
        let acc = 0;
        const out = [];
        drawValues.forEach((v, k) => {
            if (v <= 0.0001) return;
            const capStart = acc === 0;
            const a0 = RADIAL_START + (acc / drawScale) * sweep;
            acc += v;
            const capEnd = acc >= drawScale - 1e-9;
            const a1 = RADIAL_START + (acc / drawScale) * sweep;
            out.push({ k, d: sectorPath(a0, a1, capStart, capEnd), a0, a1 });
        });
        // the unfilled remainder of the arc
        const rest = acc < drawScale - 1e-9
            ? sectorPath(RADIAL_START + (acc / drawScale) * sweep, RADIAL_END, acc === 0, true)
            : null;
        return { segments: out, track: rest };
    }, [animated, sweep]);

    const seriesColor = (k) => seriesColorClass(k, startColor, stacked);
    const isHovering = stacked && hovered !== null && values[hovered] > 0;
    const level = (k) => (isHovering ? (k === hovered ? 0 : MAX_BAR_LEVEL) : IDLE_BAR_LEVEL);
    const center = isHovering ? values[hovered] : total;

    const show = (k) => (e) => {
        setHovered(k);
        setPinned(e.pointerType === 'touch');
    };
    const leave = useCallback((e) => {
        if (e.pointerType === 'touch') return; // touch stays pinned
        setHovered(null);
    }, []);
    const dismiss = useCallback(() => {
        setHovered(null);
        setPinned(false);
    }, []);

    // touch: dismissed by scrolling or tapping outside
    useEffect(() => {
        if (!pinned) return undefined;
        const onOutside = (e) => {
            if (!rootRef.current?.contains(e.target)) dismiss();
        };
        document.addEventListener('pointerdown', onOutside, true);
        window.addEventListener('scroll', dismiss, { capture: true, passive: true });
        return () => {
            document.removeEventListener('pointerdown', onOutside, true);
            window.removeEventListener('scroll', dismiss, { capture: true });
        };
    }, [pinned, dismiss]);

    return (
        <div ref={rootRef} className={`chart chart--radial ${className}`.trim()}>
            <div className="chart__radial">
                <div className="chart__radial-box">
                    <svg className="chart__radial-svg" viewBox="-100 -100 200 130" aria-hidden="true">
                        {track && (
                            <path
                                d={track}
                                className="chart__arc chart__arc--track"
                                strokeWidth={CORNER * 2}
                                strokeLinejoin="round"
                            />
                        )}
                        <g onPointerLeave={stacked ? leave : undefined}>
                            {stacked &&
                                segments.map(({ k, a0, a1 }) => (
                                    <path
                                        key={`cone-${k}`}
                                        d={wedgePath(a0, a1)}
                                        fill="transparent"
                                        onPointerEnter={show(k)}
                                        onPointerDown={show(k)}
                                    />
                                ))}
                            {segments.map(({ k, d }) =>
                                d && (
                                    <path
                                        key={k}
                                        d={d}
                                        className={`chart__arc chart__arc--l${level(k)} ${seriesColor(k)}`.trim()}
                                        strokeWidth={CORNER * 2}
                                        strokeLinejoin="round"
                                        onPointerEnter={stacked ? show(k) : undefined}
                                        onPointerDown={stacked ? show(k) : undefined}
                                    />
                                )
                            )}
                        </g>
                    </svg>

                    <div className="chart__radial-center">
                        <strong className="chart__radial-value">
                            {formatValue(center, isHovering ? hovered : undefined)}
                        </strong>
                        {centerLabel && <small className="chart__radial-label">{centerLabel}</small>}
                    </div>
                </div>
            </div>
        </div>
    );
};

/* ---------- bar / area / line ---------- */

const CartesianChart = ({
    chartType = 'bar', // 'bar' | 'area' | 'line'
    data = EMPTY, // number[] (or number[][] when `stacked`, first series = bottom of the stack)
    labels, // optional x-axis labels, one per data point (defaults to the index)
    stacked = false, // stack multiple series on top of each other
    series, // how many series to show (defaults to all of `data`)
    startColor,
    formatValue = (v) => String(v), // formats the hover value: (value, seriesIndex)
    formatYAxis = formatValue, // formats the y-axis labels (defaults to formatValue)
    showXAxis = true,
    showYAxis = false,
    className = '',
}) => {
    const gradientId = useId();
    const canvasRef = useRef(null);
    const [hovered, setHovered] = useState(null);
    const [width, setWidth] = useState(0);
    const rootRef = useRef(null);
    const [pinned, setPinned] = useState(false); // touch: marker stays until scroll / outside tap
    const rtl = useIsRtl(canvasRef);

    const isBar = chartType === 'bar';
    const filled = chartType === 'area';

    // keep track of the plot width so x labels can thin out on small containers
    useEffect(() => {
        const el = canvasRef.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    /* ----- series: always a list of equally long rows ----- */
    const rows = useMemo(() => {
        const nested = Array.isArray(data[0]);
        let list = nested ? data : [data];
        if (series != null) list = list.slice(0, Math.max(1, series));
        const length = Math.max(0, ...list.map((s) => s.length));
        return list.map((s) => Array.from({ length }, (_, i) => s[i] ?? 0));
    }, [data, series]);

    const count = rows[0]?.length ?? 0;
    const seriesCount = rows.length;

    // bars: per-column width weight (1 = normal). New columns grow from 0, removed ones shrink to 0.
    const weights = useTweenedNumbers(isBar ? Array.from({ length: count }, () => 1) : EMPTY, 300);
    const colCount = isBar ? Math.max(count, weights.length) : count;
    const colW = Array.from({ length: colCount }, (_, i) => weights[i] ?? 0);

    // removed columns keep their last values while they shrink away
    const heldRef = useRef(rows);
    const barRows = rows.map((row, k) =>
        Array.from({ length: colCount }, (_, i) => (i < count ? row[i] : heldRef.current[k]?.[i] ?? 0))
    );
    heldRef.current = barRows;

    // where each series ends at point i: running totals when stacked, its own value when layered
    const tops = useMemo(() => {
        if (!stacked) return rows;
        const running = new Array(count).fill(0);
        return rows.map((row) => row.map((v, i) => (running[i] += v)));
    }, [rows, count, stacked]);

    // tallest point at each index; drives the scale (and the stacked bar total)
    const peaks = useMemo(
        () => Array.from({ length: count }, (_, i) => Math.max(0, ...tops.map((t) => t[i]))),
        [tops, count]
    );
    //const totals = tops[tops.length - 1] ?? EMPTY;
    const { niceMax, ticks } = useMemo(() => buildScale(peaks), [peaks]);

    const isHovering = hovered !== null && hovered < count;

    const seriesColor = (k) => seriesColorClass(k, startColor, seriesCount > 1);

    const GROUP_GAP = 'var(--chart-group-gap)';
    const grouped = isBar && !stacked && seriesCount > 1; // bars side by side
    const multiBar = isBar && seriesCount > 1; // stacked or side-by-side bars with several series
    const markerRows = isBar && !multiBar ? 1 : Math.max(1, seriesCount);
    const slotOf = (k) => (rtl ? seriesCount - 1 - k : k); // visual position inside a column
    const subWidth = `((100% - ${seriesCount - 1} * ${GROUP_GAP}) / ${seriesCount})`; // one bar, relative to its column

    /* ----- pointer handling: find the bar / point nearest the pointer ----- */

    const handlePointer = useCallback(
        (e) => {
            const el = canvasRef.current;
            if (!el || count === 0) return;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0) return;
            const raw = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
            const ratio = rtl ? 1 - raw : raw; // index 0 is on the right in rtl
            const index = isBar
                ? Math.min(Math.floor(ratio * count), count - 1)
                : Math.round(ratio * (count - 1));
            setHovered(index);
            setPinned(e.pointerType === 'touch');
        },
        [isBar, count, rtl]
    );

    // mouse / pen: the marker follows the pointer and leaves with it
    const handleLeave = useCallback((e) => {
        if (e.pointerType === 'touch') return; // touch stays pinned
        setHovered(null);
    }, []);

    // touch: dismissed by scrolling (the browser cancels the pointer) or tapping outside
    const dismiss = useCallback(() => {
        setHovered(null);
        setPinned(false);
    }, []);

    useEffect(() => {
        if (!pinned) return undefined;
        const onOutside = (e) => {
            if (!rootRef.current?.contains(e.target)) dismiss();
        };
        document.addEventListener('pointerdown', onOutside, true);
        window.addEventListener('scroll', dismiss, { capture: true, passive: true });
        return () => {
            document.removeEventListener('pointerdown', onOutside, true);
            window.removeEventListener('scroll', dismiss, { capture: true });
        };
    }, [pinned, dismiss]);

    /* ----- geometry (all in % of the plot) ----- */

    const xAt = useCallback(
        (i) => {
            const x = isBar
                ? ((i + 0.5) / count) * 100
                : count > 1
                    ? (i / (count - 1)) * 100
                    : 50;
            return rtl ? 100 - x : x;
        },
        [isBar, count, rtl]
    );

    // CSS `left` of a bar / point centre. Bars follow the (animated) column weights.
    const leftAt = (i) => {
        if (!isBar) return `${xAt(i)}%`;
        const total = colW.reduce((a, b) => a + b, 0);
        if (total <= 0) return '50%';
        let cum = 0;
        let margin = 0;
        for (let j = 0; j < i; j++) {
            cum += colW[j];
            if (j > 0) margin += colW[j];
        }
        if (i > 0) margin += colW[i] ?? 0;
        const center = cum + (colW[i] ?? 0) / 2;
        const pos = `((100% - ${total - colW[0]} * var(--chart-bar-gap)) / ${total} * ${center} + ${margin} * var(--chart-bar-gap))`;
        return rtl ? `calc(100% - ${pos})` : `calc${pos}`;
    };

    // one array of points per series, at the top edge of that series
    const points = useMemo(
        () => tops.map((top) => top.map((v, i) => ({ x: xAt(i), y: 100 - (v / niceMax) * 100 }))),
        [tops, niceMax, xAt]
    );

    // curve charts draw from the tweened points; bars animate via CSS instead
    const [tweened, animating] = useTweenedPoints(isBar ? NO_POINTS : points, rtl);
    const shown = isBar ? points : tweened;

    /* ----- x axis labels, thinned so they never overlap ----- */

    const axisLabels = useMemo(() => {
        const all = Array.from({ length: count }, (_, i) => (labels && labels[i] !== undefined ? labels[i] : i));
        const slot = width > 0 && count > 0 ? width / count : MIN_LABEL_SPACING;
        const every = Math.max(1, Math.ceil(MIN_LABEL_SPACING / slot));
        return all.map((label, i) => ({ label, i })).filter(({ i }) => i % every === 0);
    }, [count, labels, width]);

    /* ----- hover marker(s) ----- */

    // keep the markers mounted so they can fade out at their last position
    const lastIndexRef = useRef(0);
    if (isHovering) lastIndexRef.current = hovered;
    const markerIndex = lastIndexRef.current;

    // `active` turns on a frame after the markers are repositioned, so they fade in
    // at the pointer instead of gliding from where they last were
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

    const stackedBars = isBar && stacked;

    // stacked bars: one marker above the stack (the total)
    // grouped bars / area / line: one marker per series
    // grouped / single bars: one marker above each bar
    const markers =
        !isBar || multiBar || markerIndex >= count
            ? []
            : shown
                .map((_, k) => {
                    const p = shown[k]?.[markerIndex];
                    if (!p) return null;
                    return { k, p, value: rows[k][markerIndex] };
                })
                .filter(Boolean);

    // line / area / stacked bars: a single marker above the highest point at this index, listing every series
    const curveMarker = (() => {
        if (markerIndex >= count || (isBar && !multiBar)) return null;
        const pts = shown.map((s) => s[markerIndex]).filter(Boolean);
        if (!pts.length) return null;
        return {
            left: isBar ? leftAt(markerIndex) : `${pts[0].x}%`, // bars: account for the gap between columns
            y: Math.min(...pts.map((p) => p.y)), // smallest y = highest on screen (the top of the stack)
            items: rows.map((row, k) => ({ k, value: row[markerIndex] })),
        };
    })();

    const markerClass = [
        'chart__marker',
        isHovering && active ? 'chart__marker--visible' : '',
        animating ? 'chart__marker--follow' : '',
    ].join(' ').trim();

    // centre of a marker; grouped bars offset it to the middle of their own bar
    const markerLeft = (k, p) => (isBar ? leftAt(markerIndex) : `${p.x}%`);

    /* ----- renderers ----- */

    const renderBars = () => (
        <div className="chart__bars">
            {Array.from({ length: colCount }, (_, i) => {
                const w = colW[i];
                const level = isHovering ? Math.min(Math.abs(i - hovered), MAX_BAR_LEVEL) : IDLE_BAR_LEVEL;
                const dir = rtl ? -1 : 1;
                const push = !isHovering || i === hovered ? 0 : (i < hovered ? -BAR_PUSH : BAR_PUSH) * dir;
                let below = 0; // stacked: height already used by the segments underneath

                return (
                    <span
                        key={i}
                        className="chart__col"
                        style={{
                            flex: `${w} 1 0`,
                            // the gap before a column shrinks with its weight
                            marginInlineStart: i === 0 ? 0 : `calc(${w} * var(--chart-bar-gap))`,
                            transform: `translateX(${push}px)`,
                        }}
                    >
                        {rows.map((_, k) => {
                            const height = ((barRows[k][i] * w) / niceMax) * 100;

                            if (grouped) {
                                return (
                                    <span
                                        key={k}
                                        className={`chart__bar chart__bar--l${level} ${seriesColor(k)}`.trim()}
                                        style={{
                                            bottom: 0,
                                            height: `${height}%`,
                                            right: 'auto',
                                            width: `calc${subWidth}`,
                                            left: `calc(${slotOf(k)} * (${subWidth} + ${GROUP_GAP}))`,
                                        }}
                                    />
                                );
                            }

                            const bottom = stacked ? below : 0;
                            below += height;
                            // the gap between segments is taken from the upper segment
                            const gap = k > 0 ? 'var(--chart-seg-gap)' : '0px';
                            return (
                                <span
                                    key={k}
                                    className={`chart__bar chart__bar--l${level} ${seriesColor(k)}`.trim()}
                                    style={{ bottom: `calc(${bottom}% + ${gap})`, height: `calc(${height}% - ${gap})` }}
                                />
                            );
                        })}
                    </span>
                );
            })}
        </div>
    );

    // area = line + gradient fill, line = just the stroke.
    // Upper series are drawn first so the lower ones sit on top of them.
    const renderCurves = () => (
        <svg className="chart__area" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {shown
                .map((pts, k) => ({ pts, k }))
                .reverse()
                .map(({ pts, k }) => {
                    const line = buildSmoothPath(pts);
                    const id = `${gradientId}-${k}`;
                    const first = pts[0];
                    const last = pts[pts.length - 1];
                    return (
                        <g key={k} className={seriesColor(k) || undefined}>
                            {filled && (
                                <defs>
                                    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                                        <stop className="chart__stop chart__stop--top" offset="0%" />
                                        <stop className="chart__stop chart__stop--bottom" offset="100%" />
                                    </linearGradient>
                                </defs>
                            )}
                            {filled && pts.length > 1 && (
                                <path d={`${line} L ${last.x} 100 L ${first.x} 100 Z`} fill={`url(#${id})`} />
                            )}
                            <path d={line} className="chart__line" vectorEffect="non-scaling-stroke" />
                        </g>
                    );
                })}
        </svg>
    );

    return (
        <div
            ref={rootRef}
            className={`chart chart--${chartType} ${showXAxis ? 'chart--xaxis' : ''} ${showYAxis ? 'chart--yaxis' : ''} ${className}`.trim()}
        >
            <div className="chart__plot" style={{ '--chart-marker-rows': markerRows }}>
                <div
                    ref={canvasRef}
                    className="chart__canvas"
                    onPointerMove={handlePointer}
                    onPointerDown={handlePointer}
                    onPointerLeave={handleLeave}
                    onPointerCancel={dismiss}
                >
                    <div className="chart__grid" aria-hidden="true">
                        {ticks.map((t) => (
                            <i key={t} style={{ bottom: `${(t / niceMax) * 100}%` }} />
                        ))}
                    </div>

                    {isBar ? renderBars() : renderCurves()}

                    {markers.map(({ k, p, value }) => (
                        <div
                            key={k}
                            className={markerClass}
                            style={{ left: markerLeft(k, p), bottom: `${100 - p.y}%` }}
                            aria-hidden="true"
                        >
                            <small className="chart__marker-label">{formatValue(value, k)}</small>
                            <i className="chart__marker-line" />
                        </div>
                    ))}

                    {curveMarker && (
                        <div
                            className={markerClass}
                            style={{ left: curveMarker.left, bottom: `${100 - curveMarker.y}%` }}
                            aria-hidden="true"
                        >
                            <div className="chart__marker-values">
                                {curveMarker.items.map(({ k, value }) => (
                                    <small key={k} className={`chart__marker-label chart__marker-item ${seriesColor(k)}`.trim()}>
                                        <i className="chart__marker-dot" />
                                        {formatValue(value, k)}
                                    </small>
                                ))}
                            </div>
                            <i className="chart__marker-line" />
                        </div>
                    )}
                </div>
                <div className="chart__yaxis" aria-hidden="true">
                    {ticks.map((t) => (
                        <small key={t} style={{ bottom: `${(t / niceMax) * 100}%` }}>
                            {formatYAxis(t)}
                        </small>
                    ))}
                </div>
            </div>


            <div className={`chart__axis${showXAxis && count > 0 ? '' : ' chart__axis--hidden'}`}>
                {axisLabels.map(({ label, i }) => (
                    <small key={i} style={{ left: leftAt(i) }}>
                        {label}
                    </small>
                ))}
            </div>
        </div>
    );
};

/* ---------- entry point ---------- */

const Chart = (props) =>
    props.chartType === 'radial' ? <RadialChart {...props} /> : <CartesianChart {...props} />;

export default Chart;