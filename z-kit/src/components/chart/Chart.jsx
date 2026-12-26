import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './Chart.scss';

/*
 * Unified API. Every chart takes `series`, an array of:
 *
 *   {
 *     name:   string            series name (passed to formatValue)
 *     color:  string            palette name ('blue', 'red', ...) or any CSS color
 *     data:   { x, y }[]        data points. cartesian: x = axis label, y = value.
 *                               radial / hbar: y values are summed into one segment, x names it
 *     type:   'bar'|'line'|'area'   per-series renderer (cartesian only, needs `mixed`)
 *     dashed: boolean           dashed stroke (line series only)
 *     stack:  string            stack group id (bar, hbar, area only)
 *   }
 *
 * Rules
 *  - `stack` affects bar, hbar and area. It is ignored for line, radial and heatmap.
 *  - heatmap: each series is one row of cells, each data point one cell
 *    (x = column label, y = intensity). `color` tints the whole grid (first series wins,
 *    default orange); `type`, `dashed` and `stack` have no effect.
 *  - Series with the same `stack` accumulate. Series without one stay unstacked.
 *  - Any number of stack groups can coexist ('revenue', 'expenses', ...):
 *      bar   -> each group (and each unstacked series) is its own bar, side by side
 *      area  -> each group accumulates independently
 *      hbar  -> each group (and each unstacked series) is its own row
 *  - `type` overrides `chartType` per series only when `mixed` is true.
 *  - `dashed` only applies to line series.
 *  - scatter: each data point is one dot (x = number or category, y = value).
 *    `type`, `dashed`, `stack`, `mixed` and `brush` have no effect.
 */

/* ---------- helpers ---------- */

// Compact numeric labels: 1,200 -> 1.2k; 1,500,000 -> 1.5m.
const formatCompactNumber = (value) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return String(value);

    return new Intl.NumberFormat('en', {
        notation: 'compact',
        compactDisplay: 'short',
        maximumFractionDigits: 1,
    })
        .format(number)
        .replace(/([KMBT])$/, (_, suffix) => suffix.toLowerCase());
};

// Smooth curve through points (Catmull-Rom -> cubic bezier)
const buildSmoothPath = (points, t = 0.18) => { // t: tension, 0 = straight lines
    if (points.length < 2) return '';
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i - 1] || points[i];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[i + 2] || p2;
        const cl = (v) => Math.min(Math.max(v, 0), 100); // keeps the curve inside the plot
        d += ` C ${p1.x + (p2.x - p0.x) * t} ${cl(p1.y + (p2.y - p0.y) * t)}, ${p2.x - (p3.x - p1.x) * t} ${cl(p2.y - (p3.y - p1.y) * t)}, ${p2.x} ${p2.y}`;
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
const buildScale = (data, targetRows = 4, headroom = 0, fit = false) => {
    const maxVal = Math.max(...data, 0);
    if (maxVal <= 0) return { niceMax: 1, ticks: [1] };
    const step = niceStep(maxVal / targetRows);
    const count = fit
        ? Math.floor(maxVal / step + 1e-9)
        : Math.ceil(maxVal / step - 1e-9) + headroom;
    const ticks = Array.from({ length: count }, (_, i) => +(step * (i + 1)).toFixed(10));
    return { niceMax: fit ? maxVal : ticks[ticks.length - 1], ticks };
};

const BAR_PUSH = 4; // px that neighbouring bars move away from the hovered bar
const MAX_BAR_LEVEL = 4; // distance at which bars fall back to the base shade
const IDLE_BAR_LEVEL = 1; // shade used when nothing is hovered (--color-500)
const MIN_ROW_PX = 28; // minimum height of one grid row; shorter plots get fewer rows
const MIN_LABEL_SPACING = 32; // px needed between x-axis labels

// color wheel order; unnamed series walk through it starting at blue
const COLOR_WHEEL = ['pink', 'purple', 'blue', 'lightblue', 'green', 'lime', 'yellow', 'orange', 'red'];
const PALETTE = ['gray', ...COLOR_WHEEL];
const CARTESIAN_TYPES = ['bar', 'line', 'area'];

// stable references so default props don't retrigger effects on every render
const EMPTY = [];
const NO_POINTS = [];

// Numeric x values that go below zero put x on a real, symmetric scale with 0 in the middle.
// Returns null otherwise (x values are then evenly spaced labels, as before).
const signedXScale = (series, bars) => {
    const xs = series.flatMap((s) => s.data.map((p) => p.x));
    if (!xs.every((x) => typeof x === 'number') || !xs.some((x) => x < 0) || !xs.some((x) => x > 0)) return null;
    const sorted = [...new Set(xs)].sort((a, b) => a - b);
    const gap = sorted.slice(1).reduce((m, x, i) => Math.min(m, x - sorted[i]), Infinity);
    const step = Number.isFinite(gap) ? gap : 1;
    // bars need half a step of room at both ends
    const pad = bars ? step / 2 : 0;
    // fitted to the data: no empty slot on either side, and zero sits where it really is
    const from = sorted[0] - pad;
    const span = sorted[sorted.length - 1] + pad - from;
    return { span, step, at: (x) => (x - from) / span };
};

/* ---------- series API ---------- */

const normalizeSeries = (input) =>
    (Array.isArray(input) ? input : []).map((s, k) => ({
        name: s?.name ?? `Series ${k + 1}`,
        color: s?.color,
        data: (Array.isArray(s?.data) ? s.data : []).map((p, i) =>
            p !== null && typeof p === 'object'
                ? { x: p.x ?? i, y: Number(p.y) || 0 }
                : { x: i, y: Number(p) || 0 } // a bare number is accepted too
        ),
        type: s?.type,
        dashed: Boolean(s?.dashed),
        stack: s?.stack === '' || s?.stack == null ? undefined : s.stack,
    }));

// Stories and apps often pass a fresh array on every render. Keying on the content
// keeps the normalized series (and everything derived from it) referentially stable.
const useNormalizedSeries = (input) => {
    const key = JSON.stringify(input ?? EMPTY);
    return useMemo(() => normalizeSeries(JSON.parse(key)), [key]);
};

const sumOf = (points) => points.reduce((a, p) => a + (Number(p.y) || 0), 0);

const mixColor = (c, pct) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;

// -> { className, style } that selects the color of series `k`.
// A palette name uses the scss classes (light + dark theme aware).
// Any other string is treated as a CSS color and feeds the same custom properties.
// No color: gray when alone, the color wheel (from blue) when there are several.
const resolveColor = (color, k, multi) => {
    if (color === 'gray') return { className: '', style: undefined };
    if (color && PALETTE.includes(color)) return { className: `chart__series--${color}`, style: undefined };
    if (color) {
        return {
            className: '',
            style: {
                '--chart-bar-l0': color,
                '--chart-bar-l1': mixColor(color, 80),
                '--chart-bar-l2': mixColor(color, 60),
                '--chart-bar-l3': mixColor(color, 40),
                '--chart-bar-l4': mixColor(color, 25),
                '--chart-line': color,
                '--chart-area-top': color,
                '--chart-area-bottom': mixColor(color, 20),
                '--chart-heat-1': mixColor(color, 35),
                '--chart-heat-2': mixColor(color, 55),
                '--chart-heat-3': mixColor(color, 78),
                '--chart-heat-4': mixColor(color, 85),
                '--chart-heat-5': color,
            },
        };
    }
    if (!multi) return { className: '', style: undefined };
    const i = COLOR_WHEEL.indexOf('blue');
    return { className: `chart__series--${COLOR_WHEEL[(i + k) % COLOR_WHEEL.length]}`, style: undefined };
};

/* ---------- hooks ---------- */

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

// true when `direction: rtl` applies to the chart. The direction can be set on any
// ancestor (html, body, a wrapper with a class), so all of them are observed.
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
        for (let el = ref.current; el; el = el.parentElement) mo.observe(el, opts);
        return () => mo.disconnect();
    }, [ref]);

    return rtl;
};

// touch: a pinned marker is dismissed by scrolling or tapping outside the chart
const usePinnedDismiss = (rootRef, pinned, dismiss) => {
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
    }, [pinned, dismiss, rootRef]);
};

/* ---------- radial ---------- */

const RADIAL_HALF = { start: -100, end: 100 }; // degrees from 12 o'clock, clockwise
const RADIAL_FULL = { start: 0, end: 360 };
const RING_OUT = 96; // viewBox units
const RING_IN = 66; // inner edge of a lone ring
const RINGS_IN = 44; // innermost edge when there are several rings (room for the center text)
const RING_GAP = 3; // gap between rings
const CORNER = 4; // largest corner radius of the arcs
const SEG_GAP = 4; // gap between stacked segments
const RADIAL_TICKS = 26; // ticks along the half arc in `segmented`
const TICK_W = 3.5; // viewBox units

const polar = (r, deg) => {
    const a = (deg * Math.PI) / 180;
    return [r * Math.sin(a), -r * Math.cos(a)];
};

// Radii of `n` concentric rings, the first one outermost
const ringRadii = (n) => {
    const width = Math.min(RING_OUT - RING_IN, (RING_OUT - RINGS_IN - RING_GAP * (n - 1)) / Math.max(n, 1));
    return Array.from({ length: n }, (_, i) => {
        const out = RING_OUT - i * (width + RING_GAP);
        return { out, in: out - width, corner: Math.min(CORNER, width / 3) };
    });
};

// Ring sector with rounded corners: the path is inset by the corner radius and then
// stroked with a round line-join (strokeWidth = 2 * corner) in the fill color.
// A sector that spans the whole circle has no ends, so it gets no inset.
const sectorPath = (a0, a1, capStart, capEnd, ring) => {
    const { corner } = ring;
    const ro = ring.out - corner;
    const ri = ring.in + corner;
    const closed = a1 - a0 >= 360 - 1e-6;
    const inset = (cap) => (closed ? 0 : cap ? corner : corner + SEG_GAP / 2);
    const toDeg = (len, r) => (len / r) * (180 / Math.PI);
    const end = closed ? a0 + 359.999 : a1; // an SVG arc can't start and end on the same point
    const s = inset(capStart);
    const e = inset(capEnd);
    const oa0 = a0 + toDeg(s, ro);
    const oa1 = end - toDeg(e, ro);
    const ia0 = a0 + toDeg(s, ri);
    const ia1 = end - toDeg(e, ri);
    if (oa1 <= oa0 || ia1 <= ia0) return null;
    const [x1, y1] = polar(ro, oa0);
    const [x2, y2] = polar(ro, oa1);
    const [x3, y3] = polar(ri, ia1);
    const [x4, y4] = polar(ri, ia0);
    const largeO = oa1 - oa0 > 180 ? 1 : 0;
    const largeI = ia1 - ia0 > 180 ? 1 : 0;
    return `M ${x1} ${y1} A ${ro} ${ro} 0 ${largeO} 1 ${x2} ${y2} L ${x3} ${y3} A ${ri} ${ri} 0 ${largeI} 0 ${x4} ${y4} Z`;
};

// Invisible hit area of a segment, between radius r0 and r1
const hitPath = (a0, a1, r0, r1) => {
    const end = Math.min(a1, a0 + 359.999);
    const large = end - a0 > 180 ? 1 : 0;
    const [x1, y1] = polar(r1, a0);
    const [x2, y2] = polar(r1, end);
    const [x3, y3] = polar(r0, end);
    const [x4, y4] = polar(r0, a0);
    return `M ${x1} ${y1} A ${r1} ${r1} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${r0} ${r0} 0 ${large} 0 ${x4} ${y4} Z`;
};

