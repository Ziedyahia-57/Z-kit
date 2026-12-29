import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import './Tooltip.scss';
import { Kbd, KbdGroup } from "../kbd/Kbd";

// A tiny pub/sub so that only one tooltip is ever open at a time across the app.
// When any tooltip opens, it broadcasts its id; every other mounted tooltip hears
// this and closes itself immediately.
const tooltipBus = new EventTarget();

const OPEN_DELAY = 300;  // debounce before showing on hover, avoids flicker on fast mouse travel
const CLOSE_DELAY = 100; // small grace period on mouse-leave (lets you move mouse into the tooltip itself, if hoverable)

// Closest the arrow's center may get to a corner: 8px box radius + half the rotated arrow's diagonal
const ARROW_INSET = 16;

const clampArrow = (value, size) => {
    const inset = Math.min(ARROW_INSET, size / 2); // very small tooltips just center it
    return Math.max(inset, Math.min(size - inset, value));
};

export const Tooltip = ({
    children,
    titleChildren,
    textChildren,
    title,
    text,
    shortcut = [],
    shortcutMethod = "separated",
    shortcutPosition = "title",
    direction = 'top',
    disabled = false,
    open,        // pass true/false to control it yourself (no hover, focus or click handling)
    anchorRef,   // controlled mode: the element to point at
    boundaryRef, // optional box (e.g. a chart) used to choose the side
}) => {
    const controlled = open !== undefined;
    const id = useId();
    const [isVisible, setIsVisible] = useState(false);
    const [computedDirection, setComputedDirection] = useState(direction);
    const [pos, setPos] = useState({ top: 0, left: 0 });
    const [glide, setGlide] = useState(false);
    const [, setTick] = useState(0);
    const wrapperRef = useRef(null);
    const tooltipRef = useRef(null);
    const openTimer = useRef(null);
    const closeTimer = useRef(null);
    const isVisibleRef = useRef(false); // mirrors state for use inside stable listeners

    useEffect(() => { isVisibleRef.current = isVisible; }, [isVisible]);

    const clearTimers = () => {
        if (openTimer.current) clearTimeout(openTimer.current);
        if (closeTimer.current) clearTimeout(closeTimer.current);
        openTimer.current = null;
        closeTimer.current = null;
    };

    const openNow = useCallback(() => {
        if (disabled) return;
        clearTimers();
        tooltipBus.dispatchEvent(new CustomEvent('tooltip:open', { detail: { id } }));
        setIsVisible(true);
    }, [disabled, id]);

    const openDelayed = useCallback(() => {
        if (disabled) return;
        clearTimers();
        openTimer.current = setTimeout(openNow, OPEN_DELAY);
    }, [disabled, openNow]);

    const close = useCallback((immediate = false) => {
        clearTimers();
        if (immediate) {
            setIsVisible(false);
        } else {
            closeTimer.current = setTimeout(() => setIsVisible(false), CLOSE_DELAY);
        }
    }, []);

    // Global listeners: escape key, clicks outside, scroll, resize, window blur,
    // and "another tooltip just opened" — all of these should dismiss this tooltip.
    // controlled: follow the anchor when the page scrolls or resizes
    useEffect(() => {
        if (!controlled || !open) return undefined;
        const update = () => setTick((t) => t + 1);
        window.addEventListener('scroll', update, true);
        window.addEventListener('resize', update);
        return () => {
            window.removeEventListener('scroll', update, true);
            window.removeEventListener('resize', update);
        };
    }, [controlled, open]);

    // animate movement only after it has appeared, so it never slides in from an old spot
    useEffect(() => {
        if (!controlled || !open) {
            setGlide(false);
            return undefined;
        }
        const frame = requestAnimationFrame(() => setGlide(true));
        return () => cancelAnimationFrame(frame);
    }, [controlled, open]);

    useEffect(() => {
        if (controlled) return undefined;
        const onOtherTooltipOpen = (e) => {
            if (e.detail.id !== id) close(true);
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && isVisibleRef.current) close(true);
        };
        const onScrollOrResize = () => {
            if (isVisibleRef.current) close(true);
        };
        // Any click closes it, wherever it lands. This also cancels a pending open.
        const onAnyClick = () => close(true);
        const onWindowBlur = () => {
            if (isVisibleRef.current) close(true);
        };

        tooltipBus.addEventListener('tooltip:open', onOtherTooltipOpen);
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('scroll', onScrollOrResize, true); // capture so any scrollable ancestor counts
        window.addEventListener('resize', onScrollOrResize);
        document.addEventListener('mousedown', onAnyClick, true);
        document.addEventListener('click', onAnyClick, true); // also covers Enter/Space on buttons
        document.addEventListener('touchstart', onAnyClick, true);
        window.addEventListener('blur', onWindowBlur);

        return () => {
            tooltipBus.removeEventListener('tooltip:open', onOtherTooltipOpen);
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('scroll', onScrollOrResize, true);
            window.removeEventListener('resize', onScrollOrResize);
            document.removeEventListener('mousedown', onAnyClick, true);
            document.removeEventListener('click', onAnyClick, true);
            document.removeEventListener('touchstart', onAnyClick, true);
            window.removeEventListener('blur', onWindowBlur);
        };
    }, [id, close, controlled]);

    // Make sure timers don't fire after unmount
    useEffect(() => () => clearTimers(), []);

    // Helper function to render shortcut
    const renderShortcut = () => {
        if (!shortcut || shortcut.length === 0) return null;

        if (shortcutMethod === "grouped") {
            return <Kbd mode="icon">{shortcut.join(" + ")}</Kbd>;
        }

        if (shortcutMethod === "separated") {
            return (
                <KbdGroup>
                    {shortcut.map((key, index) => (
                        <Kbd key={index} mode="icon">{key}</Kbd>
                    ))}
                </KbdGroup>
            );
        }

        if (shortcutMethod === "linked") {
            return (
                <KbdGroup>
                    {shortcut.map((key, index) => (
                        <React.Fragment key={index}>
                            {index > 0 && <p>+</p>}
                            <Kbd mode="icon">{key}</Kbd>
                        </React.Fragment>
                    ))}
                </KbdGroup>
            );
        }

        return null;
    };

    const handleMouseMove = useCallback((e) => {
        const tooltip = tooltipRef.current;
        if (!tooltip || !isVisible) return;

        const tooltipRect = tooltip.getBoundingClientRect();
        const vertical = computedDirection === 'top' || computedDirection === 'bottom';
        const arrow = vertical
            ? clampArrow(e.clientX - tooltipRect.left, tooltipRect.width)
            : clampArrow(e.clientY - tooltipRect.top, tooltipRect.height);

        tooltip.style.setProperty('--arrow-pos', `${arrow}px`);
    }, [isVisible, computedDirection]);

    // Position the fixed tooltip against the trigger's viewport rectangle
    useLayoutEffect(() => {
        if (!controlled && !isVisible) return;
        const trigger = (controlled ? anchorRef?.current : wrapperRef.current)?.getBoundingClientRect();
        const el = tooltipRef.current;
        if (!trigger || !el) return;

        // the portal sits in <body>, so copy the trigger's text direction
        el.dir = getComputedStyle(controlled ? anchorRef.current : wrapperRef.current).direction;

        const gap = 10;
        const margin = 8;
        const w = el.offsetWidth; // offset* ignores the animation transform
        const h = el.offsetHeight;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const clamp = (v, min, max) => Math.max(min, Math.min(v, max));

        // Flip to the opposite side if there's no room in the requested direction
        let dir = direction;
        const bounds = boundaryRef?.current?.getBoundingClientRect();
        if (bounds) {
            // above the point if it fits inside the box, otherwise toward the box's middle
            const x = trigger.left + trigger.width / 2;
            const fitsAbove = trigger.top - h - gap >= bounds.top && x - w / 2 >= bounds.left && x + w / 2 <= bounds.right;
            dir = fitsAbove ? 'top' : x < bounds.left + bounds.width / 2 ? 'right' : 'left';
        }
        if (dir === 'top' && trigger.top - h - gap < margin) dir = 'bottom';
        else if (dir === 'bottom' && trigger.bottom + h + gap > vh - margin) dir = 'top';
        else if (dir === 'left' && trigger.left - w - gap < margin) dir = 'right';
        else if (dir === 'right' && trigger.right + w + gap > vw - margin) dir = 'left';

        const vertical = dir === 'top' || dir === 'bottom';
        const centerX = trigger.left + trigger.width / 2;
        const centerY = trigger.top + trigger.height / 2;

        let top;
        let left;
        if (vertical) {
            top = dir === 'top' ? trigger.top - h - gap : trigger.bottom + gap;
            left = clamp(centerX - w / 2, margin, vw - w - margin);
        } else {
            left = dir === 'left' ? trigger.left - w - gap : trigger.right + gap;
            top = clamp(centerY - h / 2, margin, vh - h - margin);
        }

        // Point the arrow at the trigger, even when the box was pushed inward
        const arrow = vertical ? centerX - left : centerY - top;
        el.style.setProperty('--arrow-pos', `${clampArrow(arrow, vertical ? w : h)}px`);

        setComputedDirection(dir);
        setPos((prev) => (prev.top === top && prev.left === left ? prev : { top, left }));
    }); // every render, so it keeps up with a moving anchor

    const tooltip = (
        <div
            ref={tooltipRef}
            className={`tooltip-wrapper ${computedDirection} ${(controlled ? open : isVisible) ? 'visible' : ''} ${controlled ? 'follow' : ''} ${glide ? 'glide' : ''}`}
            style={pos}
            role="tooltip"
        >
            <div className={`tooltip-header ${titleChildren || (shortcut && shortcut.length > 0) ? 'inline' : ''}`}>
                <span className="tooltip-title"><p>{title}</p></span>
                {shortcutPosition === "title" && renderShortcut()}
                {titleChildren}
            </div>

            {text &&
                <div className={`tooltip-content ${textChildren || (shortcut && shortcut.length > 0) ? 'inline' : ''}`}>
                    <span className="tooltip-text"><p>{text}</p></span>
                    {shortcutPosition === "content" && renderShortcut()}
                    {textChildren}
                </div>
            }
        </div>
    );

    if (controlled) {
        return typeof document !== 'undefined' ? createPortal(tooltip, document.body) : null;
    }

    return (
        <div
            className="tooltip"
            ref={wrapperRef}
            onMouseEnter={openDelayed}
            onMouseLeave={() => close(false)}
            onMouseMove={handleMouseMove}
            // keyboard focus only, so the focus caused by a click doesn't reopen it
            onFocus={(e) => e.target.matches(':focus-visible') && openNow()}
            onBlur={() => close(false)}
        >
            {children}
            {typeof document !== 'undefined' && createPortal(tooltip, document.body)}
        </div>
    );
};