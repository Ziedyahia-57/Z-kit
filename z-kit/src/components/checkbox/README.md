# Checkbox

A customizable React checkbox component with animated check and indeterminate states, controlled and uncontrolled usage, native form support, and optional click sound.

## Import

```jsx
import { Checkbox } from 'z-kit';
```

## Basic Usage

```jsx
<Checkbox
    label="Remember me"
    name="remember"
    defaultChecked
/>
```

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `checked` | `boolean` | `undefined` | Controlled checked state. |
| `defaultChecked` | `boolean` | `false` | Initial checked state for uncontrolled usage. |
| `onCheckedChange` | `(checked: boolean) => void` | `undefined` | Called with the new checked value when the user toggles the checkbox. |
| `label` | `ReactNode` | `undefined` | Checkbox label. |
| `details` | `ReactNode` | `undefined` | Additional descriptive text displayed below the label. |
| `indeterminate` | `boolean` | `false` | Displays the indeterminate state. |
| `disabled` | `boolean` | `false` | Disables user interaction. |
| `enableSound` | `boolean` | `true` | Enables the click sound. |
| `stopPropagation` | `boolean` | `true` | Prevents checkbox clicks from bubbling to parent click handlers. |
| `speed` | `number` | `3.75` | Controls the check-draw animation speed. |
| `className` | `string` | `""` | Additional class applied to the root element. |
| `id` | `string` | Generated | Custom input ID. |
| `aria-label` | `string` | `undefined` | Accessible name when no visible label is provided. |

### Native Input Props

The component forwards additional supported native input properties, including:

- `name`
- `value`
- `required`
- `form`
- `autoFocus`
- `data-*`
- Other applicable native input attributes

The component manages its own `type`, `checked`, `disabled`, `onChange`, and input ID. These are controlled by the component rather than forwarded as overrides.

A visible `label` or an `aria-label` should be provided for accessibility.

## Controlled Usage

Use `checked` and `onCheckedChange` when the parent needs to control the checkbox state.

```jsx
import { useState } from 'react';
import { Checkbox } from 'z-kit';

function Example() {
    const [checked, setChecked] = useState(false);

    return (
        <Checkbox
            label="Accept terms"
            checked={checked}
            onCheckedChange={setChecked}
        />
    );
}
```

The parent must update `checked` in response to `onCheckedChange`.

## Uncontrolled Usage

Use `defaultChecked` when the component should manage its own state.

```jsx
<Checkbox
    label="Subscribe to updates"
    defaultChecked
    onCheckedChange={(checked) => console.log(checked)}
/>
```

`defaultChecked` only determines the initial state. Changes to it after mounting do not update the checkbox.

## Indeterminate State

The indeterminate state represents a partially selected group, commonly used for select-all checkboxes.

It is controlled by the parent and does not represent a third independent checked value.

| State | Appearance |
|---|---|
| `checked={false}` | Unchecked |
| `checked={true}` | Checked |
| `indeterminate={true}` | Indeterminate |

### Example: Select All

```jsx
import { useState } from 'react';
import { Checkbox } from 'z-kit';

function SelectAll() {
    const [selected, setSelected] = useState([true, false, false]);

    const all = selected.every(Boolean);
    const some = selected.some(Boolean);

    const toggleAll = (next) => {
        setSelected(selected.map(() => next));
    };

    const toggleOne = (index, next) => {
        setSelected(prev =>
            prev.map((value, i) => i === index ? next : value)
        );
    };

    return (
        <>
            <Checkbox
                label="Select all"
                checked={all}
                indeterminate={some && !all}
                onCheckedChange={toggleAll}
            />

            {selected.map((value, index) => (
                <Checkbox
                    key={index}
                    label={`Option ${index + 1}`}
                    checked={value}
                    onCheckedChange={(next) => toggleOne(index, next)}
                />
            ))}
        </>
    );
}
```

**Indeterminate click behavior:**
- Clicking an indeterminate checkbox calls `onCheckedChange(false)`.
- Clicking an unchecked checkbox calls `onCheckedChange(true)`.
- Clicking a checked checkbox calls `onCheckedChange(false)`.

The parent is responsible for updating `checked` and `indeterminate` based on its data.

## States and Behavior

- **Unchecked:** Empty checkbox indicator.
- **Checked:** Animated checkmark.
- **Indeterminate:** Horizontal dash indicator.
- **Disabled:** Prevents interaction and applies disabled styling.
- **Focused:** Displays a visible keyboard focus indicator.

The checkmark animation respects the user's reduced-motion preference.

## Themes

Supports the global dark theme:

```jsx
document.body.setAttribute('data-dark', 'true');
```

Remove the attribute to restore the light theme.

## RTL Support

The component supports right-to-left layouts through CSS logical positioning.

Apply the `rtl` class and the appropriate document direction at the application level:

```jsx
<div className="rtl" dir="rtl">
    <Checkbox label="تفعيل الإعدادات" />
</div>
```

There is no dedicated RTL prop.

## Styling

- SCSS implementation: `Checkbox.scss`
- Uses Z-kit design tokens.
- Root class: `.checkbox`
- Additional custom styling can be applied through `className`.

## Storybook

Available stories:

- `checkbox`
- `checkboxRTL`
- `checkboxSelectAll`
- `checkboxSelectAllRTL`
- `checkboxUncontrolled`

These demonstrate independent checkboxes, RTL layouts, select-all behavior, indeterminate state, and uncontrolled usage.

## Accessibility

- Uses a native HTML checkbox input.
- Supports keyboard interaction through native browser behavior.
- Associates visible labels with the input.
- Supports `aria-label` when no visible label is provided.
- Associates details through `aria-describedby`.
- Synchronizes the native input's `indeterminate` DOM property.
- Provides visible keyboard focus styling.
- Respects `prefers-reduced-motion`.

## AI Usage Guidelines

- Prefer controlled usage when checkbox state affects other application components.
- Use uncontrolled usage for independent checkboxes that do not require parent state management.
- Use `indeterminate` for partially selected groups, not as an independent third state.
- Derive parent checkbox state from child selections.
- Provide either a visible label or an accessible name.
- Use `name`, `value`, and `required` when integrating with native forms.
- Do not pass your own `onChange` or `checked` overrides; use `onCheckedChange` and `checked` instead.

## Known Limitations

- The component does not manage groups or select-all logic internally.
- The parent must manage indeterminate state and child selections.
- `defaultChecked` is only used during initialization.
- The component does not expose a separate native `onChange` callback.
- Animation speed should be a positive number.

## Source Files

- `Checkbox.jsx`
- `Checkbox.scss`
- `Checkbox.stories.jsx`
