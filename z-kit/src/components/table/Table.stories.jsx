
import React, { useEffect, useState } from "react";
import { Table } from "./Table";

// ---------------------------------------------------------------------------
// Decorators
// ---------------------------------------------------------------------------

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
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    boxSizing: "border-box",
                    width: "100%",
                    height: 400,
                    minWidth: 240,
                    minHeight: 120,
                    maxWidth: "100%",
                    padding: 8,
                    borderRadius: 8,
                    resize: "both",
                    overflow: "hidden", // resize has no effect with overflow: visible
                }}
            >
                <Story />
            </div>
        </div>
    );
};

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
});

// ---------------------------------------------------------------------------
// Default payments data
// ---------------------------------------------------------------------------

const payments = [
    { id: "p1", status: "failed", email: "ken99@example.com", amount: 316, date: "2026-11-02" },
    { id: "p2", status: "success", email: "abe45@example.com", amount: 242, date: "2026-10-18" },
    { id: "p3", status: "processing", email: "monserrat44@example.com", amount: 837, date: "2026-12-01" },
    { id: "p4", status: "failed", email: "carmella@example.com", amount: 721, date: "2026-09-27" },
    { id: "p5", status: "failed", email: "silas22@example.com", amount: 874, date: "2026-12-14" },
    { id: "p6", status: "success", email: "olivia23@example.com", amount: 459, date: "2026-11-15" },
    { id: "p7", status: "pending", email: "nathan88@example.com", amount: 125, date: "2026-12-20" },
    { id: "p8", status: "failed", email: "emily77@example.com", amount: 693, date: "2026-10-09" },
    { id: "p9", status: "success", email: "james44@example.com", amount: 512, date: "2026-11-28" },
    { id: "p10", status: "processing", email: "sophia12@example.com", amount: 328, date: "2026-12-05" },
    { id: "p11", status: "success", email: "liam55@example.com", amount: 184, date: "2026-09-14" },
    { id: "p12", status: "pending", email: "ava91@example.com", amount: 956, date: "2026-12-22" }
];

// ---------------------------------------------------------------------------
// Arabic payments data
// ---------------------------------------------------------------------------

const arabicPayments = [
    { id: "p1", status: "failed", email: "ken99@example.com", amount: 316, date: "2026-11-02" },
    { id: "p2", status: "success", email: "abe45@example.com", amount: 242, date: "2026-10-18" },
    { id: "p3", status: "processing", email: "monserrat44@example.com", amount: 837, date: "2026-12-01" },
    { id: "p4", status: "failed", email: "carmella@example.com", amount: 721, date: "2026-09-27" },
    { id: "p5", status: "failed", email: "silas22@example.com", amount: 874, date: "2026-12-14" },
    { id: "p6", status: "success", email: "olivia23@example.com", amount: 459, date: "2026-11-15" },
    { id: "p7", status: "pending", email: "nathan88@example.com", amount: 125, date: "2026-12-20" },
    { id: "p8", status: "failed", email: "emily77@example.com", amount: 693, date: "2026-10-09" },
    { id: "p9", status: "success", email: "james44@example.com", amount: 512, date: "2026-11-28" },
    { id: "p10", status: "processing", email: "sophia12@example.com", amount: 328, date: "2026-12-05" },
    { id: "p11", status: "success", email: "liam55@example.com", amount: 184, date: "2026-09-14" },
    { id: "p12", status: "pending", email: "ava91@example.com", amount: 956, date: "2026-12-22" }
];

const arabicStatusLabels = {
    success: "ناجحة",
    processing: "قيد المعالجة",
    failed: "فاشلة",
    pending: "معلّقة",
};

// ---------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------

const columns = [
    {
        key: "status",
        header: "Status",
        render: (value) => (
            <span className="table__status" data-status={value}>
                {value[0].toUpperCase() + value.slice(1)}
            </span>
        ),
    },
    { key: "email", header: "Email" },
    { key: "date", header: "Date" },
    {
        key: "amount",
        header: "Amount",
        align: "end",
        render: (value) => currency.format(value),
    },
];

const arabicColumns = [
    {
        key: "status",
        header: "الحالة",
        render: (value) => (
            <span className="table__status" data-status={value}>
                {arabicStatusLabels[value]}
            </span>
        ),
    },
    { key: "email", header: "البريد الإلكتروني" },
    { key: "date", header: "التاريخ" },
    {
        key: "amount",
        header: "المبلغ",
        align: "end",
        render: (value) => currency.format(value),
    },
];

// ---------------------------------------------------------------------------
// Large dataset
// ---------------------------------------------------------------------------

const manyRows = Array.from({ length: 60 }, (_, i) => ({
    ...payments[i % payments.length],
    id: `row-${i + 1}`,
    email: `user${i + 1}@example.com`,
    amount: ((i * 137) % 900) + 50,
}));

// ---------------------------------------------------------------------------
// Storybook configuration
// ---------------------------------------------------------------------------

export default {
    title: "Z-kit/Table",
    component: Table,
    decorators: [withDarkModeControl, withRTLControl],
    args: {
        columns,
        data: payments,
        enableSound: true,
        darkmode: false,
        rtl: false,
        reorderableRows: true,
        reorderableColumns: true,
        stickyTitles: true,
        stickyData: true,
    },
    argTypes: {
        darkmode: { control: "boolean" },
        rtl: { control: "boolean" },
        onSelectionChange: { action: "selection changed" },
        onSortChange: { action: "sort changed" },
        reorderableRows: { control: "boolean" },
        reorderableColumns: { control: "boolean" },
        stickyTitles: { control: "boolean" },
        stickyData: { control: "boolean" },
    },
};

// ---------------------------------------------------------------------------
// Stories
// ---------------------------------------------------------------------------

export const table = {
    args: {
        defaultSort: { key: "status", direction: "desc" },
    },
};

export const Preselected = {
    args: {
        defaultSelectedIds: ["p2", "p4"],
    },
};

// Vertical and horizontal scrolling with sticky header and checkbox column
export const Scrollable = {
    args: {
        data: manyRows,
    },
    render: (args) => (
        <div style={{ height: 360, maxWidth: 480 }}>
            <Table {...args} />
        </div>
    ),
};

export const Controlled = {
    render: function Render(args) {
        const [selectedIds, setSelectedIds] = useState(["p1"]);
        const [sort, setSort] = useState({
            key: "email",
            direction: "asc",
        });

        return (
            <div style={{ display: "grid", gap: 12 }}>
                <Table
                    {...args}
                    selectedIds={selectedIds}
                    onSelectionChange={setSelectedIds}
                    sort={sort}
                    onSortChange={setSort}
                />
                <code>
                    {JSON.stringify({ selectedIds, sort })}
                </code>
            </div>
        );
    },
};

export const Empty = {
    args: {
        data: [],
    },
};

export const CustomOrder = {
    args: {
        defaultColumnOrder: ["email", "amount", "status", "date"],
        defaultRowOrder: ["p5", "p3", "p1", "p2", "p4"],
    },
};

export const FixedOrder = {
    args: {
        reorderableRows: false,
        reorderableColumns: false,
    },
};

// ---------------------------------------------------------------------------
// RTL / Arabic
// ---------------------------------------------------------------------------

export const TableRTL = {
    name: "Table (rtl)",
    args: {
        columns: arabicColumns,
        data: arabicPayments,
        rtl: true,
        darkmode: false,
        defaultSort: {
            key: "status",
            direction: "desc",
        },
    },
};
