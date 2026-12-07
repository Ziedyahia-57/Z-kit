import { useEffect, useState } from 'react';
import { Chart } from './Chart';
import { Button } from '../button/Button';

const barData = [4, 7, 11, 9, 14, 11, 11, 14, 11, 17, 6, 11, 9, 14, 11, 11, 14, 11, 14, 9];
const areaData = [6, 9, 12, 10, 11, 14, 12, 10, 13, 15, 14, 9, 8, 11, 13, 11, 10, 12, 14, 11, 12, 10];

const stackedBarData = [
    [5, 6, 8, 10, 4, 7, 8, 6, 12, 5, 7, 9, 4, 8, 6, 11, 5, 9, 7, 10],
    [3, 9, 7, 3, 6, 3, 4, 8, 3, 4, 10, 3, 6, 4, 8, 3, 9, 5, 4, 7],
];

const stackedAreaData = [
    areaData,
    [4, 6, 8, 6, 7, 9, 8, 6, 9, 10, 9, 5, 5, 7, 9, 7, 6, 8, 9, 7, 8, 6],
];

const START_COLORS = ['gray', 'red', 'orange', 'yellow', 'lime', 'green', 'lightblue', 'blue', 'purple', 'pink'];

const randomData = (count) => Array.from({ length: count }, () => Math.floor(Math.random() * 18) + 3);

const randomValue = () => Math.floor(Math.random() * 18) + 3;

// keep existing values, only fill in (or cut off) the difference
const resizeData = (rows, points) =>
    rows.map((row) => Array.from({ length: points }, (_, i) => row[i] ?? randomValue()));

// Decorator that responds to a darkMode arg
const withDarkModeControl = (Story, context) => {
    const { darkmode = false } = context.args;

    useEffect(() => {
        const main = document.querySelector(".sb-show-main");

        if (darkmode) {
            document.body.setAttribute("data-dark", "true");
            main?.style.setProperty("background", "var(--gray-975)", "important");
        } else {
            document.body.removeAttribute("data-dark");
            main?.style.setProperty("background", "var(--gray-25)", "important");
        }

        return () => {
            document.body.removeAttribute("data-dark");
            main?.style.removeProperty("background");
        };
    }, [darkmode]);

    return <Story />;
};

const withRTLControl = (Story, context) => {
    const { rtl = false } = context.args;

    return (
        <div className={rtl ? "rtl" : ""}>
            <Story />
        </div>
    );
};

// Drag the bottom-right corner to resize; the chart fills whatever size this has.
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
        <ResizableBox width={context.args.containerWidth} height={context.args.containerHeight}>
            <Story />
        </ResizableBox>
    );

const meta = {
    title: 'Z-kit/Chart',
    component: Chart,
    decorators: [withResizableContainer, withRTLControl, withDarkModeControl],
    parameters: { layout: 'centered' },
    argTypes: {
        darkmode: { control: 'boolean', table: { category: 'Display' } },
        rtl: { control: 'boolean', table: { category: 'Display' } },
        chartType: { control: 'inline-radio', options: ['line', 'area', 'bar'] },
        stacked: { control: 'boolean' },
        data: { control: 'object' },
        labels: { control: 'object' },
        containerWidth: { control: { type: 'range', min: 160, max: 900, step: 10 }, table: { category: 'Container' } },
        containerHeight: { control: { type: 'range', min: 110, max: 500, step: 10 }, table: { category: 'Container' } },
    },
    args: {
        darkmode: false,
        rtl: false,
        containerWidth: 320,
        containerHeight: 180,
    },
};

export default meta;

// Wrapper that manages random data state (Randomize button + auto-refresh).
// The box is resizable.
const MAX_SERIES = 6;

