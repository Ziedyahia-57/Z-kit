import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    DndContext,
    KeyboardSensor,
    MouseSensor,
    TouchSensor,
    useDraggable,
    useSensor,
    useSensors,
} from "@dnd-kit/core";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Checkbox } from "../Checkbox/Checkbox";
import "./Table.scss";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

const isEmpty = (v) => v === null || v === undefined || v === "" || Number.isNaN(v);

function compareValues(a, b) {
    if (typeof a === "number" && typeof b === "number") return a - b;
    if (a instanceof Date && b instanceof Date) return a - b;
    return collator.compare(String(a), String(b));
}

// Works as controlled (value !== undefined) or uncontrolled state.
function useControllable(value, defaultValue, onChange) {
    const [internal, setInternal] = useState(defaultValue);
    const isControlled = value !== undefined;
    const current = isControlled ? value : internal;

    const setValue = (next) => {
        if (!isControlled) setInternal(next);
        onChange?.(next);
    };

    return [current, setValue];
}

// Orders items by a list of keys. Items not in the list keep their place at the end.
function applyOrder(items, order, getKey) {
    if (!order?.length) return items;
    const rank = new Map(order.map((key, index) => [key, index]));
    const rankOf = (item) => rank.get(getKey(item)) ?? order.length;
    return [...items].sort((a, b) => rankOf(a) - rankOf(b));
}

function move(list, from, to) {
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
}

const DROP_MS = 200;

const sum = (list) => list.reduce((total, n) => total + n, 0);

// Distance the dragged item travels to get from index `from` to index `to`
const offsetFor = (sizes, from, to) =>
    to > from ? sum(sizes.slice(from + 1, to + 1)) : -sum(sizes.slice(to, from));

// The dragged item takes a neighbour's place once it passes that neighbour's middle
function targetIndex(sizes, from, offset) {
    const step = offset > 0 ? 1 : -1;
    let to = from;
    let passed = 0;
    for (let i = from + step; i >= 0 && i < sizes.length; i += step) {
        if (Math.abs(offset) <= passed + sizes[i] / 2) break;
        passed += sizes[i];
        to = i;
    }
    return to;
}

// Visual offset of the item at `index` while something of the same type is dragged
function shiftFor(drag, type, index) {
    if (!drag || drag.type !== type) return undefined;
    const { from, to, sizes, offset, dir } = drag;

    let px = 0;
    if (index === from) px = offset;
    else if (index > from && index <= to) px = -sizes[from];
    else if (index < from && index >= to) px = sizes[from];

    return type === "row" ? `translate3d(0, ${px}px, 0)` : `translate3d(${px * dir}px, 0, 0)`;
}

// Only a press on a row's or header's empty space starts a drag, never on its content
const isEmptySpace = (e) => ["TR", "TD", "TH"].includes(e.target.tagName);

function useHoldToDrag(type, key, enabled) {
    const { setNodeRef, listeners, attributes } = useDraggable({
        id: `${type}:${key}`,
        data: { type, key },
        disabled: !enabled,
    });

    if (!enabled) return { ref: setNodeRef };

    const onPress = (name) => (e) => {
        if (!isEmptySpace(e)) return;
        listeners[name]?.(e);
        if (name === "onMouseDown") e.preventDefault(); // no text selection while holding
    };

    return {
        ref: setNodeRef,
        tabIndex: 0,
        "aria-describedby": attributes["aria-describedby"],
        "data-draggable": true,
        onMouseDown: onPress("onMouseDown"),
        onTouchStart: onPress("onTouchStart"),
        onKeyDown: (e) => {
            if (e.target === e.currentTarget) listeners.onKeyDown?.(e);
        },
    };
}

function HeadCell({ column, direction, onSort, reorderable, transform, lifted }) {
    const dragProps = useHoldToDrag("column", column.key, reorderable);
    const sortable = column.sortable !== false;
    const Icon = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ArrowUpDown;

    return (
        <th
            {...dragProps}
            scope="col"
            className={`table__head table--${column.align ?? "start"}${sortable ? " table__head--sortable" : ""}`}
            style={{ width: column.width, transform }}
            aria-sort={direction ? `${direction}ending` : undefined}
            data-column-key={column.key}
            data-lifted={lifted || undefined}
            onClick={sortable ? () => onSort(column.key) : undefined}
        >
            <span className="table__content">
                {sortable ? (
                    // Click bubbles to the <th>; the button adds keyboard support.
                    <button type="button" className="table__sort">
                        {column.header}
                        <Icon size={14} aria-hidden="true" />
                    </button>
                ) : (
                    column.header
                )}
            </span>
        </th>
    );
}

