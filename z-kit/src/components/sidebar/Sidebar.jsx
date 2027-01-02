import {
    Children,
    createContext,
    isValidElement,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import { ChevronDown, Menu, Search as SearchGlyph } from 'lucide-react';

import { Search } from '../search/Search';
import { Separator } from '../separator/Separator';
import { Tooltip } from '../tooltip/Tooltip';
import './Sidebar.scss';

/* -------------------------------------------------------------------------- */
/*  Icons                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Every built-in icon is chosen here. To swap libraries, change the import above
 * and these three values. Size and stroke live in Sidebar.scss.
 */
const ICONS = {
    chevron: <ChevronDown />, // should point down
    menu: <Menu />,
    search: <SearchGlyph />,
};

/* -------------------------------------------------------------------------- */
/*  Contexts                                                                  */
/* -------------------------------------------------------------------------- */

const SidebarContext = createContext(null);
/** `expanded` is the *visual* state (true while open, or while hover-expanded). */
const ExpandedContext = createContext({ expanded: true });
const DepthContext = createContext(0);
/** Normalised search query ('' when not searching). */
const SearchContext = createContext('');
/** true for items living under a submenu whose own label matched the query */
const MatchedContext = createContext(false);
/** Folder chevron, set once on <Sidebar chevronIcon={…}>. */
const ChevronContext = createContext(ICONS.chevron);
/** `tooltips` from <Sidebar>, and the physical side tooltips open on. */
const TooltipContext = createContext({ tooltips: undefined, direction: 'right' });

const cx = (...c) => c.filter(Boolean).join(' ');

/* -------------------------------------------------------------------------- */
/*  Search helpers                                                            */
/* -------------------------------------------------------------------------- */

const norm = (s) =>
    String(s)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase()
        .trim();

const labelMatches = (label, q) => typeof label === 'string' && norm(label).includes(q);

const subtreeMatches = (children, q) =>
    Children.toArray(children).some(
        (c) =>
            isValidElement(c) &&
            (labelMatches(c.props.label, q) || subtreeMatches(c.props.children, q))
    );

/**
 * Access the sidebar from any component under <SidebarProvider>,
 * e.g. a navbar button living in a completely different part of the tree.
 *
 *   const { openSidebar, partiallyCloseSidebar, closeSidebar, toggleSidebar } = useSidebar();
 */
export function useSidebar() {
    const ctx = useContext(SidebarContext);
    if (!ctx) {
        throw new Error('useSidebar must be used inside <SidebarProvider>.');
    }
    return ctx;
}

/* -------------------------------------------------------------------------- */
/*  Provider                                                                  */
/* -------------------------------------------------------------------------- */

function useIsMobile(breakpoint, force) {
    const query = `(max-width: ${breakpoint - 1}px)`;
    const [matches, setMatches] = useState(() =>
        typeof window !== 'undefined' && window.matchMedia
            ? window.matchMedia(query).matches
            : false
    );

    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return undefined;
        const mq = window.matchMedia(query);
        const onChange = () => setMatches(mq.matches);
        onChange();
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, [query]);

    if (force === 'mobile') return true;
    if (force === 'desktop') return false;
    return matches;
}

/**
 * Holds the sidebar state: 'open' | 'partial' | 'closed'.
 *
 * Props
 *  - defaultState     initial state (uncontrolled). Defaults to 'open' on desktop, 'partial' on mobile.
 *  - state            controlled state (use with onStateChange)
 *  - onStateChange    (state) => void
 *  - mobileBreakpoint px width under which the sidebar floats over the page instead of pushing it
 *  - forceMode        'mobile' | 'desktop' to override the media query (handy for tests/stories)
 */
