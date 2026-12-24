import { Accordion, AccordionGroup } from './Accordion';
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
    title: "Z-kit/Accordion",
    component: Accordion,
    subcomponents: { AccordionGroup },
    tags: ["autodocs"],
    decorators: [withDarkModeControl, withRTLControl],
    parameters: {
        docs: {
            description: {
                story: "Accordion UI Component",
            },
        },
    },
    argTypes: {
        darkmode: { control: "boolean", name: "Dark Mode", description: "Toggle dark mode theme" },
        allowMultiple: { control: "boolean", name: "Allow Multiple", description: "Let more than one accordion stay open" },
        accordion1: { control: "text", name: "Accordion 1 - Question", description: "Question of accordion 1" },
        answer1: { control: "text", name: "Accordion 1 - Answer", description: "Answer of accordion 1" },
        accordion2: { control: "text", name: "Accordion 2 - Question", description: "Question of accordion 2" },
        answer2: { control: "text", name: "Accordion 2 - Answer", description: "Answer of accordion 2" },
        accordion3: { control: "text", name: "Accordion 3 - Question", description: "Question of accordion 3" },
        answer3: { control: "text", name: "Accordion 3 - Answer", description: "Answer of accordion 3" },
        disabled: { control: "boolean", name: "Disable All", description: "Disable all accordions" },
        enableSound: { control: "boolean", name: "Enable Sound", description: "Enable/disable click sounds" },
        soundVolume: {
            control: { type: "range", min: 0, max: 1, step: 0.1 },
            name: "Sound Volume",
            description: "Volume of click sounds (0 to 1)",
        },
    },
};

export default meta;

const render = ({ allowMultiple, disabled, enableSound, soundVolume, ...args }) => (
    <AccordionGroup allowMultiple={allowMultiple}>
        {[1, 2, 3].map((i) => (
            <Accordion
                key={i}
                question={args[`accordion${i}`]}
                answer={args[`answer${i}`]}
                disabled={disabled}
                enableSound={enableSound}
                soundVolume={soundVolume}
            />
        ))}
    </AccordionGroup>
);

const sharedArgs = {
    darkmode: false,
    allowMultiple: false,
    disabled: false,
    enableSound: true,
    soundVolume: 1,
};

export const accordion = {
    render,
    args: {
        ...sharedArgs,
        accordion1: "What is your return policy?",
        answer1: "We offer a 30-day return policy for all unused items in their original packaging. Returns are free within the continental US.",
        accordion2: "How long does shipping take?",
        answer2: "Standard shipping takes 3-5 business days. Express shipping takes 1-2 business days. Orders over $50 ship free!",
        accordion3: "Do you offer international shipping?",
        answer3: "Yes, we ship to over 50 countries worldwide. International shipping typically takes 7-14 business days. Shipping costs vary by destination.",
    },
};

export const accordionRTL = {
    name: "Accordion (rtl)",
    render,
    args: {
        ...sharedArgs,
        rtl: true,
        accordion1: "ما هي سياسة الإرجاع الخاصة بكم؟",
        answer1: "نوفر سياسة إرجاع لمدة 30 يومًا لجميع المنتجات غير المستخدمة وفي عبواتها الأصلية. الإرجاع مجاني داخل الولايات المتحدة القارية.",
        accordion2: "كم تستغرق مدة الشحن؟",
        answer2: "يستغرق الشحن القياسي من 3 إلى 5 أيام عمل. ويستغرق الشحن السريع من يوم إلى يومي عمل. الطلبات التي تزيد قيمتها عن 50 دولارًا تُشحن مجانًا!",
        accordion3: "هل توفرون الشحن الدولي؟",
        answer3: "نعم، نقوم بالشحن إلى أكثر من 50 دولة حول العالم. يستغرق الشحن الدولي عادةً من 7 إلى 14 يوم عمل. تختلف تكلفة الشحن حسب وجهة التسليم.",
    },
};