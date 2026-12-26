import { useEffect, useState } from 'react';
import { Chart } from './Chart';
import { Button } from '../button/Button';

const START_COLORS = [
    'gray',
    'red',
    'orange',
    'yellow',
    'lime',
    'green',
    'lightblue',
    'blue',
    'purple',
    'pink',
];

const COLOR_WHEEL = ['pink', 'purple', 'blue', 'lightblue', 'green', 'lime', 'yellow', 'orange', 'red'];

const MAX_SERIES = 6;

// Series building: every chart receives `series` = [{ name, color, data, type, dashed, stack }]

// Same walk the old `startColor` prop did: gray first, then the wheel.
const colorAt = (start, k) => {
    if (start === 'gray') return k === 0 ? 'gray' : COLOR_WHEEL[(k - 1) % COLOR_WHEEL.length];
    const i = COLOR_WHEEL.indexOf(start);
    return i === -1 ? undefined : COLOR_WHEEL[(i + k) % COLOR_WHEEL.length];
};

// single:   every series stacks together
// multiple: series listed in the same group stack together; unlisted ones stay separate.
//           Numbers start at 1: [[1, 2], [3]]
const STACK_MODES = ['single', 'multiple'];

const groupsArgType = {
    control: 'object',
    description: 'Series that stack together, e.g. [[1, 2], [3]]. Unlisted series stay separate',
    if: { arg: 'stackMode', eq: 'multiple' },
};

const stackFor = (mode, groups = []) => (k) => {
    if (mode === 'single') return 'total';
    const i = groups.findIndex((group) => group.includes(k + 1));
    return i === -1 ? undefined : `group-${i + 1}`;
};

// Used when `mixed` is on: each series picks its own renderer. `dashed` is
// only honoured by line series, and `stack` only by bar and area series.
const MIXED_TYPES = ['bar', 'bar', 'line', 'line', 'area', 'line'];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const labelAt = (i) => (i < 12 ? MONTHS[i] : `${MONTHS[i % 12]} ${Math.floor(i / 12) + 1}`);

const buildSeries = ({ rows, count, startColor, stackMode, groups, mixed, negativeX }) => {
    const getStack = stackFor(stackMode, groups);

    return rows.slice(0, count).map((values, k) => ({
        name: `Series ${k + 1}`,
        color: colorAt(startColor, k),
        data: values.map((y, i) => ({ x: negativeX ? i - Math.floor(values.length / 2) : labelAt(i), y })),
        type: mixed ? MIXED_TYPES[k % MIXED_TYPES.length] : undefined,
        dashed: k % 2 === 1,
        stack: getStack(k),
    }));
};

// Random helpers

const randomBetween = (min, max) =>
    Math.random() * (max - min) + min;

const randomValue = (negativeY = false) =>
    Math.round(
        negativeY
            ? randomBetween(-250, 250)
            : randomBetween(250, 700)
    );

// Generate realistic time-series data.
// Combines a baseline, trend, seasonality and natural noise.
const randomData = (count, negativeY = false) => {
    // Give each click a clearly different overall shape and scale.
    const baseline = negativeY
        ? randomBetween(-350, 350)
        : randomBetween(150, 950);

    const trend = randomBetween(-10, 10);
    const amplitude = randomBetween(45, 180);
    const phase = randomBetween(0, Math.PI * 2);
    const noise = randomBetween(15, 55);
    const cycleLength = randomBetween(7, 18);

    return Array.from({ length: count }, (_, i) => {
        const seasonal =
            Math.sin((i / cycleLength) * Math.PI * 2 + phase) *
            amplitude;

        const variation = randomBetween(-noise, noise);

        const value =
            baseline +
            trend * i +
            seasonal +
            variation;

        return Math.round(negativeY ? value : Math.max(0, value));
    });
};

// Generate the next point using the previous trend.
const nextPoint = (values, negativeY = false) => {
    const last = values[values.length - 1] ?? randomValue(negativeY);
    const previous = values[values.length - 2] ?? last;

    const momentum = (last - previous) * 0.3;
    const volatility = Math.max(10, Math.abs(last) * 0.035);

    const spike =
        Math.random() < 0.04
            ? randomBetween(-1, 1) * volatility * 3
            : 0;

    const value =
        last +
        momentum +
        randomBetween(-volatility, volatility) +
        spike;

    return Math.round(negativeY ? value : Math.max(0, value));
};

// Preserve existing values and extend the series naturally.
const resizeData = (rows, points, negativeY = false) =>
    rows.map((row) => {
        const resized = row.slice(0, points);

        while (resized.length < points) {
            resized.push(nextPoint(resized, negativeY));
        }

        return resized;
    });

