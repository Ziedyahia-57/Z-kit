
import React, { useEffect } from "react";
import {
    Check,
    Clock,
    PieChart,
    Plus,
    Star,
    X,
    AlertTriangle,
    Info,
    Heart,
} from "lucide-react";
import { Tag } from "./Tag";

const tagVariants = [
    { color: "gray", label: "Neutral", icon: Clock },
    { color: "red", label: "Error", icon: X },
    { color: "orange", label: "Warning", icon: AlertTriangle },
    { color: "yellow", label: "Pending", icon: Clock },
    { color: "lime", label: "In Progress", icon: Plus },
    { color: "green", label: "Success", icon: Check },
    { color: "lightBlue", label: "Analytics", icon: PieChart },
    { color: "blue", label: "Information", icon: Info },
    { color: "purple", label: "Featured", icon: Star },
    { color: "pink", label: "Favorite", icon: Heart },
];

const tagVariantsRTL = [
    { color: "gray", label: "محايد", icon: Clock },
    { color: "red", label: "خطأ", icon: X },
    { color: "orange", label: "تحذير", icon: AlertTriangle },
    { color: "yellow", label: "قيد الانتظار", icon: Clock },
    { color: "lime", label: "قيد التنفيذ", icon: Plus },
    { color: "green", label: "ناجح", icon: Check },
    { color: "lightBlue", label: "تحليلات", icon: PieChart },
    { color: "blue", label: "معلومات", icon: Info },
    { color: "purple", label: "مميز", icon: Star },
    { color: "pink", label: "مفضل", icon: Heart },
];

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

const withRTLControl = (Story, context) => (
    <div
        className={context.args.rtl ? "rtl" : ""}
        dir={context.args.rtl ? "rtl" : "ltr"}
    >
        <Story />
    </div>
);

const renderTags = ({ rtl, removable, onRemove, ...args }) => {
    const variants = rtl ? tagVariantsRTL : tagVariants;

    return (
        <div
            style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px",
                alignItems: "center",
            }}
        >
            {variants.map(({ color, label, icon: Icon }) => (
                <Tag
                    key={color}
                    {...args}
                    color={color}
                    removable={removable}
                    onRemove={onRemove}
                >
                    <Icon aria-hidden="true" stroke-width="1.3" />
                    {label}
                </Tag>
            ))}
        </div>
    );
};

const meta = {
    title: "Z-kit/Tag",
    component: Tag,
    tags: ["autodocs"],
    decorators: [withDarkModeControl, withRTLControl],
    render: renderTags,
    parameters: {
        docs: {
            description: {
                component: "Tag UI Component",
            },
        },
    },
    argTypes: {
        darkmode: {
            control: "boolean",
            name: "Dark Mode",
        },
        removable: {
            control: "boolean",
            name: "Removable",
        },
        onRemove: {
            action: "removed",
        },
    },
};

export default meta;

export const tag = {
    name: "Tag",
    args: {
        removable: false,
        darkmode: false,
        rtl: false,
    },
};

export const tagRTL = {
    name: "Tag (RTL)",
    args: {
        removable: false,
        darkmode: false,
        rtl: true,
    },
};