const RandomChart = ({ chartType, points, stacked, series = 2, startColor, showXAxis, showYAxis, containerWidth, containerHeight, labels }) => {
    const make = () => Array.from({ length: MAX_SERIES }, () => randomData(points));

    const [data, setData] = useState(make);
    const [auto, setAuto] = useState(false);

    useEffect(() => setData((prev) => resizeData(prev, points)), [points]);

    useEffect(() => {
        if (!auto) return undefined;
        const id = setInterval(() => setData(make()), 1500);
        return () => clearInterval(id);
    }, [auto, points]);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, color: 'var(--gray-500)' }}>
            <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="secondary" monochrome={true} onClick={() => setData(make())}>
                    {labels.randomize}
                </Button>
                <Button variant="secondary" monochrome={true} onClick={() => setAuto((a) => !a)}>
                    {auto ? labels.stopAuto : labels.auto}
                </Button>
            </div>
            <ResizableBox width={containerWidth} height={containerHeight}>
                <Chart chartType={chartType} stacked={stacked} series={series} startColor={startColor} showXAxis={showXAxis} showYAxis={showYAxis} data={data} />
            </ResizableBox>
        </div>
    );
};

// LTR

export const lineChart = {
    name: 'Line chart',
    parameters: { resizableContainer: false },
    render: (args) => (
        <RandomChart
            chartType={args.chartType}
            points={args.points}
            stacked={args.stacked}
            series={args.series}
            startColor={args.startColor}
            showXAxis={args.showXAxis}
            showYAxis={args.showYAxis}
            containerWidth={args.containerWidth}
            containerHeight={args.containerHeight}
            labels={{
                randomize: 'Randomize',
                auto: 'Auto-refresh',
                stopAuto: 'Stop auto-refresh',
            }}
        />
    ),
    argTypes: {
        points: { control: { type: 'number', min: 5, max: 60, step: 1 } },
        stacked: { control: 'boolean' },
        series: { control: { type: 'range', min: 1, max: 6, step: 1 }, description: 'Number of series' },
        startColor: { control: 'select', options: START_COLORS, description: 'Color of the first series; the rest follow the color wheel' },
        showXAxis: { control: 'boolean', table: { category: 'Display' } },
        showYAxis: { control: 'boolean', table: { category: 'Display' } },
        data: { control: false },
    },
    args: {
        chartType: 'line',
        points: 20,
        stacked: true,
        series: 2,
        startColor: 'blue',
        showXAxis: true,
        showYAxis: false,
    },
};

export const areaChart = {
    name: 'Area chart',
    parameters: { resizableContainer: false },
    render: (args) => (
        <RandomChart
            chartType={args.chartType}
            points={args.points}
            stacked={args.stacked}
            series={args.series}
            startColor={args.startColor}
            showXAxis={args.showXAxis}
            showYAxis={args.showYAxis}
            containerWidth={args.containerWidth}
            containerHeight={args.containerHeight}
            labels={{
                randomize: 'Randomize',
                auto: 'Auto-refresh',
                stopAuto: 'Stop auto-refresh',
            }}
        />
    ),
    argTypes: {
        points: { control: { type: 'number', min: 5, max: 60, step: 1 } },
        stacked: { control: 'boolean' },
        series: { control: { type: 'range', min: 1, max: 6, step: 1 }, description: 'Number of series' },
        startColor: { control: 'select', options: START_COLORS, description: 'Color of the first series; the rest follow the color wheel' },
        showXAxis: { control: 'boolean', table: { category: 'Display' } },
        showYAxis: { control: 'boolean', table: { category: 'Display' } },
        data: { control: false },
    },
    args: {
        chartType: 'area',
        points: 20,
        stacked: true,
        series: 2,
        startColor: 'blue',
        showXAxis: true,
        showYAxis: false,
    },
};