export function SidebarProvider({
    children,
    defaultState,
    state: controlledState,
    onStateChange,
    mobileBreakpoint = 768,
    forceMode,
}) {
    const isMobile = useIsMobile(mobileBreakpoint, forceMode);
    const [internal, setInternal] = useState(
        () => defaultState ?? (isMobile ? 'partial' : 'open')
    );
    const state = controlledState ?? internal;

    const stateRef = useRef(state);
    stateRef.current = state;

    const setState = useCallback(
        (next) => {
            if (controlledState === undefined) setInternal(next);
            onStateChange?.(next);
        },
        [controlledState, onStateChange]
    );

    const openSidebar = useCallback(() => setState('open'), [setState]);
    const partiallyCloseSidebar = useCallback(() => setState('partial'), [setState]);
    const closeSidebar = useCallback(() => setState('closed'), [setState]);
    const toggleSidebar = useCallback(
        () => setState(stateRef.current === 'open' ? 'partial' : 'open'),
        [setState]
    );

    const value = useMemo(
        () => ({
            state,
            isOpen: state === 'open',
            isPartial: state === 'partial',
            isClosed: state === 'closed',
            isMobile,
            setSidebarState: setState,
            openSidebar,
            partiallyCloseSidebar,
            closeSidebar,
            toggleSidebar,
        }),
        [state, isMobile, setState, openSidebar, partiallyCloseSidebar, closeSidebar, toggleSidebar]
    );

    return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
}

/* -------------------------------------------------------------------------- */
/*  Trigger – drop it anywhere under the provider                             */
/* -------------------------------------------------------------------------- */

/**
 * <SidebarTrigger action="toggle" | "open" | "partial" | "close" />
 * Renders a button by default; pass `as` to render something else.
 * Pass any icon as children to replace the default.
 */
export function SidebarTrigger({
    action = 'toggle',
    as: Comp = 'button',
    children,
    className,
    onClick,
    ...rest
}) {
    const sb = useSidebar();
    const run = {
        toggle: sb.toggleSidebar,
        open: sb.openSidebar,
        partial: sb.partiallyCloseSidebar,
        close: sb.closeSidebar,
    }[action];

    return (
        <Comp
            type={Comp === 'button' ? 'button' : undefined}
            className={cx('sb__trigger', className)}
            {...rest}
            onClick={(e) => {
                onClick?.(e);
                if (!e.defaultPrevented) run();
            }}
        >
            {children ?? ICONS.menu}
        </Comp>
    );
}

/* -------------------------------------------------------------------------- */
/*  Menu primitives                                                           */
/* -------------------------------------------------------------------------- */

/** Wrapper for the groups: <SidebarMenu><SidebarGroup>…</SidebarGroup></SidebarMenu> */
export function SidebarMenu({ children, className, 'aria-label': ariaLabel = 'Main' }) {
    return (
        <nav className={cx('sb__menu', className)} aria-label={ariaLabel}>
            {children}
        </nav>
    );
}

/**
 * A group of items.
 *  - with `title`: separator while collapsed, title text while expanded
 *  - without `title`: always a separator (hidden if it is the very first group)
 */
export function SidebarGroup({ title, children, className }) {
    return (
        <div
            className={cx('sb__group', !title && 'sb__group--bare', className)}
            role="group"
            aria-label={typeof title === 'string' ? title : undefined}
        >
            <div className={cx('sb__head', title && 'sb__head--titled')}>
                {title && <small className="sb__title">{title}</small>}
                <div className="sb__sep" aria-hidden="true">
                    <Separator orientation="horizontal" />
                </div>
            </div>
            <ul className="sb__list">{children}</ul>
        </div>
    );
}

/**
 * A menu item. Give it children (more <SidebarItem>s) to make a submenu / folder.
 *
 * Props: icon, label, href, active, badge, disabled, onClick, defaultOpen,
 *        as (e.g. a router <Link>),
 *        openIcon (shown instead of `icon` while the submenu is open, with a cross-fade;
 *                  e.g. icon={<Folder />} openIcon={<FolderOpen />}),
 *        color (any CSS color or var(--token); tints the icon, works at any depth)
 */
