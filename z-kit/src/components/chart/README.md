# Chart

## Description

The `Chart` component displays data using four chart types:

- **Line:** Displays trends using smooth lines.
- **Area:** Displays trends using smooth lines with gradient fills.
- **Bar:** Displays values using vertical bars.
- **Radial:** Displays a single value or multiple segments along a radial arc.

Cartesian charts (line, area, and bar) support multiple data series, stacking, automatic scaling, optional axes, hover markers, touch interactions, and RTL layouts.

Radial charts support a single value or multiple stacked segments, a configurable maximum, and a center label.

The chart automatically fills the width and height of its parent container.

## Import

The intended public import convention is:

```jsx
import { Chart } from 'z-kit';
```

**Implementation note:** The current `Chart.jsx` file uses a default export. Ensure the package entry point re-exports it as a named export before relying on this import.

## Basic Usage

### Line chart

```jsx
import { Chart } from 'z-kit';

const data = [4, 7, 11, 9, 14, 11, 17];

function Example() {
    return (
        <div style={{ width: '100%', height: 250 }}>
            <Chart
                chartType="line"
                data={data}
            />
        </div>
    );
}
```

### Multiple series

For multiple series, provide a nested array. Each inner array represents one series.

```jsx
const data = [
    [4, 7, 11, 9, 14],
    [3, 5, 8, 6, 10],
];

<Chart
    chartType="line"
    data={data}
    stacked={false}
/>
```

### Stacked bar chart

```jsx
<Chart
    chartType="bar"
    data={[
        [5, 6, 8, 10],
        [3, 9, 7, 3],
    ]}
    stacked={true}
/>
```

### Radial chart

```jsx
<Chart
    chartType="radial"
    data={1560}
    max={1830}
    centerLabel="Visitors"
/>
```

### Stacked radial chart

```jsx
<Chart
    chartType="radial"
    data={[450, 360, 450, 300]}
    stacked={true}
    startColor="blue"
    centerLabel="Visitors"
/>
```

## Props

The following props are taken directly from the component implementation.

| Prop | Type | Default | Description |
|---|---|---|---|
| `chartType` | `'line' \| 'area' \| 'bar' \| 'radial'` | `'bar'` | Selects the chart type. |
| `data` | `number[] \| number[][] \| number` | `[]` | Chart values. Its structure depends on the chart type. |
| `labels` | `any[]` | `undefined` | Optional x-axis labels for Cartesian charts. Defaults to each point's index. |
| `stacked` | `boolean` | `false` | Stacks multiple series or radial segments. |
| `series` | `number` | All available series | Limits the number of Cartesian series displayed. |
| `startColor` | `string` | `undefined` | Sets the starting color in the series color wheel. |
| `formatValue` | `(value, seriesIndex) => string` | `String(value)` | Formats hover values and radial center values. |
| `formatYAxis` | `(value) => string` | `formatValue` | Formats y-axis tick labels on Cartesian charts. |
| `showXAxis` | `boolean` | `true` | Shows or hides the x-axis. |
| `showYAxis` | `boolean` | `false` | Shows or hides the y-axis. |
| `max` | `number` | `undefined` | Sets the radial chart's scale maximum. |
| `centerLabel` | `string` | `undefined` | Displays a label below the radial chart's center value. |
| `className` | `string` | `''` | Adds a custom CSS class to the chart root element. |

### Chart type

Supported values:

- `line`
- `area`
- `bar`
- `radial`

If omitted, the chart defaults to `bar`.

### Data

**Cartesian charts**

A single series uses a flat array:

```jsx
data={[4, 7, 11, 9, 14]}
```

Multiple series use nested arrays:

```jsx
data={[
    [4, 7, 11, 9, 14],
    [3, 5, 8, 6, 10],
]}
```

When series have different lengths, shorter series are padded with zeroes.

**Radial charts**

A single value:

```jsx
data={1560}
```

Multiple segments:

```jsx
data={[450, 360, 450, 300]}
```

For radial charts, each array element represents one segment when `stacked` is enabled. When `stacked` is disabled, only the first value is displayed.

### Stacked

For Cartesian charts:

- `stacked={true}` stacks series on top of each other.
- `stacked={false}` displays grouped bars for bar charts and layered series for line and area charts.

For radial charts:

- `stacked={true}` displays multiple segments.
- `stacked={false}` displays only the first value.

### Series

Controls how many Cartesian data series are displayed.

