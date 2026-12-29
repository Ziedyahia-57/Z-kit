# Accordion

Show and hide answers or details under a header, such as an FAQ.
Don't use it for navigation or for content everyone must see.

## Import
```tsx
import { Accordion, AccordionGroup } from "z-kit";
```

## Examples
A group (one item open at a time):
```tsx
<AccordionGroup>
  <Accordion question="What is your return policy?" answer="30 days, unused items." />
  <Accordion question="How long is shipping?" answer="3 to 5 business days." />
</AccordionGroup>
```

Single, controlled:
```tsx
const [open, setOpen] = useState(false);
<Accordion question="Details" answer={<p>More info</p>} checked={open} onToggle={setOpen} />
```

## Accordion props
| Prop | Type | Default |
|---|---|---|
| question (required) | ReactNode, no links or buttons | |
| answer (required) | ReactNode | |
| checked | boolean (controlled open state) | |
| defaultOpen | boolean (ignored inside a group) | false |
| onToggle | (open: boolean) => void | |
| disabled | boolean | false |
| enableSound | boolean | true |
| soundVolume | number, 0 to 1 | 1 |
| headingLevel | 2 to 6 | 6 |
| icon | ReactNode (down chevron SVG) | ChevronDown |
| className | string | |

## AccordionGroup props
| Prop | Type | Default |
|---|---|---|
| allowMultiple | boolean | false |
| children | Accordion items | |
| className | string | |

## RTL, dark mode, responsive
- RTL: set `dir="rtl"` on a parent or on `<html>`.
- Dark mode: set `data-dark="true"` on `<body>`.
- Width: a group is at most 640px and shrinks on small screens. A single item fills its parent.

## Don't
- There is no `open`, `title` or `items` prop.
- Don't pass `checked` without updating it in `onToggle`.