// Realistic variation for radial and horizontal bar values.
const varyValue = (value, max = Infinity) => {
    const volatility = Math.max(10, value * 0.12);

    const spike =
        Math.random() < 0.05
            ? randomBetween(-0.2, 0.2) * value
            : 0;

    return Math.round(
        Math.max(
            0,
            Math.min(
                max,
                value + randomBetween(-volatility, volatility) + spike
            )
        )
    );
};

// Shared labels

const EN_LABELS = {
    randomize: 'Randomize',
    add: 'Add cell',
    auto: 'Auto-refresh',
    stopAuto: 'Stop auto-refresh',
};

const AR_LABELS = {
    randomize: 'عشوائي',
    add: 'إضافة خلية',
    auto: 'تحديث تلقائي',
    stopAuto: 'إيقاف التحديث التلقائي',
};

// Card headers

const EN_CARDS = {
    line: { title: 'Revenue', prefix: '$', unit: 'USD' },
    area: { title: 'Net profit', prefix: '$', unit: 'USD' },
    bar: { title: 'Sales', unit: 'units' },
    radial: { title: 'Traffic', unit: 'visits' },
    scatter: { title: 'Order value', prefix: '$', unit: 'average' },
    hbar: { title: 'Requests', unit: 'req' },
    heatmap: { title: 'Contributions', unit: 'chats' },
};

const AR_CARDS = {
    line: { title: 'الإيرادات', prefix: '$', unit: 'USD' },
    area: { title: 'صافي الربح', prefix: '$', unit: 'USD' },
    bar: { title: 'المبيعات', unit: 'وحدة' },
    radial: { title: 'الزيارات', unit: 'زيارة' },
    scatter: { title: 'قيمة الطلب', prefix: '$', unit: 'المتوسط' },
    hbar: { title: 'الطلبات', unit: 'طلب' },
    heatmap: { title: 'المساهمات', unit: 'محادثة' },
};

const sum = (list) => list.reduce((a, b) => a + b, 0);

const formatCard = (v, { prefix = '' }) =>
    `${v < 0 ? '-' : ''}${prefix}${Math.abs(Math.round(v)).toLocaleString('en-US')}`;

// Dark mode decorator

const withDarkModeControl = (Story, context) => {
    const { darkmode = false } = context.args;

    useEffect(() => {
        const main = document.querySelector('.sb-show-main');

        if (darkmode) {
            document.body.setAttribute('data-dark', 'true');
            main?.style.setProperty('background', 'var(--gray-975)', 'important');
        } else {
            document.body.removeAttribute('data-dark');
            main?.style.setProperty('background', 'var(--gray-25)', 'important');
        }

        return () => {
            document.body.removeAttribute('data-dark');
            main?.style.removeProperty('background');
        };
    }, [darkmode]);

    return <Story />;
};

// RTL decorator

const withRTLControl = (Story, context) => {
    const { rtl = false } = context.args;

    return (
        <div className={rtl ? 'rtl' : ''}>
            <Story />
        </div>
    );
};

// Resizable container

const ResizableBox = ({ width = 320, height = 180, children }) => (
    <>
        <style>
            {`
                .resizable-box {
                    min-width: 160px;
                    min-height: fit-content;
                    max-width: 90vw;
                    padding: 16px;
                    box-sizing: border-box;
                    border: 1px solid var(--gray-50);
                    border-radius: 8px;
                    background: var(--gray-25);
                    resize: both;
                    overflow: hidden;
                }

                body[data-dark="true"] .resizable-box {
                    border-color: var(--gray-900);
                    background: var(--gray-950);
                }
            `}
        </style>

        <div className="resizable-box" style={{ width, height }}>
            {children}
        </div>
    </>
);

const withResizableContainer = (Story, context) =>
    context.parameters.resizableContainer === false ? (
        <Story />
    ) : (
        <ResizableBox
            width={context.args.containerWidth}
            height={context.args.containerHeight}
        >
            <Story />
        </ResizableBox>
    );

// Shared story card

