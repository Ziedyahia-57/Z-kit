import { useState, useRef, useCallback, useEffect, useId } from "react";
import { flushSync } from "react-dom";
import './Number.scss';
import { ScrollSegment } from '../common/ScrollSegment';

const ORIENTATIONS = ["horizontal", "vertical"];
const format = (v) => (v === null || v === undefined ? "0" : String(v));
const isDev = typeof process !== "undefined" && process.env?.NODE_ENV !== "production";

// This module exports a component named `Number`, which shadows the global `Number`.
// Always use this alias for parsing, otherwise `Number(x)` calls the component and recurses forever.
const NativeNumber = globalThis.Number;

/** Only real numbers and non-blank numeric strings count; true / null / "" / [] fall back. */
const toNumeric = (n) => {
    if (typeof n === "number") return n;
    if (typeof n === "string" && n.trim() !== "") return NativeNumber(n);
    return NaN;
};

const toFinite = (n, fallback) => {
    const v = toNumeric(n);
    return NativeNumber.isFinite(v) ? v : fallback;
};

/** Steps are rounded to the nearest whole number (minimum 1); non-numeric, zero or negative values fall back to the default. */
const toStep = (n, fallback) => {
    const v = toNumeric(n);
    return NativeNumber.isFinite(v) && v > 0 ? Math.max(1, Math.round(v)) : fallback;
};

/**
 * Turns any incoming value into something the component can safely render:
 * - null / undefined / "" / whitespace / NaN / non-numeric strings / other types -> null (empty)
 * - numeric strings ("42") are parsed, non-integers are rounded
 * - out-of-range numbers are clamped into [min, max]
 * Display-only: it never calls back into the parent.
 */
const normalizeValue = (raw, min, max) => {
    const n = toNumeric(raw);
    if (!NativeNumber.isFinite(n)) return null;
    return Math.min(Math.max(Math.round(n), min), max);
};

/**
 * Typing model. A draft is a digit string. A draft is "viable" if it, or some continuation of it
 * (more digits, up to digitCount), can land inside [min, max]. This is what lets "5" be accepted
 * while typing toward 55 even when min is 10, without ever snapping a typed digit to a bound.
 * With extendOnly, only continuations that add at least one digit are considered.
 */
const isViable = (min, max, digitCount, digits, extendOnly = false) => {
    const base = digits.length;
    if (base === 0) return false;
    for (let len = extendOnly ? base + 1 : base; len <= digitCount; len++) {
        const k = len - base;
        const lo = parseInt(digits, 10) * 10 ** k;
        const hi = lo + 10 ** k - 1;
        if (lo <= max && hi >= min) return true;
    }
    return false;
};

let warnedOnChange = false;

