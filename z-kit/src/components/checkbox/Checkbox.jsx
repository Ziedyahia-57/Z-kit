import React, {
    forwardRef,
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
} from "react";
import "./Checkbox.scss";
import { soundManager } from "../../utils/soundUtils";
import clickSoundFile from "../../assets/sounds/click.mp3";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const CHECK_PATH =
    "M3.998,12.291C3.998,12.291,9.363,17.498,9.363,17.498C9.363,17.498,20.002,6.502,20.002,6.502";

// useLayoutEffect warns during SSR; fall back to useEffect there.
const useIsoLayoutEffect =
    typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Load the sound once, on the client, instead of as an import side effect.
let soundLoaded = false;
function ensureSoundLoaded() {
    if (soundLoaded) return;
    soundLoaded = true;
    try {
        soundManager.loadSound("click", clickSoundFile, 1);
    } catch (err) {
        soundLoaded = false; // audio is non-critical, retry on next mount
    }
}

function prefersReducedMotion() {
    return (
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Checkbox conventions:
 *  - controlled:   `checked` + `onCheckedChange`
 *  - uncontrolled: `defaultChecked`
 *  - native form support via `name`, `value`, `required`, `id`, etc.
 *
 * Indeterminate: derive `indeterminate` (and `checked`) from your children's
 * state. Clicking an indeterminate box calls `onCheckedChange(false)` (uncheck
 * all); clicking an unchecked box calls `onCheckedChange(true)` (check all).
 *
 * @param {object}   props
 * @param {boolean}  [props.checked]
 * @param {boolean}  [props.defaultChecked=false]
 * @param {(checked: boolean) => void} [props.onCheckedChange]
 * @param {boolean}  [props.indeterminate=false]
 * @param {boolean}  [props.disabled=false]
 * @param {React.ReactNode} [props.label]
 * @param {React.ReactNode} [props.details]
 * @param {boolean}  [props.enableSound=true]
 * @param {boolean}  [props.stopPropagation=true] Stop clicks bubbling to parent click handlers.
 * @param {number}   [props.speed=3.75] Check-draw animation speed.
 * @param {string}   [props.className]
 * @param {string}   [props.id]
 * @param {string}   [props["aria-label"]] Accessible name when no `label` is given.
 */
export const Checkbox = forwardRef(function Checkbox(
    {
        label,
        details,
        checked: checkedProp,
        defaultChecked = false,
        onCheckedChange,
        disabled = false,
        indeterminate = false,
        enableSound = true,
        stopPropagation = true,
        speed = 3.75,
        className = "",
        id: idProp,
        "aria-label": ariaLabel,
        ...inputProps // name, value, required, data-*, etc.
    },
    ref
) {
    const autoId = useId();
    const id = idProp ?? `checkbox-${autoId}`;
    const labelId = `${id}-label`;
    const detailsId = `${id}-details`;

    // Controlled / uncontrolled state
    const isControlled = checkedProp !== undefined;
    const [internalChecked, setInternalChecked] = useState(defaultChecked);
    const checked = isControlled ? checkedProp : internalChecked;

    const state = indeterminate ? "indeterminate" : checked ? "checked" : "unchecked";

    const inputRef = useRef(null);
    const pathRef = useRef(null);
    const prevStateRef = useRef(state);

    const setRefs = useCallback(
        (node) => {
            inputRef.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
        },
        [ref]
    );

    useEffect(() => {
        ensureSoundLoaded();
    }, []);

    // `indeterminate` is a DOM property, not an attribute. Re-apply every render
    // because the browser clears it when the user clicks.
    useEffect(() => {
        if (inputRef.current) inputRef.current.indeterminate = indeterminate;
    });

    // Check mark draw-on, whenever the box *becomes* checked (from unchecked or
    // from indeterminate), including changes driven by a parent. Not run on
    // mount, so pre-checked boxes render statically. The icon cross-fades
    // between states in CSS (see Checkbox.scss).
    useIsoLayoutEffect(() => {
        const prev = prevStateRef.current;
        prevStateRef.current = state;

        if (state !== "checked" || prev === "checked") return undefined;
        if (prefersReducedMotion()) return undefined;

        const path = pathRef.current;
        if (!path || typeof path.animate !== "function") return undefined;

        const frame = { strokeDasharray: "1 2" };
        const animation = path.animate(
            [
                { ...frame, strokeDashoffset: 1 },
                { ...frame, strokeDashoffset: 0 },
            ],
            {
                delay: (0.167 / speed) * 1000,
                duration: (0.7 / speed) * 1000,
                easing: "linear",
                fill: "both",
            }
        );
        animation.onfinish = () => animation.cancel(); // fall back to the plain static path
        return () => animation.cancel();
    }, [state, speed]);

    const handleChange = (e) => {
        if (disabled) return;

        // Indeterminate means "some children selected": clicking it clears the
        // selection. The parent derives `checked`/`indeterminate` from its
        // children, so the box never decides its own state here.
        const next = indeterminate ? false : e.target.checked;

        if (!isControlled) setInternalChecked(next);

        if (enableSound) {
            try {
                soundManager.play("click", 1);
            } catch (err) {
                /* audio is non-critical (autoplay policy, missing file, etc.) */
            }
        }

        onCheckedChange?.(next);
    };

    return (
        <div
            className={`checkbox${disabled ? " disabled" : ""}${className ? ` ${className}` : ""}`}
            data-state={state}
            data-disabled={disabled ? "" : undefined}
        >
            {/*
              The wrapper is a real <label>, so clicks and keyboard (Space) are
              handled natively by the <input>. stopPropagation keeps parent
              row/card click handlers from firing.
            */}
            <label
                className={`checkbox-wrapper${indeterminate ? " indeterminate" : ""}`}
                htmlFor={id}
                onClick={stopPropagation ? (e) => e.stopPropagation() : undefined}
            >
                <input
                    {...inputProps}
                    ref={setRefs}
                    id={id}
                    className="checkbox-button"
                    type="checkbox"
                    checked={checked}
                    onChange={handleChange}
                    disabled={disabled}
                    aria-label={label ? undefined : ariaLabel}
                    aria-labelledby={label ? labelId : undefined}
                    aria-describedby={details ? detailsId : undefined}
                />
                {/* Both icons are always mounted so CSS can transition between them. */}
                <span className="checkbox-indicator" aria-hidden="true">
                    <svg
                        className="checkbox-icon checkbox-icon-indeterminate"
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        focusable="false"
                    >
                        <path d="M5 12h14" />
                    </svg>
                    <svg
                        className="checkbox-icon checkbox-icon-check"
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        focusable="false"
                    >
                        <path
                            ref={pathRef}
                            d={CHECK_PATH}
                            pathLength="1"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </span>
                {label && (
                    <span id={labelId} className="checkbox-label">
                        {label}
                    </span>
                )}
                {details && (
                    <span id={detailsId} className="checkbox-details">
                        {details}
                    </span>
                )}
            </label>
        </div>
    );
});

Checkbox.displayName = "Checkbox";