const StoryCard = ({ title, value, unit, fill = false, children }) => (
    <>
        <style>
            {`
                .hbar-card__title {
                align-items: center;
                }
                .hbar-card__title,
                .hbar-card__unit { color: var(--gray-600); }

                .hbar-card__value { color: var(--gray-950); }

                body[data-dark="true"] .hbar-card__title,
                body[data-dark="true"] .hbar-card__unit {
                    color: var(--gray-400);
                }

                body[data-dark="true"] .hbar-card__value {
                    color: var(--gray-50);
                }
            `}
        </style>

        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                height: fill ? '100%' : undefined,
            }}
        >
            <div className="group">
                <p
                    className="hbar-card__title"
                    style={{ display: 'flex', gap: 8, margin: 0 }}
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="m12 14 4-4" />
                        <path d="M3.34 19a10 10 0 1 1 17.32 0" />
                    </svg>
                    {title}
                </p>

                <div
                    style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: 8,
                        marginTop: 4,
                    }}
                >
                    <span
                        className="hbar-card__value"
                        style={{ fontSize: '1.5rem', fontWeight: 500 }}
                    >
                        {value}
                    </span>

                    <span className="hbar-card__unit">{unit}</span>
                </div>
            </div>

            <div
                style={
                    fill
                        ? {
                            width: "100%",
                            flex: 1,
                            minHeight: 0,
                            display: 'flex',
                            flexDirection: 'column',
                        }
                        : undefined
                }
            >
                {children}
            </div>
        </div>
    </>
);

// Storybook configuration

const meta = {
    title: 'Z-kit/Chart',
    component: Chart,

    decorators: [
        withResizableContainer,
        withRTLControl,
        withDarkModeControl,
    ],

    parameters: {
        layout: 'centered',
    },

    argTypes: {
        darkmode: {
            control: 'boolean',
            table: { category: 'Display' },
        },

        rtl: {
            control: 'boolean',
            table: { category: 'Display' },
        },

        chartType: {
            control: 'inline-radio',
            options: ['line', 'area', 'bar', 'radial', 'hbar', 'scatter', 'heatmap'],
        },

        series: { control: 'object' },

        containerWidth: {
            control: { type: 'range', min: 160, max: 900, step: 10 },
            table: { category: 'Container' },
        },

        containerHeight: {
            control: { type: 'range', min: 110, max: 500, step: 10 },
            table: { category: 'Container' },
        },
    },

    args: {
        darkmode: false,
        rtl: false,
        containerWidth: 320,
        containerHeight: 260,
    },
};

export default meta;

// Shared auto-refresh buttons (the add button only shows when `onAdd` is passed)

const Controls = ({ labels, onRandomize, onAdd, auto, onToggleAuto }) => (
    <div style={{ display: 'flex', gap: 8 }}>
        <Button variant="secondary" monochrome={true} onClick={onRandomize}>
            {labels.randomize}
        </Button>

        {onAdd && (
            <Button variant="secondary" monochrome={true} onClick={onAdd}>
                {labels.add}
            </Button>
        )}

        <Button variant="secondary" monochrome={true} onClick={onToggleAuto}>
            {auto ? labels.stopAuto : labels.auto}
        </Button>
    </div>
);

const demoColumn = {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    color: 'var(--gray-500)',
};

// Random chart demo (line / area / bar)

const RandomChart = ({
    chartType,
    points,
    smooth,
    mixed,
    stackMode,
    groups,
    seriesCount = 2,
    startColor,
    showXAxis,
    showYAxis,
    showXGrid,
    showYGrid,
    showCursor,
    showMarker,
    brush,
    headroom,
    negativeY = false,
    negativeX = false,
    showAxisLine,
    containerWidth,
    containerHeight,
    labels,
    card,
}) => {
    const make = () =>
        Array.from(
            { length: MAX_SERIES },
            () => randomData(points, negativeY)
        );

    const [rows, setRows] = useState(make);
    const [auto, setAuto] = useState(false);

    // Adjust the number of points without destroying existing data.
    useEffect(() => {
        setRows((prev) => resizeData(prev, points, negativeY));
    }, [points]);

    // Generate a new dataset when negative mode changes.
    useEffect(() => {
        setRows(make());
    }, [negativeY]);

    // Advance the chart naturally instead of regenerating everything.
    useEffect(() => {
        if (!auto) return undefined;

        const id = setInterval(() => {
            setRows((prev) =>
                prev.map((row) => [
                    ...row.slice(1),
                    nextPoint(row, negativeY),
                ])
            );
        }, 1500);

        return () => clearInterval(id);
    }, [auto, negativeY]);

    const series = buildSeries({ rows, count: seriesCount, startColor, stackMode, groups, mixed, negativeX });

    return (
        <div style={demoColumn}>
            <Controls
                labels={labels}
                onRandomize={() => setRows(make())}
                auto={auto}
                onToggleAuto={() => setAuto((a) => !a)}
            />

            <ResizableBox width={containerWidth} height={containerHeight}>
                <StoryCard
                    fill
                    title={card.title}
                    value={formatCard(sum(series.flatMap((s) => s.data.map((p) => p.y))), card)}
                    unit={card.unit}
                >
                    <Chart
                        chartType={chartType}
                        mixed={mixed}
                        smooth={smooth}
                        series={series}
                        showXAxis={showXAxis}
                        showYAxis={showYAxis}
                        showXGrid={showXGrid}
                        showYGrid={showYGrid}
                        showCursor={showCursor}
                        showMarker={showMarker}
                        showAxisLine={showAxisLine}
                        brush={brush}
                        headroom={headroom}
                    />
                </StoryCard>
            </ResizableBox>
        </div>
    );
};