// Each series becomes one segment (its data is summed). Series with the same `stack`
// follow each other on one ring; a series without one gets a ring of its own.
// `type` and `dashed` have no effect here.
const RadialChart = ({
    series: seriesProp = EMPTY,
    full = false, // full circle instead of the half arc
    segmented = false, // thin radial ticks instead of continuous arcs
    max, // value that fills a whole ring (defaults to the largest ring total)
    centerLabel, // small text under the number, e.g. "Visitors"
    formatValue = formatCompactNumber, // (value, hoveredSeriesIndex | undefined, series | undefined)
    showMarker = true, // hover marker + point highlight; false = no hover effects, no reserved space
    className = '',
}) => {
    const rootRef = useRef(null);
    const [hovered, setHovered] = useState(null);
    const [pinned, setPinned] = useState(false);
    const rtl = useIsRtl(rootRef);

    const series = useNormalizedSeries(seriesProp);
    const multi = series.length > 1;
    const values = useMemo(() => series.map((s) => Math.max(0, sumOf(s.data))), [series]);
    const colors = useMemo(() => series.map((s, k) => resolveColor(s.color, k, multi)), [series, multi]);

    // series indices per ring
    const groups = useMemo(() => {
        const list = [];
        const byStack = new Map();
        series.forEach((s, k) => {
            if (s.stack === undefined) {
                list.push([k]);
                return;
            }
            let group = byStack.get(s.stack);
            if (!group) {
                group = [];
                byStack.set(s.stack, group);
                list.push(group);
            }
            group.push(k);
        });
        return list.length ? list : [[]]; // no data: still draw one empty track
    }, [series]);

    const total = values.reduce((a, b) => a + b, 0);
    // all rings share one scale, so their lengths can be compared
    const largest = Math.max(0, ...groups.map((g) => g.reduce((a, k) => a + values[k], 0)));
    const scale = Math.max(max ?? largest, largest) || 1;
    const { start, end } = full ? RADIAL_FULL : RADIAL_HALF;
    const sweep = end - start;

    // scale first, then the segment values
    const animated = useTweenedNumbers([scale, ...values]);

    const rings = useMemo(() => {
        const drawScale = animated[0] || 1;
        const radii = ringRadii(groups.length);
        return groups.map((members, r) => {
            const ring = radii[r];
            let acc = 0;
            const segments = [];
            members.forEach((k) => {
                const v = animated[k + 1] ?? 0;
                if (v <= 0.0001) return;
                const capStart = !full && acc === 0; // a full circle has a gap at every joint
                const a0 = start + (acc / drawScale) * sweep;
                acc += v;
                const capEnd = !full && acc >= drawScale - 1e-9;
                const a1 = start + (acc / drawScale) * sweep;
                segments.push({ k, d: sectorPath(a0, a1, capStart, capEnd, ring), a0, a1 });
            });
            // the unfilled remainder of the ring
            const track = acc < drawScale - 1e-9
                ? sectorPath(start + (acc / drawScale) * sweep, end, !full && acc === 0, !full, ring)
                : null;
            // hit area: half the gap on each side; the innermost ring reaches the centre
            const hitOut = r === 0 ? ring.out : ring.out + RING_GAP / 2;
            const hitIn = r === radii.length - 1 ? 0 : ring.in - RING_GAP / 2;
            return { ...ring, segments, track, hitIn, hitOut };
        });
    }, [animated, groups, full, start, end, sweep]);

    const isHovering = showMarker && multi && hovered !== null && values[hovered] > 0;
    const level = (k) => (isHovering ? (k === hovered ? 0 : MAX_BAR_LEVEL) : IDLE_BAR_LEVEL);
    const center = isHovering ? values[hovered] : total;
    // the center number rolls to its new value instead of jumping
    const [rolling] = useTweenedNumbers([center], 500);
    // keep the same number of decimals as the target, so integers stay whole while rolling
    const decimals = (String(center).split('.')[1] || '').length;
    const rolled = Number.isFinite(rolling) ? +rolling.toFixed(decimals) : center;
    const label = isHovering ? String(series[hovered].data[0]?.x ?? series[hovered].name) : centerLabel;

    // segmented: one tick per slot, coloured by the segment it falls in (null = unfilled)
    const tickCount = Math.round((RADIAL_TICKS * sweep) / (RADIAL_HALF.end - RADIAL_HALF.start));
    const ticksOf = (ring) =>
        Array.from({ length: tickCount }, (_, i) => {
            const deg = start + ((i + 0.5) / tickCount) * sweep;
            const hit = ring.segments.find((s) => deg >= s.a0 && deg < s.a1);
            const [x1, y1] = polar(ring.in + TICK_W / 2, deg);
            const [x2, y2] = polar(ring.out - TICK_W / 2, deg);
            return { i, k: hit ? hit.k : null, x1, y1, x2, y2 };
        });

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
    usePinnedDismiss(rootRef, pinned, dismiss);

    const arcClass = (k) =>
        k === null
            ? 'chart__arc chart__arc--track'
            : `chart__arc chart__arc--l${level(k)} ${colors[k]?.className ?? ''}`.trim();

    return (
        <div ref={rootRef} className={`chart chart--radial ${full ? 'chart--radial-full' : ''} ${className}`.replace(/\s+/g, ' ').trim()}>
            <div className="chart__radial">
                <div className="chart__radial-box">
                    <svg
                        className="chart__radial-svg"
                        viewBox={full ? '-100 -100 200 200' : '-100 -100 200 130'}
                        style={rtl ? { transform: 'scaleX(-1)' } : undefined}
                        aria-hidden="true"
                    >
                        <g onPointerLeave={multi ? leave : undefined}>
                            {multi &&
                                rings.map((ring) =>
                                    ring.segments.map(({ k, a0, a1 }) => (
                                        <path
                                            key={`hit-${k}`}
                                            d={hitPath(a0, a1, ring.hitIn, ring.hitOut)}
                                            fill="transparent"
                                            onPointerEnter={show(k)}
                                            onPointerDown={show(k)}
                                        />
                                    ))
                                )}
                            {/* drawing only: the hit areas underneath handle hover */}
                            <g pointerEvents="none">
                                {rings.map((ring, r) =>
                                    segmented ? (
                                        <g key={r}>
                                            {ticksOf(ring).map(({ i, k, x1, y1, x2, y2 }) => (
                                                <line
                                                    key={i}
                                                    x1={x1}
                                                    y1={y1}
                                                    x2={x2}
                                                    y2={y2}
                                                    strokeWidth={TICK_W}
                                                    strokeLinecap="round"
                                                    className={arcClass(k)}
                                                    style={k === null ? undefined : colors[k]?.style}
                                                />
                                            ))}
                                        </g>
                                    ) : (
                                        <g key={r} strokeWidth={ring.corner * 2} strokeLinejoin="round">
                                            {ring.track && <path d={ring.track} className={arcClass(null)} />}
                                            {ring.segments.map(({ k, d }) =>
                                                d && <path key={k} d={d} className={arcClass(k)} style={colors[k]?.style} />
                                            )}
                                        </g>
                                    )
                                )}
                            </g>
                        </g>
                    </svg>

                    <div className="chart__radial-center">
                        <strong className="chart__radial-value">
                            {formatValue(rolled, isHovering ? hovered : undefined, isHovering ? series[hovered] : undefined)}
                        </strong>
                        {label && <small className="chart__radial-label">{label}</small>}
                    </div>
                </div>
            </div>
        </div>
    );
};

/* ---------- horizontal bar ---------- */

const LABEL_GAP = 6; // px kept between neighbouring marker labels
const SEG_TICK_W = 5; // px, target width of a tick in `segmented`
const SEG_TICK_GAP = 8; // px between ticks (keep in sync with the scss)

// Places marker labels inside [0, W] without overlapping. items: [{ k, x, w, size }] in
// visual px (x = where the marker line is). Returns Map(k -> px shift for the label).
// Labels that cannot all fit are dropped, smallest segment first, and are missing from the map.
const layoutLabels = (items, W) => {
    let list = [...items].sort((a, b) => a.x - b.x);
    const needed = (l) => l.reduce((a, i) => a + i.w, 0) + LABEL_GAP * Math.max(l.length - 1, 0);
    while (list.length > 1 && needed(list) > W) {
        const drop = list.reduce((m, i) => (i.size < m.size ? i : m), list[0]);
        list = list.filter((i) => i !== drop);
    }
    const left = list.map((i) => Math.min(Math.max(i.x - i.w / 2, 0), Math.max(W - i.w, 0)));
    for (let i = 1; i < list.length; i++) left[i] = Math.max(left[i], left[i - 1] + list[i - 1].w + LABEL_GAP);
    if (list.length) {
        const last = list.length - 1;
        left[last] = Math.min(left[last], Math.max(W - list[last].w, 0));
    }
    for (let i = list.length - 2; i >= 0; i--) left[i] = Math.min(left[i], left[i + 1] - list[i].w - LABEL_GAP);
    return new Map(list.map((i, n) => [i.k, left[n] + i.w / 2 - i.x]));
};

