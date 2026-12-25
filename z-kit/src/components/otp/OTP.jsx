import React, { useState, useRef, useCallback, useEffect } from 'react';
import './OTP.scss';

// Shake (0.8s) plus drop (0.4s), matching OTP.scss
const REJECT_MS = 1200;

// Guards against non-string props (e.g. an unresolved i18n object) ever
// being rendered as a React child or stuffed into a DOM attribute.
const safeText = (value, fallback = '') =>
    typeof value === 'string' ? value : fallback;

export const OTP = ({
    label = "label",
    disabled = false,
    slots = 6,
    onComplete, // Callback when a valid OTP is fully entered
    onError,    // Callback when there's a validation error
    onValueChange, // Callback for every value change
    validate,   // Custom validation: return true, or an error message
    autoFocus = true,
    placeholder = '',
    errorMessage = "Please fill in all OTP fields",
    allowAlphanumeric = false // When true, allows letters + digits
}) => {
    const safeErrorMessage = safeText(errorMessage, "Please fill in all OTP fields");
    const safeLabel = safeText(label);
    const safePlaceholder = safeText(placeholder);

    const [error, setError] = useState(false);
    const [errorText, setErrorText] = useState(safeErrorMessage);
    const [rejected, setRejected] = useState(false); // wrong code is shaking and dropping
    const [values, setValues] = useState(Array(slots).fill(''));
    const inputRefs = useRef([]);

    // Always-current mirror of `values`, updated synchronously
    const valuesRef = useRef(values);
    const updateValues = useCallback((newValues) => {
        valuesRef.current = newValues;
        setValues(newValues);
    }, []);

    const charPattern = allowAlphanumeric ? /^[a-zA-Z0-9]$/ : /^\d$/;
    const stripPattern = allowAlphanumeric ? /[^a-zA-Z0-9]/g : /\D/g;

    const setInputRef = (index) => (ref) => {
        if (ref) inputRefs.current[index] = ref;
    };

    // Put the caret after the digit (a selection would hide it)
    const caretToEnd = (index) => {
        requestAnimationFrame(() => {
            const input = inputRefs.current[index];
            if (!input || input !== document.activeElement) return;
            const end = input.value.length;
            input.setSelectionRange(end, end);
        });
    };

    const focusSlot = (index) => {
        inputRefs.current[index]?.focus();
        caretToEnd(index);
    };

    useEffect(() => {
        if (autoFocus) inputRefs.current[0]?.focus();
    }, [autoFocus]);

    useEffect(() => {
        onValueChange?.(values.join(''));
    }, [values, onValueChange]);

    // After a wrong code has shaken and dropped, reset inputs and clear the error
    useEffect(() => {
        if (!rejected) return;

        const timer = setTimeout(() => {
            updateValues(Array(slots).fill(''));
            setRejected(false);
            setError(false);
            inputRefs.current[0]?.focus();
        }, REJECT_MS);

        return () => clearTimeout(timer);
    }, [rejected, slots, updateValues]);

    // Runs once, when the last empty slot is filled
    const submit = (newValues) => {
        const code = newValues.join('');
        const result = validate ? validate(code) : true;

        inputRefs.current.forEach(input => input?.blur());

        if (result === true) {
            onComplete?.(code);
            return;
        }

        const message = safeText(result, safeErrorMessage);
        setError(true);
        setErrorText(message);
        setRejected(true);
        onError?.(message);
    };

    // Put a value in a slot, then either submit or move on
    const setSlot = (index, char) => {
        const newValues = [...valuesRef.current];
        newValues[index] = char;
        updateValues(newValues);
        setError(false);

        if (newValues.every(v => v !== '')) {
            submit(newValues);
        } else if (index < slots - 1) {
            focusSlot(index + 1);
        }
    };

    // Remove one character and shift the rest left
    const removeAt = (index) => {
        const newValues = [...valuesRef.current];
        newValues.splice(index, 1);
        newValues.push('');
        updateValues(newValues);
        setError(false);
    };

    const handleChange = (index, newValue) => {
        if (rejected || newValue.length > 2) return;

        if (newValue === '') {
            removeAt(index);
            return;
        }

        const current = valuesRef.current[index];
        if (newValue.length === 2 && !current) return;

        // With two characters, take the newly typed one
        const char = newValue.length === 2 ? newValue.replace(current, '') : newValue;
        if (charPattern.test(char)) setSlot(index, char);
    };

    const handleKeyDown = (e, index) => {
        if (rejected) {
            e.preventDefault();
            return;
        }

        if (e.key === 'Backspace') {
            e.preventDefault();
            if (e.ctrlKey || e.metaKey) {
                updateValues(Array(slots).fill(''));
                setError(false);
                focusSlot(0);
            } else if (values[index] !== '') {
                removeAt(index);
                if (index > 0) setTimeout(() => focusSlot(index - 1));
            } else if (index > 0) {
                removeAt(index - 1);
                focusSlot(index - 1);
            }
            return;
        }

        if (e.key === 'Delete') {
            e.preventDefault();
            if (values[index] !== '') removeAt(index);
            return;
        }

        if (e.key === 'Escape') {
            e.preventDefault();
            inputRefs.current[index]?.blur();
            return;
        }

        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            if (index > 0) focusSlot(index - 1);
            return;
        }

        if (e.key === 'ArrowRight') {
            e.preventDefault();
            // Never skip past the first empty slot
            if (index < slots - 1 && values[index] !== '') focusSlot(index + 1);
            return;
        }

        // Typing over a filled slot
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            if (!charPattern.test(e.key)) {
                e.preventDefault();
            } else if (values[index] !== '') {
                e.preventDefault();
                setSlot(index, e.key);
            }
        }
    };

    // Flag an incomplete code once focus leaves the whole component
    const handleBlur = () => {
        setTimeout(() => {
            if (inputRefs.current.includes(document.activeElement)) return;

            const current = valuesRef.current;
            if (current.some(v => v !== '') && current.some(v => v === '')) {
                setError(true);
                setErrorText(safeErrorMessage);
                onError?.("Incomplete OTP");
            }
        }, 100);
    };

    const handleFocus = (index) => {
        const current = valuesRef.current;
        const firstEmpty = current.indexOf('');

        if (current[index] === '' && firstEmpty !== -1 && index !== firstEmpty) {
            inputRefs.current[firstEmpty]?.focus();
            return;
        }

        if (!rejected) setError(false);
        caretToEnd(index);
    };

    const handlePaste = (e) => {
        e.preventDefault();
        if (disabled || rejected) return;

        const pasted = e.clipboardData.getData('text/plain')
            .replace(stripPattern, '')
            .slice(0, slots);
        if (!pasted) return;

        const newValues = [...valuesRef.current];
        [...pasted].forEach((char, i) => { newValues[i] = char; });
        updateValues(newValues);
        setError(false);

        const nextEmpty = newValues.indexOf('');
        if (nextEmpty === -1) {
            submit(newValues);
        } else {
            focusSlot(nextEmpty);
        }
    };

    return (
        <div className="otp" onPaste={handlePaste}>
            {safeLabel && (
                <label className='otp-label'>
                    <p>{safeLabel}</p>
                </label>
            )}
            <div className={`otp-wrapper ${rejected ? 'rejected' : ''}`}>
                {Array.from({ length: slots }, (_, index) => (
                    <input
                        key={index}
                        ref={setInputRef(index)}
                        type="text"
                        disabled={disabled}
                        readOnly={rejected}
                        className={`otp-input ${error ? 'error' : ''}`}
                        value={values[index] || ''}
                        onChange={(e) => handleChange(index, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(e, index)}
                        onBlur={handleBlur}
                        onFocus={() => handleFocus(index)}
                        onClick={() => handleFocus(index)}
                        maxLength={2}
                        autoComplete="one-time-code"
                        inputMode={allowAlphanumeric ? "text" : "numeric"}
                        pattern={allowAlphanumeric ? undefined : "[0-9]*"}
                        placeholder={safePlaceholder || undefined}
                        aria-label={`OTP digit ${index + 1}`}
                        aria-invalid={error}
                    />
                ))}
            </div>
            <div className={`otp-error ${error ? 'visible' : ''}`} aria-live="polite">
                <small>{errorText}</small>
            </div>
        </div>
    );
};