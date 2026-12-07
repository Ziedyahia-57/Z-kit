import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    Children,
    isValidElement,
} from 'react';
import './Marquee.scss';

const DEFAULT_SPEED = 40;
const TITLE_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'div', 'span']);

const isDev = typeof process !== 'undefined' && process.env && process.env.NODE_ENV !== 'production';
const warn = (message) => {
    if (isDev) console.warn(`[Marquee] ${message}`);
};

const cx = (...parts) => parts.filter(Boolean).join(' ');

/**
 * Returns a finite, positive speed (px/s). Anything else
 * (0, negatives, NaN, Infinity, "abc", null, objects) falls back to the default.
 */
export const normalizeSpeed = (value) => {
    if (typeof value !== 'number' && typeof value !== 'string') return DEFAULT_SPEED;
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : DEFAULT_SPEED;
};

const noop = () => {};

const MarqueeContext = createContext({
    speed: DEFAULT_SPEED,
    paused: false,
    setPaused: noop,
    togglePaused: noop,
});

/** Read speed / paused state and controls from inside a <Marquee>. */
export const useMarquee = () => useContext(MarqueeContext);

/**
 * Props:
 *  - speed: px per second. Invalid values fall back to 40.
 *  - paused: controlled paused state. Omit to let the marquee manage it.
 *  - defaultPaused: initial state when uncontrolled.
 *  - onPausedChange(next): called whenever a control (e.g. MarqueePauseButton) requests a change.
 */
export const Marquee = ({
    children,
    speed = DEFAULT_SPEED,
    paused,
    defaultPaused = false,
    onPausedChange,
    className,
    ...rest
}) => {
    const isControlled = paused !== undefined;
    const [internalPaused, setInternalPaused] = useState(Boolean(defaultPaused));
    const isPaused = isControlled ? Boolean(paused) : internalPaused;

    const setPaused = useCallback(
        (next) => {
            if (!isControlled) setInternalPaused(next);
            onPausedChange?.(next);
        },
        [isControlled, onPausedChange]
    );

    const togglePaused = useCallback(() => setPaused(!isPaused), [setPaused, isPaused]);

    const safeSpeed = normalizeSpeed(speed);

    const ctx = useMemo(
        () => ({ speed: safeSpeed, paused: isPaused, setPaused, togglePaused }),
        [safeSpeed, isPaused, setPaused, togglePaused]
    );

    return (
        <MarqueeContext.Provider value={ctx}>
            <div className={cx('marquee', className)} {...rest}>
                {children}
            </div>
        </MarqueeContext.Provider>
    );
};

/** `as` sets the heading level (h1–h6) or a non-heading tag (p, div, span). Defaults to h5. */
export const MarqueeTitle = ({ children, as = 'h5', className, ...rest }) => {
    const Tag = TITLE_TAGS.has(as) ? as : 'h5';

    return (
        <div className="marquee-title">
            <Tag className={cx('marquee-title__heading', className)} {...rest}>
                {children}
            </Tag>
        </div>
    );
};

/** Optional toggle so people can stop the motion (WCAG 2.2.2). Place it inside <Marquee>. */
export const MarqueePauseButton = ({
    pauseLabel = 'Pause scrolling',
    playLabel = 'Play scrolling',
    className,
    onClick,
    ...rest
}) => {
    const { paused, togglePaused } = useMarquee();

    return (
        <button
            type="button"
            {...rest}
            className={cx('marquee-toggle', className)}
            onClick={(event) => {
                onClick?.(event);
                if (!event.defaultPrevented) togglePaused();
            }}
        >
            {paused ? playLabel : pauseLabel}
        </button>
    );
};

// callback ref: keeps focusable content in the duplicate group out of the tab order and a11y tree
const makeInert = (node) => {
    if (node) node.inert = true;
};

