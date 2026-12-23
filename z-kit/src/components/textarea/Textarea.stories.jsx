import { Textarea } from './Textarea';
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
        <div className={rtl ? "rtl" : ""} style={{ width: "100%" }}>
            <div style={{ width: "200px" }}>
                <Story />
            </div>
        </div>
    );
};

const meta = {
    title: "Z-kit/Textarea",
    component: Textarea,
    tags: ["autodocs"],
    decorators: [withDarkModeControl, withRTLControl],
    parameters: {
        docs: {
            description: {
                story: "Textarea UI Component",
            },
        }
    },
    argTypes: {
        darkmode: {
            control: { type: "boolean" },
            name: "Dark Mode",
            description: "Toggle dark mode theme",
        },
        label: {
            control: { type: "text" },
            name: "Label",
            description: "Label for the textarea",
        },
        placeholder: {
            control: { type: "text" },
            name: "Placeholder",
            description: "Placeholder text for the textarea",
        },
        maxLength: {
            control: { type: "number" },
            name: "Max Length",
            description: "Maximum length of the textarea",
        },
        disabled: {
            control: { type: "boolean" },
            name: "Disabled",
            description: "Defines if the button is disabled",
        },
        error: {
            control: { type: "boolean" },
            name: "Error",
            description: "Defines if the button is in an error state",
            if: { arg: "disabled", neq: "true" },
        },
        errorText: {
            control: { type: "text" },
            name: "Error Text",
            description: "Placeholder text for the textarea",
        },
        showIcon: {
            control: { type: "boolean" },
            name: "Show Icon",
            description: "Toggle icon visibility inside the textarea",
        },
        onClick: {
            action: "clicked",
            name: "onClick",
            description: "Defines the action to be performed when the accordion is clicked",
        },
    }
}

export default meta;

export const textarea = {
    args: {
        darkmode: false,
        label: "Comment",
        placeholder: "Comment...",
        maxLength: 10,
        disabled: false,
        error: false,
        errorText: "invalid input",
        showIcon: true,
    }
}

export const textareaRTL = {
    name: "Textarea (rtl)",
    args: {
        darkmode: false,
        label: "تعليق",
        placeholder: "علّق...",
        maxLength: 10,
        disabled: false,
        error: false,
        errorText: "invalid input",
        showIcon: true,
        rtl: true,
    }
}