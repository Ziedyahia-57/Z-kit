
import { Number } from './Number';
import { useEffect } from 'react';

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

const meta = {
    title: "Z-kit/Number",
    component: Number,
    tags: ["autodocs"],
    decorators: [withDarkModeControl, withRTLControl],

    render: ({ darkmode, rtl, ...args }) => <Number {...args} />,

    parameters: {
        docs: {
            description: {
                story: "Quantity selector with controlled and uncontrolled values, configurable bounds, keyboard interaction, and form support.",
            },
        },
    },

    argTypes: {
        // Storybook-only controls
        darkmode: {
            control: "boolean",
            name: "Dark Mode",
            description: "Toggle dark mode theme",
        },
        rtl: {
            control: "boolean",
            name: "RTL",
            description: "Displays the component in right-to-left layout",
        },

        // Value
        value: {
            control: "number",
            description: "Controlled value. Use instead of defaultValue.",
        },
        defaultValue: {
            control: "number",
            description: "Initial uncontrolled value. Use instead of value.",
        },
        onValueChange: {
            action: "value changed",
            table: { category: "Events" },
        },
        onChange: {
            action: "blur change (deprecated)",
            table: { category: "Events" },
        },

        // Bounds and increments
        min: {
            control: "number",
            name: "Minimum",
            description: "Minimum permitted value",
        },
        max: {
            control: "number",
            name: "Maximum",
            description: "Maximum permitted value",
        },
        step: {
            control: "number",
            description: "Increment/decrement amount",
        },
        shiftStep: {
            control: "number",
            description: "Increment/decrement amount while Shift is held",
        },
        wrap: {
            control: "boolean",
            description: "Wrap between minimum and maximum values",
        },

        // Appearance
        label: {
            control: "text",
            description: "Visible label and accessible name",
        },
        orientation: {
            control: "select",
            options: ["horizontal", "vertical"],
            description: "Arrangement of the increment and decrement controls",
        },
        disabled: {
            control: "boolean",
            description: "Disables the quantity selector",
        },

        // Form and validation
        name: {
            control: "text",
            description: "Native form field name",
        },
        required: {
            control: "boolean",
            description: "Makes the input required for native form validation",
        },
        error: {
            control: "boolean",
            description: "Displays the error state",
        },
        errorText: {
            control: "text",
            description: "Error message displayed below the selector",
        },

        // Native events
        onPaste: {
            action: "paste",
            table: { category: "Events" },
        },
        onInvalid: {
            action: "invalid",
            table: { category: "Events" },
        },
    },
};

export default meta;

export const number = {
    args: {
        darkmode: false,
        rtl: false,
        label: "Quantity",
        value: undefined,
        defaultValue: undefined,
        min: 0,
        max: 100,
        step: 1,
        shiftStep: 10,
        wrap: false,
        orientation: "horizontal",
        disabled: false,
        required: false,
        name: "",
        error: false,
        errorText: "Please enter a valid quantity.",
    },
};

export const numberRTL = {
    name: "Number (rtl)",
    args: {
        ...number.args,
        label: "الكمية",
        rtl: true,
    },
};
