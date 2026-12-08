import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    Children,
    Fragment,
    isValidElement,
} from 'react';
import PropTypes from 'prop-types';
import './Marquee.scss';

const DEFAULT_SPEED = 40;

// Written as a direct `process.env.NODE_ENV` read so bundlers can replace it; the try/catch covers
// environments where `process` doesn't exist (dev-only checks are then simply off).
const isDev = (() => {
    try {
        return process.env.NODE_ENV !== 'production';
    } catch {
        return false;
    }
})();

const warn = (message) => {
    if (isDev) console.warn(`[Marquee] ${message}`);
};

// Invalid usage fails loudly in development and degrades quietly in production.
const fail = (message) => {
    if (isDev) throw new Error(`[Marquee] ${message}`);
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

const MarqueeContext = createContext({
    speed: DEFAULT_SPEED,
    paused: false,
    setPaused: () => {},
    togglePaused: () => {},
});

/**
 * Read speed / paused state and the pause controls.
 * Call it from a component rendered *inside* <Marquee> (for example your own play/pause control).
 * The state itself lives in the parent that renders <Marquee>.
 */
export const useMarquee = () => useContext(MarqueeContext);

/**
 * Props:
 *  - speed: px per second. Invalid values fall back to 40.
 *  - paused: controlled pause state (default false).
 *  - onPausedChange(nextPaused): called when something inside the marquee requests a change
 *    through setPaused / togglePaused. The marquee never changes `paused` by itself.
 *
 * The animation also pauses on hover and while keyboard focus is inside the marquee (see the stylesheet).
 */
export const Marquee = ({
    children,
    speed = DEFAULT_SPEED,
    paused = false,
    onPausedChange,
    className,
    ...rest
}) => {
    const safeSpeed = normalizeSpeed(speed);
    const isPaused = Boolean(paused);

    const setPaused = useCallback(
        (nextPaused) => {
            onPausedChange?.(Boolean(nextPaused));
        },
        [onPausedChange]
    );

    const togglePaused = useCallback(() => {
        onPausedChange?.(!isPaused);
    }, [onPausedChange, isPaused]);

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

// callback ref: keeps focusable content in the duplicate group out of the tab order and a11y tree
const makeInert = (node) => {
    if (node) node.inert = true;
};

const describeChild = (child) => {
    if (typeof child === 'string' || typeof child === 'number') return `text "${String(child).slice(0, 20)}"`;
    if (isValidElement(child)) {
        const { type } = child;
        if (type === Fragment) return '<Fragment>';
        if (typeof type === 'string') return `<${type}>`;
        return `<${type.displayName || type.name || 'Component'}>`;
    }
    return typeof child;
};

export const MarqueeBrands = ({ children }) => {
    const { speed, paused } = useContext(MarqueeContext);

    // Only direct MarqueeBrand elements are accepted; everything else is ignored.
    // Children.toArray gives each element a stable key (its own key if provided, otherwise its position).
    const { items, ignored } = useMemo(() => {
        const all = Children.toArray(children);
        const valid = [];
        const skipped = [];

        all.forEach((child) => {
            if (isValidElement(child) && child.type === MarqueeBrand) valid.push(child);
            else skipped.push(describeChild(child));
        });

        return { items: valid, ignored: skipped.join(', ') };
    }, [children]);

    useEffect(() => {
        if (ignored) {
            warn(
                `<MarqueeBrands> only accepts <MarqueeBrand> elements as direct children. Ignored: ${ignored}. ` +
                    'Fragments, strings and other components (including wrappers around <MarqueeBrand>) are not accepted.'
            );
        }
    }, [ignored]);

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

// Direct <img> children of a MarqueeBrand are rendered through this so React can track their load state.
// Styles target `data-state='loading'` (blurred, transparent); anything else is shown normally.
const BrandImage = ({ onLoad, onError, alt = '', ...props }) => {
    const source = props.src ?? props.srcSet ?? '';
    // the source that has finished loading (or failed); comparing against the current source
    // means a changed `src` blurs in again, and settling an already-settled image is a no-op
    const [settled, setSettled] = useState(null);

    // Covers images that finished before React attached its handlers (browser cache, hydration).
    // Reading `complete` is enough; broken images also report complete and are revealed.
    const attach = useCallback(
        (node) => {
            if (node && node.complete) setSettled(source);
        },
        [source]
    );

    return (
        <img
            {...props}
            // missing alt would make screen readers announce the file name; the brand name or label covers it
            alt={alt}
            ref={attach}
            data-state={settled === source ? 'ready' : 'loading'}
            onLoad={(event) => {
                setSettled(source);
                onLoad?.(event);
            }}
            onError={(event) => {
                setSettled(source);
                onError?.(event);
            }}
        />
    );
};

const hasText = (value) => typeof value === 'string' && value.trim() !== '';

// supplied (not undefined/null) but empty or whitespace-only
const isBlankName = (value) => value !== undefined && value !== null && !hasText(value);

/**
 * Props:
 *  - showName: when false the brand is icon-only and needs a `label` (its accessible name),
 *    unless `ariaHidden` is true. Missing labels throw in development.
 *  - label: accessible name for icon-only brands. A non-empty aria-label / aria-labelledby wins over it.
 *    An empty or whitespace-only aria-label / aria-labelledby on an exposed icon-only brand throws in development.
 *  - ariaHidden: hides the brand from assistive technology (used for the duplicated items).
 *  - className and any native div props are forwarded.
 *
 * Direct <img> children blur in once loaded.
 */
export const MarqueeBrand = ({ children, ariaHidden = false, showName = true, label, className, ...rest }) => {
    const iconOnly = !showName;
    const hasLabel = hasText(label);
    const hasExplicitName = hasText(rest['aria-label']) || hasText(rest['aria-labelledby']);
    const blankAriaLabel = isBlankName(rest['aria-label']);
    const blankAriaLabelledby = isBlankName(rest['aria-labelledby']);

    if (iconOnly && !ariaHidden) {
        // a blank aria-label / aria-labelledby would give the brand an empty accessible name
        if (blankAriaLabel) {
            fail('<MarqueeBrand showName={false}> received an empty or whitespace-only `aria-label`; use a non-empty value or remove it.');
        }
        if (blankAriaLabelledby) {
            fail('<MarqueeBrand showName={false}> received an empty or whitespace-only `aria-labelledby`; use the id(s) of the element that names it or remove it.');
        }
        if (!hasLabel && !hasExplicitName) {
            fail(
                '<MarqueeBrand showName={false}> needs a non-empty `label` so assistive technology can name it ' +
                    '(or set `ariaHidden` if the brand is purely decorative).'
            );
        }
    }

    const a11yProps = {};
    if (ariaHidden) {
        a11yProps['aria-hidden'] = true;
    } else if (iconOnly) {
        // role="img" makes the inner svg/img presentational, so only the name is announced
        a11yProps.role = rest.role ?? 'img';
        // outside development, a blank value is dropped instead of leaving an empty accessible name
        if (blankAriaLabelledby) a11yProps['aria-labelledby'] = undefined;
        if (hasLabel && !hasExplicitName) a11yProps['aria-label'] = label.trim();
        else if (blankAriaLabel) a11yProps['aria-label'] = undefined;
    }

    const content = Children.map(children, (child) =>
        isValidElement(child) && child.type === 'img' ? <BrandImage {...child.props} /> : child
    );

    return (
        <div
            {...rest}
            {...a11yProps}
            className={cx('marquee-brand', iconOnly && 'marquee-brand--icon-only', className)}
        >
            {content}
        </div>
    );
};

Marquee.propTypes = {
    // Number or numeric string > 0. Anything else is accepted but falls back to the default speed.
    speed: (props, propName, componentName) => {
        const value = props[propName];
        if (value === undefined) return null;
        const valid =
            (typeof value === 'number' || typeof value === 'string') &&
            Number.isFinite(Number(value)) &&
            Number(value) > 0;
        return valid
            ? null
            : new Error(
                  `Invalid prop \`${propName}\` supplied to \`${componentName}\`: expected a finite number greater than 0, ` +
                      `got ${String(value)}. Falling back to ${DEFAULT_SPEED}.`
              );
    },
    paused: PropTypes.bool,
    onPausedChange: PropTypes.func,
    children: PropTypes.node,
};

// Direct-child rule can't be expressed with PropTypes; MarqueeBrands checks it (and warns) at render time.
MarqueeBrands.propTypes = {
    children: PropTypes.node,
};

// The "label required unless ariaHidden" rule is enforced at render time (it throws in development).
MarqueeBrand.propTypes = {
    showName: PropTypes.bool,
    label: PropTypes.string,
    ariaHidden: PropTypes.bool,
    children: PropTypes.node,
};