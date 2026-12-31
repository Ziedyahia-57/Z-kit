import React, { useEffect, useState } from "react";
import {
    Table,
    TableHeader,
    TableBody,
    TableFooter,
    TableRow,
    TableHead,
    TableCell,
    TableCaption,
} from "./Table";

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

const sumAmounts = (rows) => currency.format(rows.reduce((total, row) => total + row.amount, 0));

// ---------------------------------------------------------------------------
// Payments data (shared by the English and Arabic stories)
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
    { id: "p12", status: "pending", email: "ava91@example.com", amount: 956, date: "2026-12-22" },
];

const manyRows = Array.from({ length: 60 }, (_, i) => ({
    ...payments[i % payments.length],
    id: `row-${i + 1}`,
    email: `user${i + 1}@example.com`,
    amount: ((i * 137) % 900) + 50,
}));

// ---------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------

const makeColumns = (headers, statusLabel) => [
    {
        key: "status",
        header: headers.status,
        render: (value) => (
            <span className="table__status" data-status={value}>
                {statusLabel(value)}
            </span>
        ),
    },
    { key: "email", header: headers.email },
    { key: "date", header: headers.date },
    {
        key: "amount",
        header: headers.amount,
        align: "end",
        render: (value) => currency.format(value),
        copyValue: (value) => value, // copy the raw number, without "$"
    },
];

const columns = makeColumns(
    { status: "Status", email: "Email", date: "Date", amount: "Amount" },
    (value) => value[0].toUpperCase() + value.slice(1)
);

const arabicStatusLabels = {
    success: "ناجحة",
    processing: "قيد المعالجة",
    failed: "فاشلة",
    pending: "معلّقة",
};

const arabicColumns = makeColumns(
    { status: "الحالة", email: "البريد الإلكتروني", date: "التاريخ", amount: "المبلغ" },
    (value) => arabicStatusLabels[value]
);

// Adds a totals row
const withTotals = (list, label) =>
    list.map((column) => {
        if (column.key === "status") return { ...column, footer: label };
        if (column.key === "amount") return { ...column, footer: sumAmounts };
        return column;
    });

// Columns wider than their content, so the sticky titles and values are visible
const wideColumns = columns.map((column) => ({ ...column, width: 360 }));

// ---------------------------------------------------------------------------
// Invoice (composed table)
// ---------------------------------------------------------------------------

const invoiceItems = [
    { id: "design", en: "Design", ar: "التصميم", qty: 10, price: 50 },
    { id: "dev", en: "Development", ar: "التطوير", qty: 24, price: 75 },
    { id: "hosting", en: "Hosting", ar: "الاستضافة", qty: 1, price: 120 },
];

const invoiceLabels = {
    en: { caption: "Invoice #1042", item: "Item", qty: "Qty", price: "Price", amount: "Amount", total: "Total" },
    ar: { caption: "فاتورة رقم 1042", item: "البند", qty: "الكمية", price: "السعر", amount: "المبلغ", total: "الإجمالي" },
};

const invoiceRows = invoiceItems.map((item) => ({ ...item, amount: item.qty * item.price }));
const money = (value) => currency.format(value);

// The same invoice as data, so every table control works on it
const invoiceArgs = (lang) => {
    const t = invoiceLabels[lang];

    return {
        columns: [
            { key: lang, header: t.item, footer: t.total },
            { key: "qty", header: t.qty, align: "end" },
            { key: "price", header: t.price, align: "end", render: money },
            { key: "amount", header: t.amount, align: "end", render: money, footer: sumAmounts },
        ],
        data: invoiceRows,
        caption: t.caption,
        highlightedIds: [],
        selectable: false,
        sortable: false,
        copyable: false,
        reorderableRows: false,
        reorderableColumns: false,
    };
};

