# Button

## Description

A reusable button component for triggering user actions.

The Button component supports three visual variants, four sizes, monochrome styling, disabled states, light and dark themes, and optional click sound effects.

It can contain text, SVG icons, or a combination of both.

## Import

```jsx
import { Button } from 'z-kit';
```

## Basic Usage

```jsx
<Button onClick={() => console.log('Clicked')}>
  Click me
</Button>
```

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `variant` | `string` | `"primary"` | Visual style of the button |
| `size` | `string` | `"small"` | Button dimensions |
| `disabled` | `boolean` | `false` | Disables the button |
| `monochrome` | `boolean` | `false` | Applies monochrome styling |
| `submit` | `boolean` | `false` | Sets the native button type to `submit` |
| `onClick` | `function` | `undefined` | Callback executed when clicked |
| `enableSound` | `boolean` | `false` | Enables the click sound effect |
| `children` | `ReactNode` | `undefined` | Button content, including text and icons |

### Variant

The `variant` prop determines the visual appearance.

Available values:

- `primary` — Main action button with the primary theme color.
- `secondary` — Secondary action button with a neutral background.
- `ghost` — Minimal button with a transparent background.

Default: `"primary"`

### Size

The `size` prop controls padding and font size.

| Size | Padding | Font size |
|---|---|---|
| `small` | `0.5rem` | `0.875rem` |
| `medium` | `0.625rem` | `1rem` |
| `large` | `0.75rem` | `1rem` |
| `xlarge` | `0.875rem` | `1rem` |

Default: `"small"`

### Monochrome

Set `monochrome` to `true` to use grayscale styling instead of the standard primary-colored appearance.

Monochrome styling is supported for all three variants.

```jsx
<Button variant="primary" monochrome>
  Monochrome Button
</Button>
```

### Disabled

Set `disabled` to `true` to prevent user interaction.

```jsx
<Button disabled>
  Unavailable
</Button>
```

The component uses the native HTML `disabled` attribute.

### Submit

Set `submit` to `true` when the button should submit its containing form.

```jsx
<form onSubmit={handleSubmit}>
  <Button submit>
    Submit
  </Button>
</form>
```

By default, the button uses `type="button"` to avoid accidentally submitting forms.

### OnClick

The `onClick` prop accepts a callback receiving the native click event.

```jsx
<Button onClick={(event) => console.log(event)}>
  Click
</Button>
```

### Enable Sound

Set `enableSound` to `true` to play Z-kit's click sound when the button is activated.

```jsx
<Button enableSound>
  Click with Sound
</Button>
```

Default: `false`

### Children

The component accepts arbitrary React children, including text and SVG icons.

```jsx
<Button>
  <svg viewBox="0 0 24 24">
    {/* SVG content */}
  </svg>
  Add item
</Button>
```

## Examples

### Primary Button

```jsx
<Button variant="primary" size="medium">
  Save Changes
</Button>
```

### Secondary Button

```jsx
<Button variant="secondary">
  Cancel
</Button>
```

### Ghost Button

```jsx
<Button variant="ghost">
  Learn More
</Button>
```

### Monochrome Button

```jsx
<Button variant="primary" monochrome>
  Continue
</Button>
```

### Disabled Button

```jsx
<Button disabled>
  Processing
</Button>
```

### Form Submission

```jsx
<Button submit variant="primary">
  Create Account
</Button>
```

### Icon Button

```jsx
<Button variant="secondary">
  <svg viewBox="0 0 24 24" width="16" height="16">
    {/* SVG content */}
  </svg>
  Add
</Button>
```

## Themes

The component supports light and dark themes.

Dark mode is activated through the following attribute on the document body:

```html
<body data-dark="true">
```

The component automatically applies the corresponding theme styles through SCSS.

No `darkmode` prop is required.


## RTL Support

RTL support is handled globally by Z-kit's styling system.

To enable RTL mode, add the `rtl` class to the document body:

```jsx
document.body.classList.add('rtl');
```

To disable RTL mode:

```jsx
document.body.classList.remove('rtl');
```

The Button component inherits the global RTL styling.

No `rtl` prop is required on the Button component.

Storybook's `buttonRTL` story demonstrates the RTL configuration. Its decorator applies an `.rtl` class to a wrapper for demonstration purposes.


## Styling

The component uses Z-kit's SCSS design tokens.

Its styles are defined in `Button.scss`.

- Font family: Inter, with system font fallbacks.
- Border radius: `6px`.
- Display: `inline-flex`.
- Icon sizing: Based on the `cap` unit.
- Colors: Z-kit primary and gray tokens.
- Dark mode: Controlled through `body[data-dark="true"]`.

Avoid overriding internal styles when the existing props provide the required appearance.

## Storybook

Storybook documentation and visual examples are available under:

`Z-kit/Button`

Available stories:

- `button` — Interactive Button example with configurable controls.
- `buttonRTL` — Right-to-left Button example.

Storybook controls include variant, size, monochrome, disabled, sound and dark mode.

Note: `darkmode` and `rtl` are Storybook controls, not component props.

## AI Usage Guidelines

When generating interfaces with Z-kit:

1. Always use this component for standard button actions.
2. Prefer `primary` for the main action.
3. Use `secondary` for supporting actions.
4. Use `ghost` for less prominent actions.
5. Use `monochrome` when a grayscale appearance is appropriate.
6. Choose sizes according to visual hierarchy and available space.
7. Use `disabled` when an action is unavailable.
8. Use `submit` for form submission buttons.
9. Use SVG icons inside `children` when appropriate.
10. Do not recreate this component using native buttons and custom SCSS when its existing functionality is sufficient.

### Important API Limitations

The current implementation does not forward arbitrary native button props.

For example, props such as `aria-label`, `title`, `className`, and `id` are not currently passed to the underlying HTML button.

Do not assume these props are supported.

For icon-only buttons, ensure an accessible name can be provided through an appropriate implementation. If necessary, identify this as a library enhancement rather than silently inventing a supported prop.

## Source Files

- Component: `Button.jsx`
- Styles: `Button.scss`
- Stories: `Button.stories.jsx`
- Documentation: `README.md`