```jsx
<Chart
    chartType="line"
    data={[
        [4, 7, 11, 9],
        [3, 5, 8, 6],
        [2, 4, 6, 8],
    ]}
    series={2}
/>
```

The component displays the first two series.

The minimum effective series count is one.

### Start Color

Supported color names:

- `gray`
- `red`
- `orange`
- `yellow`
- `lime`
- `green`
- `lightblue`
- `blue`
- `purple`
- `pink`

The remaining series follow the component's color-wheel order.

When multiple series are present and `startColor` is omitted, the component defaults to blue.

### Formatting

`formatValue` formats values shown in hover markers. It also formats the radial chart's center value.

```jsx
<Chart
    chartType="line"
    data={[1000, 1500, 2200, 1800]}
    formatValue={(value) => `$${value.toLocaleString()}`}
/>
```

`formatYAxis` controls the y-axis labels independently:

```jsx
<Chart
    chartType="bar"
    data={[1000, 1500, 2200, 1800]}
    showYAxis={true}
    formatValue={(value) => `$${value}`}
    formatYAxis={(value) => `${value / 1000}k`}
/>
```

### Axes

- `showXAxis` defaults to `true`.
- `showYAxis` defaults to `false`.
- The y-axis uses automatically calculated rounded scale intervals.
- X-axis labels default to point indexes when `labels` is not supplied.
- X-axis labels are automatically thinned out when the chart is too narrow to display them without overlapping.

### Radial Maximum

`max` determines the radial chart's scale.

```jsx
<Chart
    chartType="radial"
    data={75}
    max={100}
/>
```

If the total value exceeds the supplied maximum, the component uses the total as the scale instead. A maximum larger than the total leaves an unfilled remainder of the arc.

### Center Label

Only used by radial charts.

```jsx
<Chart
    chartType="radial"
    data={1560}
    centerLabel="Visitors"
/>
```

## Chart Types

### Line

- Draws smooth curves through data points.
- Supports multiple series.
- Supports stacked data.
- Displays hover markers with formatted values.

### Area

- Uses the same smooth curves as the line chart.
- Adds a vertical gradient fill beneath each series.
- Supports multiple series and stacking.

### Bar

- Displays vertical bars.
- Supports grouped bars when multiple series are not stacked.
- Supports stacked bars when `stacked` is enabled.
- Bar colors change according to their distance from the hovered column.
- Bars animate when values or the number of data points change.

### Radial

- Displays a partial circular arc.
- Supports a single value or multiple stacked segments.
- Displays the total in the center by default.
- When hovering over a segment, the center displays that segment's value.
- Supports a center label and custom value formatting.
- Supports touch interaction for segment selection.

## States and Behavior

### Hover interaction

Cartesian charts respond to pointer movement.

- Line and area charts show the values of all series at the selected data point.
- Bar charts show the relevant bar values.
- Hover markers display formatted values.
- Bar columns change shade according to their distance from the selected column.

Radial charts highlight the selected segment and display its value in the center.

### Touch interaction

Touch interactions pin the selected values until the interaction is dismissed.

Pinned values are dismissed when the user scrolls or taps outside the chart.

### Animations

The component animates changes to chart data, points, bars, and radial segments.

Animations respect the user's `prefers-reduced-motion` setting.

### Responsive behavior

The chart fills its parent container.

- A `ResizeObserver` tracks the Cartesian chart's width.
- X-axis labels are automatically reduced when space is limited.
- The radial chart uses container sizing to fit its available space.
- The parent must provide a usable height.

## Themes

The chart supports light and dark themes.

Dark mode is activated by setting the following attribute on the body:

```jsx
document.body.setAttribute('data-dark', 'true');
```

To return to light mode:

```jsx
document.body.removeAttribute('data-dark');
```

The chart uses Z-kit's global color tokens for:

- Text and muted labels
- Grid lines
- Bars and series
- Line strokes
- Area gradients
- Hover markers
- Radial segments

Dark-mode styling is handled through the chart's SCSS and the global `body[data-dark="true"]` selector.

## RTL Support

The chart detects its text direction through computed CSS direction.

To enable RTL mode, use Z-kit's global RTL convention:

```jsx
document.body.classList.add('rtl');
```

To disable it:

```jsx
document.body.classList.remove('rtl');
```

The chart adjusts:

- Data-point positioning
- Bar positioning
- Grouped series order
- Pointer-to-data-point calculations

The first data point appears on the right in RTL mode.

