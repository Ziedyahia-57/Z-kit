import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './Chart.scss';

/* ---------- helpers ---------- */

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
const MIN_ROW_PX = 28; // minimum height of one grid row; shorter plots get fewer rows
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

// true when `direction: rtl` applies to the chart. The direction can be set on any
// ancestor (html, body, a wrapper with a class), so all of them are observed.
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

/* ---------- radial ---------- */

const RADIAL_START = -100; // degrees from 12 o'clock, clockwise
const RADIAL_END = 100;
const RING_OUT = 96; // viewBox units
const RING_IN = 66;
const CORNER = 4; // corner radius of the arcs
const SEG_GAP = 4; // gap between stacked segments
const RADIAL_TICKS = 26; // ticks along the arc in `segmented`
const TICK_W = 3.5; // viewBox units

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
    segmented = false, // thin radial ticks instead of continuous arcs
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
    // the center number rolls to its new value instead of jumping
    const [rolling] = useTweenedNumbers([center], 500);
    // keep the same number of decimals as the target, so integers stay whole while rolling
    const decimals = (String(center).split('.')[1] || '').length;
    const rolled = Number.isFinite(rolling) ? +rolling.toFixed(decimals) : center;
    // segmented: one tick per slot, coloured by the segment it falls in (null = unfilled)
    const ticks = segmented
        ? Array.from({ length: RADIAL_TICKS }, (_, i) => {
            const deg = RADIAL_START + ((i + 0.5) / RADIAL_TICKS) * sweep;
            const hit = segments.find((s) => deg >= s.a0 && deg < s.a1);
            const [x1, y1] = polar(RING_IN + TICK_W / 2, deg);
            const [x2, y2] = polar(RING_OUT - TICK_W / 2, deg);
            return { i, k: hit ? hit.k : null, x1, y1, x2, y2 };
        })
        : EMPTY;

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
                        {!segmented && track && (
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
                            {segmented
                                ? ticks.map(({ i, k, x1, y1, x2, y2 }) => (
                                    <line
                                        key={i}
                                        x1={x1}
                                        y1={y1}
                                        x2={x2}
                                        y2={y2}
                                        strokeWidth={TICK_W}
                                        strokeLinecap="round"
                                        pointerEvents="none" // the cones underneath handle hover
                                        className={
                                            k === null
                                                ? 'chart__arc chart__arc--track'
                                                : `chart__arc chart__arc--l${level(k)} ${seriesColor(k)}`.trim()
                                        }
                                    />
                                ))
                                : segments.map(({ k, d }) =>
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
                            {formatValue(rolled, isHovering ? hovered : undefined)}
                        </strong>
                        {centerLabel && <small className="chart__radial-label">{centerLabel}</small>}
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

const HBarChart = ({
    data = EMPTY, // number | number[]  (stacked: one number per segment)
    stacked = false,
    segmented = false, // thin vertical ticks instead of continuous pills
    startColor,
    max, // value that fills the whole bar (defaults to the total)
    formatValue = (v, k, percent) => `${Math.round(percent)}%`, // (value, segmentIndex, percentOfScale)
    className = '',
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

    const values = useMemo(() => {
        const list = Array.isArray(data) ? data : [data];
        const flat = list.map((v) => (Array.isArray(v) ? v.reduce((a, b) => a + b, 0) : v));
        const clean = flat.map((v) => Math.max(0, Number(v) || 0));
        return stacked ? clean : clean.slice(0, 1);
    }, [data, stacked]);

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

    const seriesColor = (k) => seriesColorClass(k, startColor, stacked);
    const isHovering = stacked && hovered !== null && values[hovered] > 0;
    const level = (k) => (isHovering ? (k === hovered ? 0 : MAX_BAR_LEVEL) : IDLE_BAR_LEVEL);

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
    const markerSegs = segments.filter((s) => s.k < values.length && (stacked || s.k === 0));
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
        <div
            ref={rootRef}
            className={`chart chart--hbar ${segmented ? 'chart--segmented' : ''} ${className}`.trim()}
        >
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
                                        className={
                                            k === null
                                                ? 'chart__hbar-tick chart__hbar-tick--track'
                                                : `chart__hbar-tick chart__hbar-tick--l${level(k)} ${seriesColor(k)}`.trim()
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
                                        className={`chart__hbar-fill chart__hbar-fill--l${level(s.k)} ${seriesColor(s.k)}`.trim()}
                                        style={fillStyle(s)}
                                    />
                                )}
                            </span>
                        ))}

                        {/* marker at the end of each bar */}
                        {markerSegs.map((s) => {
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
                                        {formatValue(values[s.k], s.k, percentOf(s.k))}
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

/* ---------- bar / area / line ---------- */

const CartesianChart = ({
    chartType = 'bar', // 'bar' | 'area' | 'line'
    data = EMPTY, // number[] (or number[][] when `stacked`, first series = bottom of the stack)
    labels, // optional x-axis labels, one per data point (defaults to the index)
    smooth = true, // line / area: curved segments (false = straight lines)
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
    const dataRef = useRef(null); // inner layer: the canvas minus the marker headroom
    const [hovered, setHovered] = useState(null);
    const [width, setWidth] = useState(0);
    const [height, setHeight] = useState(0);
    const [topPx, setTopPx] = useState(0); // height of the marker zone above the canvas
    const rootRef = useRef(null);
    const [pinned, setPinned] = useState(false); // touch: marker stays until scroll / outside tap
    const rtl = useIsRtl(canvasRef);

    const isBar = chartType === 'bar';
    const filled = chartType === 'area';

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

    // any value below zero? then the x axis moves to the middle of the plot
    const hasNeg = useMemo(() => rows.some((r) => r.some((v) => v < 0)), [rows]);

    // curves with negative values are layered, not stacked: a running total of mixed signs
    // makes the series cross and cover each other. Stacked bars split by sign instead.
    const stackData = stacked && !(hasNeg && !isBar);

    // where each series ends at point i: running totals when stacked, its own value when layered
    const tops = useMemo(() => {
        if (!stackData) return rows;
        const running = new Array(count).fill(0);
        return rows.map((row) => row.map((v, i) => (running[i] += v)));
    }, [rows, count, stackData]);

    // per index: how far the data reaches from zero (drives the scale),
    // and how high it reaches above zero (where the marker goes)
    const { extents, highs } = useMemo(() => {
        const ext = new Array(count).fill(0);
        const hi = new Array(count).fill(0);
        for (let i = 0; i < count; i++) {
            if (isBar && stacked) {
                // positive and negative segments stack separately
                let pos = 0;
                let neg = 0;
                rows.forEach((r) => {
                    if (r[i] >= 0) pos += r[i];
                    else neg -= r[i];
                });
                ext[i] = Math.max(pos, neg);
                hi[i] = pos;
            } else {
                const vals = tops.map((t) => t[i]);
                ext[i] = Math.max(0, ...vals.map(Math.abs));
                hi[i] = Math.max(0, ...vals);
            }
        }
        return { extents: ext, highs: hi };
    }, [rows, tops, count, isBar, stacked]);

    // how many grid rows fit: never more than 4, never tighter than MIN_ROW_PX.
    // With negatives each half of the plot (above / below zero) gets its own rows.
    const rowsFit = useMemo(() => {
        if (height <= 0) return 4; // not measured yet
        const room = hasNeg ? height / 2 : height;
        return Math.max(1, Math.min(4, Math.floor(room / MIN_ROW_PX)));
    }, [height, hasNeg]);

    // with negatives, leave ~10% of headroom so the extreme values never touch the plot's edges
    const { niceMax, ticks } = useMemo(
        () => buildScale(hasNeg ? extents.map((v) => v * 1.1) : extents, hasNeg ? Math.min(2, rowsFit) : rowsFit),
        [extents, hasNeg, rowsFit]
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
        () =>
            tops.map((top) =>
                top.map((v, i) => {
                    const y = yOf(v);
                    return { x: xAt(i), y: Number.isFinite(y) ? y : 100 - zero };
                })
            ),
        [tops, yOf, xAt, zero]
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
            // bars: above the positive stack / tallest bar. curves: the highest point on screen
            y: isBar ? yOf(highs[markerIndex]) : Math.min(...pts.map((p) => p.y)),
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

    const LINE_GLOW_RADIUS = 100; // % of the plot width over which the highlight fades into the line color

    /* ----- renderers ----- */

    const renderBars = () => (
        <div className="chart__bars">
            {Array.from({ length: colCount }, (_, i) => {
                const w = colW[i];
                const level = isHovering ? Math.min(Math.abs(i - hovered), MAX_BAR_LEVEL) : IDLE_BAR_LEVEL;
                const dir = rtl ? -1 : 1;
                const push = !isHovering || i === hovered ? 0 : (i < hovered ? -BAR_PUSH : BAR_PUSH) * dir;
                let above = 0; // stacked: height used by the segments above the axis
                let underneath = 0; // stacked: height used by the segments below the axis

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
                            const value = barRows[k][i];
                            const negative = value < 0;
                            const height = ((Math.abs(value) * w) / span) * 100;

                            if (grouped) {
                                return (
                                    <span
                                        key={k}
                                        className={`chart__bar chart__bar--l${level} ${seriesColor(k)}`.trim()}
                                        style={{
                                            bottom: `${negative ? zero - height : zero}%`,
                                            height: `${height}%`,
                                            right: 'auto',
                                            width: `calc${subWidth}`,
                                            left: `calc(${slotOf(k)} * (${subWidth} + ${GROUP_GAP}))`,
                                        }}
                                    />
                                );
                            }

                            // the gap between segments is taken from the outer segment of each side
                            const used = negative ? underneath : above;
                            const gap = used > 0 && !hasNeg ? 'var(--chart-seg-gap)' : '0px';
                            const edge = negative ? zero - underneath - height : zero + above; // bottom edge, in %
                            if (negative) underneath += height;
                            else above += height;

                            return (
                                <span
                                    key={k}
                                    className={`chart__bar chart__bar--l${level} ${seriesColor(k)}`.trim()}
                                    style={{
                                        bottom: `calc(${edge}% + ${negative ? '0px' : gap})`,
                                        height: `calc(${height}% - ${gap})`,
                                    }}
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
                    return (
                        <g key={k} className={seriesColor(k) || undefined}>
                            <defs>
                                <linearGradient id={lineId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="0">
                                    <stop className={`chart__lstop chart__lstop--dim ${isHovering ? '' : 'chart__lstop--idle'}`.trim()} offset="0%" />
                                    <stop className={`chart__lstop chart__lstop--dim ${isHovering ? '' : 'chart__lstop--idle'}`.trim()} offset={stopAt(gx - LINE_GLOW_RADIUS)} />
                                    <stop className="chart__lstop" offset={stopAt(gx)} />
                                    <stop className={`chart__lstop chart__lstop--dim ${isHovering ? '' : 'chart__lstop--idle'}`.trim()} offset={stopAt(gx + LINE_GLOW_RADIUS)} />
                                    <stop className={`chart__lstop chart__lstop--dim ${isHovering ? '' : 'chart__lstop--idle'}`.trim()} offset="100%" />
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
                            <path d={line} className="chart__line" vectorEffect="non-scaling-stroke" style={{ stroke: `url(#${lineId})` }} />
                        </g>
                    );
                })}
        </svg>
    );

    return (
        <div
            ref={rootRef}
            className={`chart chart--${chartType} ${showXAxis ? 'chart--xaxis' : ''} ${showYAxis ? 'chart--yaxis' : ''} ${hasNeg ? 'chart--negative' : ''} ${className}`.trim()}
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
                    <div ref={dataRef} className="chart__data">
                        <div className="chart__grid" aria-hidden="true">
                            {hasNeg && <i className="chart__zero" style={{ bottom: `${zero}%` }} />}
                            {ticks.map((t) => (
                                <i key={t} style={{ bottom: `${zero + (t / span) * 100}%` }} />
                            ))}
                            {hasNeg &&
                                ticks.map((t) => (
                                    <i key={`-${t}`} style={{ bottom: `${zero - (t / span) * 100}%` }} />
                                ))}
                            {extra && (
                                <i
                                    className="chart__grid-extra"
                                    style={{ bottom: `${zero + extra.offset}%`, opacity: isHovering ? 0.25 : 0.5 }}
                                />
                            )}
                            {hasNeg && extra && (
                                <i
                                    className="chart__grid-extra"
                                    style={{ bottom: `${zero - extra.offset}%`, opacity: isHovering ? 0.25 : 0.5 }}
                                />
                            )}
                        </div>

                        {isBar ? renderBars() : renderCurves()}

                        {markers.map(({ k, p, value }) => {
                            // bars: a negative bar keeps its marker above the axis
                            const y = isBar ? Math.min(p.y, zeroY) : p.y;
                            return (
                                <div
                                    key={k}
                                    className={markerClass}
                                    style={{ left: markerLeft(k, p), bottom: `${100 - y}%` }}
                                    aria-hidden="true"
                                >
                                    <small className="chart__marker-label">{formatValue(value, k)}</small>
                                    <i className="chart__marker-line" />
                                </div>
                            );
                        })}

                        {curveMarker && (
                            <div
                                className={markerClass}
                                style={{ left: curveMarker.left, bottom: `${100 - curveMarker.y}%` }}
                                aria-hidden="true"
                            >
                                <div className="chart__marker-values">
                                    {curveMarker.items.reverse().map(({ k, value }) => (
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
        </div>
    );
};

/* ---------- entry point ---------- */

export const Chart = (props) => {
    if (props.chartType === 'radial') return <RadialChart {...props} />;
    if (props.chartType === 'hbar') return <HBarChart {...props} />;
    return <CartesianChart {...props} />;
};