export const MarqueeBrands = ({ children }) => {
    const { speed, paused } = useContext(MarqueeContext);

    // Only MarqueeBrand elements are accepted. Text, null, other components and fragments are skipped.
    // Children.toArray gives each element a stable key (its own key if provided, otherwise its position).
    const { items, invalidCount } = useMemo(() => {
        const all = Children.toArray(children);
        const valid = all.filter((child) => isValidElement(child) && child.type === MarqueeBrand);
        return { items: valid, invalidCount: all.length - valid.length };
    }, [children]);

    useEffect(() => {
        if (invalidCount > 0) {
            warn(`<MarqueeBrands> ignored ${invalidCount} child(ren) that are not <MarqueeBrand> elements.`);
        }
    }, [invalidCount]);

    const hasItems = items.length > 0;

    const containerRef = useRef(null);
    const singleSetRef = useRef(null);
    const [shouldAnimate, setShouldAnimate] = useState(false);
    const [singleWidth, setSingleWidth] = useState(0);

    useEffect(() => {
        const container = containerRef.current;
        const singleSet = singleSetRef.current;
        if (!container || !singleSet) return undefined;

        let frame = 0;

        const measure = () => {
            frame = 0;
            const containerWidth = container.clientWidth;
            const setWidth = Math.round(singleSet.offsetWidth);

            // bail out when nothing changed, so we don't re-render (and retime the animation) for no reason
            setSingleWidth((prev) => (prev === setWidth ? prev : setWidth));
            setShouldAnimate(setWidth > containerWidth);
        };

        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(measure);
        };

        measure();

        const resizeObserver = new ResizeObserver(schedule);
        resizeObserver.observe(container);
        resizeObserver.observe(singleSet);

        return () => {
            resizeObserver.disconnect();
            if (frame) cancelAnimationFrame(frame);
        };
    }, [hasItems]);

    const duration = singleWidth > 0 ? singleWidth / speed : 8;

    if (!hasItems) return null;

    return (
        <div
            className="marquee-brands"
            ref={containerRef}
            style={{ '--duration': `${duration}s` }}
            data-paused={paused ? 'true' : undefined}
        >
            <div className={`marquee-track ${shouldAnimate ? 'animate' : ''}`}>
                <div className="marquee-group" ref={singleSetRef}>
                    {items.map((child) => React.cloneElement(child, { key: `a-${child.key}` }))}
                </div>
                {shouldAnimate && (
                    <div className="marquee-group" aria-hidden="true" ref={makeInert}>
                        {items.map((child) =>
                            React.cloneElement(child, { key: `b-${child.key}`, ariaHidden: true })
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

/**
 * Props:
 *  - showName: when false the brand is icon-only and `label` becomes its accessible name.
 *  - label: accessible name for icon-only brands (required when showName is false).
 *  - className and any native div props are forwarded.
 *
 * Images are revealed with a blur-in once loaded (see `data-loaded` in the stylesheet).
 */
export const MarqueeBrand = ({ children, ariaHidden, showName = true, label, className, ...rest }) => {
    const ref = useRef(null);
    const iconOnly = !showName;

    useEffect(() => {
        const node = ref.current;
        if (!node) return undefined;

        const cleanups = [];

        node.querySelectorAll('img').forEach((img) => {
            // an img with no alt attribute would be announced by its file name
            if (!img.hasAttribute('alt')) img.setAttribute('alt', '');

            const reveal = () => img.setAttribute('data-loaded', 'true');

            if (img.complete) {
                reveal();
                return;
            }

            img.addEventListener('load', reveal, { once: true });
            img.addEventListener('error', reveal, { once: true });
            cleanups.push(() => {
                img.removeEventListener('load', reveal);
                img.removeEventListener('error', reveal);
            });
        });

        return () => cleanups.forEach((fn) => fn());
    }, [children]);

    useEffect(() => {
        if (iconOnly && !label && !ariaHidden) {
            warn('Icon-only <MarqueeBrand> needs a `label` so screen readers can name it.');
        }
    }, [iconOnly, label, ariaHidden]);

    const named = iconOnly && Boolean(label);

    return (
        <div
            {...rest}
            ref={ref}
            className={cx('marquee-brand', iconOnly && 'marquee-brand--icon-only', className)}
            aria-hidden={ariaHidden || undefined}
            // role="img" makes the inner svg/img presentational, so the label is the only thing announced
            role={named ? 'img' : rest.role}
            aria-label={named ? label : rest['aria-label']}
        >
            {children}
        </div>
    );
};