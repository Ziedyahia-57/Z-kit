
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

const MAX_SERIES = 6;

// Random helpers

const randomBetween = (min, max) =>
    Math.random() * (max - min) + min;

const randomValue = (negative = false) =>
    Math.round(
        negative
            ? randomBetween(-250, 250)
            : randomBetween(250, 700)
    );

// Generate realistic time-series data.
// Combines a baseline, trend, seasonality and natural noise.
const randomData = (count, negative = false) => {
    const baseline = negative
        ? randomBetween(-120, 120)
        : randomBetween(300, 650);

    const trend = randomBetween(-2.5, 2.5);
    const amplitude = randomBetween(20, 65);
    const phase = randomBetween(0, Math.PI * 2);
    const noise = randomBetween(8, 22);
    const cycleLength = randomBetween(12, 24);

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

        return Math.round(negative ? value : Math.max(0, value));
    });
};

// Generate the next point using the previous trend.
const nextPoint = (values, negative = false) => {
    const last = values[values.length - 1] ?? randomValue(negative);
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

    return Math.round(negative ? value : Math.max(0, value));
};

// Preserve existing values and extend the series naturally.
const resizeData = (rows, points, negative = false) =>
    rows.map((row) => {
        const resized = row.slice(0, points);

        while (resized.length < points) {
            resized.push(nextPoint(resized, negative));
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
    auto: 'Auto-refresh',
    stopAuto: 'Stop auto-refresh',
};

const AR_LABELS = {
    randomize: 'عشوائي',
    auto: 'تحديث تلقائي',
    stopAuto: 'إيقاف التحديث التلقائي',
};

// Card headers

const EN_CARDS = {
    line: { title: 'Revenue', prefix: '$', unit: 'USD' },
    area: { title: 'Net profit', prefix: '$', unit: 'USD' },
    bar: { title: 'Sales', unit: 'units' },
    radial: { title: 'Traffic', unit: 'visits' },
    hbar: { title: 'Requests', unit: 'req' },
};

const AR_CARDS = {
    line: { title: 'الإيرادات', prefix: '$', unit: 'USD' },
    area: { title: 'صافي الربح', prefix: '$', unit: 'USD' },
    bar: { title: 'المبيعات', unit: 'وحدة' },
    radial: { title: 'الزيارات', unit: 'زيارة' },
    hbar: { title: 'الطلبات', unit: 'طلب' },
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
                    min-height: 110px;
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

            <div
                style={
                    fill
                        ? {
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
            options: ['line', 'area', 'bar', 'radial'],
        },

        stacked: { control: 'boolean' },
        data: { control: 'object' },
        labels: { control: 'object' },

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

// Random chart demo

const RandomChart = ({
    chartType,
    points,
    smooth,
    stacked,
    series = 2,
    startColor,
    showXAxis,
    showYAxis,
    negative = false,
    containerWidth,
    containerHeight,
    labels,
    card,
}) => {
    const make = () =>
        Array.from(
            { length: MAX_SERIES },
            () => randomData(points, negative)
        );

    const [data, setData] = useState(make);
    const [auto, setAuto] = useState(false);

    // Adjust the number of points without destroying existing data.
    useEffect(() => {
        setData((prev) => resizeData(prev, points, negative));
    }, [points]);

    // Generate a new dataset when negative mode changes.
    useEffect(() => {
        setData(make());
    }, [negative]);

    // Advance the chart naturally instead of regenerating everything.
    useEffect(() => {
        if (!auto) return undefined;

        const id = setInterval(() => {
            setData((prev) =>
                prev.map((row) => [
                    ...row.slice(1),
                    nextPoint(row, negative),
                ])
            );
        }, 1500);

        return () => clearInterval(id);
    }, [auto, negative]);

    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                color: 'var(--gray-500)',
            }}
        >
            <div style={{ display: 'flex', gap: 8 }}>
                <Button
                    variant="secondary"
                    monochrome={true}
                    onClick={() => setData(make())}
                >
                    {labels.randomize}
                </Button>

                <Button
                    variant="secondary"
                    monochrome={true}
                    onClick={() => setAuto((a) => !a)}
                >
                    {auto ? labels.stopAuto : labels.auto}
                </Button>
            </div>

            <ResizableBox width={containerWidth} height={containerHeight}>
                <StoryCard
                    fill
                    title={card.title}
                    value={formatCard(sum(data.slice(0, series).flat()), card)}
                    unit={card.unit}
                >
                    <Chart
                        chartType={chartType}
                        stacked={stacked}
                        smooth={smooth}
                        series={series}
                        startColor={startColor}
                        showXAxis={showXAxis}
                        showYAxis={showYAxis}
                        data={data}
                    />
                </StoryCard>
            </ResizableBox>
        </div>
    );
};

// Radial chart demo

const RadialDemo = ({
    stacked,
    segmented = false,
    value,
    max,
    data,
    centerLabel,
    startColor,
    containerWidth,
    containerHeight,
    labels,
    card,
}) => {
    const [random, setRandom] = useState(null);
    const [auto, setAuto] = useState(false);

    useEffect(() => {
        setRandom(null);
    }, [stacked, value, max, data]);

    const randomize = () =>
        setRandom(
            stacked
                ? data.map((v) => varyValue(v))
                : varyValue(value, max)
        );

    useEffect(() => {
        if (!auto) return undefined;

        const id = setInterval(() => {
            setRandom((prev) => {
                const current = stacked
                    ? prev ?? data
                    : [prev ?? value];

                const updated = current.map((v) => varyValue(v, max));

                return stacked ? updated : updated[0];
            });
        }, 1500);

        return () => clearInterval(id);
    }, [auto, stacked, data, value, max]);

    const shown = stacked ? (random ?? data) : [random ?? value];

    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                color: 'var(--gray-500)',
            }}
        >
            <div style={{ display: 'flex', gap: 8 }}>
                <Button
                    variant="secondary"
                    monochrome={true}
                    onClick={randomize}
                >
                    {labels.randomize}
                </Button>

                <Button
                    variant="secondary"
                    monochrome={true}
                    onClick={() => setAuto((a) => !a)}
                >
                    {auto ? labels.stopAuto : labels.auto}
                </Button>
            </div>

            <ResizableBox width={containerWidth} height={containerHeight}>
                <StoryCard
                    fill
                    title={card.title}
                    value={formatCard(sum(shown), card)}
                    unit={card.unit}
                >
                    <Chart
                        chartType="radial"
                        stacked={stacked}
                        segmented={segmented}
                        data={shown}
                        max={stacked ? undefined : max}
                        centerLabel={centerLabel}
                        startColor={startColor}
                        formatValue={(v) => v}
                    />
                </StoryCard>
            </ResizableBox>
        </div>
    );
};