// Radial / hbar demos: each series is a segment (data is summed per series)

const SEGMENT_NAMES = ['Desktop', 'Mobile', 'Tablet', 'Other', 'TV', 'Watch'];

const segmentSeries = (values, startColor, stackMode = 'single', groups = []) => {
    const getStack = stackFor(stackMode, groups);

    return values.map((v, k) => ({
        name: SEGMENT_NAMES[k % SEGMENT_NAMES.length],
        color: colorAt(startColor, k),
        data: [{ x: SEGMENT_NAMES[k % SEGMENT_NAMES.length], y: v }],
        stack: getStack(k),
    }));
};

const useRandomValues = (initial, max) => {
    const [random, setRandom] = useState(null);
    const [auto, setAuto] = useState(false);
    const key = initial.join(',');

    useEffect(() => {
        setRandom(null);
    }, [key, max]);

    // Manual randomization should visibly redraw the values, not just nudge them.
    const randomize = () =>
        setRandom(initial.map(() => Math.round(randomBetween(max * 0.12, max * 0.92))));

    useEffect(() => {
        if (!auto) return undefined;

        const id = setInterval(() => {
            setRandom((prev) => (prev ?? initial).map((v) => varyValue(v, max)));
        }, 1500);

        return () => clearInterval(id);
    }, [auto, key, max]);

    return { values: random ?? initial, randomize, auto, toggleAuto: () => setAuto((a) => !a) };
};

const RadialDemo = ({
    full = false,
    segmented = false,
    stackMode,
    groups,
    max,
    data,
    centerLabel,
    showMarker,
    startColor,
    containerWidth,
    containerHeight,
    labels,
    card,
}) => {
    const { values, randomize, auto, toggleAuto } = useRandomValues(data, max);

    return (
        <div style={demoColumn}>
            <Controls labels={labels} onRandomize={randomize} auto={auto} onToggleAuto={toggleAuto} />

            <ResizableBox width={containerWidth} height={containerHeight}>
                <StoryCard
                    fill
                    title={card.title}
                    value={formatCard(sum(values), card)}
                    unit={card.unit}
                >
                    <Chart
                        chartType="radial"
                        full={full}
                        segmented={segmented}
                        series={segmentSeries(values, startColor, stackMode, groups)}
                        max={max}
                        centerLabel={centerLabel}
                        showMarker={showMarker}
                        formatValue={(v) => v}
                    />
                </StoryCard>
            </ResizableBox>
        </div>
    );
};
// Scatter demo: numeric x and y, one loosely correlated cloud per series.
// `negativeX` / `negativeY` spread that axis around zero.
const scatterX = (negativeX) => Math.round(negativeX ? randomBetween(-50, 50) : randomBetween(1, 100));
const scatterY = (y, negativeY) => Math.round(negativeY ? y : Math.max(0, y));

const makeCloud = (count, negativeY, negativeX) => {
    const slope = randomBetween(2, 7);
    const base = negativeY ? randomBetween(-60, 60) : randomBetween(50, 300);
    return Array.from({ length: count }, () => {
        const x = scatterX(negativeX);
        return { x, y: scatterY(base + slope * (negativeX && !negativeY ? x + 50 : x) + randomBetween(-90, 90), negativeY) };
    });
};

// a new point follows the cloud: its y starts from the neighbour with the closest x
const resizeCloud = (cloud, count, negativeY, negativeX) => {
    const resized = cloud.slice(0, count);
    while (resized.length < count) {
        const x = scatterX(negativeX);
        const near = resized.reduce((a, p) => (Math.abs(p.x - x) < Math.abs(a.x - x) ? p : a), resized[0] ?? { x, y: 0 });
        resized.push({ x, y: scatterY(near.y + randomBetween(-90, 90), negativeY) });
    }
    return resized;
};

