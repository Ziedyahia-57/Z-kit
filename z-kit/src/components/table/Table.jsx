import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    DndContext,
    KeyboardSensor,
    MouseSensor,
    PointerSensor,
    TouchSensor,
    useDraggable,
    useSensor,
    useSensors,
} from "@dnd-kit/core";
import { ArrowDown, ArrowUp, Check, Copy } from "lucide-react";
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

const DROP_MS = 200;

const sum = (list) => list.reduce((total, n) => total + n, 0);

// Geometry of a drag. `group` (the moving indices) travels as one block,
// and `slot` is where that block sits among the items left behind.
function measure(sizes, group, from) {
    const moving = new Set(group);
    const starts = sizes.map((_, i) => sum(sizes.slice(0, i)));
    const rest = sizes.map((_, i) => i).filter((i) => !moving.has(i));
    const restStarts = [0];
    rest.forEach((i) => restStarts.push(restStarts[restStarts.length - 1] + sizes[i]));

    const blockSize = sum(group.map((i) => sizes[i]));
    // Where the block starts when gathered around the grabbed item
    const home = starts[from] - sum(group.filter((i) => i < from).map((i) => sizes[i]));
    const slot = rest.filter((i) => i < from).length;

    return {
        sizes, group, from, starts, rest, restStarts, blockSize, home, slot,
        min: -home,
        max: sum(sizes) - blockSize - home,
    };
}

// The block takes a neighbour's place once its leading edge passes that neighbour's middle
const slotAt = ({ rest, restStarts, sizes, home }, offset) =>
    rest.filter((i, j) => restStarts[j] + sizes[i] / 2 < home + offset).length;

// Displacement in two parts: `follow` is applied instantly, `gather` is animated.
// Every item in the block shares the same `follow`, so it moves as one piece.
function shiftsFor(state) {
    const { sizes, group, starts, rest, restStarts, blockSize, home, slot, offset, moved, dropping } = state;
    const follow = sizes.map(() => 0);
    const gather = sizes.map(() => 0);
    if (!moved) return { follow, gather };

    rest.forEach((i, j) => {
        follow[i] = restStarts[j] + (j >= slot ? blockSize : 0) - starts[i];
    });
    const travel = dropping ? restStarts[slot] - home : offset;
    let position = home;
    group.forEach((i) => {
        follow[i] = travel;
        gather[i] = position - starts[i];
        position += sizes[i];
    });
    return { follow, gather };
}

function styleFor(drag, type, index) {
    if (drag?.type !== type) return undefined;
    const follow = drag.follow[index];
    const gather = drag.gather[index];
    return type === "row"
        ? { transform: `translate3d(0, ${follow}px, 0)`, translate: `0 ${gather}px` }
        : { transform: `translate3d(${follow * drag.dir}px, 0, 0)` };
}

const liftFor = (drag, type, index) =>
    (drag?.type === type && drag.group.includes(index)) || undefined;

// Rows only react to presses on their empty space, never on their content
const isEmptySpace = (e) => ["TR", "TD"].includes(e.target.tagName);

// Columns use pointer events so they can have their own activation rule:
// a mouse press sorts on release, and only becomes a drag once it moves.
class ColumnMouseSensor extends PointerSensor {
    static activators = [
        {
            eventName: "onPointerDown",
            handler: ({ nativeEvent: e }) => e.pointerType === "mouse" && e.button === 0,
        },
    ];
}