export const barChart = {
    name: 'Bar chart',
    parameters: { resizableContainer: false },
    render: (args) => (
        <RandomChart
            chartType={args.chartType}
            points={args.points}
            stacked={args.stacked}
            series={args.series}
            startColor={args.startColor}
            showXAxis={args.showXAxis}
            showYAxis={args.showYAxis}
            containerWidth={args.containerWidth}
            containerHeight={args.containerHeight}
            labels={{
                randomize: 'Randomize',
                auto: 'Auto-refresh',
                stopAuto: 'Stop auto-refresh',
            }}
        />
    ),
    argTypes: {
        points: { control: { type: 'number', min: 5, max: 60, step: 1 } },
        stacked: { control: 'boolean' },
        series: { control: { type: 'range', min: 1, max: 6, step: 1 }, description: 'Number of series (stacked only)' },
        startColor: { control: 'select', options: START_COLORS, description: 'Color of the first series; the rest follow the color wheel' },
        showXAxis: { control: 'boolean', table: { category: 'Display' } },
        showYAxis: { control: 'boolean', table: { category: 'Display' } },
        data: { control: false },
    },
    args: {
        chartType: 'bar',
        points: 20,
        stacked: true,
        series: 2,
        startColor: 'blue',
        showXAxis: true,
        showYAxis: false,
    },
};

// Radial chart

const RadialDemo = ({ stacked, value, max, data, centerLabel, startColor, containerWidth, containerHeight, labels }) => {
    const [random, setRandom] = useState(null);
    const [auto, setAuto] = useState(false);

    // Controls changed: go back to the values from the controls
    useEffect(() => setRandom(null), [stacked, value, max, data]);

    // Generate random values using the existing logic
    const randomize = () =>
        setRandom(
            stacked
                ? data.map(() => Math.floor(Math.random() * 450) + 50)
                : Math.floor(Math.random() * (max + 1))
        );

    // Automatically randomize every 1.5 seconds
    useEffect(() => {
        if (!auto) return undefined;

        const id = setInterval(randomize, 1500);
        return () => clearInterval(id);
    }, [auto, stacked, data, max]);

    const shown = stacked ? (random ?? data) : [random ?? value];

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, color: 'var(--gray-500)' }}>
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

