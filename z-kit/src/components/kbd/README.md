# Kbd

Displays keyboard keys and shortcuts using text or visual icons. `KbdGroup` allows multiple keyboard shortcuts to be grouped together.

## Installation

```jsx
import { Kbd, KbdGroup } from 'z-kit';
```

## Components

### Kbd

Displays an individual keyboard key or keyboard shortcut.

#### Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` | — | Key name, shortcut, or custom React content. |
| `mode` | `'text' \| 'icon'` | `'icon'` | Determines whether recognized keys are displayed as icons or text. |

#### Rendering modes

**Icon mode (default)**

Recognized key names are replaced with their corresponding icons. Other text remains visible.

```jsx
<Kbd>Ctrl + Shift + P</Kbd>
```

**Text mode**

Displays the provided content without replacing key names with icons.

```jsx
<Kbd mode="text">Ctrl + Shift + P</Kbd>
```

#### Supported key names and aliases

In icon mode, the following key names are recognized:

| Key | Supported aliases |
|---|---|
| Control / Command | `ctrl`, `command`, `cmd` |
| Shift | `shift` |
| Alt / Option | `alt` |
| Backspace / Delete | `bksp`, `bsp`, `bs`, `backspace`, `delete` |
| Enter | `enter` |
| Windows | `win`, `windows` |
| Caps Lock | `caps`, `capslock` |
| Tab | `tab` |
| Arrow keys | `up`, `down`, `left`, `right` |
| Chevron keys | `chevron-up`, `chevron-down`, `chevron-left`, `chevron-right` |
| Space | `space` |

Key names are case-insensitive.

Unrecognized text is displayed as regular text.

### KbdGroup

Groups multiple keyboard keys or shortcuts into a single inline group.

#### Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `children` | `ReactNode` | — | Content to display inside the group. |

#### Example

```jsx
<KbdGroup>
    <Kbd>Ctrl + C</Kbd>
    <Kbd>Ctrl + V</Kbd>
    <Kbd>Ctrl + X</Kbd>
</KbdGroup>
```

## Usage examples

### Individual keys

```jsx
<Kbd>Enter</Kbd>
<Kbd>Shift</Kbd>
<Kbd>Backspace</Kbd>
<Kbd>Space</Kbd>
```

### Keyboard shortcuts

```jsx
<Kbd>Ctrl + S</Kbd>
<Kbd>Ctrl + Shift + P</Kbd>
<Kbd>Alt + Tab</Kbd>
```

### Grouped shortcuts

```jsx
<KbdGroup>
    <Kbd>Ctrl + S</Kbd>
    <Kbd>Ctrl + Z</Kbd>
    <Kbd>Ctrl + Y</Kbd>
</KbdGroup>
```

### Mixed rendering modes

```jsx
<KbdGroup>
    <Kbd mode="icon">Ctrl + C</Kbd>
    <Kbd mode="text">Ctrl + V</Kbd>
</KbdGroup>
```

### Custom React content

`Kbd` also accepts React nodes, allowing custom content instead of string-based key parsing.

```jsx
<Kbd>
    <span>Custom key</span>
</Kbd>
```

## Accessibility

- `Kbd` uses the semantic HTML `<kbd>` element.
- In icon mode, the original shortcut text is exposed through `aria-label`, while decorative SVG icons are hidden from assistive technologies.
- In text mode, the visible text provides the accessible content.
- `KbdGroup` uses `role="group"` to identify related keyboard shortcuts.