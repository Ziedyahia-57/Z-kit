# Number

A quantity selector component for incrementing, decrementing, and entering numeric values. Supports controlled and uncontrolled usage, keyboard interaction, configurable bounds, and native form integration.

## Import

```jsx
import { Number } from 'z-kit';
```

## Basic Usage

```jsx
<Number
  label="Quantity"
  defaultValue={1}
/>
```

## Controlled Usage

Use `value` and `onValueChange` when the parent needs to control the quantity.

```jsx
import { useState } from 'react';
import { Number } from 'z-kit';

function Example() {
  const [quantity, setQuantity] = useState(1);

  return (
    <Number
      label="Quantity"
      value={quantity}
      onValueChange={setQuantity}
    />
  );
}
```

`onValueChange` receives the updated numeric value, or `null` when the value is cleared.

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `value` | `number \| null` | `undefined` | Controlled value. |
| `defaultValue` | `number \| null` | `null` | Initial value for uncontrolled usage. |
| `onValueChange` | `(value) => void` | — | Called whenever the value changes. |
| `onChange` | `(value) => void` | — | Deprecated callback, called on blur. |
| `min` | `number` | `0` | Minimum permitted value. |
| `max` | `number` | `99` | Maximum permitted value. |
| `step` | `number` | `1` | Increment/decrement amount. |
| `shiftStep` | `number` | `10` | Increment/decrement amount when Shift is held. |
| `wrap` | `boolean` | `false` | Whether incrementing past the maximum wraps to the minimum, and vice versa. |
| `label` | `string` | — | Visible label and accessible name. |
| `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` | Layout orientation. |
| `disabled` | `boolean` | `false` | Disables the quantity selector. |
| `required` | `boolean` | `false` | Makes the input required for native form validation. |
| `name` | `string` | — | Native form field name. |
| `id` | `string` | — | Input ID. |
| `className` | `string` | — | Additional CSS class for the component. |
| `error` | `boolean` | `false` | Enables the error state. |
| `errorText` | `string` | — | Error message displayed below the component. |
| `onPaste` | `(event) => void` | — | Native paste event handler. |
| `onInvalid` | `(event) => void` | — | Native invalid event handler. |

Additional supported native input props can be passed directly to the component.

## Keyboard Interaction

| Key | Behavior |
|---|---|
| `ArrowUp` | Increases the value. |
| `ArrowDown` | Decreases the value. |
| `Shift + ArrowUp` | Increases by `shiftStep`. |
| `Shift + ArrowDown` | Decreases by `shiftStep`. |
| `Home` | Sets the minimum value. |
| `End` | Sets the maximum value. |
| `Backspace` / `Delete` | Clears the current value. |
| `Enter` / `Escape` | Finishes editing and blurs the input. |
| `Ctrl + Backspace` / `Ctrl + Delete` | Clears the current value. |

Holding the increment or decrement controls repeats the action, with the repeat interval accelerating over time.

## Bounds and Steps

```jsx
<Number
  label="Items"
  defaultValue={5}
  min={1}
  max={20}
  step={2}
  shiftStep={5}
/>
```

Values are constrained to the configured minimum and maximum. The component also normalizes numeric input and supports configurable wrapping through `wrap`.

## Orientation

```jsx
<Number
  label="Quantity"
  defaultValue={1}
  orientation="vertical"
/>
```

Available orientations:

- `horizontal`
- `vertical`

## Validation and Forms

The component supports native form integration through `name`, `required`, and `disabled`.

```jsx
<form onSubmit={handleSubmit}>
  <Number
    label="Quantity"
    name="quantity"
    defaultValue={1}
    min={1}
    max={10}
    required
  />

  <button type="submit">Submit</button>
</form>
```

The component also supports an external error state:

```jsx
<Number
  label="Quantity"
  value={quantity}
  onValueChange={setQuantity}
  error={hasError}
  errorText="Please enter a valid quantity."
/>
```

## Accessibility

- Uses the spinbutton accessibility role.
- Exposes minimum, maximum, and current values through ARIA attributes.
- Supports accessible naming through `label`, `aria-label`, or `aria-labelledby`.
- Associates error descriptions with the input.
- Supports keyboard-based value adjustment.
- Uses native form validation attributes.

Provide an accessible name when using the component. For example, use `label` or `aria-label` if no visible label is needed.