function Invoice({ lang = "en", stickyTitles, stickyData }) {
    const t = invoiceLabels[lang];
    const total = invoiceItems.reduce((sum, item) => sum + item.qty * item.price, 0);

    return (
        <Table aria-label={t.caption} stickyTitles={stickyTitles} stickyData={stickyData}>
            <TableCaption>{t.caption}</TableCaption>
            <TableHeader>
                <TableRow>
                    <TableHead>{t.item}</TableHead>
                    <TableHead align="end">{t.qty}</TableHead>
                    <TableHead align="end">{t.price}</TableHead>
                    <TableHead align="end">{t.amount}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {invoiceItems.map((item) => (
                    <TableRow key={item.id}>
                        <TableCell>{item[lang]}</TableCell>
                        <TableCell align="end">{item.qty}</TableCell>
                        <TableCell align="end">{currency.format(item.price)}</TableCell>
                        <TableCell align="end">{currency.format(item.qty * item.price)}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
            <TableFooter>
                <TableRow>
                    <TableCell colSpan={3}>{t.total}</TableCell>
                    <TableCell align="end">{currency.format(total)}</TableCell>
                </TableRow>
            </TableFooter>
        </Table>
    );
}

// ---------------------------------------------------------------------------
// Storybook configuration
// ---------------------------------------------------------------------------

const toggle = { control: "boolean" };

export default {
    title: "Z-kit/Table",
    component: Table,
    decorators: [withDarkModeControl, withRTLControl],
    args: {
        columns,
        data: payments,
        highlightedIds: [],
        highlightHeader: false,
        selectable: true,
        useCheckbox: true,
        sortable: true,
        copyable: true,
        reorderableRows: true,
        reorderableColumns: true,
        stickyTitles: true,
        stickyData: true,
        enableSound: true,
        darkmode: false,
        rtl: false,
    },
    argTypes: {
        highlightedIds: { control: "object" },
        highlightHeader: toggle,
        selectable: toggle,
        useCheckbox: { control: "boolean", if: { arg: "selectable" } },
        sortable: toggle,
        copyable: toggle,
        reorderableRows: toggle,
        reorderableColumns: toggle,
        stickyTitles: toggle,
        stickyData: toggle,
        darkmode: toggle,
        rtl: toggle,
        onSelectionChange: { action: "selection changed" },
        onSortChange: { action: "sort changed" },
        onRowOrderChange: { action: "rows reordered" },
        onColumnOrderChange: { action: "columns reordered" },
    },
    // Keep story-only controls out of the component's props
    render: ({ darkmode, rtl, ...args }) => <Table {...args} />,
};

// ---------------------------------------------------------------------------
// Data table stories
// ---------------------------------------------------------------------------

export const table = {
    args: {
        highlightHeader: true,
        defaultSort: { key: "status", direction: "desc" },
    },
};

export const Preselected = {
    args: {
        defaultSelectedIds: ["p2", "p4"],
    },
};

// Click, Ctrl/Cmd-click and Shift-click rows; click away to clear
export const ClickToSelect = {
    args: {
        useCheckbox: false,
    },
};

export const WithTotals = {
    args: {
        columns: withTotals(columns, "Total"),
        caption: "Recent payments",
    },
};

export const ReadOnly = {
    args: {
        selectable: false,
        sortable: false,
        reorderableRows: false,
        reorderableColumns: false,
    },
};

// Resize the box to test scrolling in both directions
export const Scrollable = {
    args: {
        columns: wideColumns,
        data: manyRows,
    },
};

export const Controlled = {
    render: function Render({ darkmode, rtl, ...args }) {
        const [selectedIds, setSelectedIds] = useState(["p1"]);
        const [sort, setSort] = useState({ key: "email", direction: "asc" });

        return (
            // A flex column passes the height limit on to the table
            <div style={{ display: "flex", flexDirection: "column", gap: 12, minHeight: 0, maxHeight: "100%" }}>
                <Table
                    {...args}
                    selectedIds={selectedIds}
                    onSelectionChange={setSelectedIds}
                    sort={sort}
                    onSortChange={setSort}
                />
                <code>{JSON.stringify({ selectedIds, sort })}</code>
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
// Composed stories (only the sticky controls apply)
// ---------------------------------------------------------------------------

export const InvoiceTable = {
    name: "Invoice",
    args: invoiceArgs("en"),
};

// Hand-written rows: the table has no data, so only these controls apply
export const ComposedInvoice = {
    name: "Invoice (composed)",
    parameters: { controls: { include: ["stickyTitles", "stickyData", "darkmode", "rtl"] } },
    render: ({ stickyTitles, stickyData }) => (
        <Invoice stickyTitles={stickyTitles} stickyData={stickyData} />
    ),
};

// ---------------------------------------------------------------------------
// RTL / Arabic
// ---------------------------------------------------------------------------

export const TableRTL = {
    name: "Table (rtl)",
    args: {
        columns: withTotals(arabicColumns, "الإجمالي"),
        rtl: true,
        defaultSort: { key: "status", direction: "desc" },
    },
};

export const InvoiceRTL = {
    name: "Invoice (rtl)",
    args: { ...invoiceArgs("ar"), rtl: true },
};