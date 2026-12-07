# Accordion

## Description

The `Accordion` component displays a collapsible section containing a question and an answer. Users can expand or collapse the content by clicking the component or using its keyboard interaction.

It supports both controlled and uncontrolled state management, optional click sounds, disabled behavior, dark mode, and RTL layouts.

## Import

```jsx
import { Accordion } from 'z-kit';
```

## Basic Usage

```jsx
import { Accordion } from 'z-kit';

function App() {
  return (
    <Accordion
      question="What is your return policy?"
      answer="We offer a 30-day return policy for unused items."
    />
  );
}
```

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `question` | `string` | `"Click to expand"` | The heading displayed in the accordion. |
| `answer` | `string` | `"Content goes here"` | The content displayed when expanded. |
| `checked` | `boolean` | `undefined` | Controls the expanded state when provided. |
| `disabled` | `boolean` | `false` | Prevents the accordion from being toggled. |
| `enableSound` | `boolean` | `true` | Enables or disables the click sound. |
| `soundVolume` | `number` | `1` | Controls click sound volume. Intended range: `0` to `1`. |
| `onToggle` | `(isOpen: boolean) => void` | `undefined` | Callback invoked after a toggle attempt succeeds. Receives the new expanded state. |
| `customClass` | `string` | `""` | Adds a custom CSS class to the root element. |

### State Management

Accordion supports two modes.

**Uncontrolled mode**

When `checked` is omitted, the component manages its own expanded state.

```jsx
<Accordion
  question="Uncontrolled accordion"
  answer="The component manages its own state."
  onToggle={(isOpen) => console.log(isOpen)}
/>
```

**Controlled mode**

When `checked` is provided, the parent component controls the expanded state. Use `onToggle` to update the parent's state.

```jsx
import { useState } from 'react';
import { Accordion } from 'z-kit';

function App() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Accordion
      question="Controlled accordion"
      answer="The parent controls this accordion."
      checked={isOpen}
      onToggle={setIsOpen}
    />
  );
}
```

Important: In controlled mode, calling `onToggle` does not automatically update the accordion's state. The parent must update `checked`.

## Variants

The component does not currently expose visual variant or size props.

Its appearance is controlled through the component's SCSS and global design tokens.

## States and Behavior

- **Closed:** The answer is collapsed.
- **Open:** The answer is expanded.
- **Disabled:** Toggling is prevented and the element is removed from the normal tab order.
- **Controlled:** Expanded state is synchronized with the `checked` prop.
- **Uncontrolled:** Expanded state is maintained internally.
- **Sound:** A click sound plays when toggling is enabled and sound is not disabled.

The chevron icon animates between its expanded and collapsed positions.

The content uses a CSS grid transition to animate its expansion and collapse.

### Multiple Accordions

The Accordion component manages only its own state. Coordinating multiple accordions requires parent-level state management.

The Storybook example demonstrates two behaviors:

- `collapseOthers`: Opening one accordion closes the previously opened accordion.
- `leaveOpen`: Each accordion maintains an independent expanded state.

These behaviors are implemented by the Storybook `AccordionGroup` wrapper, not by props on the Accordion component.

## Themes

Accordion supports dark mode through the global body attribute:

```html
<body data-dark="true">
```

When enabled, the component uses dark background, border, and text colors.

It uses the shared Z-kit design tokens for its colors.

## RTL Support

Accordion supports RTL layouts through CSS logical properties.

The application should establish RTL direction using its global RTL convention:

```jsx
<body className="rtl">
```

The component does not have a dedicated `rtl` prop.

The chevron positioning uses `margin-inline-start`, allowing it to adapt to text direction.

## Styling

The component styles are defined in:

```text
Accordion.scss
```

The stylesheet imports shared design tokens:

```scss
@use '../tokens';
```

### Root Element

The root element uses the `.accordion` class.

Additional classes:

- `.accordion--disabled`: Applied when the `disabled` prop is true.
- `.title`: Contains the question and chevron.
- `.content`: Contains the answer.
- `.open`: Applied to expanded content.
- `.closed`: Applied to collapsed content.

### Design Characteristics

- Maximum width: `640px`.
- Padding: `16px`.
- Border radius: `8px`.
- Background, border, and text colors use CSS variables from the shared token system.
- Content expansion uses a grid-row transition.

Custom styles can be added through the `customClass` prop.

## Storybook

The component's Storybook stories are defined in:

```text
Accordion.stories.jsx
```

Available stories:

| Story | Description |
|---|---|
| `accordion` | Demonstrates three accordions with configurable behavior. |
| `accordionRTL` | Demonstrates the accordion group with RTL content. |

### Storybook Controls

The stories expose controls for:

- Dark mode
- Accordion behavior (`collapseOthers` / `leaveOpen`)
- Question and answer text for three accordions
- Disabled state
- Sound enablement
- Sound volume

These controls are implemented by the Storybook wrapper and are not all direct Accordion props.

## Accessibility

The root element includes:

- `role="button"`
- `tabIndex`
- `aria-expanded`
- `aria-disabled`

Enter and Space key presses are handled through the component's keyboard event handler.

### Current Limitations

- The component uses a clickable `div` rather than a native button.
- It uses `onKeyPress`, which is deprecated in modern React guidance.
- Space key handling does not explicitly prevent the browser's default scrolling behavior.
- The answer is not conditionally removed from the DOM when collapsed; it is visually hidden through CSS.
- The component does not expose a dedicated accessible label or description prop.

For production accessibility improvements, consider using a native button for the trigger and associating it with the answer region using `aria-controls`.

## AI Usage Guidelines

When using Accordion in an application:

1. Import it using the named export:

   ```jsx
   import { Accordion } from 'z-kit';
   ```

2. Use `question` and `answer` for its content.
3. Prefer uncontrolled mode for independent accordions.
4. Use controlled mode when the parent needs to coordinate multiple accordions or manage their state.
5. Implement multi-accordion behavior in the parent component rather than expecting an `accordionBehavior` prop.
6. Use `disabled` when the accordion must not be interactive.
7. Set `enableSound={false}` when click sounds are undesirable.
8. Use the global dark-mode and RTL conventions instead of inventing component-specific props.
9. Use `customClass` only when additional application-specific styling is required.

Do not assume the component accepts arbitrary native HTML attributes such as `id`, `aria-label`, or `className`. The current implementation does not forward additional props to its root element.

## Known Limitations

- No built-in visual variants or size options.
- No built-in multi-accordion coordination.
- `question` and `answer` are typed as strings rather than React nodes.
- No arbitrary native HTML prop forwarding.
- Accessibility can be improved by replacing the clickable `div` with a native button.
- `soundVolume` is not explicitly clamped or validated by the component.

## Source Files

```text
src/components/accordion/
├── Accordion.jsx
├── Accordion.scss
└── README.md
```

Storybook stories:

```text
src/components/accordion/Accordion.stories.jsx
```