const ScatterDemo = ({ points, negativeY = false, negativeX = false, seriesCount, startColor, containerWidth, containerHeight, labels, card, chartProps }) => {
    const make = () => Array.from({ length: MAX_SERIES }, () => makeCloud(points, negativeY, negativeX));
    const [clouds, setClouds] = useState(make);
    const [auto, setAuto] = useState(false);

    // keep the existing points: drop from the end, or append random ones
    useEffect(() => {
        setClouds((prev) => prev.map((cloud) => resizeCloud(cloud, points, negativeY, negativeX)));
    }, [points]);

    useEffect(() => {
        setClouds(make());
    }, [negativeY, negativeX]);

    useEffect(() => {
        if (!auto) return undefined;
        const id = setInterval(() => {
            setClouds((prev) =>
                prev.map((c) => c.map((p) => ({ x: p.x, y: scatterY(p.y + randomBetween(-30, 30), negativeY) })))
            );
        }, 1500);
        return () => clearInterval(id);
    }, [auto, negativeY]);

    const series = clouds.slice(0, seriesCount).map((data, k) => ({
        name: `Series ${k + 1}`,
        color: colorAt(startColor, k),
        data,
    }));
    const ys = series.flatMap((s) => s.data.map((p) => p.y));

    return (
        <div style={demoColumn}>
            <Controls labels={labels} onRandomize={() => setClouds(make())} auto={auto} onToggleAuto={() => setAuto((a) => !a)} />
            <ResizableBox width={containerWidth} height={containerHeight}>
                <StoryCard fill title={card.title} value={formatCard(sum(ys) / Math.max(ys.length, 1), card)} unit={card.unit}>
                    <Chart chartType="scatter" series={series} {...chartProps} />
                </StoryCard>
            </ResizableBox>
        </div>
    );
};

const HBarDemo = ({
    segmented = false,
    showMarker,
    stackMode,
    groups,
    max,
    data,
    startColor,
    containerWidth,
    labels,
    card,
}) => {
    const { values, randomize, auto, toggleAuto } = useRandomValues(data, max);

    return (
        <div style={demoColumn}>
            <Controls labels={labels} onRandomize={randomize} auto={auto} onToggleAuto={toggleAuto} />

            <ResizableBox width={containerWidth} height="auto">
                <StoryCard
                    fill={true}
                    title={card.title}
                    value={formatCard(sum(values), card)}
                    unit={card.unit}
                >
                    <Chart
                        chartType="hbar"
                        segmented={segmented}
                        series={segmentSeries(values, startColor, stackMode, groups)}
                        max={max}
                        showMarker={showMarker}
                    />
                </StoryCard>
            </ResizableBox>
        </div>
    );
};

// Heatmap demo: each series is a row (weekday), each data point a cell

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const heatValue = () => (Math.random() < 0.25 ? 0 : Math.round(randomBetween(1, 40)));

const makeHeat = (cols) =>
    WEEKDAYS.map(() => Array.from({ length: cols }, heatValue));

const resizeHeat = (rows, cols) =>
    rows.map((row) => {
        const resized = row.slice(0, cols);
        while (resized.length < cols) resized.push(heatValue());
        return resized;
    });

const isoDate = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Monday of the first column: the grid starts so that it ends this week.
// Dates come from this fixed start, so adding a cell never shifts the existing ones.
const startDateFor = (cols) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - (cols - 1) * 7);
    return d;
};

const heatDate = (start, r, c) => {
    const d = new Date(start);
    d.setDate(d.getDate() + c * 7 + r); // columns are Mon-Sun weeks
    return isoDate(d);
};

const HeatmapDemo = ({
    cols,
    fitContent,
    startColor,
    showXAxis,
    showYAxis,
    showLegend,
    showMarker,
    locale,
    containerWidth,
    containerHeight,
    labels,
    legendLabels,
    card,
}) => {
    const [start] = useState(() => startDateFor(cols));
    const [rows, setRows] = useState(() => makeHeat(cols));
    const [auto, setAuto] = useState(false);

    useEffect(() => {
        setRows((prev) => resizeHeat(prev, cols));
    }, [cols]);

    useEffect(() => {
        if (!auto) return undefined;

        const id = setInterval(() => {
            setRows((prev) =>
                prev.map((row) =>
                    row.map((v) => (v === 0 && Math.random() < 0.9 ? 0 : varyValue(v || 10, 60)))
                )
            );
        }, 1500);

        return () => clearInterval(id);
    }, [auto]);

    // Adds ONE cell: finishes the current week first, then starts a new column.
    const addCell = () =>
        setRows((prev) => {
            const longest = Math.max(...prev.map((row) => row.length));
            const target = Math.max(0, prev.findIndex((row) => row.length < longest));
            return prev.map((row, r) => (r === target ? [...row, heatValue()] : row));
        });

    const series = rows.map((values, r) => ({
        name: WEEKDAYS[r],
        color: startColor,
        data: values.map((y, c) => ({ x: heatDate(start, r, c), y })),
    }));

    return (
        <div style={demoColumn}>
            <Controls
                labels={labels}
                onRandomize={() => setRows(makeHeat(cols))}
                onAdd={addCell}
                auto={auto}
                onToggleAuto={() => setAuto((a) => !a)}
            />

            <ResizableBox
                width={fitContent ? 'fit-content' : containerWidth}
                height={fitContent ? 'auto' : containerHeight}
            >
                <StoryCard
                    fill={!fitContent}
                    title={card.title}
                    value={formatCard(sum(rows.flat()), card)}
                    unit={card.unit}
                >
                    <Chart
                        chartType="heatmap"
                        series={series}
                        showXAxis={showXAxis}
                        showYAxis={showYAxis}
                        showLegend={showLegend}
                        showMarker={showMarker}
                        legendLabels={legendLabels}
                        locale={locale}
                    />
                </StoryCard>
            </ResizableBox>
        </div>
    );
};