// Horizontal bar chart demo

const HBarDemo = ({
    stacked,
    segmented = false,
    value,
    max,
    data,
    startColor,
    containerWidth,
    labels,
    card,
}) => {
    const [random, setRandom] = useState(null);
    const [auto, setAuto] = useState(false);

    useEffect(() => {
        setRandom(null);
    }, [stacked, value, max, data]);

    const randomize = () =>
        setRandom(
            stacked
                ? data.map((v) => varyValue(v))
                : varyValue(value, max)
        );

    useEffect(() => {
        if (!auto) return undefined;

        const id = setInterval(() => {
            setRandom((prev) => {
                const current = stacked
                    ? prev ?? data
                    : [prev ?? value];

                const updated = current.map((v) => varyValue(v, max));

                return stacked ? updated : updated[0];
            });
        }, 1500);

        return () => clearInterval(id);
    }, [auto, stacked, data, value, max]);

    const shown = stacked ? (random ?? data) : [random ?? value];

    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                color: 'var(--gray-500)',
            }}
        >
            <div style={{ display: 'flex', gap: 8 }}>
                <Button
                    variant="secondary"
                    monochrome={true}
                    onClick={randomize}
                >
                    {labels.randomize}
                </Button>

                <Button
                    variant="secondary"
                    monochrome={true}
                    onClick={() => setAuto((a) => !a)}
                >
                    {auto ? labels.stopAuto : labels.auto}
                </Button>
            </div>

            <ResizableBox width={containerWidth} height="auto">
                <StoryCard
                    title={card.title}
                    value={formatCard(sum(shown), card)}
                    unit={card.unit}
                >
                    <Chart
                        chartType="hbar"
                        segmented={segmented}
                        stacked={stacked}
                        data={shown}
                        max={stacked ? undefined : max}
                        startColor={startColor}
                    />
                </StoryCard>
            </ResizableBox>
        </div>
    );
};