function Row({ id, row, index, columns, selected, onSelect, reorderable, drag, enableSound }) {
    const dragProps = useHoldToDrag("row", id, reorderable);
    const rowTransform = shiftFor(drag, "row", index);
    const rowLifted = drag?.type === "row" && drag.key === id;

    return (
        <tr {...dragProps} data-selected={selected || undefined}>
            <td
                className="table__select"
                style={{ transform: rowTransform }}
                data-lifted={rowLifted || undefined}
            >
                <span className="table__content">
                    <Checkbox
                        aria-label={`Select row ${id}`}
                        checked={selected}
                        onCheckedChange={(checked) => onSelect(id, checked)}
                        enableSound={enableSound}
                    />
                </span>
            </td>
            {columns.map((column, columnIndex) => (
                <td
                    key={column.key}
                    className={`table--${column.align ?? "start"}`}
                    style={{ transform: rowTransform ?? shiftFor(drag, "column", columnIndex) }}
                    data-lifted={
                        rowLifted || (drag?.type === "column" && drag.key === column.key) || undefined
                    }
                >
                    <span className="table__content">
                        {column.render ? column.render(row[column.key], row) : row[column.key]}
                    </span>
                </td>
            ))}
        </tr>
    );
}

/**
 * @param {object[]} columns  { key, header, sortable = true, align: "start" | "center" | "end",
 *                              width, render(value, row), sortValue(row) }
 * @param {object[]} data
 * @param {(row) => string|number} [getRowId]  Must be unique and stable.
 * @param {Array}    [selectedIds] / [defaultSelectedIds] / [onSelectionChange]
 * @param {{key: string, direction: "asc"|"desc"}|null} [sort] / [defaultSort] / [onSortChange]
 * @param {Array}    [rowOrder] / [defaultRowOrder] / [onRowOrderChange]        row ids
 * @param {string[]} [columnOrder] / [defaultColumnOrder] / [onColumnOrderChange]  column keys
 * @param {boolean}  [reorderableRows=true] / [reorderableColumns=true]
 * @param {number|string} [maxHeight]  Otherwise the table fills at most its parent's height.
 */