function useReorder(type, key, enabled) {
    const { setNodeRef, listeners, attributes } = useDraggable({
        id: `${type}:${key}`,
        data: { type, key },
        disabled: !enabled,
    });

    if (!enabled) return { ref: setNodeRef };

    const handlers =
        type === "column"
            ? {
                onPointerDown: listeners.onPointerDown,
                onTouchStart: listeners.onTouchStart,
            }
            : {
                onMouseDown: (e) => {
                    if (!isEmptySpace(e)) return;
                    listeners.onMouseDown?.(e);
                    e.preventDefault(); // no text selection while holding
                },
                onTouchStart: (e) => {
                    if (isEmptySpace(e)) listeners.onTouchStart?.(e);
                },
            };

    return {
        ref: setNodeRef,
        tabIndex: 0,
        "aria-describedby": attributes["aria-describedby"],
        "data-draggable": true,
        ...handlers,
        onKeyDown: (e) => {
            if (e.target === e.currentTarget) listeners.onKeyDown?.(e);
        },
    };
}

function CopyButton({ column, row }) {
    const [copied, setCopied] = useState(false);
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);

    const copy = async (e) => {
        // Copies what the cell shows, unless the column supplies its own value
        const text = column.copyValue
            ? String(column.copyValue(row[column.key], row))
            : e.currentTarget.parentElement.querySelector(".table__content").textContent.trim();
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            return; // clipboard blocked: don't claim it was copied
        }
        setCopied(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), 1200);
    };

    return (
        <button
            type="button"
            className="table__copy"
            data-copied={copied || undefined}
            aria-label={copied ? "Copied" : "Copy cell"}
            onClick={copy}
        >
            {/* Both icons stay mounted so they can cross-fade */}
            <Copy className="table__copy-icon" size={13} aria-hidden="true" />
            <Check className="table__copy-done" size={13} aria-hidden="true" />
        </button>
    );
}

function HeadCell({ column, direction, onSort, reorderable, dragStyle, lifted }) {
    const dragProps = useReorder("column", column.key, reorderable);
    const sortable = column.sortable !== false;
    const Icon = direction === "asc" ? ArrowUp : direction === "desc" && ArrowDown;

    return (
        <th
            {...dragProps}
            scope="col"
            className={`table__head table--${column.align ?? "start"}${sortable ? " table__head--sortable" : ""}${column.copyable !== false ? " table__head--copyable" : ""}`}
            style={{ width: column.width, ...dragStyle }}
            aria-sort={direction ? `${direction}ending` : undefined}
            data-column-key={column.key}
            data-lifted={lifted}
            onClick={sortable ? () => onSort(column.key) : undefined}
        >
            <span className="table__content">
                {sortable ? (
                    // Click bubbles to the <th>; the button adds keyboard support.
                    <button type="button" className="table__sort">
                        {column.header}
                        {Icon && <Icon size={14} aria-hidden="true" />}
                    </button>
                ) : (
                    column.header
                )}
            </span>
        </th>
    );
}

function Row({ id, row, index, columns, selected, onSelect, reorderable, drag, enableSound }) {
    const dragProps = useReorder("row", id, reorderable);
    const rowStyle = styleFor(drag, "row", index);
    const rowLift = liftFor(drag, "row", index);
    // The checkbox change event doesn't report modifier keys, so note them on the way in
    const keysRef = useRef({});
    const modifiers = (e) => ({ shift: e.shiftKey, additive: e.ctrlKey || e.metaKey });
    const trackKeys = (e) => {
        keysRef.current = modifiers(e);
    };

    return (
        <tr
            {...dragProps}
            data-selected={selected || undefined}
            onMouseDownCapture={(e) => {
                if (e.shiftKey) e.preventDefault(); // Shift-click shouldn't highlight text
            }}
            onClick={(e) => {
                if (e.shiftKey && isEmptySpace(e)) onSelect(id, true, modifiers(e));
            }}
        >
            <td
                className="table__select"
                style={rowStyle}
                data-lifted={rowLift}
                onPointerDownCapture={trackKeys}
                onKeyDownCapture={trackKeys}
            >
                <span className="table__content">
                    <Checkbox
                        aria-label={`Select row ${id}`}
                        checked={selected}
                        onCheckedChange={(checked) => {
                            onSelect(id, checked, keysRef.current);
                            keysRef.current = {};
                        }}
                        enableSound={enableSound}
                    />
                </span>
            </td>
            {columns.map((column, columnIndex) => (
                <td
                    key={column.key}
                    className={`table--${column.align ?? "start"}`}
                    style={rowStyle ?? styleFor(drag, "column", columnIndex)}
                    data-lifted={rowLift ?? liftFor(drag, "column", columnIndex)}
                >
                    <span className="table__value">
                        <span className="table__content">
                            {column.render ? column.render(row[column.key], row) : row[column.key]}
                        </span>
                        {column.copyable !== false && <CopyButton column={column} row={row} />}
                    </span>
                </td>
            ))}
        </tr>
    );
}

