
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

// negative: values range from -20 to 20, otherwise 3 to 20
const randomValue = (negative = false) =>
    negative
        ? Math.floor(Math.random() * 41) - 20
        : Math.floor(Math.random() * 18) + 3;

const randomData = (count, negative = false) =>
    Array.from({ length: count }, () => randomValue(negative));

// Keep existing values, only fill in (or cut off) the difference.
const resizeData = (rows, points, negative = false) =>
    rows.map((row) =>
        Array.from({ length: points }, (_, i) => row[i] ?? randomValue(negative))
    );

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

const EN_HBAR_LABELS = {
    ...EN_LABELS,
    title: 'Latency Distribution',
    value: '23.7 ms',
    percentile: 'P95',
};

const AR_HBAR_LABELS = {
    ...AR_LABELS,
    title: 'توزيع زمن الاستجابة',
    value: '23.7 ms',
    percentile: 'P95',
};

// Decorator that responds to a darkMode arg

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
        containerHeight: 180,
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
}) => {
    const make = () =>
        Array.from({ length: MAX_SERIES }, () => randomData(points, negative));

    const [data, setData] = useState(make);
    const [auto, setAuto] = useState(false);

    useEffect(() => {
        setData((prev) => resizeData(prev, points, negative));
    }, [points]);

    // the switch changes the range of every value, so generate new data
    useEffect(() => {
        setData(make());
    }, [negative]);

    useEffect(() => {
        if (!auto) return undefined;

        const id = setInterval(() => setData(make()), 1500);

        return () => clearInterval(id);
    }, [auto, points, negative]);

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
}) => {
    const [random, setRandom] = useState(null);
    const [auto, setAuto] = useState(false);

    // Reset random values when controls change.
    useEffect(() => {
        setRandom(null);
    }, [stacked, value, max, data]);

    const randomize = () =>
        setRandom(
            stacked
                ? data.map(() => Math.floor(Math.random() * 450) + 50)
                : Math.floor(Math.random() * (max + 1))
        );

    useEffect(() => {
        if (!auto) return undefined;

        const id = setInterval(randomize, 1500);

        return () => clearInterval(id);
    }, [auto, stacked, data, max]);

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
}) => {
    const [random, setRandom] = useState(null);
    const [auto, setAuto] = useState(false);

    useEffect(() => {
        setRandom(null);
    }, [stacked, value, max, data]);

    const randomize = () =>
        setRandom(
            stacked
                ? data.map(() => Math.floor(Math.random() * 450) + 50)
                : Math.floor(Math.random() * (max + 1))
        );

    useEffect(() => {
        if (!auto) return undefined;

        const id = setInterval(randomize, 1500);

        return () => clearInterval(id);
    }, [auto, stacked, data, max]);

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
            <style>
                {`
                    .hbar-card__title,
                    .hbar-card__unit {
                        color: var(--gray-600);
                    }

                    .hbar-card__value {
                        color: var(--gray-950);
                    }

                    .hbar-card__dot {
                        background-color: var(--dot-light);
                    }

                    body[data-dark="true"] .hbar-card__title,
                    body[data-dark="true"] .hbar-card__unit {
                        color: var(--gray-400);
                    }

                    body[data-dark="true"] .hbar-card__value {
                        color: var(--gray-50);
                    }

                    body[data-dark="true"] .hbar-card__dot {
                        background-color: var(--dot-dark);
                    }
                `}
            </style>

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
                <div style={{ display: 'flex', gap: 8, flexDirection: 'column' }}>
                    <p
                        className="hbar-card__title"
                        style={{ display: 'flex', gap: 8 }}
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
                            className="lucide lucide-gauge preview-icon"
                        >
                            <path d="m12 14 4-4" />
                            <path d="M3.34 19a10 10 0 1 1 17.32 0" />
                        </svg>

                        {labels.title}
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
                            {labels.value}
                        </span>

                        <span className="hbar-card__unit">
                            {labels.percentile}
                        </span>
                    </div>

                    <Chart
                        chartType="hbar"
                        segmented={segmented}
                        stacked={stacked}
                        data={shown}
                        max={stacked ? undefined : max}
                        startColor={startColor}
                    />
                </div>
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
    containerHeight: 150,
    containerWidth: 440,
};

// Shared chart story factory

const createChartStory = (displayName, chartType, options = {}) => {
    const {
        component = RandomChart,
        labels = EN_LABELS,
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
                />
            );
        },

        argTypes,
        args,
    };
};

// Shared horizontal bar story factory

const createHBarStory = (displayName, labels, extraArgs = {}) => ({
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
    ...createHBarStory('Hbar chart', EN_HBAR_LABELS),
    name: 'Hbar chart',
};

// RTL stories

export const lineChartRTL = {
    ...createChartStory('Line chart (rtl)', 'line', {
        labels: AR_LABELS,
        args: { ...defaultChartArgs, rtl: true },
    }),
    name: 'Line chart (rtl)',
};

export const areaChartRTL = {
    ...createChartStory('Area chart (rtl)', 'area', {
        labels: AR_LABELS,
        args: { ...defaultChartArgs, rtl: true },
    }),
    name: 'Area chart (rtl)',
};

export const barChartRTL = {
    ...createChartStory('Bar chart (rtl)', 'bar', {
        labels: AR_LABELS,
        args: { ...defaultChartArgs, rtl: true },
    }),
    name: 'Bar chart (rtl)',
};

export const radialChartRTL = {
    ...createChartStory('Radial chart (rtl)', 'radial', {
        component: RadialDemo,
        argTypes: radialArgTypes,
        labels: AR_LABELS,
        args: {
            ...defaultRadialArgs,
            centerLabel: 'الزوار',
            rtl: true,
        },
    }),
    name: 'Radial chart (rtl)',
};

export const hbarChartRTL = {
    ...createHBarStory('Hbar chart (rtl)', AR_HBAR_LABELS, { rtl: true }),
    name: 'Hbar chart (rtl)',
};