export function Table({
    columns,
    data,
    getRowId = (row) => row.id,
    selectedIds,
    defaultSelectedIds = [],
    onSelectionChange,
    sort: sortProp,
    defaultSort = null,
    onSortChange,
    rowOrder: rowOrderProp,
    defaultRowOrder = [],
    onRowOrderChange,
    columnOrder: columnOrderProp,
    defaultColumnOrder = [],
    onColumnOrderChange,
    reorderableRows = true,
    reorderableColumns = true,
    maxHeight,
    emptyMessage = "No results.",
    enableSound = true,
    className = "",
    "aria-label": ariaLabel = "Data table",
}) {
    const [selection, setSelection] = useControllable(selectedIds, defaultSelectedIds, onSelectionChange);
    const [sort, setSort] = useControllable(sortProp, defaultSort, onSortChange);

    const [rowOrder, setRowOrder] = useControllable(rowOrderProp, defaultRowOrder, onRowOrderChange);
    const [columnOrder, setColumnOrder] = useControllable(
        columnOrderProp,
        defaultColumnOrder,
        onColumnOrderChange
    );
    // The ref mirrors the state so sensor callbacks always read the latest drag
    const [drag, setDragState] = useState(null);
    const dragRef = useRef(null);
    const setDrag = (next) => {
        dragRef.current = next;
        setDragState(next);
    };

    const rootRef = useRef(null);
    const dropTimer = useRef(null);
    useEffect(() => () => clearTimeout(dropTimer.current), []);

    // Arrow keys move one whole row or column at a time
    const keyboardCoordinates = (event, { currentCoordinates }) => {
        const state = dragRef.current;
        if (!state) return undefined;

        const forward =
            state.type === "row" ? "ArrowDown" : state.dir === 1 ? "ArrowRight" : "ArrowLeft";
        const backward =
            state.type === "row" ? "ArrowUp" : state.dir === 1 ? "ArrowLeft" : "ArrowRight";
        if (event.code !== forward && event.code !== backward) return undefined;
        event.preventDefault();

        const next = state.to + (event.code === forward ? 1 : -1);
        if (next < 0 || next >= state.sizes.length) return currentCoordinates;

        const delta = offsetFor(state.sizes, state.from, next) - state.offset;
        return state.type === "row"
            ? { ...currentCoordinates, y: currentCoordinates.y + delta }
            : { ...currentCoordinates, x: currentCoordinates.x + delta * state.dir };
    };

    const sensors = useSensors(
        useSensor(MouseSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
        useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates })
    );

    const orderedColumns = applyOrder(columns, columnOrder, (c) => c.key);

    const selected = useMemo(() => new Set(selection), [selection]);

    const sortedData = useMemo(() => {
        const column = sort && columns.find((c) => c.key === sort.key);
        const base = applyOrder(data, rowOrder, getRowId);
        if (!column) return base;

        const getValue = column.sortValue ?? ((row) => row[column.key]);
        const factor = sort.direction === "asc" ? 1 : -1;

        return [...base].sort((rowA, rowB) => {
            const a = getValue(rowA);
            const b = getValue(rowB);
            // Empty values stay at the bottom in both directions.
            if (isEmpty(a) || isEmpty(b)) return Number(isEmpty(a)) - Number(isEmpty(b));
            return compareValues(a, b) * factor;
        });
    }, [data, columns, sort, rowOrder, getRowId]);

    const rowIds = data.map(getRowId);
    const selectedCount = rowIds.filter((id) => selected.has(id)).length;
    const allSelected = data.length > 0 && selectedCount === data.length;
    const someSelected = selectedCount > 0 && !allSelected;

    // Cycle: ascending -> descending -> original order
    const toggleSort = (key) => {
        if (sort?.key !== key) setSort({ key, direction: "asc" });
        else if (sort.direction === "asc") setSort({ key, direction: "desc" });
        else setSort(null);
    };

    const toggleRow = (id, checked) => {
        const next = new Set(selected);
        if (checked) next.add(id);
        else next.delete(id);
        setSelection([...next]);
    };

    const toggleAll = (checked) => {
        const next = new Set(selected);
        rowIds.forEach((id) => (checked ? next.add(id) : next.delete(id)));
        setSelection([...next]);
    };

    const keysFor = (type) =>
        type === "row" ? sortedData.map(getRowId) : orderedColumns.map((c) => c.key);

    const handleDragStart = ({ active }) => {
        if (dropTimer.current) return; // previous drop is still settling

        const { type, key } = active.data.current;
        const root = rootRef.current;
        const nodes = root.querySelectorAll(type === "row" ? "tbody tr" : "th[data-column-key]");
        const side = type === "row" ? "height" : "width";
        const from = keysFor(type).indexOf(key);

        setDrag({
            type,
            key,
            from,
            to: from,
            offset: 0,
            sizes: [...nodes].map((node) => node.getBoundingClientRect()[side]),
            dir: getComputedStyle(root).direction === "rtl" ? -1 : 1,
        });
    };

    const handleDragMove = ({ delta }) => {
        const state = dragRef.current;
        if (!state || state.dropping) return;

        const { type, sizes, from, dir } = state;
        const raw = type === "row" ? delta.y : delta.x * dir;
        // Keep the dragged item inside the table
        const min = offsetFor(sizes, from, 0);
        const max = offsetFor(sizes, from, sizes.length - 1);
        const offset = Math.min(max, Math.max(min, raw));

        setDrag({ ...state, offset, to: targetIndex(sizes, from, offset) });
    };

    // Glide into the final slot first, then commit the new order
    const settle = (cancelled) => {
        const state = dragRef.current;
        if (!state || state.dropping) return;

        const { type, sizes, from } = state;
        const to = cancelled ? from : state.to;
        const keys = keysFor(type);
        setDrag({ ...state, to, offset: offsetFor(sizes, from, to), dropping: true });

        dropTimer.current = setTimeout(() => {
            dropTimer.current = null;
            setDrag(null);
            if (to === from) return;

            const next = move(keys, from, to);
            if (type === "column") {
                setColumnOrder(next);
            } else {
                // Keep what is on screen: the manual order replaces any active sort.
                setRowOrder(next);
                if (sort) setSort(null);
            }
        }, DROP_MS);
    };

    return (
        <DndContext
            sensors={sensors}
            onDragStart={handleDragStart}
            onDragMove={handleDragMove}
            onDragEnd={() => settle(false)}
            onDragCancel={() => settle(true)}
        >
        <div className={`table${className ? ` ${className}` : ""}`} style={{ maxHeight }}
            ref={rootRef}
            data-reordering={drag?.type}
            data-dropping={drag?.dropping || undefined}
        >
            <div className="table__scroll" role="region" aria-label={ariaLabel} tabIndex={0}>
                <table className="table__element" aria-label={ariaLabel}>
                    <thead>
                        <tr>
                            <th className="table__select" scope="col">
                                <Checkbox
                                    aria-label="Select all rows"
                                    checked={allSelected}
                                    indeterminate={someSelected}
                                    onCheckedChange={toggleAll}
                                    disabled={data.length === 0}
                                    enableSound={enableSound}
                                />
                            </th>
                            {orderedColumns.map((column, index) => (
                                <HeadCell
                                    key={column.key}
                                    column={column}
                                    direction={sort?.key === column.key ? sort.direction : null}
                                    onSort={toggleSort}
                                    reorderable={reorderableColumns}
                                    transform={shiftFor(drag, "column", index)}
                                    lifted={drag?.type === "column" && drag.key === column.key}
                                />
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {sortedData.length === 0 ? (
                            <tr>
                                <td className="table__empty" colSpan={columns.length + 1}>
                                    {emptyMessage}
                                </td>
                            </tr>
                        ) : (
                            sortedData.map((row, index) => {
                                const id = getRowId(row);

                                return (
                                    <Row
                                        key={id}
                                        id={id}
                                        row={row}
                                        index={index}
                                        columns={orderedColumns}
                                        selected={selected.has(id)}
                                        onSelect={toggleRow}
                                        reorderable={reorderableRows}
                                        drag={drag}
                                        enableSound={enableSound}
                                    />
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
            <div className="table__footer" aria-live="polite">
                {selectedCount} of {data.length} row(s) selected
            </div>
        </div>
        </DndContext>
    );
}