export function SidebarItem({
    icon,
    label,
    href,
    active = false,
    tooltip,
    badge,
    disabled = false,
    onClick,
    defaultOpen = false,
    as,
    openIcon,
    color,
    style,
    children,
    className,
    ...rest
}) {
    const { expanded } = useContext(ExpandedContext);
    const depth = useContext(DepthContext);
    const chevronIcon = useContext(ChevronContext);
    const { tooltips, direction: tooltipDirection } = useContext(TooltipContext);
    const sb = useSidebar();
    const hasSub = Children.count(children) > 0;
    const [open, setOpen] = useState(defaultOpen);

    const query = useContext(SearchContext);
    const ancestorMatched = useContext(MatchedContext);
    const searching = query !== '';
    const selfMatch = searching && labelMatches(label, query);
    const subMatch = searching && hasSub && subtreeMatches(children, query);
    const visible = !searching || ancestorMatched || selfMatch || subMatch;
    // while searching, matching submenus open themselves
    const isOpen = searching ? hasSub && (selfMatch || subMatch || ancestorMatched) : open;
    // what the person actually sees: on the icon rail a folder always reads as closed
    const showOpen = hasSub && isOpen && expanded;

    if (!visible) return null;

    const Comp = as ?? (href ? 'a' : 'button');

    // wraps only the row, so the <li> stays a direct child of its list
    // tooltips={false} turns all off, true falls back to the label, unset uses only `tooltip`
    const tip = tooltips === false ? null : tooltip ?? (tooltips ? label : null);
    const withTooltip = (row) =>
        tip ? <Tooltip title={tip} direction={tooltipDirection}>{row}</Tooltip> : row;

    const handleClick = (e) => {
        onClick?.(e);
        if (e.defaultPrevented || disabled) return;

        if (hasSub) {
            if (!expanded) {
                // collapsed rail: expand the sidebar and reveal the submenu
                sb.openSidebar();
                setOpen(true);
            } else {
                setOpen((o) => !o);
            }
            return;
        }
        // floating sidebar on mobile: fold it back after picking a destination
        if (sb.isMobile && sb.state === 'open') sb.partiallyCloseSidebar();
    };

    return (
        <li className="sb__li">
            {depth > 0 && <span className="sb__trace" aria-hidden="true" />}
            {withTooltip(
                <Comp
                    className={cx('sb__item', depth > 0 && 'sb__item--sub', className)}
                    href={href}
                    type={Comp === 'button' ? 'button' : undefined}
                    disabled={Comp === 'button' ? disabled : undefined}
                    style={color ? { ...style, '--sb-item-color': color } : style}
                    data-active={active || undefined}
                    aria-current={active ? 'page' : undefined}
                    aria-expanded={hasSub ? isOpen && expanded : undefined}
                    aria-label={!expanded && typeof label === 'string' ? label : undefined}
                    {...rest}
                    onClick={handleClick}
                >
                    {icon && (
                        <span className="sb__icon">
                            {openIcon && hasSub ? (
                                <>
                                    {/* both faces stay mounted and cross-fade, so the swap animates */}
                                    <span className="sb__icon-face" data-on={!showOpen || undefined}>
                                        {icon}
                                    </span>
                                    <span className="sb__icon-face" data-on={showOpen || undefined} aria-hidden={!showOpen}>
                                        {openIcon}
                                    </span>
                                </>
                            ) : (
                                icon
                            )}
                        </span>
                    )}
                    <small className="sb__label">{label}</small>
                    {badge != null && expanded && (
                        <small className="sb__badge">{badge}</small>
                    )}
                    {hasSub && (
                        <span className="sb__chev" data-open={isOpen || undefined} aria-hidden="true">
                            {chevronIcon}
                        </span>
                    )}
                </Comp>
            )}

            {hasSub && (
                <div className="sb__sub" data-open={isOpen && expanded}>
                    <ul className="sb__sublist">
                        <MatchedContext.Provider value={ancestorMatched || selfMatch}>
                            <DepthContext.Provider value={depth + 1}>{children}</DepthContext.Provider>
                        </MatchedContext.Provider>
                    </ul>
                </div>
            )}
        </li>
    );
}

/* -------------------------------------------------------------------------- */
/*  Sidebar                                                                   */
/* -------------------------------------------------------------------------- */

const ANIMATION_MS = 240;
const KEY_STEP = 16;

const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
/** Largest allowed open width: a share of the viewport, but never below the minimum. */
const computeMaxWidth = (min, ratio) =>
    typeof window === 'undefined' ? min : Math.max(min, Math.round(window.innerWidth * ratio));