No `rtl` prop is required.

## Styling

The component uses `Chart.scss` and Z-kit's global design tokens.

Important internal CSS variables include:

| Variable | Purpose |
|---|---|
| `--chart-text` | Main chart text |
| `--chart-muted` | Muted labels |
| `--chart-grid` | Grid and axis lines |
| `--chart-line` | Line chart stroke |
| `--chart-area-top` | Area gradient's top color |
| `--chart-area-bottom` | Area gradient's bottom color |
| `--chart-bar-l0` through `--chart-bar-l4` | Bar and radial segment shades |
| `--chart-bar-gap` | Gap between bar columns |
| `--chart-seg-gap` | Gap between stacked bar segments |
| `--chart-group-gap` | Gap between grouped bars |

The chart has `width: 100%` and `height: 100%`. Set the dimensions on its parent container.

Example:

```jsx
<div style={{ width: '100%', height: 280 }}>
    <Chart
        chartType="area"
        data={[4, 7, 11, 9, 14, 11, 17]}
    />
</div>
```

## Storybook

**Storybook location:** `src/components/chart/Chart.stories.jsx`

### Available stories

| Story | Description |
|---|---|
| `lineChart` | Line chart with random data |
| `areaChart` | Area chart with random data |
| `barChart` | Bar chart with random data |
| `radialChart` | Radial chart with configurable values |
| `lineChartRTL` | Line chart RTL demonstration |
| `areaChartRTL` | Area chart RTL demonstration |
| `barChartRTL` | Bar chart RTL demonstration |
| `radialChartRTL` | Radial chart RTL demonstration |

### Storybook controls

Cartesian chart stories include:

- `points`: Number of data points.
- `stacked`: Enables or disables stacking.
- `series`: Number of series.
- `startColor`: Starting series color.
- `showXAxis`: Controls x-axis visibility.
- `showYAxis`: Controls y-axis visibility.
- `containerWidth`: Resizes the demonstration container.
- `containerHeight`: Resizes the demonstration container.
- `darkmode`: Demonstrates dark mode.
- `rtl`: Demonstrates RTL mode.

Radial chart stories include:

- `stacked`
- `startColor`
- `value`
- `max`
- `data`
- `centerLabel`
- `containerWidth`
- `containerHeight`
- `darkmode`
- `rtl`

The Cartesian stories include Randomize and Auto-refresh buttons. These are part of the Storybook demonstration wrapper, not Chart component props.

**Important:** Storybook controls are not necessarily component props. For example, `points`, `containerWidth`, `containerHeight`, `darkmode`, and `rtl` are used by the story wrappers or decorators.

## AI Usage Guidelines

When generating dashboards or other interfaces with Z-kit:

1. Use `Chart` instead of recreating charts with custom SVG or CSS.
2. Choose the chart type based on the information being displayed:
   - Use `line` for trends over time.
   - Use `area` for trends where filled regions improve visual comparison.
   - Use `bar` for comparing discrete values.
   - Use `radial` for a single progress-like value or a small number of segments.
3. Use nested arrays for multiple Cartesian series.
4. Use `stacked={true}` only when the values should be accumulated.
5. Use `formatValue` to provide readable hover values, such as currency or percentages.
6. Use `formatYAxis` when y-axis labels need different formatting.
7. Set a meaningful parent height. Do not rely on the chart to establish its own height.
8. Use the global dark-mode and RTL conventions instead of inventing component-specific props.
9. Avoid unnecessary custom styling that overrides the chart's internal colors, spacing, or interactions.
10. Use realistic data when building dashboard examples.

## Accessibility and Limitations

- The chart's SVG visualizations are marked `aria-hidden="true"`.
- Hover markers are also hidden from assistive technologies.
- The current implementation does not expose a chart-specific accessible label, description, or data-table representation.
- Pointer interactions provide hover and touch behavior, but the implementation does not currently provide keyboard-based data-point navigation.
- The component does not render a visible legend, despite legend-related styles being present in `Chart.scss`.
- Cartesian chart values are expected to be numeric.
- The component does not currently provide a built-in empty-state or loading-state interface. Handle these in the surrounding application when needed.
- For accessibility, provide an accompanying textual summary or data table when the chart communicates important information.

## Source Files

- Component: `src/components/chart/Chart.jsx`
- Styles: `src/components/chart/Chart.scss`
- Storybook: `src/components/chart/Chart.stories.jsx`