// One bar made of the segments in `items` ([{ s: series, color }]).
const HBarRow = ({
    items,
    segmented = false,
    max, // value that fills the whole bar (defaults to the total)
    formatValue = (v, k, percent) => `${Math.round(percent)}%`, // (value, segmentIndex, percentOfScale, series)
    showMarker = true, // hover marker + segment highlight; false = no hover effects, no reserved space
}) => {
    const rootRef = useRef(null);
    const trackRef = useRef(null);
    const pointerX = useRef(null); // last pointer position, to re-pick when segments move
    const segmentsRef = useRef([]);
    const labelRefs = useRef({});
    const [hovered, setHovered] = useState(null);
    const [pinned, setPinned] = useState(false);
    const [metrics, setMetrics] = useState({ W: 0, segGap: 0, widths: {} });
    const rtl = useIsRtl(rootRef);

    const stacked = items.length > 1;
    const valuesKey = items.map((i) => sumOf(i.s.data)).join(',');
    const values = useMemo(() => valuesKey.split(',').map((v) => Math.max(0, Number(v) || 0)), [valuesKey]);

    const total = values.reduce((a, b) => a + b, 0);
    const scale = Math.max(max ?? total, total) || 1;

    // scale first, then the segment values (same trick as the radial chart)
    const animated = useTweenedNumbers([scale, ...values]);

    // positions in % of the bar, from the inline start
    const { segments, rest } = useMemo(() => {
        const drawScale = animated[0] || 1;
        let acc = 0;
        const out = [];
        animated.slice(1).forEach((v, k) => {
            if (v <= 0.0001) return;
            const start = acc;
            acc += v;
            out.push({
                k,
                start: (start / drawScale) * 100,
                size: (v / drawScale) * 100,
                capStart: start <= 1e-9,
                capEnd: acc >= drawScale - 1e-9,
            });
        });
        const remainder =
            acc < drawScale - 1e-9
                ? {
                    start: (acc / drawScale) * 100,
                    size: 100 - (acc / drawScale) * 100,
                    capStart: acc <= 1e-9,
                    capEnd: true,
                }
                : null;
        return { segments: out, rest: remainder };
    }, [animated]);

    segmentsRef.current = segments;

    // which segment is under this x position (accounts for rtl)
    const pick = useCallback(
        (clientX) => {
            const el = trackRef.current;
            if (!el) return null;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0) return null;
            const raw = ((clientX - rect.left) / rect.width) * 100;
            const pct = rtl ? 100 - raw : raw;
            const hit = segmentsRef.current.find((s) => pct >= s.start && pct <= s.start + s.size);
            return hit ? hit.k : null;
        },
        [rtl]
    );

    const isHovering = stacked && hovered !== null && values[hovered] > 0;
    const level = (k) => (isHovering ? (k === hovered ? 0 : MAX_BAR_LEVEL) : IDLE_BAR_LEVEL);
    const colorClass = (k) => items[k]?.color.className ?? '';
    const colorStyle = (k) => items[k]?.color.style;

    const move = (e) => {
        if (!stacked) return;
        pointerX.current = e.clientX;
        setHovered(pick(e.clientX));
        setPinned(e.pointerType === 'touch');
    };
    const leave = useCallback((e) => {
        if (e.pointerType === 'touch') return; // touch stays pinned
        pointerX.current = null;
        setHovered(null);
    }, []);
    const dismiss = useCallback(() => {
        pointerX.current = null;
        setHovered(null);
        setPinned(false);
    }, []);
    usePinnedDismiss(rootRef, pinned, dismiss);

    // segments move while values tween: re-pick under the resting pointer
    useLayoutEffect(() => {
        if (!stacked || pointerX.current === null) return;
        setHovered(pick(pointerX.current));
    }, [segments, stacked, pick]);

    // track width, segment gap and label widths, for label placement
    const measure = useCallback(() => {
        const track = trackRef.current;
        if (!track) return;
        const W = track.clientWidth;
        const segGap = parseFloat(getComputedStyle(track).getPropertyValue('--chart-seg-gap')) || 0;
        const widths = {};
        Object.entries(labelRefs.current).forEach(([k, el]) => {
            if (el) widths[k] = el.offsetWidth;
        });
        setMetrics((prev) => {
            const keys = Object.keys(widths);
            const same =
                prev.W === W &&
                prev.segGap === segGap &&
                keys.length === Object.keys(prev.widths).length &&
                keys.every((k) => prev.widths[k] === widths[k]);
            return same ? prev : { W, segGap, widths };
        });
    }, []);

    useLayoutEffect(measure); // label text can change on every render
    useEffect(() => {
        const track = trackRef.current;
        if (!track) return undefined;
        const ro = new ResizeObserver(measure);
        ro.observe(track);
        return () => ro.disconnect();
    }, [measure]);

    // the gap between neighbours is split in half on each side of a joint
    const fillStyle = (s) => ({
        marginInlineStart: s.capStart ? 0 : 'calc(var(--chart-seg-gap) / 2)',
        marginInlineEnd: s.capEnd ? 0 : 'calc(var(--chart-seg-gap) / 2)',
    });
    const slotStyle = (s) => ({ insetInlineStart: `${s.start}%`, width: `${s.size}%` });
    const percentOf = (k) => (values[k] / scale) * 100;

    // markers that exist, and the ones allowed to show right now
    const markerSegs = segments.filter((s) => s.k < values.length);
    // all markers show at rest; while a segment is hovered, only its marker stays
    const wanted = (k) => !stacked || !isHovering || hovered === k;

    // where each label goes, so that labels never overlap or leave the track
    const placement = (() => {
        const { W, segGap, widths } = metrics;
        const cands = markerSegs.filter((s) => wanted(s.k));
        if (W === 0) return new Map(cands.map((s) => [s.k, 0]));
        return layoutLabels(
            cands.map((s) => {
                const end = ((s.start + s.size) / 100) * W - (s.capEnd || segmented ? 0 : segGap / 2);
                return { k: s.k, x: rtl ? W - end : end, w: widths[s.k] ?? 0, size: s.size };
            }),
            W
        );
    })();

    // segmented: how many ticks fit, and which segment each one belongs to (null = unfilled)
    const tickCount =
        metrics.W > 0
            ? Math.max(1, Math.floor((metrics.W + SEG_TICK_GAP) / (SEG_TICK_W + SEG_TICK_GAP)))
            : 24;
    const ticks = segmented
        ? Array.from({ length: tickCount }, (_, i) => {
            const c = ((i + 0.5) / tickCount) * 100;
            const hit = segments.find((s) => c >= s.start && c < s.start + s.size);
            return { i, k: hit ? hit.k : null };
        })
        : EMPTY;

    return (
        <div ref={rootRef} className={`chart chart--hbar ${segmented ? 'chart--segmented' : ''} ${showMarker ? '' : 'chart--no-marker'}`.trim()}>
            <div className="chart__hbar">
                <div className="chart__hbar-plot">
                    <div
                        ref={trackRef}
                        className="chart__hbar-track"
                        onPointerMove={move}
                        onPointerDown={move}
                        onPointerLeave={stacked ? leave : undefined}
                    >
                        {segmented && (
                            <div className="chart__hbar-ticks" aria-hidden="true">
                                {ticks.map(({ i, k }) => (
                                    <i
                                        key={i}
                                        style={k === null ? undefined : colorStyle(k)}
                                        className={
                                            k === null
                                                ? 'chart__hbar-tick chart__hbar-tick--track'
                                                : `chart__hbar-tick chart__hbar-tick--l${level(k)} ${colorClass(k)}`.trim()
                                        }
                                    />
                                ))}
                            </div>
                        )}

                        {!segmented && rest && (
                            <span className="chart__hbar-slot" style={slotStyle(rest)}>
                                <i className="chart__hbar-fill chart__hbar-fill--track" style={fillStyle(rest)} />
                            </span>
                        )}

                        {/* each slot spans its bar AND the marker zone above it, so the zone is the hover area.
                            In segmented mode the slots stay as invisible hover zones. */}
                        {segments.map((s) => (
                            <span key={s.k} className="chart__hbar-slot" style={slotStyle(s)}>
                                {!segmented && (
                                    <i
                                        className={`chart__hbar-fill chart__hbar-fill--l${level(s.k)} ${colorClass(s.k)}`.trim()}
                                        style={{ ...fillStyle(s), ...colorStyle(s.k) }}
                                    />
                                )}
                            </span>
                        ))}

                        {/* marker at the end of each bar */}
                        {showMarker && markerSegs.map((s) => {
                            const end = s.start + s.size; // % from the inline start
                            const shift = placement.get(s.k);
                            const visible = wanted(s.k) && shift !== undefined;
                            return (
                                <div
                                    key={`marker-${s.k}`}
                                    className={`chart__marker chart__marker--end ${visible ? 'chart__marker--visible' : ''}`.trim()}
                                    style={{
                                        // the fill ends half a gap before the slot ends, unless it is the last one
                                        '--chart-end-gap': s.capEnd || segmented ? '0px' : 'calc(var(--chart-seg-gap) / 2)',
                                        insetInlineEnd: `calc(${100 - end}% + var(--chart-end-gap))`,
                                    }}
                                    aria-hidden="true"
                                >
                                    <small
                                        ref={(el) => {
                                            labelRefs.current[s.k] = el;
                                        }}
                                        className="chart__marker-label"
                                        style={{ transform: `translateX(${shift ?? 0}px)` }}
                                    >
                                        {formatValue(values[s.k], s.k, percentOf(s.k), items[s.k]?.s)}
                                    </small>
                                    <i className="chart__marker-line" />
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
};

// Series that share a `stack` id become one bar; series without one get a bar each.
// Several stack groups produce several rows.
const HBarChart = ({ series: seriesProp = EMPTY, segmented = false, max, formatValue, showMarker = true, className = '' }) => {
    const series = useNormalizedSeries(seriesProp);
    const multi = series.length > 1;

    const rows = useMemo(() => {
        const list = [];
        const byStack = new Map();
        series.forEach((s, k) => {
            const item = { s, color: resolveColor(s.color, k, multi) };
            if (s.stack === undefined) {
                list.push([item]);
                return;
            }
            let row = byStack.get(s.stack);
            if (!row) {
                row = [];
                byStack.set(s.stack, row);
                list.push(row);
            }
            row.push(item);
        });
        return list;
    }, [series, multi]);

    return (
        <div className={`chart__hbar-rows ${className}`.trim()}>
            {rows.map((items, r) => (
                <HBarRow key={r} items={items} segmented={segmented} showMarker={showMarker} max={max} formatValue={formatValue} />
            ))}
        </div>
    );
};

/* ---------- bar / area / line ---------- */

const CartesianChart = ({
    chartType = 'bar', // default renderer: 'bar' | 'area' | 'line'
    series: seriesProp = EMPTY,
    mixed = false, // let each series pick its own `type`
    smooth = true, // line / area: curved segments (false = straight lines)
    headroom = 1, // extra grid rows above the data, so the hover marker clears the card title
    showXGrid = false, // vertical dashed lines, one per x-axis label
    showYGrid = true, // horizontal dashed rows (the zero line of charts with negatives always stays)
    showCursor = true, // hover guides: a grid that is switched off still appears for the hovered point
    showAxisLine = true, // outline of the x and y axes (incl. the zero line with negatives)
    showMarker = true, // hover marker + point highlight; false = no hover effects, no reserved space
    formatValue = formatCompactNumber, // formats the hover value: (value, seriesIndex, series)
    formatYAxis = (v) => formatValue(v), // formats the y-axis labels
    showXAxis = true,
    showYAxis = false,
    brush = false, // range brush under the chart: drag the edges or the window to pick which points are shown
    className = '',
}) => {
    const gradientId = useId();
    const canvasRef = useRef(null);
    const dataRef = useRef(null); // inner layer: the canvas minus the marker headroom
    const rootRef = useRef(null);
    const [hovered, setHovered] = useState(null);
    const [width, setWidth] = useState(0);
    const [height, setHeight] = useState(0);
    const [topPx, setTopPx] = useState(0); // height of the marker zone above the canvas
    const [pinned, setPinned] = useState(false); // touch: marker stays until scroll / outside tap
    const rtl = useIsRtl(canvasRef);

    /* ----- series: normalized, with a renderer per series ----- */
    const allSeries = useNormalizedSeries(seriesProp);

    /* ----- brush: the visible window (indices into the full data) ----- */
    const brushRef = useRef(null);
    const dragRef = useRef(null);
    const [dragging, setDragging] = useState(false);
    const [sel, setSel] = useState(null); // zone being selected on the chart itself: { a, b } in px from the canvas edge
    const selRef = useRef(null);
    const [panning, setPanning] = useState(false); // the window is being dragged along (shift / middle button / two fingers)
    const panRef = useRef(null);
    const touchesRef = useRef(new Map()); // active touch pointers: id -> clientX
    const wheelAcc = useRef(0); // fractional points scrolled so far
    const liveRef = useRef(null); // latest values for the native wheel listener
    // end = Infinity means "follow the last point", so a window that touches the end keeps growing with new data
    const [win, setWin] = useState({ start: 0, end: Infinity });
    const fullCount = Math.max(0, ...allSeries.map((s) => s.data.length));
    const last = Math.max(fullCount - 1, 0);
    const minSpan = last >= 1 ? 1 : 0; // at least two points stay visible
    const lo = Math.max(0, Math.min(win.start, last - minSpan));
    const hi = Math.max(lo + minSpan, Math.min(win.end, last));
    const zoomed = brush && hi - lo < last; // only a zoomed window has somewhere to go

    const series = useMemo(() => {
        // numeric x with negatives runs from left to right, so sort before the brush cuts its window
        const xs = allSeries.flatMap((s) => s.data.map((p) => p.x));
        const ordered = xs.every((x) => typeof x === 'number') && xs.some((x) => x < 0)
            ? allSeries.map((s) => ({ ...s, data: [...s.data].sort((a, b) => a.x - b.x) }))
            : allSeries;
        return brush ? ordered.map((s) => ({ ...s, data: s.data.slice(lo, hi + 1) })) : ordered;
    }, [allSeries, brush, lo, hi]);
    const seriesCount = series.length;
    const multi = seriesCount > 1;

    const types = useMemo(
        () => series.map((s) => (mixed && CARTESIAN_TYPES.includes(s.type) ? s.type : chartType)),
        [series, mixed, chartType]
    );
    const hasBars = types.includes('bar');
    const hasCurves = types.some((t) => t !== 'bar');
    const signed = useMemo(() => signedXScale(series, hasBars), [series, hasBars]);
    // the x value of every column
    const colX = useMemo(
        () => series.reduce((a, s) => (s.data.length > a.length ? s.data : a), NO_POINTS).map((p) => p.x),
        [series]
    );
    const colors = useMemo(() => series.map((s, k) => resolveColor(s.color, k, multi)), [series, multi]);

    // equally long rows of numbers
    const rows = useMemo(() => {
        const length = Math.max(0, ...series.map((s) => s.data.length));
        return series.map((s) => Array.from({ length }, (_, i) => s.data[i]?.y ?? 0));
    }, [series]);
    const count = rows[0]?.length ?? 0;

    // bars: per-column width weight (1 = normal). New columns grow from 0, removed ones shrink to 0.
    const weights = useTweenedNumbers(hasBars ? Array.from({ length: count }, () => 1) : EMPTY, 300);
    const colCount = hasBars ? Math.max(count, weights.length) : count;
    const colW = Array.from({ length: colCount }, (_, i) => weights[i] ?? 0);

    // removed columns keep their last values while they shrink away
    const heldRef = useRef(rows);
    const barRows = rows.map((row, k) =>
        Array.from({ length: colCount }, (_, i) => (i < count ? row[i] : heldRef.current[k]?.[i] ?? 0))
    );
    heldRef.current = barRows;

    // any value below zero? then the x axis moves to the middle of the plot
    const hasNeg = useMemo(() => rows.some((r) => r.some((v) => v < 0)), [rows]);

    // Bars: every stack group is one slot, and every unstacked bar series is a slot of its own.
    // Slots sit side by side inside a column; the members of a slot stack on top of each other.
    const barSlots = useMemo(() => {
        const slots = [];
        const byStack = new Map();
        series.forEach((s, k) => {
            if (types[k] !== 'bar') return;
            if (s.stack === undefined) {
                slots.push({ members: [k] });
                return;
            }
            let slot = byStack.get(s.stack);
            if (!slot) {
                slot = { members: [] };
                byStack.set(s.stack, slot);
                slots.push(slot);
            }
            slot.members.push(k);
        });
        return slots;
    }, [series, types]);

    // tops: where each curve series ends at point i. Area series of one stack group accumulate
    // (running total per group); everything else uses its own value. With negatives, areas are
    // layered instead, because a running total of mixed signs makes the series cross and cover each other.
    // extents: how far the data reaches from zero (drives the scale).
    // highs: how high the bars reach above zero (where the marker goes).
    const { tops, extents, highs } = useMemo(() => {
        const running = new Map();
        const t = rows.map((row, k) => {
            const key = series[k].stack;
            if (types[k] !== 'area' || key === undefined || hasNeg) return row;
            const acc = running.get(key) ?? new Array(count).fill(0);
            running.set(key, acc);
            return row.map((v, i) => (acc[i] += v));
        });
        const ext = new Array(count).fill(0);
        const hi = new Array(count).fill(0);
        for (let i = 0; i < count; i++) {
            series.forEach((_, k) => {
                if (types[k] !== 'bar') ext[i] = Math.max(ext[i], Math.abs(t[k][i]));
            });
            barSlots.forEach(({ members }) => {
                // positive and negative segments stack separately
                let pos = 0;
                let neg = 0;
                members.forEach((k) => {
                    const v = rows[k][i];
                    if (v >= 0) pos += v;
                    else neg -= v;
                });
                ext[i] = Math.max(ext[i], pos, neg);
                hi[i] = Math.max(hi[i], pos);
            });
        }
        return { tops: t, extents: ext, highs: hi };
    }, [rows, series, types, barSlots, count, hasNeg]);

    // how many grid rows fit: never more than 4, never tighter than MIN_ROW_PX.
    // With negatives each half of the plot (above / below zero) gets its own rows.
    const rowsFit = useMemo(() => {
        if (height <= 0) return 4; // not measured yet
        const room = hasNeg ? height / 2 : height;
        return Math.max(1, Math.min(4, Math.floor(room / MIN_ROW_PX)));
    }, [height, hasNeg]);

    // with negatives, leave ~10% of headroom so the extreme values never touch the plot's edges
    const { niceMax, ticks } = useMemo(
        () => buildScale(
            hasNeg && showMarker ? extents.map((v) => v * 1.1) : extents,
            hasNeg ? Math.min(2, rowsFit) : rowsFit,
            showMarker ? headroom : 0,
            !showMarker
        ),
        [extents, hasNeg, rowsFit, headroom, showMarker]
    );

    // with negatives the scale runs from -niceMax to niceMax, so zero sits in the middle
    const span = hasNeg ? niceMax * 2 : niceMax;
    const zero = hasNeg ? 50 : 0; // % from the bottom of the plot where the value 0 is
    const zeroY = 100 - zero; // the same, measured from the top (svg / marker y)
    const yOf = useCallback((v) => 100 - (zero + (v / span) * 100), [zero, span]);

    // one extra row past the scale, filling the marker zone: the next step, faded
    const extra = useMemo(() => {
        const step = ticks[0];
        if (!step || height <= 0 || topPx <= 0) return null;
        // skip it if one step is taller than the zone, or it would run into the card header
        if ((step / span) * height > topPx) return null;
        const value = niceMax + step;
        return { value, offset: (value / span) * 100 };
    }, [ticks, span, height, topPx, niceMax]);

    useEffect(() => {
        const el = dataRef.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(([entry]) => {
            setWidth(entry.contentRect.width);
            setHeight(entry.contentRect.height);
            setTopPx(el.offsetTop); // headroom above the data, inside the canvas
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const isHovering = showMarker && hovered !== null && hovered < count && !sel && !panning;

    const GROUP_GAP = 'var(--chart-group-gap)';
    const slotCount = Math.max(1, barSlots.length);
    const singleBar = seriesCount === 1 && types[0] === 'bar'; // one marker above the bar
    const markerRows = singleBar ? 1 : Math.max(1, seriesCount);
    const slotOf = (j) => (rtl ? slotCount - 1 - j : j); // visual position inside a column
    const subWidth = `((100% - ${slotCount - 1} * ${GROUP_GAP}) / ${slotCount})`; // one slot, relative to its column

    /* ----- pointer handling: find the bar / point nearest the pointer ----- */

    // index of the bar / point nearest this x position
    const indexAt = useCallback(
        (clientX) => {
            const el = canvasRef.current;
            if (!el || count === 0) return null;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0) return null;
            const raw = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
            const ratio = rtl ? 1 - raw : raw; // index 0 is on the right in rtl
            if (signed) {
                const far = (i) => Math.abs(signed.at(colX[i]) - ratio);
                return colX.reduce((best, _, i) => (far(i) < far(best) ? i : best), 0);
            }
            return hasBars
                ? Math.min(Math.floor(ratio * count), count - 1)
                : Math.round(ratio * (count - 1));
        },
        [hasBars, count, rtl, signed, colX]
    );

    const handlePointer = useCallback(
        (e) => {
            const index = indexAt(e.clientX);
            if (index === null) return;
            setHovered(index);
            setPinned(e.pointerType === 'touch');
        },
        [indexAt]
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
    usePinnedDismiss(rootRef, pinned, dismiss);

    /* ----- geometry (all in % of the plot) ----- */

    // In mixed charts the curves follow the bar centres, so lines and bars line up.
    const xAt = useCallback(
        (i) => {
            const x = signed
                ? signed.at(colX[i]) * 100
                : hasBars
                    ? ((i + 0.5) / count) * 100
                    : count > 1
                        ? (i / (count - 1)) * 100
                        : 50;
            return rtl ? 100 - x : x;
        },
        [hasBars, count, rtl, signed, colX]
    );

    // CSS `left` of a bar / point centre. Bars follow the (animated) column weights.
    const leftAt = (i) => {
        if (!hasBars || signed) return `${xAt(i)}%`;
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

    // one array of points per series (empty for bar series), at the top edge of that series
    const points = useMemo(
        () =>
            tops.map((top, k) =>
                types[k] === 'bar'
                    ? NO_POINTS
                    : top.map((v, i) => {
                        const y = yOf(v);
                        return { x: xAt(i), y: Number.isFinite(y) ? y : 100 - zero };
                    })
            ),
        [tops, types, yOf, xAt, zero]
    );

    // curves are drawn from the tweened points; bars animate via CSS instead
    const [tweened, animating] = useTweenedPoints(hasCurves ? points : NO_POINTS, rtl);
    // the tween lags one render behind: never read more series than exist now
    const shown = hasCurves ? Array.from({ length: seriesCount }, (_, k) => tweened[k] ?? NO_POINTS) : NO_POINTS;

    /* ----- x axis labels, thinned so they never overlap ----- */

    const axisLabels = useMemo(() => {
        // x-axis labels come from the `x` of the data points (first series that has one)
        const all = Array.from({ length: count }, (_, i) => {
            const hit = series.find((s) => s.data[i]?.x !== undefined);
            return hit ? hit.data[i].x : i;
        });
        const slot = width > 0 && count > 0 ? width / count : MIN_LABEL_SPACING;
        const every = Math.max(1, Math.ceil(MIN_LABEL_SPACING / slot));
        return all.map((label, i) => ({ label, i })).filter(({ i }) => i % every === 0);
    }, [count, series, width]);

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

    // a lone bar series: one marker above the hovered bar (a negative bar keeps it above the axis)
    const barMarker =
        singleBar && markerIndex < count
            ? { value: rows[0][markerIndex], y: Math.min(yOf(rows[0][markerIndex]), zeroY) }
            : null;

    // everything else: a single marker above the highest thing at this index, listing every series
    const curveMarker = (() => {
        if (singleBar || markerIndex >= count || seriesCount === 0) return null;
        const ys = [];
        let px = null;
        shown.forEach((pts, k) => {
            const p = types[k] !== 'bar' ? pts[markerIndex] : null;
            if (!p) return;
            ys.push(p.y);
            if (px === null) px = p.x;
        });
        if (barSlots.length) ys.push(yOf(highs[markerIndex]));
        if (!ys.length) return null;
        return {
            left: hasBars ? leftAt(markerIndex) : `${px ?? 50}%`, // bars: account for the gap between columns
            y: Math.min(...ys),
            items: rows.map((row, k) => ({ k, value: row[markerIndex] })),
        };
    })();

    // vertical guide: from the highest point at the hovered index down to the x axis
    const cursor = barMarker
        ? { left: leftAt(markerIndex), y: barMarker.y }
        : curveMarker
            ? { left: curveMarker.left, y: curveMarker.y }
            : null;

    // y positions (in %) of the points at the hovered index: one row each for the horizontal hover guide
    const guideYs = (() => {
        if (markerIndex >= count) return [];
        const ys = [];
        shown.forEach((pts, k) => {
            const p = types[k] !== 'bar' ? pts[markerIndex] : null;
            if (p) ys.push(p.y);
        });
        if (barSlots.length) ys.push(Math.min(yOf(highs[markerIndex]), zeroY));
        return [...new Set(ys.map((y) => +y.toFixed(2)))];
    })();

    const markerClass = [
        'chart__marker',
        isHovering && active ? 'chart__marker--visible' : '',
        animating ? 'chart__marker--follow' : '',
    ].join(' ').trim();

    const LINE_GLOW_RADIUS = 100; // % of the plot width over which the highlight fades into the line color

    /* ----- brush ----- */

    const setWindow = (a, b) => setWin({ start: a, end: b >= last ? Infinity : b });
    const clampTo = (v, a, b) => Math.min(Math.max(v, a), b);

    // index under this x position (accounts for rtl)
    const brushIndexAt = (clientX) => {
        const el = brushRef.current;
        if (!el) return 0;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0) return 0;
        const f = clampTo((clientX - rect.left) / rect.width, 0, 1);
        const v = rtl ? 1 - f : f;
        // with bars the strip has one column per point, otherwise points sit on the edges
        return hasBars ? clampTo(Math.floor(v * fullCount), 0, last) : Math.round(v * last);
    };

    const onBrushDown = (e) => {
        if (!brush || last < 1) return;
        const part = e.target.dataset?.part;
        const i = brushIndexAt(e.clientX);
        if (part === 'start' || part === 'end') {
            dragRef.current = { part };
        } else if (part === 'window') {
            dragRef.current = { part, from: i, lo, hi };
        } else {
            // a click on the track centres the window there, and the drag carries on from it
            const size = hi - lo;
            const nl = clampTo(i - Math.round(size / 2), 0, last - size);
            setWindow(nl, nl + size);
            dragRef.current = { part: 'window', from: i, lo: nl, hi: nl + size };
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        e.preventDefault();
    };

    const onBrushMove = (e) => {
        const d = dragRef.current;
        if (!d) return;
        const i = brushIndexAt(e.clientX);
        if (d.part === 'start') setWindow(clampTo(i, 0, hi - 1), hi);
        else if (d.part === 'end') setWindow(lo, clampTo(i, lo + 1, last));
        else {
            const size = d.hi - d.lo;
            const nl = clampTo(d.lo + (i - d.from), 0, last - size);
            setWindow(nl, nl + size);
        }
    };

    const onBrushUp = (e) => {
        if (!dragRef.current) return;
        dragRef.current = null;
        setDragging(false);
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    };

    const onBrushKey = (e) => {
        const part = e.target.dataset?.part;
        const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!part || !dir || last < 1) return;
        e.preventDefault();
        const d = rtl ? -dir : dir;
        if (part === 'start') setWindow(clampTo(lo + d, 0, hi - 1), hi);
        else if (part === 'end') setWindow(lo, clampTo(hi + d, lo + 1, last));
        else {
            const size = hi - lo;
            const nl = clampTo(lo + d, 0, last - size);
            setWindow(nl, nl + size);
        }
    };

    // the whole data drawn like the chart itself (bars, lines, areas, stacks), just smaller
    const brushShapes = useMemo(() => {
        if (!brush || fullCount < 1) return null;
        const n = fullCount;
        const full = allSeries.map((s) => Array.from({ length: n }, (_, i) => s.data[i]?.y ?? 0));
        const anyNeg = full.some((r) => r.some((v) => v < 0));
        const running = new Map();
        const tops = full.map((row, k) => {
            const key = allSeries[k].stack;
            if (types[k] !== 'area' || key === undefined || anyNeg) return row;
            const acc = running.get(key) ?? new Array(n).fill(0);
            running.set(key, acc);
            return row.map((v, i) => (acc[i] += v));
        });

        let min = 0;
        let max = 0;
        for (let i = 0; i < n; i++) {
            allSeries.forEach((_, k) => {
                if (types[k] === 'bar') return;
                min = Math.min(min, tops[k][i]);
                max = Math.max(max, tops[k][i]);
            });
            barSlots.forEach(({ members }) => {
                let pos = 0;
                let neg = 0;
                members.forEach((k) => {
                    const v = full[k][i];
                    if (v >= 0) pos += v;
                    else neg += v;
                });
                max = Math.max(max, pos);
                min = Math.min(min, neg);
            });
        }
        const range = max - min || 1;
        const y = (v) => 94 - ((v - min) / range) * 88; // 6% padding above and below
        const y0 = y(0);
        const xOf = (i) => (hasBars ? ((i + 0.5) / n) * 100 : last > 0 ? (i / last) * 100 : 50);

        const bars = [];
        if (barSlots.length) {
            const colW = 100 / n;
            const slotW = (colW * 0.72) / barSlots.length;
            for (let i = 0; i < n; i++) {
                barSlots.forEach(({ members }, j) => {
                    const x = i * colW + colW * 0.14 + j * slotW;
                    let pos = 0;
                    let neg = 0;
                    members.forEach((k) => {
                        const v = full[k][i];
                        if (v >= 0) {
                            bars.push({ k, x, w: slotW, y: y(pos + v), h: Math.max(0, y(pos) - y(pos + v)) });
                            pos += v;
                        } else {
                            bars.push({ k, x, w: slotW, y: y(neg), h: Math.max(0, y(neg + v) - y(neg)) });
                            neg += v;
                        }
                    });
                });
            }
        }

        // upper series first, so the lower ones sit on top (same as the chart)
        const curves = [];
        tops.forEach((top, k) => {
            if (types[k] === 'bar') return;
            const pts = top.map((v, i) => ({ x: xOf(i), y: y(v) }));
            const line = buildSmoothPath(pts, smooth ? 0.18 : 0);
            const area = line && types[k] === 'area' ? `${line} L ${pts[pts.length - 1].x} ${y0} L ${pts[0].x} ${y0} Z` : null;
            curves.push({ k, line, area, dashed: types[k] === 'line' && allSeries[k].dashed });
        });
        curves.reverse();

        return { bars, curves };
    }, [allSeries, brush, fullCount, last, types, barSlots, hasBars, smooth]);

    // the window, in % of the strip
    const brushLeft = hasBars ? (lo / Math.max(fullCount, 1)) * 100 : last > 0 ? (lo / last) * 100 : 0;
    const brushRight = hasBars ? (1 - (hi + 1) / Math.max(fullCount, 1)) * 100 : last > 0 ? (1 - hi / last) * 100 : 0;

    /* ----- select a zone on the chart itself (only with a brush) ----- */

    // px per point, to turn a movement into a number of points
    const perPoint = count > 1 && width > 0 ? width / (hasBars ? count : count - 1) : Math.max(width, 1);
    liveRef.current = { brush, zoomed, lo, hi, last, rtl, perPoint };

    // moves the window by `shift` points (positive = later data), keeping its size
    const shiftWindow = (from, shift) => {
        const size = from.hi - from.lo;
        const nl = clampTo(from.lo + shift, 0, last - size);
        setWindow(nl, nl + size);
        return nl;
    };

    // scroll sideways (trackpad / shift + wheel) over the chart or the brush to move the window
    useEffect(() => {
        const onWheel = (e) => {
            const v = liveRef.current;
            if (!v || !v.brush || !v.zoomed) return;
            let d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
            if (!d) return; // plain vertical scroll still scrolls the page
            if (e.deltaMode === 1) d *= 16;
            else if (e.deltaMode === 2) d *= e.currentTarget.clientWidth;
            e.preventDefault();
            wheelAcc.current += (v.rtl ? -d : d) / v.perPoint;
            const step = Math.trunc(wheelAcc.current);
            if (!step) return;
            wheelAcc.current -= step;
            const size = v.hi - v.lo;
            const nl = Math.min(Math.max(v.lo + step, 0), v.last - size);
            v.lo = nl; // keep it current until the next render, so quick wheel events add up
            v.hi = nl + size;
            setWin({ start: nl, end: nl + size >= v.last ? Infinity : nl + size });
        };
        const els = [canvasRef.current, brushRef.current].filter(Boolean);
        els.forEach((el) => el.addEventListener('wheel', onWheel, { passive: false }));
        return () => els.forEach((el) => el.removeEventListener('wheel', onWheel));
    }, []);

    const touchMid = () => {
        const xs = [...touchesRef.current.values()];
        return xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1);
    };

    const startPan = (x) => {
        selRef.current = null; // a pan replaces any selection in progress
        setSel(null);
        setHovered(null);
        panRef.current = { x0: x, lo, hi };
        setPanning(true);
    };

    const endPan = (e) => {
        panRef.current = null;
        setPanning(false);
        if (e?.currentTarget?.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    };

    const onCanvasDown = (e) => {
        if (e.pointerType === 'touch') {
            touchesRef.current.set(e.pointerId, e.clientX);
            // two fingers: drag the window along
            if (zoomed && touchesRef.current.size >= 2) {
                startPan(touchMid());
                return;
            }
        } else if (zoomed && (e.shiftKey || e.button === 1)) {
            // shift + drag or middle button: drag the window along
            e.currentTarget.setPointerCapture(e.pointerId);
            startPan(e.clientX);
            e.preventDefault();
            return;
        }

        handlePointer(e);
        if (!brush || count < 2 || e.button > 0) return;
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;
        selRef.current = { x0: e.clientX, left: rect.left, width: rect.width, moved: false };
    };

    const onCanvasMove = (e) => {
        if (e.pointerType === 'touch' && touchesRef.current.has(e.pointerId)) {
            touchesRef.current.set(e.pointerId, e.clientX);
        }

        const p = panRef.current;
        if (p) {
            // dragging the content right shows earlier data, so the window moves the other way
            const x = e.pointerType === 'touch' ? touchMid() : e.clientX;
            const points = (x - p.x0) / perPoint;
            shiftWindow(p, Math.round(rtl ? points : -points));
            return;
        }

        handlePointer(e);
        const s = selRef.current;
        if (!s) return;
        if (!s.moved) {
            if (Math.abs(e.clientX - s.x0) < 4) return; // a click is not a selection
            s.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
        }
        setSel({ a: clampTo(s.x0 - s.left, 0, s.width), b: clampTo(e.clientX - s.left, 0, s.width) });
    };

    const endSelect = (e, commit) => {
        const s = selRef.current;
        selRef.current = null;
        if (!s) return;
        setSel(null);
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        if (!commit || !s.moved) return;
        const i0 = indexAt(s.x0);
        const i1 = indexAt(e.clientX);
        if (i0 === null || i1 === null) return;
        const from = Math.min(i0, i1);
        const to = Math.max(i0, i1);
        if (to > from) setWindow(lo + from, lo + to); // indices are relative to the visible window
    };

    const onCanvasUp = (e, commit) => {
        if (e.pointerType === 'touch') {
            touchesRef.current.delete(e.pointerId);
            if (panRef.current && touchesRef.current.size < 2) endPan(e);
        } else if (panRef.current) {
            endPan(e);
        }
        endSelect(e, commit);
    };


    /* ----- renderers ----- */

    const renderBars = () => (
        <div className="chart__bars">
            {Array.from({ length: colCount }, (_, i) => {
                if (signed && i >= count) return null;
                const w = colW[i];
                const level = isHovering ? Math.min(Math.abs(i - hovered), MAX_BAR_LEVEL) : IDLE_BAR_LEVEL;
                const dir = rtl ? -1 : 1;
                const push = !isHovering || i === hovered ? 0 : (i < hovered ? -BAR_PUSH : BAR_PUSH) * dir;

                return (
                    <span
                        key={i}
                        className="chart__col"
                        style={{
                            flex: `${w} 1 0`,
                            // the gap before a column shrinks with its weight
                            marginInlineStart: i === 0 ? 0 : `calc(${w} * var(--chart-bar-gap))`,
                            transform: `translateX(${push}px)`,
                            // signed x: each column sits on its value instead of in the flex row
                            ...(signed && {
                                position: 'absolute',
                                marginInlineStart: 0,
                                left: `calc(${xAt(i) - (signed.step / signed.span) * 50}% + var(--chart-bar-gap) / 2)`,
                                width: `calc(${(signed.step / signed.span) * 100}% - var(--chart-bar-gap))`,
                            }),
                        }}
                    >
                        {barSlots.map(({ members }, j) => {
                            let above = 0; // height used by the segments above the axis
                            let underneath = 0; // height used by the segments below the axis

                            return (
                                <span
                                    key={j}
                                    className="chart__slot"
                                    style={{
                                        width: `calc${subWidth}`,
                                        left: `calc(${slotOf(j)} * (${subWidth} + ${GROUP_GAP}))`,
                                    }}
                                >
                                    {members.map((k) => {
                                        const value = barRows[k][i];
                                        const negative = value < 0;
                                        const height = ((Math.abs(value) * w) / span) * 100;

                                        // the gap between segments is taken from the outer segment of each side
                                        const used = negative ? underneath : above;
                                        const gap = used > 0 && !hasNeg ? 'var(--chart-seg-gap)' : '0px';
                                        const edge = negative ? zero - underneath - height : zero + above; // bottom edge, in %
                                        if (negative) underneath += height;
                                        else above += height;

                                        return (
                                            <span
                                                key={k}
                                                className={`chart__bar chart__bar--l${level} ${colors[k].className}`.trim()}
                                                style={{
                                                    ...colors[k].style,
                                                    bottom: `calc(${edge}% + ${negative ? '0px' : gap})`,
                                                    height: `calc(${height}% - ${gap})`,
                                                }}
                                            />
                                        );
                                    })}
                                </span>
                            );
                        })}
                    </span>
                );
            })}
        </div>
    );

    // area = line + gradient fill, line = just the stroke (optionally dashed).
    // Upper series are drawn first so the lower ones sit on top of them.
    const renderCurves = () => (
        <svg className="chart__area" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {shown
                .map((pts, k) => ({ pts, k }))
                .filter(({ pts, k }) => types[k] !== 'bar' && pts.length > 0)
                .reverse()
                .map(({ pts, k }) => {
                    const filled = types[k] === 'area';
                    const dashed = types[k] === 'line' && series[k].dashed;
                    const line = buildSmoothPath(pts, smooth ? 0.18 : 0);
                    const id = `${gradientId}-${k}`;
                    const first = pts[0];
                    const last = pts[pts.length - 1];
                    const lineId = `${id}-line`;
                    const maskId = `${id}-mask`;
                    const area = `${line} L ${last.x} ${zeroY} L ${first.x} ${zeroY} Z`;
                    // markerIndex keeps its last value after the pointer leaves, so the glow fades out in place
                    const gx = xAt(Math.min(markerIndex, count - 1));
                    const stopAt = (v) => `${Math.min(100, Math.max(0, v))}%`;
                    const dim = `chart__lstop chart__lstop--dim ${isHovering ? '' : 'chart__lstop--idle'}`.trim();
                    return (
                        <g key={k} className={colors[k].className || undefined} style={colors[k].style}>
                            <defs>
                                <linearGradient id={lineId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="0">
                                    <stop className={dim} offset="0%" />
                                    <stop className={dim} offset={stopAt(gx - LINE_GLOW_RADIUS)} />
                                    <stop className="chart__lstop" offset={stopAt(gx)} />
                                    <stop className={dim} offset={stopAt(gx + LINE_GLOW_RADIUS)} />
                                    <stop className={dim} offset="100%" />
                                </linearGradient>
                            </defs>
                            {filled && (
                                <defs>
                                    {hasNeg ? (
                                        // fades toward the axis on both sides of it
                                        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">
                                            <stop className="chart__stop chart__stop--top" offset="0%" />
                                            <stop className="chart__stop chart__stop--bottom" offset={`${zeroY}%`} />
                                            <stop className="chart__stop chart__stop--top" offset="100%" />
                                        </linearGradient>
                                    ) : (
                                        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                                            <stop className="chart__stop chart__stop--top" offset="0%" />
                                            <stop className="chart__stop chart__stop--bottom" offset="100%" />
                                        </linearGradient>
                                    )}
                                </defs>
                            )}
                            {filled && pts.length > 1 && (
                                <>
                                    <defs>
                                        <linearGradient id={`${maskId}-g`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="0">
                                            <stop stopColor="black" offset="0%" />
                                            <stop stopColor="black" offset={stopAt(gx - LINE_GLOW_RADIUS)} />
                                            <stop stopColor="white" offset={stopAt(gx)} />
                                            <stop stopColor="black" offset={stopAt(gx + LINE_GLOW_RADIUS)} />
                                            <stop stopColor="black" offset="100%" />
                                        </linearGradient>
                                        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
                                            <rect x="0" y="0" width="100" height="100" fill={`url(#${maskId}-g)`} />
                                        </mask>
                                    </defs>
                                    {/* base fill: dims while hovering */}
                                    <path d={area} fill={`url(#${id})`} className="chart__fill" style={{ opacity: isHovering ? 0.75 : 1 }} />
                                    {/* highlight: full strength around the hovered point */}
                                    <path d={area} fill={`url(#${id})`} mask={`url(#${maskId})`} className="chart__fill" style={{ opacity: isHovering ? 1 : 0 }} />
                                </>
                            )}
                            <path
                                d={line}
                                className={`chart__line ${dashed ? 'chart__line--dashed' : ''}`.trim()}
                                vectorEffect="non-scaling-stroke"
                                style={{ stroke: `url(#${lineId})` }}
                            />
                        </g>
                    );
                })}
        </svg>
    );

    return (
        <div
            ref={rootRef}
            style={signed ? { '--chart-x-zero': `${signed.at(0) * 100}%` } : undefined}
            className={`chart chart--${chartType} ${showXAxis ? 'chart--xaxis' : ''} ${showYAxis ? 'chart--yaxis' : ''} ${hasNeg ? 'chart--negative' : ''} ${signed ? 'chart--xneg' : ''} ${showAxisLine ? '' : 'chart--no-axisline'} ${showMarker ? '' : 'chart--no-marker'} ${showMarker || brush ? '' : 'chart--static'} ${className}`.trim()}
        >
            <div className="chart__plot" style={{ '--chart-marker-rows': markerRows }}>
                <div
                    ref={canvasRef}
                    className={`chart__canvas ${panning ? 'chart__canvas--pan' : ''}`.trim()}
                    onPointerMove={onCanvasMove}
                    onPointerDown={onCanvasDown}
                    onPointerUp={(e) => onCanvasUp(e, true)}
                    onPointerLeave={handleLeave}
                    onPointerCancel={(e) => {
                        onCanvasUp(e, false);
                        dismiss();
                    }}
                    onDoubleClick={brush ? () => setWin({ start: 0, end: Infinity }) : undefined} // zoom back out
                >
                    <div ref={dataRef} className="chart__data">
                        <div className="chart__grid" aria-hidden="true">
                            {hasNeg && showAxisLine && <i className="chart__zero" style={{ bottom: `${zero}%` }} />}
                            {showYGrid && ticks.map((t) => (
                                <i key={t} style={{ bottom: `${zero + (t / span) * 100}%` }} />
                            ))}
                            {showYGrid && hasNeg &&
                                ticks.map((t) => (
                                    <i key={`-${t}`} style={{ bottom: `${zero - (t / span) * 100}%` }} />
                                ))}
                            {showYGrid && extra && (
                                <i
                                    className="chart__grid-extra"
                                    style={{ bottom: `${zero + extra.offset}%`, opacity: isHovering ? 0.25 : 0.5 }}
                                />
                            )}
                            {showYGrid && hasNeg && extra && (
                                <i
                                    className="chart__grid-extra"
                                    style={{ bottom: `${zero - extra.offset}%`, opacity: isHovering ? 0.25 : 0.5 }}
                                />
                            )}
                        </div>

                        {showXGrid && (
                            <div className={`chart__gridx ${hasBars ? '' : 'chart__gridx--glide'}`.trim()} aria-hidden="true">
                                {axisLabels
                                    .filter(({ i }) => !(signed && showAxisLine && colX[i] === 0))
                                    .map(({ i }) => (
                                        <i key={i} style={{ left: leftAt(i) }} />
                                    ))}
                            </div>
                        )}

                        {/* x grid is off: it shows for the hovered point only (from the point down to the x axis) */}
                        {showCursor && !showXGrid && cursor && (
                            <i
                                className={`chart__cursor ${isHovering && active ? 'chart__cursor--visible' : ''}`.trim()}
                                style={{ left: cursor.left, top: `${cursor.y}%` }}
                                aria-hidden="true"
                            />
                        )}

                        {/* y grid is off: a row for the hovered point only (from the point to the y axis) */}
                        {showCursor && !showYGrid && cursor &&
                            guideYs.map((y, n) => (
                                <i
                                    key={n}
                                    className={`chart__guide ${isHovering && active ? 'chart__guide--visible' : ''}`.trim()}
                                    style={rtl
                                        ? { left: cursor.left, right: 0, top: `${y}%` }
                                        : { left: 0, width: cursor.left, top: `${y}%` }}
                                    aria-hidden="true"
                                />
                            ))}

                        {/* bars first, curves on top of them */}
                        {hasBars && renderBars()}
                        {hasCurves && renderCurves()}

                        {sel && (
                            <i
                                className="chart__selection"
                                style={{ left: Math.min(sel.a, sel.b), width: Math.abs(sel.b - sel.a) }}
                                aria-hidden="true"
                            />
                        )}

                        {showMarker && barMarker && (
                            <div
                                className={markerClass}
                                style={{ left: leftAt(markerIndex), bottom: `${100 - barMarker.y}%` }}
                                aria-hidden="true"
                            >
                                <small className="chart__marker-label">{formatValue(barMarker.value, 0, series[0])}</small>
                                <i className="chart__marker-line" />
                            </div>
                        )}

                        {showMarker && curveMarker && (
                            <div
                                className={markerClass}
                                style={{ left: curveMarker.left, bottom: `${100 - curveMarker.y}%` }}
                                aria-hidden="true"
                            >
                                <div className="chart__marker-values">
                                    {[...curveMarker.items].reverse().map(({ k, value }) => (
                                        <small
                                            key={k}
                                            className={`chart__marker-label chart__marker-item ${colors[k].className}`.trim()}
                                            style={colors[k].style}
                                        >
                                            <i className="chart__marker-dot" />
                                            {formatValue(value, k, series[k])}
                                        </small>
                                    ))}
                                </div>
                                <i className="chart__marker-line" />
                            </div>
                        )}
                    </div>
                </div>
                <div className="chart__yaxis" aria-hidden="true">
                    <small style={{ bottom: `${zero}%` }}>{formatYAxis(0)}</small>
                    {ticks.map((t) => (
                        <small key={t} style={{ bottom: `${zero + (t / span) * 100}%` }}>
                            {formatYAxis(t)}
                        </small>
                    ))}
                    {hasNeg &&
                        ticks.map((t) => (
                            <small key={`-${t}`} style={{ bottom: `${zero - (t / span) * 100}%` }}>
                                {formatYAxis(-t)}
                            </small>
                        ))}
                    {extra && (
                        <small
                            className="chart__yaxis-extra"
                            style={{ bottom: `${zero + extra.offset}%`, opacity: isHovering ? 0.25 : 0.5 }}
                        >
                            {formatYAxis(extra.value)}
                        </small>
                    )}
                    {hasNeg && extra && (
                        <small
                            className="chart__yaxis-extra"
                            style={{ bottom: `${zero - extra.offset}%`, opacity: isHovering ? 0.25 : 0.5 }}
                        >
                            {formatYAxis(-extra.value)}
                        </small>
                    )}
                </div>
            </div>

            <div className={`chart__axis${showXAxis && count > 0 ? '' : ' chart__axis--hidden'}`}>
                {axisLabels.map(({ label, i }) => (
                    <small key={i} style={{ left: leftAt(i) }}>
                        {label}
                    </small>
                ))}
            </div>

            {/* always mounted, so turning the brush on / off can transition */}
            <div
                ref={brushRef}
                className={`chart__brush ${brush ? '' : 'chart__brush--hidden'} ${dragging ? 'chart__brush--drag' : ''}`.replace(/\s+/g, ' ').trim()}
                onPointerDown={onBrushDown}
                onPointerMove={onBrushMove}
                onPointerUp={onBrushUp}
                onPointerCancel={onBrushUp}
                onKeyDown={onBrushKey}
            >
                <svg
                    className="chart__brush-preview"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    style={rtl ? { transform: 'scaleX(-1)' } : undefined}
                >
                    {brushShapes?.bars.map((b, n) => (
                        <rect
                            key={n}
                            className={`chart__brush-bar ${colors[b.k]?.className ?? ''}`.trim()}
                            style={colors[b.k]?.style}
                            x={b.x}
                            y={b.y}
                            width={b.w}
                            height={b.h}
                        />
                    ))}
                    {brushShapes?.curves.map(({ k, line, area, dashed }) => (
                        <g key={k} className={colors[k]?.className || undefined} style={colors[k]?.style}>
                            {area && <path d={area} className="chart__brush-area" />}
                            {line && (
                                <path
                                    d={line}
                                    className={`chart__brush-line ${dashed ? 'chart__brush-line--dashed' : ''}`.trim()}
                                    vectorEffect="non-scaling-stroke"
                                />
                            )}
                        </g>
                    ))}
                </svg>

                <i className="chart__brush-shade" style={{ insetInlineStart: 0, width: `${brushLeft}%` }} />
                <i className="chart__brush-shade" style={{ insetInlineEnd: 0, width: `${brushRight}%` }} />

                <div
                    className="chart__brush-window"
                    data-part="window"
                    style={{ insetInlineStart: `${brushLeft}%`, insetInlineEnd: `${brushRight}%` }}
                >
                    <span
                        className="chart__brush-handle chart__brush-handle--start"
                        data-part="start"
                        role="slider"
                        tabIndex={brush ? 0 : -1}
                        aria-label="Range start"
                        aria-valuemin={0}
                        aria-valuemax={last}
                        aria-valuenow={lo}
                    />
                    <span
                        className="chart__brush-handle chart__brush-handle--end"
                        data-part="end"
                        role="slider"
                        tabIndex={brush ? 0 : -1}
                        aria-label="Range end"
                        aria-valuemin={0}
                        aria-valuemax={last}
                        aria-valuenow={hi}
                    />
                </div>
            </div>
        </div>
    );
};

/* ---------- heatmap ---------- */

const HEAT_LEVELS = 5; // populated shades; zero remains an empty cell
const MIN_HEAT_LABEL = 44; // px per x-axis label when the x values are not dates

// x values that are ISO dates ('2026-02-03') get month-aware labels and a month range
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;
const toDate = (x) => {
    if (typeof x !== 'string' || !ISO_DATE.test(x)) return null;
    const d = new Date(x.length === 10 ? `${x}T00:00:00` : x); // date-only: local midnight, no tz shift
    return Number.isNaN(d.getTime()) ? null : d;
};

// "Feb - Mar", "Mar", or "Dec 2025 - Feb 2026" when the range crosses years
const monthRange = (dates, locale) => {
    const times = dates.map((d) => d.getTime());
    const lo = new Date(Math.min(...times));
    const hi = new Date(Math.max(...times));
    const years = lo.getFullYear() !== hi.getFullYear();
    const fmt = (d) => d.toLocaleDateString(locale, { month: 'short', ...(years ? { year: 'numeric' } : {}) });
    const a = fmt(lo);
    const b = fmt(hi);
    return a === b ? a : `${a} - ${b}`;
};

// Each series is a row, each data point a cell. Intensity is bucketed into HEAT_LEVELS
// shades relative to `max` (default: the largest value); 0 is drawn as an empty cell.
// A row that has no data point at some column draws nothing there (a "not yet" cell), so
// rows may have different lengths, e.g. a week that is still being filled.
// Cells that appear later fade / scale in. With ISO dates as `x`, the range label,
// the x axis and the marker label follow the data.
const HeatmapChart = ({
    series: seriesProp = EMPTY,
    max, // value that gets the darkest shade (defaults to the largest y)
    showXAxis = false, // column labels (month names for dates)
    showYAxis = false, // row labels (the series names)
    yLabelEvery = 2, // y axis: label every n-th row (1 = all of them)
    showLegend = true, // "Less [swatches] More" + the range
    legendLabels = { less: 'Less', more: 'More' },
    rangeLabel, // string to override the derived range, false to hide it
    locale, // for month / weekday names (defaults to the browser locale)
    formatX = (x) => String(x), // x-axis labels and marker sub-label when x is not a date
    formatValue = formatCompactNumber, // (value, rowIndex, series, point)
    showMarker = true, // hover marker + point highlight; false = no hover effects, no reserved space
    className = '',
}) => {
    const rootRef = useRef(null);
    const boxRef = useRef(null);
    const labelRef = useRef(null);
    const bornRef = useRef(new Map()); // "r-c" -> true when the cell first rendered after mount
    const readyRef = useRef(false);
    const [hovered, setHovered] = useState(null); // { r, c }
    const [focus, setFocus] = useState(null); // legend level under the pointer: 0 = empty, 1..HEAT_LEVELS
    const [pinned, setPinned] = useState(false);
    const [boxW, setBoxW] = useState(0);
    const [shift, setShift] = useState(0); // px the marker label moves to stay inside the grid
    const rtl = useIsRtl(rootRef);

    const series = useNormalizedSeries(seriesProp);
    const rowCount = Math.max(1, series.length);
    const cols = Math.max(0, ...series.map((s) => s.data.length));
    const base = series[0]?.color ?? 'orange';
    const colors = useMemo(
        () => series.map((s) => resolveColor(s.color ?? base, 0, false)),
        [series, base]
    );
    const legendColor = resolveColor(base, 0, false);
    const labelEvery = Math.max(1, Math.round(yLabelEvery));

    useEffect(() => {
        readyRef.current = true;
    }, []);

    useEffect(() => {
        const el = boxRef.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(([entry]) => setBoxW(entry.contentRect.width));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const peak = Math.max(max ?? 0, ...series.flatMap((s) => s.data.map((p) => p.y)), 0);
    // bucket 1..HEAT_LEVELS, or null for an empty cell
    const bucketOf = (v) => (v <= 0 || peak <= 0 ? null : Math.min(HEAT_LEVELS, Math.ceil((Math.min(v, peak) / peak) * HEAT_LEVELS)));

    const leave = useCallback((e) => {
        if (e.pointerType === 'touch') return; // touch stays pinned
        setHovered(null);
    }, []);
    const dismiss = useCallback(() => {
        setHovered(null);
        setFocus(null);
        setPinned(false);
    }, []);
    usePinnedDismiss(rootRef, pinned, dismiss);

    // legend: hovering a swatch makes the cells of that level pop and dims the rest
    const focusOn = (level) => (e) => {
        setHovered(null);
        setFocus(level);
        setPinned(e.pointerType === 'touch');
    };
    const focusOff = useCallback((e) => {
        if (e.pointerType === 'touch') return; // touch stays pinned
        setFocus(null);
    }, []);
    const focusClass = (level) =>
        !showMarker || focus === null ? '' : level === focus ? 'chart__cell--pop' : 'chart__cell--dim';
    const enter = (r, c) => (e) => {
        setFocus(null);
        setHovered({ r, c });
        setPinned(e.pointerType === 'touch');
    };

    /* ----- range label: derived from the data, so it follows it ----- */
    const range = useMemo(() => {
        if (rangeLabel === false) return null;
        if (rangeLabel !== undefined) return rangeLabel;
        const xs = series.flatMap((s) => s.data.map((p) => p.x));
        if (!xs.length) return null;
        const dates = xs.map(toDate);
        if (dates.every(Boolean)) return monthRange(dates, locale);
        const row = series[0].data;
        const first = row[0]?.x;
        const last = row[row.length - 1]?.x;
        return row.length > 1 && first !== last ? `${first} - ${last}` : null;
    }, [series, rangeLabel, locale]);

    /* ----- x axis labels ----- */
    const xLabels = useMemo(() => {
        const colX = Array.from({ length: cols }, (_, c) => series.find((s) => s.data[c]?.x !== undefined)?.data[c].x ?? c);
        const dates = colX.map(toDate);
        if (cols > 0 && dates.every(Boolean)) {
            // a month name at the column where the month changes
            const changes = (c) => c === 0 || dates[c - 1].getMonth() !== dates[c].getMonth();
            return dates.map((d, c) => {
                if (!changes(c)) return null;
                if (c === 0 && cols > 1 && changes(1)) return null; // would sit on top of the next month
                return d.toLocaleDateString(locale, { month: 'short' });
            });
        }
        const slot = boxW > 0 && cols > 0 ? boxW / cols : MIN_HEAT_LABEL;
        const every = Math.max(1, Math.ceil(MIN_HEAT_LABEL / slot));
        return colX.map((x, c) => (c % every === 0 ? formatX(x) : null));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [series, cols, boxW, locale]);

    const cell = hovered ? series[hovered.r]?.data[hovered.c] ?? null : null;
    // marker sub-label: "Tue, Feb 3" for dates, the x value otherwise
    const sub = cell
        ? toDate(cell.x)?.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' }) ?? formatX(cell.x)
        : null;

    // cells have a fixed size (--heat-size) and gap (--heat-gap), so positions are computed from those
    const centerX = (c) => {
        const x = `(${c} * (var(--heat-size) + var(--heat-gap)) + var(--heat-size) / 2)`;
        return rtl ? `calc(100% - ${x})` : `calc${x}`;
    };

    // keep the marker label inside the grid: the line stays on the cell, the label slides
    useLayoutEffect(() => {
        const box = boxRef.current;
        const label = labelRef.current;
        if (!hovered || !box || !label) return;
        const cs = getComputedStyle(box);
        const size = parseFloat(cs.getPropertyValue('--heat-size')) || 0;
        const gap = parseFloat(cs.getPropertyValue('--heat-gap')) || 0;
        const W = box.clientWidth;
        const center = hovered.c * (size + gap) + size / 2;
        const x = rtl ? W - center : center;
        const half = label.offsetWidth / 2;
        const lo = Math.min(half, W / 2);
        const hi = Math.max(W - half, W / 2);
        const next = Math.min(Math.max(x, lo), hi) - x;
        setShift((prev) => (prev === next ? prev : next));
    }, [hovered, cell?.y, sub, rtl, boxW]);

    // forget cells that no longer exist, so they animate in again if they come back
    const born = bornRef.current;
    born.forEach((_, key) => {
        const [r, c] = key.split('-').map(Number);
        if (r >= series.length || c >= cols) born.delete(key);
    });

    return (
        <div
            ref={rootRef}
            className={`chart chart--heatmap ${showXAxis ? 'chart--heat-x' : ''} ${showYAxis ? 'chart--heat-y' : ''} ${className}`.replace(/\s+/g, ' ').trim()}
            // on the root, so the grid AND the footer can size themselves from the same values
            style={{ '--heat-cols': Math.max(cols, 1), '--heat-rows': rowCount }}
        >
            <div className="chart__heat">
                <div className="chart__heat-frame">
                    <div className="chart__heat-yaxis" aria-hidden="true">
                        {series.map((s, r) => (
                            <small key={r}>{r % labelEvery === 0 ? s.name : null}</small>
                        ))}
                    </div>

                    <div ref={boxRef} className="chart__heat-box">
                        <div className="chart__heat-grid" onPointerLeave={leave} onPointerCancel={dismiss}>
                            {series.map((s, r) =>
                                Array.from({ length: cols }, (_, c) => {
                                    const key = `${r}-${c}`;
                                    if (!born.has(key)) born.set(key, readyRef.current);
                                    const late = born.get(key);
                                    const place = { gridRow: r + 1, gridColumn: c + 1 };
                                    const point = s.data[c];

                                    // no data point (yet): nothing to see, and nothing to hover
                                    if (!point) {
                                        return <i key={key} className="chart__cell chart__cell--absent" style={place} />;
                                    }

                                    const b = bucketOf(point.y);
                                    const on = showMarker && hovered && hovered.r === r && hovered.c === c;
                                    return (
                                        <i
                                            key={key}
                                            className={[
                                                'chart__cell',
                                                b === null ? 'chart__cell--empty' : `chart__cell--h${b} ${colors[r].className}`,
                                                on ? 'chart__cell--hover' : '',
                                                late ? 'chart__cell--enter' : '',
                                                focusClass(b ?? 0),
                                            ].join(' ').replace(/\s+/g, ' ').trim()}
                                            style={b === null ? place : { ...place, ...colors[r].style }}
                                            onPointerEnter={enter(r, c)}
                                            onPointerDown={enter(r, c)}
                                        />
                                    );
                                })
                            )}
                        </div>

                        {showMarker && hovered && cell && (
                            <div
                                className="chart__marker chart__marker--visible"
                                style={{
                                    left: centerX(hovered.c),
                                    bottom: `calc(100% - ${hovered.r} * (var(--heat-size) + var(--heat-gap)))`,
                                }}
                                aria-hidden="true"
                            >
                                <small
                                    ref={labelRef}
                                    className="chart__marker-label chart__marker-label--stack"
                                    style={{ transform: `translateX(${shift}px)` }}
                                >
                                    <b className="chart__marker-value">
                                        {formatValue(cell.y, hovered.r, series[hovered.r], cell)}
                                    </b>
                                    {sub && <span className="chart__marker-sub">{sub}</span>}
                                </small>
                                <i className="chart__marker-line" />
                            </div>
                        )}
                    </div>

                    <div className="chart__heat-xaxis" aria-hidden="true">
                        {xLabels.map((label, c) =>
                            label === null ? null : (
                                <small key={c} style={{ left: centerX(c) }}>
                                    {label}
                                </small>
                            )
                        )}
                    </div>
                </div>
            </div>

            {/* always mounted, so showing / hiding it can transition */}
            <div className={`chart__heat-footer ${showLegend ? '' : 'chart__heat-footer--hidden'}`.trim()}>
                <div
                    className={`chart__heat-legend ${legendColor.className}`.trim()}
                    style={legendColor.style}
                    onPointerLeave={focusOff}
                    onPointerCancel={dismiss}
                >
                    <small>{legendLabels.less}</small>
                    {Array.from({ length: HEAT_LEVELS }, (_, i) => (
                        <i
                            key={i}
                            className={`chart__cell chart__cell--h${i + 1} chart__heat-swatch ${focusClass(i + 1)}`.trim()}
                            onPointerEnter={focusOn(i + 1)}
                            onPointerDown={focusOn(i + 1)}
                        />
                    ))}
                    <small>{legendLabels.more}</small>
                </div>
                {range && (
                    <small key={range} className="chart__heat-range">
                        {range}
                    </small>
                )}
            </div>
        </div>
    );
};

/* ---------- scatter ---------- */

const DOT_PAD = 7; // px kept free at both ends of the x scale, so edge dots stay inside
const DOT_EDGE = 6; // px: radius of an enlarged dot; dots closer to the top / bottom are nudged inwards
const SPOT_STEP = 40; // px: the spotlight drops one shade per step away from the hovered dot
const MIN_WINDOW = 0.05; // smallest brush window, as a share of the full x range
const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
const HIT_RADIUS = 32; // px: how close the pointer must be to pick a point

// x ticks on round values around the data. (y uses buildScale, like the other cartesian charts.)
const niceDomain = (values, targetSteps) => {
    let min = values.length ? values.reduce((a, b) => Math.min(a, b)) : 0;
    let max = values.length ? values.reduce((a, b) => Math.max(a, b)) : 1;
    if (min === max) {
        const pad = Math.abs(min) * 0.1 || 1;
        min -= pad;
        max += pad;
    }
    const step = niceStep((max - min) / targetSteps);
    const first = Math.floor(min / step + 1e-9);
    const count = Math.ceil(max / step - 1e-9) - first;
    const ticks = Array.from({ length: count + 1 }, (_, i) => +((first + i) * step).toFixed(10));
    return { lo: ticks[0], hi: ticks[ticks.length - 1], ticks };
};

const formatScatterX = (v) =>
    typeof v !== 'number' ? String(v) : Math.abs(v) < 10000 ? String(+v.toFixed(2)) : formatCompactNumber(v);

// Each data point is one dot. `x` is numeric; if any x is not a number, all x values
// are treated as categories. `type`, `dashed` and `stack` have no effect.
const ScatterChart = ({
    series: seriesProp = EMPTY,
    headroom = 1,
    showXGrid = false,
    showYGrid = true,
    showCursor = true,
    showAxisLine = true,
    showMarker = true,
    showXAxis = true,
    showYAxis = false,
    brush = false, // range brush over x: drag its edges or window, or drag a zone on the chart
    formatValue = formatCompactNumber, // (y, seriesIndex, series, point)
    formatX = formatScatterX,
    formatYAxis = (v) => formatValue(v),
    className = '',
}) => {
    const rootRef = useRef(null);
    const dataRef = useRef(null);
    const [size, setSize] = useState({ width: 0, height: 0, top: 0 });
    const [hovered, setHovered] = useState(null); // { k, i }
    const [pinned, setPinned] = useState(false);
    const [active, setActive] = useState(false);
    const lastRef = useRef(null);
    const canvasRef = useRef(null);
    const brushRef = useRef(null);
    const dragRef = useRef(null); // brush drag
    const gestureRef = useRef(null); // zone selection / pan on the chart
    const touchesRef = useRef(new Map());
    const liveRef = useRef(null); // latest values for the native wheel listener
    const [win, setWin] = useState({ a: 0, b: 1 }); // visible share of the full x range
    const [dragging, setDragging] = useState(false);
    const [panning, setPanning] = useState(false);
    const [sel, setSel] = useState(null); // selected zone on the chart, px
    const rtl = useIsRtl(rootRef);

    const series = useNormalizedSeries(seriesProp);
    const multi = series.length > 1;
    const colors = useMemo(() => series.map((s, k) => resolveColor(s.color, k, multi)), [series, multi]);

    useEffect(() => {
        const el = dataRef.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(([entry]) =>
            setSize({ width: entry.contentRect.width, height: entry.contentRect.height, top: el.offsetTop })
        );
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const all = series.flatMap((s) => s.data);
    const numericX = all.every((p) => p.x !== '' && Number.isFinite(Number(p.x)));
    const categories = numericX ? EMPTY : [...new Set(all.map((p) => String(p.x)))];
    const xValue = (p) => (numericX ? Number(p.x) : categories.indexOf(String(p.x)));

    const xSteps = size.width > 0 ? Math.max(2, Math.min(6, Math.floor(size.width / 64))) : 4;
    // full x range, and the part of it the brush shows
    const allX = all.map(xValue);
    const xMin = numericX ? (allX.length ? allX.reduce((m, v) => Math.min(m, v)) : 0) : -0.5;
    const xMax = numericX ? (allX.length ? allX.reduce((m, v) => Math.max(m, v)) : 1) : categories.length - 0.5;
    const xRange = xMax - xMin || 1;
    const zoomed = brush && (win.a > 0 || win.b < 1);
    const viewLo = xMin + win.a * xRange;
    const viewHi = xMin + win.b * xRange;
    const inView = (p) => !zoomed || (xValue(p) >= viewLo - 1e-9 && xValue(p) <= viewHi + 1e-9);
    const shown = all.filter(inView);

    // y scale: the same rules as the other cartesian charts
    const hasNeg = shown.some((p) => p.y < 0);
    const room = hasNeg ? size.height / 2 : size.height;
    const rowsFit = size.height > 0 ? Math.max(1, Math.min(4, Math.floor(room / MIN_ROW_PX))) : 4;
    const extents = shown.map((p) => Math.abs(p.y) * (hasNeg && showMarker ? 1.1 : 1));
    const { niceMax, ticks } = buildScale(
        extents,
        hasNeg ? Math.min(2, rowsFit) : rowsFit,
        showMarker ? headroom : 0,
        !showMarker
    );
    const span = hasNeg ? niceMax * 2 : niceMax;
    const zero = hasNeg ? 50 : 0; // % from the bottom where the value 0 is
    const rowAt = (v) => `${zero + (v / span) * 100}%`; // grid rows and y labels

    // one faded row past the scale, filling the marker zone
    const step = ticks[0];
    const extra =
        step && size.height > 0 && size.top > 0 && (step / span) * size.height <= size.top
            ? { value: niceMax + step, offset: ((niceMax + step) / span) * 100 }
            : null;

    // centred on zero only while the whole data is shown and it has both signs
    const signed = !zoomed && numericX && xMin < 0 && xMax > 0;

    let xd;
    if (zoomed) {
        // exactly the selected range: zero sits wherever it really is, if it is in view at all
        const step = niceStep((viewHi - viewLo) / xSteps);
        const first = Math.ceil(viewLo / step - 1e-9);
        const ticks = numericX
            ? Array.from({ length: Math.max(0, Math.floor(viewHi / step + 1e-9) - first + 1) }, (_, n) => +((first + n) * step).toFixed(10))
            : categories.map((_, n) => n).filter((n) => n >= viewLo && n <= viewHi && n % Math.max(1, Math.round(step)) === 0);
        xd = { lo: viewLo, hi: viewHi, ticks };
    } else if (signed) {
        const max = Math.max(Math.abs(xMin), Math.abs(xMax));
        const step = niceStep(max / Math.max(1, Math.floor(xSteps / 2)));
        const n = Math.ceil(max / step - 1e-9);
        const ticks = Array.from({ length: 2 * n + 1 }, (_, t) => +((t - n) * step).toFixed(10));
        xd = { lo: ticks[0], hi: ticks[ticks.length - 1], ticks };
    } else if (numericX) {
        xd = niceDomain(allX, xSteps);
    } else {
        const every = Math.max(1, Math.ceil(categories.length / xSteps));
        xd = {
            lo: -0.5,
            hi: categories.length - 0.5,
            ticks: categories.map((_, n) => n).filter((n) => n % every === 0),
        };
    }
    // the y axis line moves to x = 0 only when zero is inside the view
    const xCross = numericX && xd.lo < 0 && xd.hi > 0;
    const xZero = xCross ? -xd.lo / (xd.hi - xd.lo) : 0;

    // fractions of the plot, 0..1
    const fx = (v) => {
        const f = (v - xd.lo) / (xd.hi - xd.lo);
        return rtl ? 1 - f : f;
    };
    const fy = (v) => (zero + (v / span) * 100) / 100;
    // CSS positions of dots (and what follows them), and their pixel equivalents
    const left = (v) => `calc(${DOT_PAD}px + (100% - ${DOT_PAD * 2}px) * ${fx(v)})`;
    const bottom = (v) => `clamp(${DOT_EDGE}px, ${fy(v) * 100}%, 100% - ${DOT_EDGE}px)`;
    const top = (v) => `clamp(${DOT_EDGE}px, ${(1 - fy(v)) * 100}%, 100% - ${DOT_EDGE}px)`;
    const toPx = (p, width, height) => ({
        x: DOT_PAD + (width - DOT_PAD * 2) * fx(xValue(p)),
        y: height - Math.min(Math.max(height * fy(p.y), DOT_EDGE), height - DOT_EDGE),
    });

    const pick = (e) => {
        const rect = dataRef.current?.getBoundingClientRect();
        if (!rect || !showMarker) return;
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        let best = null;
        let bestD = HIT_RADIUS;
        series.forEach((s, k) => {
            s.data.forEach((p, i) => {
                if (!inView(p)) return;
                const { x, y } = toPx(p, rect.width, rect.height);
                const d = Math.hypot(px - x, py - y);
                if (d <= bestD) {
                    best = { k, i };
                    bestD = d;
                }
            });
        });
        setHovered(best);
        setPinned(e.pointerType === 'touch' && best !== null);
    };

    const dismiss = useCallback(() => {
        setHovered(null);
        setPinned(false);
    }, []);
    usePinnedDismiss(rootRef, pinned, dismiss);

    const hit = series[hovered?.k]?.data[hovered.i];
    const isHovering = showMarker && !sel && !panning && Boolean(hit) && inView(hit);
    if (isHovering) lastRef.current = hovered;
    const at = lastRef.current;
    const last = at ? series[at.k]?.data[at.i] : undefined;
    const point = last && inView(last) ? last : undefined;

    // fade the marker in only after it has been moved into place
    useEffect(() => {
        if (!isHovering) {
            setActive(false);
            return undefined;
        }
        const id = requestAnimationFrame(() => setActive(true));
        return () => cancelAnimationFrame(id);
    }, [isHovering]);

    // shade by distance from the hovered dot: 0 (hovered) ... 4 (far away)
    const spot = isHovering ? toPx(point, size.width, size.height) : null;
    const levelOf = (p) => {
        if (!spot) return IDLE_BAR_LEVEL;
        const { x, y } = toPx(p, size.width, size.height);
        return Math.min(MAX_BAR_LEVEL, Math.ceil(Math.hypot(x - spot.x, y - spot.y) / SPOT_STEP));
    };

    /* ----- brush ----- */
    const setWindow = (a, b) => setWin({ a: clamp01(a), b: clamp01(b) });
    const moveWindow = (a, size) => {
        const start = Math.min(Math.max(a, 0), 1 - size);
        setWindow(start, start + size);
    };
    // position along an element, 0..1 from the inline start
    const along = (el, clientX) => {
        const rect = el.getBoundingClientRect();
        const f = clamp01((clientX - rect.left) / (rect.width || 1));
        return rtl ? 1 - f : f;
    };

    const onBrushDown = (e) => {
        if (!brush) return;
        const part = e.target.dataset?.part;
        const f = along(brushRef.current, e.clientX);
        const size = win.b - win.a;
        if (part === 'start' || part === 'end') dragRef.current = { part };
        else {
            // a click on the track centres the window there first
            const a = part === 'window' ? win.a : Math.min(Math.max(f - size / 2, 0), 1 - size);
            if (part !== 'window') moveWindow(a, size);
            dragRef.current = { part: 'window', from: f, a, size };
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        e.preventDefault();
    };
    const onBrushMove = (e) => {
        const d = dragRef.current;
        if (!d) return;
        const f = along(brushRef.current, e.clientX);
        if (d.part === 'start') setWindow(Math.min(f, win.b - MIN_WINDOW), win.b);
        else if (d.part === 'end') setWindow(win.a, Math.max(f, win.a + MIN_WINDOW));
        else moveWindow(d.a + f - d.from, d.size);
    };
    const onBrushUp = () => {
        dragRef.current = null;
        setDragging(false);
    };
    const onBrushKey = (e) => {
        const part = e.target.dataset?.part;
        const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!part || !dir) return;
        e.preventDefault();
        const d = (rtl ? -dir : dir) * 0.02;
        if (part === 'start') setWindow(Math.min(win.a + d, win.b - MIN_WINDOW), win.b);
        else if (part === 'end') setWindow(win.a, Math.max(win.b + d, win.a + MIN_WINDOW));
        else moveWindow(win.a + d, win.b - win.a);
    };

    /* ----- on the chart: drag a zone to zoom, shift / middle button / two fingers to pan ----- */
    const touchMid = () => {
        const xs = [...touchesRef.current.values()];
        return xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1);
    };
    const onCanvasDown = (e) => {
        const touch = e.pointerType === 'touch';
        if (touch) touchesRef.current.set(e.pointerId, e.clientX);
        const two = touch && touchesRef.current.size >= 2;
        if (zoomed && (two || (!touch && (e.shiftKey || e.button === 1)))) {
            if (!touch) e.currentTarget.setPointerCapture(e.pointerId);
            gestureRef.current = { pan: true, x0: two ? touchMid() : e.clientX, a: win.a, size: win.b - win.a };
            setSel(null);
            setHovered(null);
            setPanning(true);
            e.preventDefault();
            return;
        }
        pick(e);
        if (brush && e.button <= 0) gestureRef.current = { x0: e.clientX, moved: false };
    };
    const onCanvasMove = (e) => {
        if (touchesRef.current.has(e.pointerId)) touchesRef.current.set(e.pointerId, e.clientX);
        const g = gestureRef.current;
        if (g?.pan) {
            const x = e.pointerType === 'touch' ? touchMid() : e.clientX;
            const moved = ((x - g.x0) / (size.width || 1)) * g.size;
            moveWindow(g.a + (rtl ? moved : -moved), g.size);
            return;
        }
        pick(e);
        if (!g) return;
        if (!g.moved) {
            if (Math.abs(e.clientX - g.x0) < 4) return; // a click is not a selection
            g.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
        }
        const rect = dataRef.current.getBoundingClientRect();
        const px = (x) => Math.min(Math.max(x - rect.left, 0), rect.width);
        setSel({ a: px(g.x0), b: px(e.clientX) });
    };
    const onCanvasUp = (e, commit) => {
        touchesRef.current.delete(e.pointerId);
        const g = gestureRef.current;
        gestureRef.current = null;
        setPanning(false);
        setSel(null);
        if (!commit || !g?.moved || !sel) return;
        // px in the plot -> x value -> share of the full range
        const share = (px) => {
            const f = clamp01((px - DOT_PAD) / (size.width - DOT_PAD * 2 || 1));
            return clamp01((xd.lo + (rtl ? 1 - f : f) * (xd.hi - xd.lo) - xMin) / xRange);
        };
        const [a, b] = [share(sel.a), share(sel.b)].sort((m, n) => m - n);
        if (b - a >= MIN_WINDOW) setWindow(a, b);
    };

    // sideways scroll (trackpad / shift + wheel) moves the zoomed window
    liveRef.current = { zoomed, win, rtl, width: size.width };
    useEffect(() => {
        const onWheel = (e) => {
            const v = liveRef.current;
            if (!v.zoomed) return;
            let d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
            if (!d) return; // plain vertical scroll still scrolls the page
            if (e.deltaMode === 1) d *= 16;
            e.preventDefault();
            const span = v.win.b - v.win.a;
            const start = Math.min(Math.max(v.win.a + ((v.rtl ? -d : d) / (v.width || 1)) * span, 0), 1 - span);
            v.win = { a: start, b: start + span };
            setWin(v.win);
        };
        const els = [canvasRef.current, brushRef.current].filter(Boolean);
        els.forEach((el) => el.addEventListener('wheel', onWheel, { passive: false }));
        return () => els.forEach((el) => el.removeEventListener('wheel', onWheel));
    }, []);

    // the whole data as small dots
    const yMin = all.reduce((m, p) => Math.min(m, p.y), 0);
    const yMax = all.reduce((m, p) => Math.max(m, p.y), 0);
    const previewY = (v) => 94 - ((v - yMin) / (yMax - yMin || 1)) * 88;

    const xText = (v) => formatX(numericX ? v : categories[v]);
    const guide = isHovering && active;

    return (
        <div
            ref={rootRef}
            style={{ '--chart-x-zero': `calc(${DOT_PAD}px + (100% - ${DOT_PAD * 2}px) * ${xZero})` }}
            className={`chart chart--scatter ${showXAxis ? 'chart--xaxis' : ''} ${showYAxis ? 'chart--yaxis' : ''} ${hasNeg ? 'chart--negative' : ''} ${xCross ? 'chart--xneg' : ''} ${showAxisLine ? '' : 'chart--no-axisline'} ${showMarker ? '' : 'chart--no-marker'} ${showMarker || brush ? '' : 'chart--static'} ${className}`.replace(/\s+/g, ' ').trim()}
        >
            <div className="chart__plot">
                <div
                    ref={canvasRef}
                    className={`chart__canvas ${panning ? 'chart__canvas--pan' : ''}`.trim()}
                    onPointerMove={onCanvasMove}
                    onPointerDown={onCanvasDown}
                    onPointerUp={(e) => onCanvasUp(e, true)}
                    onDoubleClick={brush ? () => setWin({ a: 0, b: 1 }) : undefined}
                    onPointerLeave={(e) => {
                        if (e.pointerType !== 'touch') setHovered(null);
                    }}
                    onPointerCancel={(e) => {
                        onCanvasUp(e, false);
                        dismiss();
                    }}
                >
                    <div ref={dataRef} className="chart__data">
                        <div className="chart__grid" aria-hidden="true">
                            {hasNeg && showAxisLine && <i className="chart__zero" style={{ bottom: `${zero}%` }} />}
                            {showYGrid && ticks.map((t) => <i key={t} style={{ bottom: rowAt(t) }} />)}
                            {showYGrid && hasNeg && ticks.map((t) => <i key={`-${t}`} style={{ bottom: rowAt(-t) }} />)}
                            {showYGrid && extra && (
                                <i className="chart__grid-extra" style={{ bottom: `${zero + extra.offset}%`, opacity: isHovering ? 0.25 : 0.5 }} />
                            )}
                            {showYGrid && hasNeg && extra && (
                                <i className="chart__grid-extra" style={{ bottom: `${zero - extra.offset}%`, opacity: isHovering ? 0.25 : 0.5 }} />
                            )}
                        </div>

                        {showXGrid && (
                            <div className="chart__gridx chart__gridx--glide" aria-hidden="true">
                                {xd.ticks
                                    .filter((t) => !(showAxisLine && (xCross ? t === 0 : showYAxis && t === xd.lo)))
                                    .map((t) => <i key={t} style={{ left: left(t) }} />)}
                            </div>
                        )}

                        {showCursor && !showXGrid && point && (
                            <i
                                className={`chart__cursor ${guide ? 'chart__cursor--visible' : ''}`.trim()}
                                style={{ left: left(xValue(point)), top: top(point.y) }}
                                aria-hidden="true"
                            />
                        )}

                        {showCursor && !showYGrid && point && (
                            <i
                                className={`chart__guide ${guide ? 'chart__guide--visible' : ''}`.trim()}
                                style={{
                                    top: top(point.y),
                                    ...(rtl
                                        ? { left: left(xValue(point)), right: 0 }
                                        : { left: 0, width: left(xValue(point)) }),
                                }}
                                aria-hidden="true"
                            />
                        )}

                        {series.map((s, k) =>
                            s.data.map((p, i) => {
                                if (!inView(p)) return null;
                                const on = isHovering && hovered.k === k && hovered.i === i;
                                const level = levelOf(p);
                                return (
                                    <i
                                        key={`${k}-${i}`}
                                        className={`chart__dot chart__dot--l${level} ${on ? 'chart__dot--hover' : ''} ${colors[k].className}`.replace(/\s+/g, ' ').trim()}
                                        style={{ ...colors[k].style, left: left(xValue(p)), bottom: bottom(p.y) }}
                                    />
                                );
                            })
                        )}

                        {sel && (
                            <i className="chart__selection" style={{ left: Math.min(sel.a, sel.b), width: Math.abs(sel.b - sel.a) }} aria-hidden="true" />
                        )}

                        {showMarker && point && (
                            <div
                                className={`chart__marker ${guide ? 'chart__marker--visible' : ''}`.trim()}
                                style={{ left: left(xValue(point)), bottom: bottom(point.y) }}
                                aria-hidden="true"
                            >
                                <small className="chart__marker-label chart__marker-label--stack">
                                    <b className="chart__marker-value">{formatValue(point.y, at.k, series[at.k], point)}</b>
                                    <span className="chart__marker-sub">{formatX(numericX ? Number(point.x) : point.x)}</span>
                                </small>
                                <i className="chart__marker-line" />
                            </div>
                        )}
                    </div>
                </div>

                <div className="chart__yaxis" aria-hidden="true">
                    <small style={{ bottom: `${zero}%` }}>{formatYAxis(0)}</small>
                    {ticks.map((t) => <small key={t} style={{ bottom: rowAt(t) }}>{formatYAxis(t)}</small>)}
                    {hasNeg && ticks.map((t) => <small key={`-${t}`} style={{ bottom: rowAt(-t) }}>{formatYAxis(-t)}</small>)}
                    {extra && (
                        <small className="chart__yaxis-extra" style={{ bottom: `${zero + extra.offset}%`, opacity: isHovering ? 0.25 : 0.5 }}>
                            {formatYAxis(extra.value)}
                        </small>
                    )}
                    {hasNeg && extra && (
                        <small className="chart__yaxis-extra" style={{ bottom: `${zero - extra.offset}%`, opacity: isHovering ? 0.25 : 0.5 }}>
                            {formatYAxis(-extra.value)}
                        </small>
                    )}
                </div>
            </div>

            <div className={`chart__axis${showXAxis && all.length ? '' : ' chart__axis--hidden'}`}>
                {xd.ticks.map((t) => (
                    <small key={t} style={{ left: left(t) }}>{xText(t)}</small>
                ))}
            </div>

            <div
                ref={brushRef}
                className={`chart__brush ${brush ? '' : 'chart__brush--hidden'} ${dragging ? 'chart__brush--drag' : ''}`.replace(/\s+/g, ' ').trim()}
                onPointerDown={onBrushDown}
                onPointerMove={onBrushMove}
                onPointerUp={onBrushUp}
                onPointerCancel={onBrushUp}
                onKeyDown={onBrushKey}
            >
                <svg className="chart__brush-preview" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style={rtl ? { transform: 'scaleX(-1)' } : undefined}>
                    {brush && series.map((s, k) => (
                        <g key={k} className={colors[k].className || undefined} style={colors[k].style}>
                            {/* zero-length strokes stay round although the svg is stretched */}
                            <path
                                className="chart__brush-line"
                                style={{ strokeWidth: 3 }}
                                vectorEffect="non-scaling-stroke"
                                d={s.data.map((p) => `M ${((xValue(p) - xMin) / xRange) * 100} ${previewY(p.y)} h 0.001`).join(' ')}
                            />
                        </g>
                    ))}
                </svg>
                <i className="chart__brush-shade" style={{ insetInlineStart: 0, width: `${win.a * 100}%` }} />
                <i className="chart__brush-shade" style={{ insetInlineEnd: 0, width: `${(1 - win.b) * 100}%` }} />
                <div className="chart__brush-window" data-part="window" style={{ insetInlineStart: `${win.a * 100}%`, insetInlineEnd: `${(1 - win.b) * 100}%` }}>
                    {['start', 'end'].map((part) => (
                        <span
                            key={part}
                            className={`chart__brush-handle chart__brush-handle--${part}`}
                            data-part={part}
                            role="slider"
                            tabIndex={brush ? 0 : -1}
                            aria-label={`Range ${part}`}
                            aria-valuemin={xMin}
                            aria-valuemax={xMax}
                            aria-valuenow={part === 'start' ? viewLo : viewHi}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
};

/* ---------- entry point ---------- */

export const Chart = (props) => {
    if (props.chartType === 'radial') return <RadialChart {...props} />;
    if (props.chartType === 'hbar') return <HBarChart {...props} />;
    if (props.chartType === 'heatmap') return <HeatmapChart {...props} />;
    if (props.chartType === 'scatter') return <ScatterChart {...props} />;
    return <CartesianChart {...props} />;
};