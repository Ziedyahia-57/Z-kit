import { useEffect, useState } from 'react';
import Chart from './Chart';

const barData = [4, 7, 11, 9, 14, 11, 11, 14, 11, 17, 6, 11, 9, 14, 11, 11, 14, 11, 14, 9];
const areaData = [6, 9, 12, 10, 11, 14, 12, 10, 13, 15, 14, 9, 8, 11, 13, 11, 10, 12, 14, 11, 12, 10];

const randomData = (count) => Array.from({ length: count }, () => Math.floor(Math.random() * 18) + 3);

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
    title: 'Components/Chart',
    component: Chart,
    decorators: [withResizableContainer, withRTLControl, withDarkModeControl],
    parameters: { layout: 'centered' },
    argTypes: {
        darkmode: { control: 'boolean', table: { category: 'Display' } },
        rtl: { control: 'boolean', table: { category: 'Display' } },
        chartType: { control: 'inline-radio', options: ['line', 'area', 'bar'] },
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
const RandomChart = ({ chartType, points, containerWidth, containerHeight, labels }) => {
    const [data, setData] = useState(() => randomData(points));
    const [auto, setAuto] = useState(false);

    useEffect(() => setData(randomData(points)), [points]);

    useEffect(() => {
        if (!auto) return undefined;
        const id = setInterval(() => setData(randomData(points)), 1500);
        return () => clearInterval(id);
    }, [auto, points]);

    const buttonStyle = {
        padding: '6px 12px',
        border: '1px solid var(--gray-500)',
        borderRadius: 8,
        background: 'transparent',
        color: 'inherit',
        font: 'inherit',
        cursor: 'pointer',
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, color: 'var(--gray-500)' }}>
            <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" style={buttonStyle} onClick={() => setData(randomData(points))}>
                    {labels.randomize}
                </button>
                <button type="button" style={buttonStyle} onClick={() => setAuto((a) => !a)}>
                    {auto ? labels.stopAuto : labels.auto}
                </button>
            </div>
            <ResizableBox width={containerWidth} height={containerHeight}>
                <Chart chartType={chartType} data={data} />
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
        points: { control: { type: 'range', min: 5, max: 60, step: 1 } },
        data: { control: false },
    },
    args: {
        chartType: 'line',
        points: 20,
    },
};

export const areaChart = {
    name: 'Area chart',
    parameters: { resizableContainer: false },
    render: (args) => (
        <RandomChart
            chartType={args.chartType}
            points={args.points}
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
        points: { control: { type: 'range', min: 5, max: 60, step: 1 } },
        data: { control: false },
    },
    args: {
        chartType: 'area',
        points: 20,
    },
};

export const barChart = {
    name: 'Bar chart',
    parameters: { resizableContainer: false },
    render: (args) => (
        <RandomChart
            chartType={args.chartType}
            points={args.points}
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
        points: { control: { type: 'range', min: 5, max: 60, step: 1 } },
        data: { control: false },
    },
    args: {
        chartType: 'bar',
        points: 20,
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
        points: { control: { type: 'range', min: 5, max: 60, step: 1 } },
        data: { control: false },
    },
    args: {
        chartType: 'line',
        points: 20,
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
        points: { control: { type: 'range', min: 5, max: 60, step: 1 } },
        data: { control: false },
    },
    args: {
        chartType: 'area',
        points: 20,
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
        points: { control: { type: 'range', min: 5, max: 60, step: 1 } },
        data: { control: false },
    },
    args: {
        chartType: 'bar',
        points: 20,
        rtl: true,
    },
};