import { Checkbox } from './Checkbox';
import { useEffect, useState } from 'react';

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
        <div className={rtl ? "rtl" : ""} dir={rtl ? "rtl" : "ltr"}>
            <Story />
        </div>
    );
};

const meta = {
    title: "Z-kit/Checkbox",
    component: Checkbox,
    tags: ["autodocs"],
    decorators: [withDarkModeControl, withRTLControl],
    parameters: {
        docs: {
            description: {
                component: "Checkbox UI component. Controlled (`checked` + `onCheckedChange`) or uncontrolled (`defaultChecked`).",
            },
        },
    },
    argTypes: {
        darkmode: {
            control: { type: "boolean" },
            name: "Dark Mode",
            description: "Toggle dark mode theme",
        },
        rtl: {
            control: { type: "boolean" },
            name: "RTL",
            description: "Toggle right-to-left layout",
        },
        label: {
            control: { type: "text" },
            name: "Label",
            description: "Label text for the checkbox",
        },
        details: {
            control: { type: "text" },
            name: "Details",
            description: "Details text for the checkbox",
        },
        disabled: {
            control: { type: "boolean" },
            name: "Disabled",
            description: "Defines if all checkboxes are disabled",
        },
        enableSound: {
            control: { type: "boolean" },
            name: "Enable Sound",
            description: "Play a click sound when toggled",
        },
        onCheckedChange: {
            action: "checkedChange",
            name: "onCheckedChange",
            description: "Called with the new checked value when the user toggles the checkbox",
        },
    },
};

export default meta;

// ── Helpers ───────────────────────────────────────────────────────────────

const column = { display: 'flex', flexDirection: 'column', gap: '12px' };

// Independent controlled checkboxes (no parent / indeterminate state).
const CheckboxGroup = ({ items, globalDisabled, enableSound, onCheckedChange }) => {
    const [checked, setChecked] = useState(() => items.map(item => item.checked || false));

    const handleChange = (index, next) => {
        setChecked(prev => prev.map((c, i) => (i === index ? next : c)));
        onCheckedChange?.(next, index);
    };

    return (
        <div style={column}>
            {items.map((item, index) => (
                <Checkbox
                    key={item.label}
                    label={item.label}
                    details={item.details}
                    disabled={globalDisabled || item.disabled}
                    enableSound={enableSound}
                    checked={checked[index]}
                    onCheckedChange={(next) => handleChange(index, next)}
                />
            ))}
        </div>
    );
};

// Parent checkbox whose state is DERIVED from its children:
//   all selected  -> checked
//   some selected -> indeterminate
//   none selected -> unchecked
// Clicking the parent: unchecked -> check all, checked or indeterminate -> uncheck all.
const SelectAllGroup = ({ parentLabel, items, disabled, enableSound, onCheckedChange }) => {
    const [selected, setSelected] = useState(() => items.map(item => item.checked || false));

    const all = selected.every(Boolean);
    const some = selected.some(Boolean);

    const setOne = (index, next) => {
        setSelected(prev => prev.map((c, i) => (i === index ? next : c)));
        onCheckedChange?.(next, index);
    };

    const setAll = (next) => {
        setSelected(items.map(() => next));
        onCheckedChange?.(next, 'all');
    };

    return (
        <div style={column}>
            <Checkbox
                label={parentLabel}
                checked={all}
                indeterminate={some && !all}
                onCheckedChange={setAll}
                disabled={disabled}
                enableSound={enableSound}
            />
            <div style={{ ...column, paddingInlineStart: '28px' }}>
                {items.map((item, index) => (
                    <Checkbox
                        key={item.label}
                        label={item.label}
                        details={item.details}
                        checked={selected[index]}
                        onCheckedChange={(next) => setOne(index, next)}
                        disabled={disabled || item.disabled}
                        enableSound={enableSound}
                    />
                ))}
            </div>
        </div>
    );
};

const EN_ITEMS = [
    { label: 'Default', details: 'Standard spacing for most use cases.', checked: true },
    { label: 'Comfortable', details: 'More space between elements.' },
    { label: 'Compact', details: 'Minimal spacing for dense layouts.' },
];

const AR_ITEMS = [
    { label: 'افتراضي', details: 'تباعد قياسي يناسب معظم الاستخدامات.', checked: true },
    { label: 'مريح', details: 'تباعد أكبر بين العناصر.' },
    { label: 'مضغوط', details: 'أقل تباعد ممكن للتخطيطات الكثيفة.' },
];

const baseArgs = {
    darkmode: false,
    rtl: false,
    enableSound: true,
    disabled: false,
};

// ── Stories ───────────────────────────────────────────────────────────────

export const checkbox = {
    render: (args) => (
        <CheckboxGroup
            items={EN_ITEMS}
            globalDisabled={args.disabled}
            enableSound={args.enableSound}
            onCheckedChange={args.onCheckedChange}
        />
    ),
    args: baseArgs,
};

export const checkboxRTL = {
    name: "Checkbox (rtl)",
    render: (args) => (
        <CheckboxGroup
            items={AR_ITEMS}
            globalDisabled={args.disabled}
            enableSound={args.enableSound}
            onCheckedChange={args.onCheckedChange}
        />
    ),
    args: { ...baseArgs, rtl: true },
};

export const checkboxSelectAll = {
    name: "Checkbox (select all / indeterminate)",
    render: (args) => (
        <SelectAllGroup
            parentLabel="Select all"
            items={EN_ITEMS}
            disabled={args.disabled}
            enableSound={args.enableSound}
            onCheckedChange={args.onCheckedChange}
        />
    ),
    args: baseArgs,
};

export const checkboxSelectAllRTL = {
    name: "Checkbox (select all, rtl)",
    render: (args) => (
        <SelectAllGroup
            parentLabel="تحديد الكل"
            items={AR_ITEMS}
            disabled={args.disabled}
            enableSound={args.enableSound}
            onCheckedChange={args.onCheckedChange}
        />
    ),
    args: { ...baseArgs, rtl: true },
};

export const checkboxUncontrolled = {
    name: "Checkbox (uncontrolled)",
    render: (args) => (
        <div style={column}>
            <Checkbox
                label="Remember me"
                details="Uses defaultChecked, no state in the parent."
                name="remember"
                defaultChecked
                disabled={args.disabled}
                enableSound={args.enableSound}
                onCheckedChange={args.onCheckedChange}
            />
            <Checkbox
                label="Subscribe to updates"
                name="subscribe"
                disabled={args.disabled}
                enableSound={args.enableSound}
                onCheckedChange={args.onCheckedChange}
            />
        </div>
    ),
    args: baseArgs,
};