// Shared chart controls

const chartArgTypes = {
    groups: groupsArgType,

    points: {
        control: { type: 'number', min: 5, max: 60, step: 1 },
    },

    smooth: {
        control: 'boolean',
        description: 'Line / area: curved (on) or straight (off) segments',
    },

    mixed: {
        control: 'boolean',
        description: 'Let each series pick its own `type` (bar / line / area)',
    },

    stackMode: {
        control: 'inline-radio',
        options: STACK_MODES,
        description: 'single: one stack. multiple: stacks defined by groups',
    },

    negativeX: {
        control: 'boolean',
        description: 'Include negative x values (the y axis moves to the middle)',
        table: { category: 'Display' },
    },

    negativeY: {
        control: 'boolean',
        description: 'Include negative y values (the x axis moves to the middle)',
        table: { category: 'Display' },
    },

    seriesCount: {
        control: { type: 'range', min: 1, max: 6, step: 1 },
        description: 'Number of series',
    },

    startColor: {
        control: 'select',
        options: START_COLORS,
        description: 'Color of the first series; the rest follow the color wheel',
    },

    showXAxis: {
        control: 'boolean',
        table: { category: 'Display' },
    },

    showYAxis: {
        control: 'boolean',
        table: { category: 'Display' },
    },

    showXGrid: {
        control: 'boolean',
        description: 'Vertical dashed lines. When off, the hovered point still shows its own',
        table: { category: 'Display' },
    },

    showYGrid: {
        control: 'boolean',
        description: 'Horizontal dashed rows. When off, the hovered point still shows its own',
        table: { category: 'Display' },
    },

    showAxisLine: {
        control: 'boolean',
        description: 'Outline of the x and y axes',
        table: { category: 'Display' },
    },

    showCursor: {
        control: 'boolean',
        description: 'Hover guides for the grids that are switched off',
        table: { category: 'Display' },
    },

    showMarker: {
        control: 'boolean',
        description: 'Show or hide hover markers and highlighting',
        table: { category: 'Display' },
    },

    brush: {
        control: 'boolean',
        description: 'Range brush under the chart (drag its edges or window), and drag a zone on the chart itself to zoom. Once zoomed: scroll sideways, shift + drag or two fingers to move the zone. Double-click the chart to reset',
        table: { category: 'Display' },
    },

    headroom: {
        control: { type: 'range', min: 0, max: 3, step: 1 },
        description: 'Extra grid rows above the data (room for the hover marker)',
    },
};

const radialArgTypes = {
    groups: groupsArgType,

    showMarker: {
        control: 'boolean',
        description: 'Show or hide hover markers and segment highlighting',
        table: { category: 'Display' },
    },

    full: {
        control: 'boolean',
        description: 'Full circle (on) or half (off)',
    },

    segmented: {
        control: 'boolean',
        description: 'Enable segmented rendering',
    },

    stackMode: {
        control: 'inline-radio',
        options: STACK_MODES,
        description: 'single: one stack. multiple: stacks defined by groups',
    },

    startColor: {
        control: 'select',
        options: START_COLORS,
        description: 'Color of the first segment; the rest follow the color wheel',
    },

    max: {
        control: { type: 'range', min: 100, max: 3000, step: 10 },
    },

    data: {
        control: 'object',
        description: 'One value per series / segment',
    },

    centerLabel: { control: 'text' },
};

const hbarArgTypes = {
    groups: groupsArgType,

    showMarker: {
        control: 'boolean',
        description: 'Show or hide hover markers and segment highlighting',
        table: { category: 'Display' },
    },

    segmented: {
        control: 'boolean',
        description: 'Enable segmented rendering',
    },

    stackMode: {
        control: 'inline-radio',
        options: STACK_MODES,
        description: 'single: one stack. multiple: stacks defined by groups',
    },

    startColor: {
        control: 'select',
        options: START_COLORS,
        description: 'Color of the first segment; the rest follow the color wheel',
    },

    max: {
        control: { type: 'range', min: 100, max: 1000, step: 10 },
    },

    data: {
        control: 'object',
        description: 'One value per series / segment',
    },
};

