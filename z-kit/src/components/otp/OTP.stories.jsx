import { OTP } from './OTP';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '../button/Button';

// O/0 and I/1 are left out because they are easy to confuse
const DIGITS = '0123456789';
const SAFE_DIGITS = '23456789';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const pick = (chars) => chars[Math.floor(Math.random() * chars.length)];

const generateCode = (length, useLetters) => {
    const pool = useLetters ? LETTERS + SAFE_DIGITS : DIGITS;
    const code = Array.from({ length }, () => pick(pool));

    // With letters on, guarantee at least one letter and one digit
    if (useLetters && length > 1) {
        const first = Math.floor(Math.random() * length);
        const second = (first + 1 + Math.floor(Math.random() * (length - 1))) % length;
        code[first] = pick(LETTERS);
        code[second] = pick(SAFE_DIGITS);
    }

    return code.join('');
};

const OTPWithCode = ({ darkmode, rtl, slots = 6, allowAlphanumeric = false, errorText, ...props }) => {
    const length = Math.max(1, Math.floor(slots) || 6);
    const [round, setRound] = useState(0);
    const [verified, setVerified] = useState(false);
    const code = useMemo(
        () => generateCode(length, allowAlphanumeric),
        [length, allowAlphanumeric, round]
    );

    useEffect(() => setVerified(false), [code]);

    const validate = useCallback(
        (value) => value.toUpperCase() === code || errorText || 'Incorrect code',
        [code, errorText]
    );
    const handleComplete = useCallback(() => setVerified(true), []);
    const handleValueChange = useCallback(
        (value) => {
            if (value.toUpperCase() !== code) setVerified(false);
        },
        [code]
    );

    return (
        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
            {/* The key clears the inputs whenever the code changes */}
            <OTP
                key={code}
                {...props}
                slots={length}
                allowAlphanumeric={allowAlphanumeric}
                errorMessage={errorText || undefined}
                validate={validate}
                onComplete={handleComplete}
                onValueChange={handleValueChange}
            />
            <div style={{ color: darkmode ? 'var(--gray-50)' : 'var(--gray-950)' }}>
                <p>Your code:{' '}
                    <bdi dir="ltr" style={{ fontFamily: 'monospace', fontSize: 20, letterSpacing: 4 }}>
                        {code}
                    </bdi>
                </p>
            </div>
            <Button variant="secondary" monochrome={true} size="medium" onClick={() => setRound((r) => r + 1)}>
                New code
            </Button>

            <span role="status" style={{ color: darkmode ? 'var(--gray-50)' : 'var(--gray-950)' }}>
                {verified ? 'Code verified' : ''}
            </span  >
        </div>
    );
};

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
    title: "Z-kit/OTP Input",
    component: OTP,
    tags: ["autodocs"],
    decorators: [withDarkModeControl, withRTLControl],
    render: (args) => <OTPWithCode {...args} />,
    parameters: {
        docs: {
            description: {
                story: "OTP Input UI Component",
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
            description: "Label for the input",
        },
        slots: {
            control: { type: "number", min: 1, max: 10 },
            name: "Slots",
            description: "Control the number of slots for the input",
        },
        allowAlphanumeric: {
            control: { type: "boolean" },
            name: "Allow Alpha Numerals",
            description: "Defines if the OTP input and generated code use letters",
        },
        autoFocus: {
            control: { type: "boolean" },
            name: "Autofocus",
            description: "Defines if the OTP input is focused on load",
        },
        disabled: {
            control: { type: "boolean" },
            name: "Disabled",
            description: "Defines if the OTP input is disabled",
        },
        errorText: {
            control: { type: "text" },
            name: "Error Text",
            description: "Message shown for a wrong or incomplete code",
        }
    }
}

export default meta;

export const otp = {
    name: "OTP",
    args: {
        darkmode: false,
        label: "OTP",
        disabled: false,
        slots: 6,
        allowAlphanumeric: false,
    }
}

export const otpRTL = {
    name: "OTP (rtl)",
    args: {
        darkmode: false,
        label: "رمز التحقق",
        disabled: false,
        slots: 6,
        allowAlphanumeric: false,
        rtl: true,
    }
}