/** Remembered size is stored as { width } or { max: true } ("always the largest allowed width"). */
const readSize = (key) => {
    if (!key || typeof window === 'undefined') return null;
    try {
        return JSON.parse(window.localStorage.getItem(key));
    } catch {
        return null;
    }
};

const writeSize = (key, value) => {
    if (!key || typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
        /* storage unavailable (private mode, quota): the size just isn't remembered */
    }
};

function SidebarBody({
    children,
    footer,
    dir, // optional 'ltr' | 'rtl'; inherits from the document / a parent [dir] when omitted
    search = false,
    searchPlaceholder = 'Search...',
    searchValue,
    onSearchChange,
    showToggle = true,
    menuIcon = ICONS.menu, // icons: any element from any library
    searchIcon = ICONS.search,
    chevronIcon = ICONS.chevron,
    expandOnHover = false,
    tooltips, // true | false | undefined
    openWidth = 224, // minimum + initial width of the open sidebar
    resizable = true,
    storageKey = 'sb-width', // localStorage key for the remembered width; null/false disables it
    maxWidthRatio = 0.2, // max open width as a fraction of the viewport width
    buttonSize = 32,
    partialPadding = 8,
    theme = 'auto',
    side = 'start', // 'start' | 'end': the inline edge the sidebar expands from (mirrors in RTL)
    inset = false, // content sits in a rounded card; one inset sidebar is enough for the whole layout
    className,
}) {
    const sb = useSidebar();
    const { state, isMobile } = sb;
    const panelRef = useRef(null);
    const timer = useRef(null);
    const asideRef = useRef(null);
    const [hovered, setHovered] = useState(false);
    // `width` is Infinity when the user chose the maximum: it then keeps following the
    // largest allowed width, so "max" is still max after a reload or a window resize.
    const [width, setWidth] = useState(() => {
        const saved = readSize(storageKey);
        if (saved?.max) return Infinity;
        return Number.isFinite(saved?.width) ? saved.width : openWidth;
    });
    useEffect(() => {
        writeSize(storageKey, width === Infinity ? { max: true } : { width });
    }, [storageKey, width]);
    const [resizing, setResizing] = useState(false);
    const [maxWidth, setMaxWidth] = useState(() => computeMaxWidth(openWidth, maxWidthRatio));
    const openW = clamp(width, openWidth, maxWidth);

    /* search state: controlled via `searchValue`, otherwise internal ---------- */
    const [innerSearch, setInnerSearch] = useState('');
    const query = searchValue ?? innerSearch;
    const handleSearch = (e) => {
        const v = e?.target ? e.target.value : e; // supports event or raw value
        if (searchValue === undefined) setInnerSearch(v ?? '');
        onSearchChange?.(e);
    };

    const canHover = expandOnHover && !isMobile;
    // resizing only makes sense on desktop, with the sidebar really open and room to grow
    const canResize = resizable && !isMobile && state === 'open' && maxWidth > openWidth;

    // Visual state: hover can temporarily lift 'partial'/'closed' to 'open' (desktop only).
    const visual = canHover && hovered && state !== 'open' ? 'open' : state;
    const expanded = visual === 'open';

    // never filter the icon-only rail, where labels aren't visible
    const activeQuery = expanded && search ? norm(query) : '';

    const widthOf = (s) => (s === 'open' ? openW : s === 'partial' ? partialWidth : 0);
    const partialWidth = buttonSize + partialPadding * 2;

    // Space reserved in the page flow:
    //  desktop → follows the real state (pushes the main window)
    //  mobile  → never more than the rail (the open sidebar floats over the main window)
    const layoutWidth = isMobile
        ? state === 'closed'
            ? 0
            : partialWidth
        : widthOf(state);
    const panelWidth = isMobile ? widthOf(state) : widthOf(visual);
    const floating = panelWidth > layoutWidth;

    /** Resolved text direction of the sidebar (follows `dir`, a parent [dir], or the document). */
    const isRtl = () =>
        asideRef.current ? getComputedStyle(asideRef.current).direction === 'rtl' : false;

    /** true when the panel hangs off the physical left edge (start in LTR, end in RTL). */
    const anchoredLeft = () => (side === 'start') !== isRtl();

    // a left-edge sidebar opens tooltips to the right, a right-edge one to the left
    const [rtl, setRtl] = useState(false);
    const syncDirection = () => setRtl(isRtl());
    useLayoutEffect(syncDirection);
    const tooltipDirection = (side === 'start') !== rtl ? 'right' : 'left';

    /* hover handling ---------------------------------------------------------- */
    const onEnter = () => {
        if (!canHover) return;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setHovered(true), 100);
    };
    const onLeave = () => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setHovered(false), 200);
    };
    useEffect(() => () => clearTimeout(timer.current), []);
    useEffect(() => {
        if (!canHover) setHovered(false);
    }, [canHover]);

    /* escape closes the floating sidebar on mobile ----------------------------- */
    useEffect(() => {
        if (!isMobile || state !== 'open') return undefined;
        const onKey = (e) => e.key === 'Escape' && sb.partiallyCloseSidebar();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isMobile, state, sb]);

    /* keep the max width in sync with the viewport ----------------------------- */
    useEffect(() => {
        const onResize = () => setMaxWidth(computeMaxWidth(openWidth, maxWidthRatio));
        onResize();
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, [openWidth, maxWidthRatio]);

    /* drag-to-resize ------------------------------------------------------------ */
    useEffect(() => {
        if (!canResize) setResizing(false);
    }, [canResize]);

    useEffect(() => {
        if (!resizing) return undefined;
        const { cursor, userSelect } = document.body.style;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        return () => {
            document.body.style.cursor = cursor;
            document.body.style.userSelect = userSelect;
        };
    }, [resizing]);

    /** Reaching the maximum is remembered as "max", anything else as a pixel width. */
    const commitWidth = (next) =>
        setWidth(next >= maxWidth ? Infinity : clamp(next, openWidth, maxWidth));

    const onResizeStart = (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setResizing(true);
    };
    const onResizeMove = (e) => {
        if (!resizing || !asideRef.current) return;
        const rect = asideRef.current.getBoundingClientRect();
        // the panel hangs off its anchor edge; the width is the distance from that edge
        const next = anchoredLeft() ? e.clientX - rect.left : rect.right - e.clientX;
        commitWidth(next);
    };
    const onResizeEnd = (e) => {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
        setResizing(false);
    };
    const onResizeKey = (e) => {
        // ArrowRight grows a left-anchored sidebar, ArrowLeft grows a right-anchored one
        const sign = anchoredLeft() ? 1 : -1;
        const next = {
            ArrowLeft: openW - KEY_STEP * sign,
            ArrowRight: openW + KEY_STEP * sign,
            Home: openWidth,
            End: maxWidth,
        }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        commitWidth(next);
    };

    const focusSearch = () => {
        sb.openSidebar();
        window.setTimeout(
            () => panelRef.current?.querySelector('.sb__searchfield input')?.focus(),
            ANIMATION_MS + 20
        );
    };

    return (
        <TooltipContext.Provider value={{ tooltips, direction: tooltipDirection }}>
            <ExpandedContext.Provider value={{ expanded }}>
                <aside
                    ref={asideRef}
                    className={cx('sb', className)}
                    dir={dir}
                    data-state={state}
                    data-visual={visual}
                    data-mode={isMobile ? 'mobile' : 'desktop'}
                    data-side={side}
                    data-inset={inset || undefined}
                    data-theme={theme}
                    data-resizing={resizing || undefined}
                    data-expanded={expanded}
                    style={{
                        '--sb-layout-w': `${layoutWidth}px`,
                        '--sb-panel-w': `${panelWidth}px`,
                        '--sb-open-w': `${openW}px`,
                        '--sb-partial-w': `${partialWidth}px`,
                        '--sb-dur': `${ANIMATION_MS}ms`,
                    }}
                    onMouseEnter={() => {
                        syncDirection();
                        onEnter();
                    }}
                    onFocusCapture={syncDirection}
                    onMouseLeave={onLeave}
                >
                    {isMobile && state === 'open' && (
                        <div className="sb__backdrop" onClick={sb.partiallyCloseSidebar} aria-hidden="true" />
                    )}

                    {/* thin strip on the screen edge so a fully hidden sidebar can be hovered into view */}
                    {canHover && state === 'closed' && <div className="sb__hotzone" aria-hidden="true" />}

                    {/* drag handle on the inline-end edge of the open sidebar */}
                    {canResize && (
                        <div
                            className="sb__resizer"
                            role="separator"
                            aria-orientation="vertical"
                            aria-label="Resize sidebar"
                            aria-valuemin={openWidth}
                            aria-valuemax={maxWidth}
                            aria-valuenow={openW}
                            tabIndex={0}
                            data-active={resizing || undefined}
                            onPointerDown={onResizeStart}
                            onPointerMove={onResizeMove}
                            onPointerUp={onResizeEnd}
                            onPointerCancel={onResizeEnd}
                            onKeyDown={onResizeKey}
                            onDoubleClick={() => setWidth(openWidth)}
                        />
                    )}

                    <div
                        ref={panelRef}
                        className="sb__panel"
                        data-visual={visual}
                        data-floating={floating}
                    >
                        {/* top: scrollable */}
                        <div
                            className="sb__scroll"
                            // this area only scrolls vertically; if focus or layout changes ever nudge it
                            // sideways (RTL can scroll to negative offsets), snap it back
                            onScroll={(e) => {
                                if (e.currentTarget.scrollLeft !== 0) e.currentTarget.scrollLeft = 0;
                            }}
                        >
                            <div className="sb__header">
                                {showToggle && (
                                    <button
                                        type="button"
                                        className="sb__iconbtn"
                                        onClick={sb.toggleSidebar}
                                        aria-label={state === 'open' ? 'Collapse sidebar' : 'Expand sidebar'}
                                        aria-expanded={state === 'open'}
                                    >
                                        <span className="sb__icon">{menuIcon}</span>
                                    </button>
                                )}

                                {search && (
                                    <div className="sb__search">
                                        <div className="sb__searchfield">
                                            <Search
                                                placeholder={searchPlaceholder}
                                                value={query}
                                                onChange={handleSearch}
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            className="sb__iconbtn sb__searchbtn"
                                            onClick={focusSearch}
                                            aria-label={searchPlaceholder}
                                            tabIndex={expanded ? -1 : 0}
                                        >
                                            <span className="sb__icon">{searchIcon}</span>
                                        </button>
                                    </div>
                                )}
                            </div>

                            <ChevronContext.Provider value={chevronIcon}>
                                <SearchContext.Provider value={activeQuery}>{children}</SearchContext.Provider>
                            </ChevronContext.Provider>
                        </div>

                        {/* bottom: fixed */}
                        {footer && (
                            <ChevronContext.Provider value={chevronIcon}>
                                <div className="sb__footer">{footer}</div>
                            </ChevronContext.Provider>
                        )}
                    </div>
                </aside>
            </ExpandedContext.Provider>
        </TooltipContext.Provider>
    );
}

/**
 * <Sidebar search searchPlaceholder="Search..." expandOnHover footer={…}>
 *   <SidebarMenu> …groups… </SidebarMenu>
 * </Sidebar>
 *
 * Must be a flex child of a row container; it reserves its own width so the
 * main window is pushed on desktop and overlapped on mobile.
 * Works with or without <SidebarProvider> (without it, it manages its own state).
 *
 * RTL: the sidebar follows the inherited text direction (or the `dir` prop).
 *
 * side: 'start' (default) | 'end'. Which inline edge the sidebar expands from.
 *       'start' is the left in LTR and the right in RTL; 'end' is the opposite.
 *       Uses flex `order`, so it works wherever the <Sidebar> sits among its siblings.
 *
 * inset: the sibling <main> (or [data-sb-inset]) becomes a rounded card, and any
 *        other sidebar in the same row matches.
 */
export function Sidebar(props) {
    const ctx = useContext(SidebarContext);
    if (ctx) return <SidebarBody {...props} />;
    return (
        <SidebarProvider>
            <SidebarBody {...props} />
        </SidebarProvider>
    );
}

export default Sidebar;