export const radialChart = {
    name: 'Radial chart',
    parameters: { resizableContainer: false },
    render: (args) => (
        <RadialDemo
            stacked={args.stacked}
            value={args.value}
            max={args.max}
            data={args.data}
            centerLabel={args.centerLabel}
            startColor={args.startColor}
            containerWidth={args.containerWidth}
            containerHeight={args.containerHeight}
            labels={{
                randomize: 'Randomize',
                auto: 'Auto-refresh',
                stopAuto: 'Stop auto-refresh',
            }}
        />
    ),
    argTypes: {
        stacked: {
            control: 'boolean',
            description: 'Display multiple stacked segments',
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
        centerLabel: {
            control: 'text',
        },
    },
    args: {
        stacked: true,
        startColor: 'blue',
        value: 1560,
        max: 1830,
        data: [450, 360, 450, 300],
        centerLabel: 'Visitors',
    }, 
};

// RTL

export const lineChartRTL = {
    name: 'Line chart (rtl)',
    parameters: { resizableContainer: false },
    render: (args) => (
        <RandomChart
            chartType={args.chartType}
            points={args.points}
            stacked={args.stacked}
            series={args.series}
            startColor={args.startColor}
            showXAxis={args.showXAxis}
            showYAxis={args.showYAxis}
            containerWidth={args.containerWidth}
            containerHeight={args.containerHeight}
            labels={{
                randomize: 'عشوائي',
                auto: 'تحديث تلقائي',
                stopAuto: 'إيقاف التحديث التلقائي',
            }}
        />
    ),
    argTypes: {
        points: { control: { type: 'number', min: 5, max: 60, step: 1 } },
        stacked: { control: 'boolean' },
        series: { control: { type: 'range', min: 1, max: 6, step: 1 }, description: 'Number of series' },
        startColor: { control: 'select', options: START_COLORS, description: 'Color of the first series; the rest follow the color wheel' },
        showXAxis: { control: 'boolean', table: { category: 'Display' } },
        showYAxis: { control: 'boolean', table: { category: 'Display' } },
        data: { control: false },
    },
    args: {
        chartType: 'line',
        points: 20,
        stacked: true,
        series: 2,
        startColor: 'blue',
        showXAxis: true,
        showYAxis: false,
        rtl: true,
    },
};

export const areaChartRTL = {
    name: 'Area chart (rtl)',
    parameters: { resizableContainer: false },
    render: (args) => (
        <RandomChart
            chartType={args.chartType}
            points={args.points}
            stacked={args.stacked}
            series={args.series}
            startColor={args.startColor}
            showXAxis={args.showXAxis}
            showYAxis={args.showYAxis}
            containerWidth={args.containerWidth}
            containerHeight={args.containerHeight}
            labels={{
                randomize: 'عشوائي',
                auto: 'تحديث تلقائي',
                stopAuto: 'إيقاف التحديث التلقائي',
            }}
        />
    ),
    argTypes: {
        points: { control: { type: 'number', min: 5, max: 60, step: 1 } },
        stacked: { control: 'boolean' },
        series: { control: { type: 'range', min: 1, max: 6, step: 1 }, description: 'Number of series' },
        startColor: { control: 'select', options: START_COLORS, description: 'Color of the first series; the rest follow the color wheel' },
        showXAxis: { control: 'boolean', table: { category: 'Display' } },
        showYAxis: { control: 'boolean', table: { category: 'Display' } },
        data: { control: false },
    },
    args: {
        chartType: 'area',
        points: 20,
        stacked: true,
        series: 2,
        startColor: 'blue',
        showXAxis: true,
        showYAxis: false,
        rtl: true,
    },
};

export const barChartRTL = {
    name: 'Bar chart (rtl)',
    parameters: { resizableContainer: false },
    render: (args) => (
        <RandomChart
            chartType={args.chartType}
            points={args.points}
            stacked={args.stacked}
            series={args.series}
            startColor={args.startColor}
            showXAxis={args.showXAxis}
            showYAxis={args.showYAxis}
            containerWidth={args.containerWidth}
            containerHeight={args.containerHeight}
            labels={{
                randomize: 'عشوائي',
                auto: 'تحديث تلقائي',
                stopAuto: 'إيقاف التحديث التلقائي',
            }}
        />
    ),
    argTypes: {
        points: { control: { type: 'number', min: 5, max: 60, step: 1 } },
        stacked: { control: 'boolean' },
        series: { control: { type: 'range', min: 1, max: 6, step: 1 }, description: 'Number of series (stacked only)' },
        startColor: { control: 'select', options: START_COLORS, description: 'Color of the first series; the rest follow the color wheel' },
        showXAxis: { control: 'boolean', table: { category: 'Display' } },
        showYAxis: { control: 'boolean', table: { category: 'Display' } },
        data: { control: false },
    },
    args: {
        chartType: 'bar',
        points: 20,
        stacked: true,
        series: 2,
        startColor: 'blue',
        showXAxis: true,
        showYAxis: false,
        rtl: true,
    },
};


export const radialChartRTL = {
    name: 'Radial chart (rtl)',
    parameters: { resizableContainer: false },
    render: (args) => (
        <RadialDemo
            stacked={args.stacked}
            value={args.value}
            max={args.max}
            data={args.data}
            centerLabel={args.centerLabel}
            startColor={args.startColor}
            containerWidth={args.containerWidth}
            containerHeight={args.containerHeight}
            labels={{
                randomize: 'عشوائي',
                auto: 'تحديث تلقائي',
                stopAuto: 'إيقاف التحديث التلقائي',
            }}
        />
    ),
    argTypes: {
        stacked: {
            control: 'boolean',
            description: 'Display multiple stacked segments',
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
        centerLabel: {
            control: 'text',
        },
    },
    args: {
        stacked: true,
        startColor: 'blue',
        value: 1560,
        max: 1830,
        data: [450, 360, 450, 300],
        centerLabel: 'الزوار',
        rtl: true,
    },
};