const heatmapArgTypes = {
    cols: {
        control: { type: 'range', min: 6, max: 40, step: 1 },
        description: 'Data points per series (columns)',
    },

    fitContent: {
        control: 'boolean',
        description: 'The card hugs the grid (container width / height are ignored)',
        table: { category: 'Container' },
    },

    startColor: {
        control: 'select',
        options: START_COLORS,
        description: 'Color of the grid',
    },

    showXAxis: {
        control: 'boolean',
        description: 'Month labels under the grid',
    },

    showYAxis: {
        control: 'boolean',
        description: 'Series names beside the grid (every other row)',
    },

    showLegend: {
        control: 'boolean',
        description: 'Less / More legend and the range',
    },

    showMarker: {
        control: 'boolean',
        description: 'Show or hide the hover marker and cell highlighting',
        table: { category: 'Display' },
    },
};

// Shared default arguments

const defaultChartArgs = {
    groups: [[1, 3], [2, 4]],
    points: 20,
    smooth: true,
    mixed: false,
    stackMode: 'single',
    negativeY: false,
    negativeX: false,
    seriesCount: 2,
    startColor: 'blue',
    showXAxis: true,
    showYAxis: false,
    showXGrid: false,
    showYGrid: true,
    showCursor: true,
    showMarker: true,
    brush: false,
    showAxisLine: true,
    headroom: 0,
};

const defaultRadialArgs = {
    groups: [[1, 3], [2, 4]],
    full: false,
    segmented: false,
    stackMode: 'single',
    startColor: 'blue',
    max: 1830,
    data: [450, 360, 450, 300],
    centerLabel: 'Visitors',
    showMarker: true,
};

const defaultHeatmapArgs = {
    cols: 22,
    fitContent: true,
    startColor: 'orange',
    showXAxis: false,
    showYAxis: false,
    showLegend: true,
    showMarker: true,
    containerWidth: 400,
    containerHeight: 230,
};

const defaultHBarArgs = {
    groups: [[1, 3], [2, 4]],
    segmented: false,
    stackMode: 'single',
    startColor: 'purple',
    max: 1000,
    data: [450, 360, 200, 300],
    showMarker: true,
    containerWidth: 440,
};

// Story factories

const createChartStory = (displayName, chartType, { labels = EN_LABELS, cards = EN_CARDS, args = {} } = {}) => ({
    name: displayName,
    parameters: { resizableContainer: false },

    render: (a) => (
        <RandomChart
            chartType={chartType}
            points={a.points}
            smooth={a.smooth}
            mixed={a.mixed}
            stackMode={a.stackMode}
            groups={a.groups}
            negativeY={a.negativeY}
            negativeX={a.negativeX}
            seriesCount={a.seriesCount}
            startColor={a.startColor}
            showXAxis={a.showXAxis}
            showYAxis={a.showYAxis}
            showXGrid={a.showXGrid}
            showYGrid={a.showYGrid}
            showCursor={a.showCursor}
            showMarker={a.showMarker}
            showAxisLine={a.showAxisLine}
            brush={a.brush}
            headroom={a.headroom}
            containerWidth={a.containerWidth}
            containerHeight={a.containerHeight}
            labels={labels}
            card={cards[chartType]}
        />
    ),

    argTypes: chartArgTypes,
    args: { ...defaultChartArgs, ...args },
});

const createRadialStory = (displayName, { labels = EN_LABELS, card = EN_CARDS.radial, args = {} } = {}) => ({
    name: displayName,
    parameters: { resizableContainer: false },

    render: (a) => (
        <RadialDemo
            full={a.full}
            segmented={a.segmented}
            stackMode={a.stackMode}
            groups={a.groups}
            max={a.max}
            data={a.data}
            centerLabel={a.centerLabel}
            showMarker={a.showMarker}
            startColor={a.startColor}
            containerWidth={a.containerWidth}
            containerHeight={a.containerHeight}
            labels={labels}
            card={card}
        />
    ),

    argTypes: radialArgTypes,
    args: { ...defaultRadialArgs, ...args },
});
const SCATTER_CONTROLS = [
    'points', 'negativeY', 'negativeX', 'seriesCount', 'startColor', 'showXAxis', 'showYAxis', 'showXGrid',
    'showYGrid', 'showCursor', 'showMarker', 'brush', 'showAxisLine', 'headroom',
];