/**
 * @param {object[]} columns  { key, header, sortable = true, align: "start" | "center" | "end",
 *                              width, render(value, row), sortValue(row),
 *                              copyable = true, copyValue(value, row) }
 * @param {object[]} data
 * @param {(row) => string|number} [getRowId]  Must be unique and stable.
 * @param {Array}    [selectedIds] / [defaultSelectedIds] / [onSelectionChange]
 * @param {{key: string, direction: "asc"|"desc"}|null} [sort] / [defaultSort] / [onSortChange]
 * @param {Array}    [rowOrder] / [defaultRowOrder] / [onRowOrderChange]        row ids
 * @param {string[]} [columnOrder] / [defaultColumnOrder] / [onColumnOrderChange]  column keys
 * @param {boolean}  [reorderableRows=true] / [reorderableColumns=true]
 * @param {boolean}  [stickyTitles=true]  Titles stay in view while their column scrolls sideways.
 * @param {boolean}  [stickyData=true]    Same for cell values.
 *
 * Shift-click selects a range. Dragging a selected row moves every selected row.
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
    stickyTitles = true,
    stickyData = true,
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
        const value = next && { ...next, ...shiftsFor(next) };
        dragRef.current = value;
        setDragState(value);
    };

    const [isHovered, setIsHovered] = useState(false);
    const anchorRef = useRef(null); // last row clicked, the start of a Shift range
    const rootRef = useRef(null);
    const dropTimer = useRef(null);
    useEffect(() => () => clearTimeout(dropTimer.current), []);

    // Sticky values stop just after the checkbox column, so publish its width to the CSS
    useEffect(() => {
        const root = rootRef.current;
        const cell = root.querySelector("thead .table__select");
        const update = () =>
            root.style.setProperty("--table-select-width", `${cell.getBoundingClientRect().width}px`);
        update();
        const observer = new ResizeObserver(update);
        observer.observe(cell);
        return () => observer.disconnect();
    }, []);

    // Arrow keys move one whole slot at a time
    const keyboardCoordinates = (event, { currentCoordinates }) => {
        const state = dragRef.current;
        if (!state) return undefined;

        const forward =
            state.type === "row" ? "ArrowDown" : state.dir === 1 ? "ArrowRight" : "ArrowLeft";
        const backward =
            state.type === "row" ? "ArrowUp" : state.dir === 1 ? "ArrowLeft" : "ArrowRight";
        if (event.code !== forward && event.code !== backward) return undefined;
        event.preventDefault();

        const next = state.slot + (event.code === forward ? 1 : -1);
        if (next < 0 || next > state.rest.length) return currentCoordinates;

        const delta = state.restStarts[next] - state.home - state.offset;
        return state.type === "row"
            ? { ...currentCoordinates, y: currentCoordinates.y + delta }
            : { ...currentCoordinates, x: currentCoordinates.x + delta * state.dir };
    };

    const sensors = useSensors(
        useSensor(MouseSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
        useSensor(ColumnMouseSensor, { activationConstraint: { distance: 6 } }),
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

    // Windows-style: Shift selects from the anchor to the clicked row and drops the rest.
    // The anchor stays put, so the range can grow or shrink. Ctrl/Cmd+Shift adds instead.
    const toggleRow = (id, checked, { shift, additive } = {}) => {
        let next = new Set(selected);

        if (shift) {
            const visible = sortedData.map(getRowId);
            const anchor = Math.max(0, visible.indexOf(anchorRef.current)); // none yet: first row
            const target = visible.indexOf(id);
            anchorRef.current = visible[anchor];
            if (!additive) next = new Set();
            visible
                .slice(Math.min(anchor, target), Math.max(anchor, target) + 1)
                .forEach((key) => next.add(key));
        } else {
            anchorRef.current = id;
            if (checked) next.add(id);
            else next.delete(id);
        }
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
        const keys = keysFor(type);
        const from = keys.indexOf(key);
        // Grabbing a selected row takes the whole selection with it
        const group =
            type === "row" && selected.has(key)
                ? keys.flatMap((k, i) => (selected.has(k) ? [i] : []))
                : [from];
        const sizes = [...nodes].map((node) => node.getBoundingClientRect()[side]);

        setDrag({
            ...measure(sizes, group, from),
            type,
            key,
            offset: 0,
            moved: false,
            dir: getComputedStyle(root).direction === "rtl" ? -1 : 1,
        });
    };

    const handleDragMove = ({ delta }) => {
        const state = dragRef.current;
        if (!state || state.dropping) return;

        const raw = state.type === "row" ? delta.y : delta.x * state.dir;
        // Keep the dragged block inside the table
        const offset = Math.min(state.max, Math.max(state.min, raw));
        const moved = state.moved || Math.abs(raw) > 2;

        setDrag({ ...state, offset, moved, slot: moved ? slotAt(state, offset) : state.slot });
    };

    // Glide into the final slot first, then commit the new order
    const settle = (cancelled) => {
        const state = dragRef.current;
        if (!state || state.dropping) return;

        const { type, rest, group } = state;
        const moved = state.moved && !cancelled;
        const keys = keysFor(type);
        setDrag({ ...state, moved, dropping: true });

        dropTimer.current = setTimeout(() => {
            dropTimer.current = null;
            setDrag(null);
            if (!moved) return;

            const next = [...rest.slice(0, state.slot), ...group, ...rest.slice(state.slot)].map(
                (i) => keys[i]
            );
            if (next.every((key, i) => key === keys[i])) return;

            if (type === "column") {
                setColumnOrder(next);
            } else {
                // Keep what is on screen: the manual order replaces any active sort.
                setRowOrder(next);
                if (sort) setSort(null);
            }
        }, DROP_MS);
    };

    const movingCount = drag?.type === "row" ? drag.group.length : 0;

    return (
        <DndContext
            sensors={sensors}
            // The header is sticky at the top, so column drags must not scroll vertically
            autoScroll={{ threshold: { x: 0.2, y: drag?.type === "column" ? 0 : 0.2 } }}
            onDragStart={handleDragStart}
            onDragMove={handleDragMove}
            onDragEnd={() => settle(false)}
            onDragCancel={() => settle(true)}
        >
            <div className={`table${className ? ` ${className}` : ""}`}
                ref={rootRef}
                data-reordering={drag?.type}
                data-sticky-titles={stickyTitles || undefined}
                data-sticky-data={stickyData || undefined}
                data-dropping={drag?.dropping || undefined}
            >
                <div
                    className={`table__scroll${isHovered ? " is-hovered" : ""}`}
                    role="region"
                    aria-label={ariaLabel}
                    tabIndex={0}
                    onMouseEnter={() => setIsHovered(true)}
                    onMouseLeave={() => setIsHovered(false)}
                >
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
                                        dragStyle={styleFor(drag, "column", index)}
                                        lifted={liftFor(drag, "column", index)}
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
                    {movingCount > 1
                        ? `Moving ${movingCount} rows`
                        : `${selectedCount} of ${data.length} row(s) selected`}
                </div>
            </div>
        </DndContext>
    );
}