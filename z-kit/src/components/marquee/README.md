# Marquee

A responsive, infinitely scrolling marquee component for displaying brand logos, images, and labels. Supports configurable animation speed, RTL layouts, reduced-motion preferences, and externally controlled pause behavior.

## Installation

```jsx
import { Marquee, MarqueeBrands, MarqueeBrand, useMarquee } from 'z-kit';
```

## Components

| Component | Description |
|---|---|
| `Marquee` | Main wrapper that provides speed and pause context |
| `MarqueeBrands` | Measures the content and handles scrolling and duplication |
| `MarqueeBrand` | Individual brand item containing an image, SVG, or text |
| `useMarquee` | Hook for accessing marquee context and pause controls |

## Basic usage

```jsx
<Marquee speed={40}>
  <MarqueeBrands>
    <MarqueeBrand>
      <img src="/logos/react.svg" alt="React" />
      <p>React</p>
    </MarqueeBrand>

    <MarqueeBrand>
      <img src="/logos/vite.svg" alt="Vite" />
      <p>Vite</p>
    </MarqueeBrand>
  </MarqueeBrands>
</Marquee>
```

`MarqueeBrands` only accepts direct `MarqueeBrand` children. Fragments, strings, wrappers, and other components are ignored and trigger a development warning.

## Props

### Marquee

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` | — | Marquee content |
| `speed` | `number \| string` | `40` | Scrolling speed in pixels per second |
| `paused` | `boolean` | `false` | Controlled pause state |
| `onPausedChange` | `function` | — | Callback requesting a pause-state change |
| `className` | `string` | — | Additional CSS class |
| `...rest` | `HTMLDivElement props` | — | Native div attributes |

Invalid speed values fall back to `40`.

### MarqueeBrands

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` | — | Direct `MarqueeBrand` children |

The component measures the content and creates a duplicate group only when the content is wider than its container.

### MarqueeBrand

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` | — | Brand image, SVG, or text |
| `showName` | `boolean` | `true` | Whether to display the brand name |
| `label` | `string` | — | Accessible name for icon-only brands |
| `ariaHidden` | `boolean` | `false` | Hides the item from assistive technology |
| `className` | `string` | — | Additional CSS class |
| `...rest` | `HTMLDivElement props` | — | Native div attributes |

When `showName` is `false`, provide a non-empty `label`, `aria-label`, or `aria-labelledby`, unless the item is decorative and `ariaHidden` is `true`.

Direct `<img>` children are automatically wrapped to track their loading state and reveal them when loading finishes.

## Controlled pause behavior

The marquee does not manage its own pause state. The parent owns that state and updates it through `onPausedChange`.

```jsx
import { useState } from 'react';
import { Marquee, MarqueeBrands, MarqueeBrand } from 'z-kit';

function BrandCarousel() {
  const [paused, setPaused] = useState(false);

  return (
    <>
      <button onClick={() => setPaused((value) => !value)}>
        {paused ? 'Resume' : 'Pause'}
      </button>

      <Marquee paused={paused} onPausedChange={setPaused}>
        <MarqueeBrands>
          <MarqueeBrand>
            <img src="/logos/react.svg" alt="React" />
          </MarqueeBrand>
        </MarqueeBrands>
      </Marquee>
    </>
  );
}
```

### Using `useMarquee`

Descendant components can access the marquee context and request pause-state changes.

```jsx
import { useMarquee } from 'z-kit';

function MarqueeControls() {
  const { paused, setPaused, togglePaused, speed } = useMarquee();

  return (
    <button onClick={togglePaused}>
      {paused ? 'Resume' : 'Pause'} ({speed}px/s)
    </button>
  );
}
```

`setPaused` and `togglePaused` call `onPausedChange`. They do not update the marquee state directly. Without an `onPausedChange` callback, pause requests have no effect.

## Animation behavior

- Scrolling starts only when the brand group exceeds the container width.
- Animation duration is calculated from content width and speed.
- Animation pauses automatically on hover and while keyboard focus is inside the marquee.
- The `paused` prop controls the explicit pause state.
- Duplicate content is hidden from assistive technology and removed from keyboard navigation.
- Reduced-motion preferences disable the scrolling animation.

## Styling

The component uses Z-kit design tokens and supports the global dark-mode convention:

```html
<body data-dark="true">
```

RTL layouts can use the `.rtl` class on an ancestor.

Logo dimensions can be customized using CSS variables:

| Variable | Default | Usage |
|---|---|---|
| `--logo-size` | `1.5rem` | Standard logo height |
| `--logo-width` | `3rem` | Standard logo width |
| `--gap` | Responsive | Space between brands |

For icon-only brands, the default image dimensions are `8rem × 4rem`.

Example:

```jsx
<MarqueeBrand showName={false} label="React">
  <img
    src="/logos/react.svg"
    alt=""
    style={{ '--logo-width': '6rem' }}
  />
</MarqueeBrand>
```

## Notes

- `MarqueeBrands` requires direct `MarqueeBrand` children.
- `MarqueeBrand` only applies image-loading behavior to direct `<img>` children.
- The parent component is responsible for managing pause state.
- The component uses `ResizeObserver` to respond to container and content size changes.