const createScatterStory = (displayName, { labels = EN_LABELS, card = EN_CARDS.scatter, args = {} } = {}) => ({
    name: displayName,
    parameters: { resizableContainer: false },
    render: ({ points, negativeY, negativeX, seriesCount, startColor, containerWidth, containerHeight, darkmode, rtl, ...chartProps }) => (
        <ScatterDemo
            {...{ points, negativeY, negativeX, seriesCount, startColor, containerWidth, containerHeight, labels, card, chartProps }}
        />
    ),
    argTypes: Object.fromEntries(SCATTER_CONTROLS.map((key) => [key, chartArgTypes[key]])),
    args: {
        ...Object.fromEntries(SCATTER_CONTROLS.map((key) => [key, defaultChartArgs[key]])),
        points: 30,
        ...args,
    },
});

const createHBarStory = (displayName, { labels = EN_LABELS, card = EN_CARDS.hbar, args = {} } = {}) => ({
    name: displayName,
    parameters: { resizableContainer: false },

    render: (a) => (
        <HBarDemo
            segmented={a.segmented}
            showMarker={a.showMarker}
            stackMode={a.stackMode}
            groups={a.groups}
            max={a.max}
            data={a.data}
            startColor={a.startColor}
            containerWidth={a.containerWidth}
            labels={labels}
            card={card}
        />
    ),

    argTypes: hbarArgTypes,
    args: { ...defaultHBarArgs, ...args },
});

const createHeatmapStory = (displayName, { labels = EN_LABELS, card = EN_CARDS.heatmap, legendLabels, locale, args = {} } = {}) => ({
    name: displayName,
    parameters: { resizableContainer: false },

    render: (a) => (
        <HeatmapDemo
            cols={a.cols}
            fitContent={a.fitContent}
            startColor={a.startColor}
            showXAxis={a.showXAxis}
            showYAxis={a.showYAxis}
            showLegend={a.showLegend}
            showMarker={a.showMarker}
            containerWidth={a.containerWidth}
            containerHeight={a.containerHeight}
            labels={labels}
            legendLabels={legendLabels}
            locale={locale}
            card={card}
        />
    ),

    argTypes: heatmapArgTypes,
    args: { ...defaultHeatmapArgs, ...args },
});

// LTR stories

export const lineChart = createChartStory('Line chart', 'line', { args: { stackMode: 'single' } });

export const areaChart = createChartStory('Area chart', 'area');

export const barChart = createChartStory('Bar chart', 'bar');

// Bars, lines (some dashed) and areas in one chart
export const mixedChart = createChartStory('Mixed chart', 'bar', {
    args: { mixed: true, stackMode: 'multiple', groups: [[1, 3, 5], [2, 4]], seriesCount: 5 },
});

export const radialChart = createRadialStory('Radial chart');

export const scatterChart = createScatterStory('Scatter chart');

export const hbarChart = createHBarStory('Hbar chart');

export const heatmapChart = createHeatmapStory('Heatmap chart');

// RTL stories

export const lineChartRTL = createChartStory('Line chart (rtl)', 'line', {
    labels: AR_LABELS,
    cards: AR_CARDS,
    args: { stackMode: 'single', rtl: true },
});

export const areaChartRTL = createChartStory('Area chart (rtl)', 'area', {
    labels: AR_LABELS,
    cards: AR_CARDS,
    args: { rtl: true },
});

export const barChartRTL = createChartStory('Bar chart (rtl)', 'bar', {
    labels: AR_LABELS,
    cards: AR_CARDS,
    args: { rtl: true },
});

export const mixedChartRTL = createChartStory('Mixed chart (rtl)', 'bar', {
    labels: AR_LABELS,
    cards: AR_CARDS,
    args: { mixed: true, stackMode: 'multiple', groups: [[1, 3, 5], [2, 4]], seriesCount: 5, rtl: true },
});

export const radialChartRTL = createRadialStory('Radial chart (rtl)', {
    labels: AR_LABELS,
    card: AR_CARDS.radial,
    args: { centerLabel: 'الزوار', rtl: true },
});

export const scatterChartRTL = createScatterStory('Scatter chart (rtl)', {
    labels: AR_LABELS,
    card: AR_CARDS.scatter,
    args: { rtl: true },
});

export const hbarChartRTL = createHBarStory('Hbar chart (rtl)', {
    labels: AR_LABELS,
    card: AR_CARDS.hbar,
    args: { rtl: true },
});

export const heatmapChartRTL = createHeatmapStory('Heatmap chart (rtl)', {
    labels: AR_LABELS,
    card: AR_CARDS.heatmap,
    legendLabels: { less: 'أقل', more: 'أكثر' },
    locale: 'ar',
    args: { rtl: true },
});