// Shared chart controls

const chartArgTypes = {
    points: {
        control: { type: 'number', min: 5, max: 60, step: 1 },
    },

    smooth: {
        control: 'boolean',
        description: 'Line / area: curved (on) or straight (off) segments',
    },

    stacked: { control: 'boolean' },

    negative: {
        control: 'boolean',
        description: 'Include negative values (the x axis moves to the middle)',
        table: { category: 'Display' },
    },

    series: {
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

    data: { control: false },
};

const radialArgTypes = {
    stacked: {
        control: 'boolean',
        description: 'Display multiple stacked segments',
    },

    segmented: {
        control: 'boolean',
        description: 'Enable segmented rendering',
    },

    startColor: {
        control: 'select',
        options: START_COLORS,
        description: 'Color of the first segment; the rest follow the color wheel',
    },

    value: {
        control: { type: 'range', min: 0, max: 1830, step: 10 },
        if: { arg: 'stacked', eq: false },
    },

    max: {
        control: { type: 'range', min: 100, max: 3000, step: 10 },
        if: { arg: 'stacked', eq: false },
    },

    data: {
        control: 'object',
        if: { arg: 'stacked', eq: true },
        description: 'Values for each segment',
    },

    centerLabel: { control: 'text' },
};

const hbarArgTypes = {
    stacked: {
        control: 'boolean',
        description: 'Display multiple segments (markers on hover)',
    },

    segmented: {
        control: 'boolean',
        description: 'Enable segmented rendering',
    },

    startColor: {
        control: 'select',
        options: START_COLORS,
        description: 'Color of the first segment; the rest follow the color wheel',
    },

    value: {
        control: { type: 'range', min: 0, max: 1000, step: 10 },
        if: { arg: 'stacked', eq: false },
    },

    max: {
        control: { type: 'range', min: 100, max: 1000, step: 10 },
        if: { arg: 'stacked', eq: false },
    },

    data: {
        control: 'object',
        if: { arg: 'stacked', eq: true },
    },
};

// Shared default arguments

const defaultChartArgs = {
    points: 20,
    smooth: true,
    stacked: true,
    negative: false,
    series: 2,
    startColor: 'blue',
    showXAxis: true,
    showYAxis: false,
};

const defaultRadialArgs = {
    stacked: true,
    segmented: false,
    startColor: 'blue',
    value: 1560,
    max: 1830,
    data: [450, 360, 450, 300],
    centerLabel: 'Visitors',
};

const defaultHBarArgs = {
    stacked: true,
    segmented: false,
    startColor: 'purple',
    value: 450,
    max: 1000,
    data: [450, 360, 200],
    containerWidth: 440,
};

// Shared chart story factory

const createChartStory = (displayName, chartType, options = {}) => {
    const {
        component = RandomChart,
        labels = EN_LABELS,
        cards = EN_CARDS,
        argTypes = chartArgTypes,
        args = defaultChartArgs,
    } = options;

    return {
        name: displayName,
        parameters: { resizableContainer: false },

        render: (storyArgs) => {
            if (component === RadialDemo) {
                return (
                    <RadialDemo
                        stacked={storyArgs.stacked}
                        segmented={storyArgs.segmented}
                        value={storyArgs.value}
                        max={storyArgs.max}
                        data={storyArgs.data}
                        centerLabel={storyArgs.centerLabel}
                        startColor={storyArgs.startColor}
                        containerWidth={storyArgs.containerWidth}
                        containerHeight={storyArgs.containerHeight}
                        labels={labels}
                        card={cards[chartType]}
                    />
                );
            }

            return (
                <RandomChart
                    chartType={chartType}
                    points={storyArgs.points}
                    smooth={storyArgs.smooth}
                    stacked={storyArgs.stacked}
                    negative={storyArgs.negative}
                    series={storyArgs.series}
                    startColor={storyArgs.startColor}
                    showXAxis={storyArgs.showXAxis}
                    showYAxis={storyArgs.showYAxis}
                    containerWidth={storyArgs.containerWidth}
                    containerHeight={storyArgs.containerHeight}
                    labels={labels}
                    card={cards[chartType]}
                />
            );
        },

        argTypes,
        args,
    };
};

// Shared horizontal bar story factory

const createHBarStory = (displayName, labels, card, extraArgs = {}) => ({
    name: displayName,
    parameters: { resizableContainer: false },

    render: (args) => (
        <HBarDemo
            stacked={args.stacked}
            segmented={args.segmented}
            value={args.value}
            max={args.max}
            data={args.data}
            startColor={args.startColor}
            containerWidth={args.containerWidth}
            labels={labels}
            card={card}
        />
    ),

    argTypes: hbarArgTypes,

    args: {
        ...defaultHBarArgs,
        ...extraArgs,
    },
});

// LTR stories

export const lineChart = {
    ...createChartStory('Line chart', 'line'),
    name: 'Line chart',
};

export const areaChart = {
    ...createChartStory('Area chart', 'area'),
    name: 'Area chart',
};

export const barChart = {
    ...createChartStory('Bar chart', 'bar'),
    name: 'Bar chart',
};

export const radialChart = {
    ...createChartStory('Radial chart', 'radial', {
        component: RadialDemo,
        argTypes: radialArgTypes,
        args: defaultRadialArgs,
    }),
    name: 'Radial chart',
};

export const hbarChart = {
    ...createHBarStory('Hbar chart', EN_LABELS, EN_CARDS.hbar),
    name: 'Hbar chart',
};

// RTL stories

export const lineChartRTL = {
    ...createChartStory('Line chart (rtl)', 'line', {
        labels: AR_LABELS,
        cards: AR_CARDS,
        args: { ...defaultChartArgs, rtl: true },
    }),
    name: 'Line chart (rtl)',
};

export const areaChartRTL = {
    ...createChartStory('Area chart (rtl)', 'area', {
        labels: AR_LABELS,
        cards: AR_CARDS,
        args: { ...defaultChartArgs, rtl: true },
    }),
    name: 'Area chart (rtl)',
};

export const barChartRTL = {
    ...createChartStory('Bar chart (rtl)', 'bar', {
        labels: AR_LABELS,
        cards: AR_CARDS,
        args: { ...defaultChartArgs, rtl: true },
    }),
    name: 'Bar chart (rtl)',
};

export const radialChartRTL = {
    ...createChartStory('Radial chart (rtl)', 'radial', {
        component: RadialDemo,
        argTypes: radialArgTypes,
        labels: AR_LABELS,
        cards: AR_CARDS,
        args: {
            ...defaultRadialArgs,
            centerLabel: 'الزوار',
            rtl: true,
        },
    }),
    name: 'Radial chart (rtl)',
};

export const hbarChartRTL = {
    ...createHBarStory('Hbar chart (rtl)', AR_LABELS, AR_CARDS.hbar, {
        rtl: true,
    }),
    name: 'Hbar chart (rtl)',
};