export const Number = ({
    // value API
    value: valueProp,            // controlled value (number | null)
    defaultValue = null,         // uncontrolled initial value
    onValueChange,               // fires on every change: (number | null) => void
    onChange,                    // DEPRECATED: blur-only, use onValueChange

    // range / stepping
    min: minProp = 0,
    max: maxProp = 99,
    step: stepProp = 1,
    shiftStep: shiftStepProp = 10,
    wrap = false,                 // when false, stepping stops at min / max instead of wrapping around

    // presentation / form
    label,                       // visible label. Required unless aria-label / aria-labelledby is given
    orientation = "horizontal",
    disabled = false,
    required = false,
    name,
    id: idProp,
    className = "",
    error: errorProp,            // externally controlled error (boolean)
    errorText = "invalid number",
    onPaste: onPasteProp,
    onInvalid: onInvalidProp,
    ...inputProps                // forwarded native attributes (aria-*, form, data-*, autoFocus, etc.)
}) => {
    // ---- sanitize props -------------------------------------------------
    // whole, non-negative numbers only
    let min = Math.max(0, Math.ceil(toFinite(minProp, 0)));
    let max = Math.max(0, Math.floor(toFinite(maxProp, 99)));
    if (min > max) [min, max] = [max, min];
    const step = toStep(stepProp, 1);
    const shiftStep = toStep(shiftStepProp, 10);
    const safeOrientation = ORIENTATIONS.includes(orientation) ? orientation : "horizontal";

    const digitCount = String(max).length;

    // ---- accessible name ------------------------------------------------
    // No fallback name is generated: a generic "number" tells a screen-reader user nothing
    // about what the field represents, so the consumer must supply a meaningful one.
    const hasName = label != null || !!inputProps["aria-label"] || !!inputProps["aria-labelledby"];
    useEffect(() => {
        if (!hasName && isDev) {
            console.error("[Number] An accessible name is required: pass `label`, `aria-label` or `aria-labelledby`.");
        }
    }, [hasName]);

    // ---- value state (controlled or uncontrolled) -----------------------
    // Callback contract:
    //  - `onValueChange(next)` is a *request*: it fires whenever user interaction produces a
    //    different value (typing, stepping, pasting, Home/End, clearing). `next` is always an
    //    in-range integer or null.
    //  - Controlled (`value` provided): the component never stores the value itself. If the
    //    parent ignores the request, display and aria stay on the prop value.
    //  - Uncontrolled: the component stores the value and also reports every change.
    //  - Invalid or out-of-range `value` / `defaultValue` is normalized for display only, with no
    //    callback fired.
    //  - `onChange` is deprecated (blur-only). Use `onValueChange`.
    const isControlled = valueProp !== undefined;
    const [internalValue, setInternalValue] = useState(() => normalizeValue(defaultValue, min, max));
    const value = normalizeValue(isControlled ? valueProp : internalValue, min, max);

    const valueRef = useRef(value);
    valueRef.current = value;

    useEffect(() => {
        if (onChange && !warnedOnChange && isDev) {
            warnedOnChange = true;
            console.warn("[Number] `onChange` is deprecated and only fires on blur. Use `onValueChange` instead.");
        }
    }, [onChange]);

    const onValueChangeRef = useRef(onValueChange);
    useEffect(() => { onValueChangeRef.current = onValueChange; }, [onValueChange]);

    const clamp = useCallback((v) => (v === null ? null : Math.min(Math.max(v, min), max)), [min, max]);

    // setValue normalizes its own input (rounds, clamps, maps invalid input to null), so no
    // caller can push an out-of-range or non-integer value through the callback.
    const setValue = useCallback((raw) => {
        const next = normalizeValue(raw, min, max);
        if (next === valueRef.current) return;
        if (!isControlled) {
            valueRef.current = next;
            setInternalValue(next);
        }
        onValueChangeRef.current?.(next);
    }, [isControlled, min, max]);

    // ---- ui state -------------------------------------------------------
    const [isFocused, setIsFocused] = useState(false);
    const [touched, setTouched] = useState(false);
    const [buttonPressed, setButtonPressed] = useState(false);
    const [spinDuration, setSpinDuration] = useState(150);
    const [spinDirection, setSpinDirection] = useState(null);

    // in-progress typing: a digit string, e.g. "12"
    const [pendingDigits, setPendingDigits] = useState("");
    const pendingDigitsRef = useRef("");
    const setPending = useCallback((v) => {
        pendingDigitsRef.current = v;
        setPendingDigits(v);
    }, []);

    const inputRef = useRef(null);
    const rootRef = useRef(null);
    const suppressSelect = useRef(false);
    const rafRef = useRef({ outer: null, inner: null });

    // hold lifecycle
    const holdTimerRef = useRef(null);
    const holdIntervalRef = useRef(null);
    const spinResetRef = useRef(null);
    const currentIntervalTimeRef = useRef(150);
    const activeKeyRef = useRef(null);
    const stepSizeRef = useRef(step);
    const lastArrowTimeRef = useRef(0);

    // ---- ids / a11y -----------------------------------------------------
    const autoId = useId();
    const id = idProp ?? `number-${autoId}`;
    const errorId = `${id}-error`;

    const hasError = errorProp !== undefined
        ? !!errorProp
        : touched && required && value === null;

    // keep the consumer's description and add the error text, rather than replacing it
    const describedBy = [inputProps["aria-describedby"], hasError ? errorId : null]
        .filter(Boolean)
        .join(" ") || undefined;

    // ---- derived --------------------------------------------------------
    const pendingHasDigits = pendingDigits !== "";
    const allEmpty = value === null && pendingDigits === "";
    const segmentValue = pendingHasDigits ? parseInt(pendingDigits, 10) : (value === null ? 0 : value);
    const isSegmentActive = isFocused || buttonPressed;

    // What the browser sees in the <input>. It is "" whenever there is no real number (even while
    // focused), so `required` validation and :placeholder-shown
    // can tell empty from zero. The visual "0" is drawn by the overlay, not by the input text.
    const domValue = pendingHasDigits ? pendingDigits : (value === null ? "" : format(value));

    const selectAll = useCallback(() => {
        suppressSelect.current = true;
        cancelAnimationFrame(rafRef.current.outer);
        cancelAnimationFrame(rafRef.current.inner);
        rafRef.current.outer = requestAnimationFrame(() => {
            if (inputRef.current) {
                inputRef.current.setSelectionRange(0, inputRef.current.value.length);
            }
            rafRef.current.inner = requestAnimationFrame(() => { suppressSelect.current = false; });
        });
    }, []);

    useEffect(() => () => {
        cancelAnimationFrame(rafRef.current.outer);
        cancelAnimationFrame(rafRef.current.inner);
    }, []);

    // ---- native form validation ----------------------------------------
    // The visible input carries `name`, `required` and `form`, so it takes part in native
    // validation and submission. An external `error` is mirrored into the validity state.
    useEffect(() => {
        inputRef.current?.setCustomValidity(errorProp ? errorText : "");
    }, [errorProp, errorText]);

    // uncontrolled fields go back to defaultValue on <form> reset
    useEffect(() => {
        const form = inputRef.current?.form;
        if (!form || isControlled) return;
        const onReset = () => {
            setInternalValue(normalizeValue(defaultValue, min, max));
            setPending("");
            setTouched(false);
        };
        form.addEventListener("reset", onReset);
        return () => form.removeEventListener("reset", onReset);
    }, [isControlled, defaultValue, min, max, setPending]);

    const handleInvalid = useCallback((e) => {
        setTouched(true); // show the error text when a form submit is blocked by this field
        onInvalidProp?.(e);
    }, [onInvalidProp]);

    // ---- stepping & hold ------------------------------------------------
    const performStep = useCallback((key) => {
        lastArrowTimeRef.current = Date.now();
        const current = valueRef.current;
        const size = stepSizeRef.current;
        let next;

        if (current === null) {
            next = min; // an empty field starts at min for either direction
        } else if (key === "ArrowUp") {
            next = current + size > max ? (wrap ? min : max) : current + size;
        } else {
            next = current - size < min ? (wrap ? max : min) : current - size;
        }

        setValue(clamp(next));
        setPending("");
        selectAll();
    }, [min, max, wrap, clamp, setValue, setPending, selectAll]);

    const runHoldInterval = useCallback(() => {
        if (!activeKeyRef.current) return;
        performStep(activeKeyRef.current);
        const nextInterval = Math.max(25, currentIntervalTimeRef.current * 0.85);
        currentIntervalTimeRef.current = nextInterval;
        setSpinDuration(nextInterval);
        holdIntervalRef.current = setTimeout(runHoldInterval, nextInterval);
    }, [performStep]);

    const clearTimers = useCallback(() => {
        clearTimeout(holdTimerRef.current);
        clearTimeout(holdIntervalRef.current);
        holdTimerRef.current = null;
        holdIntervalRef.current = null;
    }, []);

    const stopHolding = useCallback(() => {
        clearTimers();
        activeKeyRef.current = null;
        setSpinDuration(150);

        clearTimeout(spinResetRef.current);
        spinResetRef.current = setTimeout(() => {
            if (!activeKeyRef.current) setSpinDirection(null);
        }, 300);
    }, [clearTimers]);

    const beginHold = useCallback((key, shift = false) => {
        if (disabled || activeKeyRef.current === key) return;

        clearTimers();
        clearTimeout(spinResetRef.current);

        activeKeyRef.current = key;
        stepSizeRef.current = shift ? shiftStep : step;
        setSpinDirection(key === "ArrowUp" ? "up" : "down");
        setButtonPressed(true);

        performStep(key);

        currentIntervalTimeRef.current = 150;
        setSpinDuration(150);
        holdTimerRef.current = setTimeout(runHoldInterval, 350);
    }, [disabled, step, shiftStep, performStep, runHoldInterval, clearTimers]);

    useEffect(() => () => {
        clearTimeout(holdTimerRef.current);
        clearTimeout(holdIntervalRef.current);
        clearTimeout(spinResetRef.current);
    }, []);

    useEffect(() => {
        const onWindowBlur = () => stopHolding();
        window.addEventListener("blur", onWindowBlur);
        return () => window.removeEventListener("blur", onWindowBlur);
    }, [stopHolding]);

    useEffect(() => { if (disabled) stopHolding(); }, [disabled, stopHolding]);

    useEffect(() => {
        if (!buttonPressed) return;
        const onOutside = (e) => {
            if (rootRef.current && !rootRef.current.contains(e.target)) setButtonPressed(false);
        };
        document.addEventListener("pointerdown", onOutside);
        return () => document.removeEventListener("pointerdown", onOutside);
    }, [buttonPressed]);

    // ---- draft commit & form submission ----------------------------------
    // What the field's value will be once any unfinished draft is committed
    // (e.g. a draft "5" with min 10 commits as 10).
    const peekCommitted = useCallback(() => {
        const draft = pendingDigitsRef.current;
        return draft !== "" ? clamp(parseInt(draft, 10)) : valueRef.current;
    }, [clamp]);

    const commitDraft = useCallback(() => {
        const committed = peekCommitted();
        if (pendingDigitsRef.current !== "") {
            setValue(committed);
            setPending("");
        }
        return committed;
    }, [peekCommitted, setValue, setPending]);

    // The visible input is type="text", so the browser cannot enforce min / max itself and a
    // focused field may still hold a draft when its form is submitted (requestSubmit(), Enter in
    // another field, form.submit()). Commit the draft first so the submitted value is always final.
    const formLatest = useRef({});
    formLatest.current = { commitDraft, peekCommitted, name };
    useEffect(() => {
        const form = inputRef.current?.form;
        if (!form) return;

        // Capture phase: runs before the consumer's own submit handler. flushSync makes the
        // committed value (and any controlled parent state) current before that handler reads it.
        const onSubmit = () => {
            if (pendingDigitsRef.current === "") return;
            flushSync(() => { formLatest.current.commitDraft(); });
        };
        // Covers paths that skip the submit event (form.submit(), new FormData(form)).
        const onFormData = (e) => {
            const { name: fieldName, peekCommitted: peek } = formLatest.current;
            if (!fieldName || pendingDigitsRef.current === "") return;
            const committed = peek();
            if (committed !== null) e.formData.set(fieldName, String(committed));
        };

        form.addEventListener("submit", onSubmit, true);
        form.addEventListener("formdata", onFormData);
        return () => {
            form.removeEventListener("submit", onSubmit, true);
            form.removeEventListener("formdata", onFormData);
        };
    }, [inputProps.form]);

    // ---- input handlers -------------------------------------------------
    const handleFocus = useCallback(() => {
        setIsFocused(true);
        setPending("");
        selectAll();
    }, [selectAll, setPending]);

    const handleBlur = useCallback(() => {
        stopHolding();

        // commit an unfinished draft (e.g. "5" when min is 10 commits as 10)
        const committed = commitDraft();

        setIsFocused(false);
        setButtonPressed(false);
        setTouched(true);
        setPending("");
        suppressSelect.current = false;
        onChange?.(committed);
    }, [onChange, stopHolding, commitDraft, setPending]);

    const handleClick = useCallback(() => {
        if (!isFocused) return;
        setPending("");
        selectAll();
    }, [isFocused, selectAll, setPending]);

    const blurInput = useCallback(() => {
        suppressSelect.current = true;
        inputRef.current?.blur();
    }, []);

    const clearValue = useCallback(() => {
        setValue(null);
        setPending("");
        selectAll();
    }, [setValue, setPending, selectAll]);

    /**
     * Single entry point for typed digits, shared by hardware keys (keydown) and by
     * virtual keyboards (beforeinput / composition), which often report key "Unidentified".
     */
    const typeChar = useCallback((ch) => {
        if (!/^\d$/.test(ch)) return; // anything else is ignored

        let digits = pendingDigitsRef.current;
        if (digits === "0") digits = ""; // a leading zero is replaced, not extended

        let nextDigits = digits + ch;
        if (!isViable(min, max, digitCount, nextDigits)) {
            // the extended draft can never be valid: start over from this digit if that works,
            // otherwise ignore the keystroke so a typed digit is never turned into a bound
            if (isViable(min, max, digitCount, ch)) nextDigits = ch;
            else return;
        }

        const n = parseInt(nextDigits, 10);
        const canExtend = nextDigits !== "0" && isViable(min, max, digitCount, nextDigits, true);

        setPending(nextDigits);

        if (canExtend) {
            // more digits may follow: report the draft only if it is already a valid value
            if (n >= min && n <= max) setValue(n);
            selectAll();
        } else {
            // draft is final: blur commits it (clamped, for a too-short prefix) in a single
            // setValue call, so onValueChange fires once even in controlled mode
            blurInput();
        }
    }, [min, max, digitCount, setValue, setPending, selectAll, blurInput]);

    const handleKeyDown = useCallback((e) => {
        if (disabled) return;

        // let browser/OS shortcuts (copy, paste, select all...) and Tab through
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === "Tab") return;

        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            if (e.repeat) return;
            beginHold(e.key, e.shiftKey);
            return;
        }

        if (e.key === "Home" || e.key === "End") {
            e.preventDefault();
            setValue(e.key === "Home" ? min : max);
            setPending("");
            selectAll();
            return;
        }

        if (e.key === "Backspace" || e.key === "Delete") {
            e.preventDefault();
            clearValue();
            return;
        }

        if (e.key === "Enter" || e.key === "Escape") {
            e.preventDefault();
            blurInput(); // handleBlur commits any draft
            return;
        }

        // A handled keydown cancels the follow-up beforeinput, so a character is never processed twice.
        if (/^\d$/.test(e.key)) {
            e.preventDefault();
            typeChar(e.key);
            return;
        }

        if (e.key.length === 1) e.preventDefault();
    }, [disabled, beginHold, setValue, setPending, selectAll, clearValue, blurInput, typeChar, min, max]);

    const handleKeyUp = useCallback((e) => {
        if ((e.key === "ArrowUp" || e.key === "ArrowDown") && e.key === activeKeyRef.current) {
            stopHolding();
        }
    }, [stopHolding]);

    // Virtual keyboards (Android Gboard, iOS) often send keydown with key "Unidentified" / keyCode 229
    // and deliver the text only through `beforeinput`. We cancel it and run the same typing model.
    const handleBeforeInput = useCallback((e) => {
        if (disabled) return;
        const type = e.inputType;

        if (type === "insertText" || type === "insertReplacementText") {
            e.preventDefault();
            for (const ch of e.data ?? "") typeChar(ch);
            return;
        }

        if (type === "deleteContentBackward" || type === "deleteContentForward"
            || type === "deleteByCut" || type === "deleteContent") {
            e.preventDefault();
            clearValue();
        }
        // insertFromPaste is handled by onPaste; insertCompositionText cannot be cancelled and
        // is handled on compositionend below.
    }, [disabled, typeChar, clearValue]);

    // React's onBeforeInput is a synthetic approximation, so attach the native event.
    const beforeInputRef = useRef(handleBeforeInput);
    beforeInputRef.current = handleBeforeInput;
    useEffect(() => {
        const el = inputRef.current;
        if (!el) return;
        const listener = (e) => beforeInputRef.current(e);
        el.addEventListener("beforeinput", listener);
        return () => el.removeEventListener("beforeinput", listener);
    }, []);

    // Some keyboards wrap digits in an IME composition, which `beforeinput` cannot cancel.
    // Process the finished composition once, then let React restore the controlled DOM value.
    const handleCompositionEnd = useCallback((e) => {
        if (disabled) return;
        for (const ch of e.data ?? "") typeChar(ch);
    }, [disabled, typeChar]);

    /** Whole non-negative integers only; anything else (signs, decimals, text) is ignored. */
    const parsePasted = useCallback((raw) => {
        const text = raw.trim();
        return /^\d+$/.test(text) ? parseInt(text, 10) : null;
    }, []);

    const handlePaste = useCallback((e) => {
        onPasteProp?.(e);
        if (e.defaultPrevented) return;
        e.preventDefault(); // the text is never inserted raw; it is parsed and clamped instead
        if (disabled) return;

        const parsed = parsePasted(e.clipboardData?.getData("text") ?? "");
        if (parsed === null) return;

        setValue(clamp(parsed));
        setPending("");
        selectAll();
    }, [onPasteProp, disabled, parsePasted, clamp, setValue, setPending, selectAll]);

    // fallback for deletion paths that did not go through a cancellable beforeinput
    const handleInput = useCallback((e) => {
        const type = e.nativeEvent.inputType;
        if (type === "deleteContentBackward" || type === "deleteContentForward") {
            clearValue();
        }
    }, [clearValue]);

    const handleSelect = useCallback(() => {
        if (suppressSelect.current || !isFocused) return;
        if (activeKeyRef.current) return;
        if (Date.now() - lastArrowTimeRef.current < 150) return;
        selectAll();
    }, [isFocused, selectAll]);

    // ---- button pointer handlers (mouse, touch and pen via Pointer Events) ----
    const handlePointerDown = useCallback((direction, e) => {
        if (disabled) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        if (e.pointerType !== "touch") e.preventDefault();

        if (e.pointerType === "mouse" && inputRef.current && document.activeElement !== inputRef.current) {
            inputRef.current.focus();
        }
        beginHold(direction === "up" ? "ArrowUp" : "ArrowDown", e.shiftKey);
    }, [beginHold, disabled]);

    const handlePointerEnd = useCallback(() => stopHolding(), [stopHolding]);

    const buttonProps = (direction) => ({
        type: "button",
        disabled,
        tabIndex: -1,
        onPointerDown: (e) => handlePointerDown(direction, e),
        onPointerUp: handlePointerEnd,
        onPointerLeave: handlePointerEnd,
        onPointerCancel: handlePointerEnd,
        onContextMenu: (e) => e.preventDefault(),
        style: { touchAction: "none" },
    });

    const subject = typeof label === "string" ? ` ${label}` : "";

    const plusIcon = (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="M12 5v14" /></svg>
    );
    const minusIcon = (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /></svg>
    );

    const incrementBtn = (
        <button className="number-plus" aria-label={`increase${subject}`} {...buttonProps("up")}>{plusIcon}</button>
    );
    const decrementBtn = (
        <button className="number-minus" aria-label={`decrease${subject}`} {...buttonProps("down")}>{minusIcon}</button>
    );

    const buttons = safeOrientation === "horizontal"
        ? <>{decrementBtn}{incrementBtn}</>
        : <div className="button-group">{incrementBtn}{decrementBtn}</div>;

    return (
        <div
            ref={rootRef}
            className={`number has-btns has-btns-${safeOrientation}${className ? " " + className : ""}`}
            style={{ "--digit-count": digitCount }}
        >
            {label != null && (
                <label className="number-label" htmlFor={id}><span className="number-label-text">{label}</span></label>
            )}
            <div
                className="number-wrapper"
                onMouseDown={(e) => {
                    if (e.target !== inputRef.current) e.preventDefault();
                }}
            >
                <input
                    {...inputProps}
                    ref={inputRef}
                    id={id}
                    name={name}
                    required={required}
                    disabled={disabled}
                    type="text"
                    inputMode="numeric"
                    role="spinbutton"
                    aria-valuemin={min}
                    aria-valuemax={max}
                    aria-valuenow={value === null ? undefined : value}
                    aria-invalid={hasError || undefined}
                    aria-describedby={describedBy}
                    aria-label={label == null ? inputProps["aria-label"] : undefined}
                    autoComplete="off"
                    spellCheck={false}
                    className={`number-input${hasError ? " error" : ""}${!isFocused && allEmpty ? " placeholder" : ""} custom-render`}
                    value={domValue}
                    onChange={() => { /* editing is fully handled in keydown / beforeinput / paste / input */ }}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    onClick={handleClick}
                    onKeyDown={handleKeyDown}
                    onKeyUp={handleKeyUp}
                    onPaste={handlePaste}
                    onCompositionEnd={handleCompositionEnd}
                    onInvalid={handleInvalid}
                    onInput={handleInput}
                    onSelect={handleSelect}
                />

                <div className={`number-visual-overlay${!isFocused && allEmpty ? " is-placeholder" : ""}`} aria-hidden="true">
                    <ScrollSegment
                        placeholder="0"
                        padLength={0}
                        value={segmentValue}
                        min={min}
                        max={max}
                        isActive={isSegmentActive}
                        isFocused={isSegmentActive}
                        spinDuration={spinDuration}
                        spinDirection={spinDirection}
                    />
                </div>
                {buttons}
            </div>
            <span
                id={errorId}
                className={`number-error ${hasError ? "visible" : ""}`}
                role="alert"
                aria-hidden={!hasError}
            >
                {hasError ? errorText : ""}
            </span>
        </div>
    );
};