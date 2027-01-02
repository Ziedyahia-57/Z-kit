import { useEffect, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';

import {
    Archive,
    ArrowLeftRight,
    Blocks,
    BookOpen,
    Briefcase,
    CheckCircle2,
    Coffee,
    CreditCard,
    Folder,
    FolderOpen,
    Footprints,
    Globe,
    Headphones,
    Home,
    Inbox,
    Lamp,
    Lightbulb,
    LineChart,
    ListOrdered,
    MessageSquare,
    MessageSquarePlus,
    Moon,
    Notebook,
    Package,
    PanelLeft,
    PanelLeftClose,
    PanelLeftOpen,
    Receipt,
    Send,
    Settings,
    Shirt,
    Smartphone,
    Sparkle,
    Sun,
    Trash2,
    User,
    Users,
    Workflow,
} from 'lucide-react';

import {
    Sidebar,
    SidebarGroup,
    SidebarItem,
    SidebarMenu,
    SidebarProvider,
    useSidebar,
} from './Sidebar';

import { Button } from '../button/Button';

/* -------------------------------------------------------------------------- */
/*  Shared spacing                                                            */
/* -------------------------------------------------------------------------- */

const GAP = 8;
const SPACE = 16;

const SOFT_BORDER = '1px solid color-mix(in srgb, currentColor 15%, transparent)';

/** Icon colors for <SidebarItem color="…">. Any CSS color or token works; these fall back to hex. */
const COLOR = {
    blue: 'var(--blue-500, #3b82f6)',
    green: 'var(--green-500, #22c55e)',
    orange: 'var(--orange-500, #f97316)',
    violet: 'var(--violet-500, #8b5cf6)',
    pink: 'var(--pink-500, #ec4899)',
    gray: 'var(--gray-500, #737373)',
};

/* -------------------------------------------------------------------------- */
/*  Dark mode backdrop                                                        */
/* -------------------------------------------------------------------------- */

function useDarkBackdrop(dark) {
    useLayoutEffect(() => {
        const main = document.querySelector('.sb-show-main');

        if (dark) {
            document.body.setAttribute('data-dark', 'true');
            main?.style.setProperty('background', 'var(--gray-975)', 'important');
        } else {
            document.body.removeAttribute('data-dark');
            main?.style.setProperty('background', 'var(--gray-25)', 'important');
        }

        return () => {
            document.body.removeAttribute('data-dark');
            main?.style.removeProperty('background');
        };
    }, [dark]);
}

/* -------------------------------------------------------------------------- */
/*  RTL decorator                                                             */
/* -------------------------------------------------------------------------- */

const withRTLControl = (Story, context) => {
    const { rtl = false } = context.args;

    return (
        <div className={rtl ? 'rtl' : ''} dir={rtl ? 'rtl' : 'ltr'} lang={rtl ? 'ar' : 'en'}>
            <Story />
        </div>
    );
};

/* -------------------------------------------------------------------------- */
/*  Translations                                                              */
/* -------------------------------------------------------------------------- */

const STRINGS = {
    en: {
        /* shared */
        account: 'Account',
        profile: 'Profile',
        toggleSidebar: 'Toggle sidebar',
        darkMode: 'Dark mode',
        lightMode: 'Light mode',
        state: 'state',
        states: { open: 'open', partial: 'partial', closed: 'closed' },
        mobile: 'mobile (floats over page)',
        desktop: 'desktop (pushes page)',

        /* menu story */
        home: 'Home',
        inbox: 'Inbox',
        agents: 'Agents',
        statistics: 'Statistics',
        general: 'General',
        toolsAndFolders: 'Tools & Folders',
        toolbox: 'Toolbox',
        tasks: 'Tasks',
        workflows: 'Workflows',
        folders: 'Folders',
        projects: 'Projects',
        websiteRedesign: 'Website redesign',
        mobileApp: 'Mobile app',
        sharedWithMe: 'Shared with me',
        archive: 'Archive',
        settings: 'Settings',
        plugins: 'Plugins',
        mainWindow: 'Main window',
        description: (
            <>
                The buttons above live outside the sidebar and drive it through{' '}
                <code>useSidebar()</code>. On desktop the page is pushed; on mobile
                the sidebar floats over it.
            </>
        ),

        /* AI chat story */
        newChat: 'New chat',
        today: 'Today',
        yesterday: 'Yesterday',
        previous7: 'Previous 7 days',
        chatProjects: 'Projects',
        chats: {
            trip: 'Plan a trip to Tunis',
            hook: 'Debug a React hook',
            notes: 'Summarize meeting notes',
            email: 'Marketing email draft',
            sql: 'SQL query optimization',
            recipes: 'Recipe ideas for dinner',
            spanish: 'Learn Spanish basics',
            thesis: 'Thesis research',
            thesisSources: 'Find sources',
            thesisOutline: 'Outline chapters',
            sideProject: 'Side project',
            sideProjectNames: 'Name brainstorm',
        },
        userMsg: 'Plan a three-day trip to Tunis.',
        assistantMsg:
            'Sure! Day 1: the Medina and the Zitouna Mosque. Day 2: the Bardo Museum and Carthage. Day 3: Sidi Bou Said and La Marsa beach.',
        messagePlaceholder: 'Message the assistant...',
        send: 'Send',

        /* shopping cart story */
        shop: 'Shop',
        cart: 'Cart',
        savedForLater: 'Saved for later',
        total: 'Total',
        checkout: 'Checkout',
        clearCart: 'Clear cart',
        cartEmpty: 'Your cart is empty.',
        addToCart: 'Add to cart',
        products: {
            shirt: 'Linen shirt',
            coffee: 'Coffee beans',
            lamp: 'Desk lamp',
            notebook: 'Notebook',
            headphones: 'Headphones',
            sneakers: 'Sneakers',
            backpack: 'Backpack',
        },
    },
    ar: {
        /* shared */
        account: 'الحساب',
        profile: 'الملف الشخصي',
        toggleSidebar: 'تبديل الشريط الجانبي',
        darkMode: 'الوضع الداكن',
        lightMode: 'الوضع الفاتح',
        state: 'الحالة',
        states: { open: 'مفتوح', partial: 'مغلق جزئياً', closed: 'مغلق' },
        mobile: 'جوال (يطفو فوق الصفحة)',
        desktop: 'سطح المكتب (يدفع الصفحة)',

        /* menu story */
        home: 'الرئيسية',
        inbox: 'الوارد',
        agents: 'الوكلاء',
        statistics: 'الإحصائيات',
        general: 'عام',
        toolsAndFolders: 'الأدوات والمجلدات',
        toolbox: 'صندوق الأدوات',
        tasks: 'المهام',
        workflows: 'سير العمل',
        folders: 'المجلدات',
        projects: 'المشاريع',
        websiteRedesign: 'إعادة تصميم الموقع',
        mobileApp: 'تطبيق الجوال',
        sharedWithMe: 'تمت مشاركته معي',
        archive: 'الأرشيف',
        settings: 'الإعدادات',
        plugins: 'الإضافات',
        mainWindow: 'النافذة الرئيسية',
        description: (
            <>
                الأزرار أعلاه تقع خارج الشريط الجانبي وتتحكم به عبر{' '}
                <code>useSidebar()</code>. على سطح المكتب تُدفع الصفحة، وعلى الجوال
                يطفو الشريط الجانبي فوقها.
            </>
        ),

        /* AI chat story */
        newChat: 'محادثة جديدة',
        today: 'اليوم',
        yesterday: 'أمس',
        previous7: 'آخر 7 أيام',
        chatProjects: 'المشاريع',
        chats: {
            trip: 'التخطيط لرحلة إلى تونس',
            hook: 'تصحيح خطأ في React hook',
            notes: 'تلخيص ملاحظات الاجتماع',
            email: 'مسودة بريد تسويقي',
            sql: 'تحسين استعلام SQL',
            recipes: 'أفكار وصفات للعشاء',
            spanish: 'تعلّم أساسيات الإسبانية',
            thesis: 'بحث الأطروحة',
            thesisSources: 'العثور على مصادر',
            thesisOutline: 'تخطيط الفصول',
            sideProject: 'مشروع جانبي',
            sideProjectNames: 'عصف ذهني للأسماء',
        },
        userMsg: 'خطط لي رحلة لمدة ثلاثة أيام إلى تونس.',
        assistantMsg:
            'بكل سرور! اليوم الأول: المدينة العتيقة وجامع الزيتونة. اليوم الثاني: متحف باردو وقرطاج. اليوم الثالث: سيدي بو سعيد وشاطئ المرسى.',
        messagePlaceholder: 'اكتب رسالة إلى المساعد...',
        send: 'إرسال',

        /* shopping cart story */
        shop: 'تسوّق',
        cart: 'السلة',
        savedForLater: 'محفوظ لوقت لاحق',
        total: 'الإجمالي',
        checkout: 'إتمام الشراء',
        clearCart: 'إفراغ السلة',
        cartEmpty: 'سلتك فارغة.',
        addToCart: 'أضف إلى السلة',
        products: {
            shirt: 'قميص كتان',
            coffee: 'حبوب القهوة',
            lamp: 'مصباح مكتب',
            notebook: 'دفتر ملاحظات',
            headphones: 'سماعات رأس',
            sneakers: 'حذاء رياضي',
            backpack: 'حقيبة ظهر',
        },
    },
};

/* -------------------------------------------------------------------------- */
/*  Shared pieces                                                             */
/* -------------------------------------------------------------------------- */

const ico = (Icon) => <Icon />;

const makeFooter = (t) => (
    <SidebarMenu aria-label={t.account}>
        <SidebarGroup title={t.account}>
            <SidebarItem icon={ico(User)} label={t.profile} />
        </SidebarGroup>
    </SidebarMenu>
);

function PageToolbar({ dark, onToggleDark, rtl, t }) {
    const {
        state,
        isMobile,
        toggleSidebar,
        openSidebar,
        partiallyCloseSidebar,
        closeSidebar,
    } = useSidebar();

    // Lucide icons don't mirror on their own: flip directional icons in RTL
    const flip = rtl ? { transform: 'scaleX(-1)' } : undefined;

    return (
        <header
            style={{
                flex: 'none',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: GAP,
                padding: SPACE,
                borderBottom: SOFT_BORDER,
            }}
        >
            {/* method names are code, so they stay in Latin script */}
            <Button
                variant="secondary"
                size="medium"
                monochrome="true"
                onClick={toggleSidebar}
                aria-label={t.toggleSidebar}
            >
                <ArrowLeftRight size={16} />
                <bdi dir="ltr">toggleSidebar()</bdi>
            </Button>

            <Button variant="secondary" size="medium" monochrome="true" onClick={openSidebar}>
                <PanelLeftOpen size={16} style={flip} />
                <bdi dir="ltr">openSidebar()</bdi>
            </Button>

            <Button variant="secondary" size="medium" monochrome="true" onClick={partiallyCloseSidebar}>
                <PanelLeft size={16} style={flip} />
                <bdi dir="ltr">partiallyCloseSidebar()</bdi>
            </Button>

            <Button variant="secondary" size="medium" monochrome="true" onClick={closeSidebar}>
                <PanelLeftClose size={16} style={flip} />
                <bdi dir="ltr">closeSidebar()</bdi>
            </Button>

            <Button
                variant="secondary"
                size="medium"
                monochrome="true"
                onClick={onToggleDark}
                aria-pressed={dark}
            >
                {dark ? <Sun size={16} /> : <Moon size={16} />}
                {dark ? t.lightMode : t.darkMode}
            </Button>

            <span
                style={{
                    marginInlineStart: 'auto',
                    fontSize: 13,
                    opacity: 0.65,
                }}
            >
                {t.state}: <b>{t.states[state]}</b> ·{' '}
                {isMobile ? t.mobile : t.desktop}
            </span>
        </header>
    );
}

/* -------------------------------------------------------------------------- */
/*  Theme crossfade                                                           */
/* -------------------------------------------------------------------------- */

const THEME_CSS = `
::view-transition-old(root),
::view-transition-new(root) {
    animation-duration: 100ms;
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
}

/* stop individual transitions from running on top of the crossfade */
[data-theme-switching] *,
[data-theme-switching] *::before,
[data-theme-switching] *::after {
    transition: none !important;
}
`;

/** Runs a theme state update inside one full-page crossfade. */
function switchTheme(update) {
    if (!document.startViewTransition) {
        update();
        return;
    }

    const root = document.documentElement;
    root.setAttribute('data-theme-switching', '');

    document
        .startViewTransition(() => flushSync(update))
        .finished.finally(() => root.removeAttribute('data-theme-switching'));
}

/**
 * Page chrome shared by every story: provider, dark mode, the sidebar on the chosen
 * side, and a main window with the toolbar on top.
 */
function Shell({
    defaultState,
    darkmode,
    rtl,
    forceMode,
    side,
    inset,
    secondSidebar,
    search,
    searchPlaceholder,
    tooltips,
    expandOnHover,
    t,
    sidebar,
    footer,
    children,
}) {
    // local state so the in-page button works; still follows the Storybook control
    const [dark, setDark] = useState(darkmode);
    useEffect(() => setDark(darkmode), [darkmode]);
    useDarkBackdrop(dark);

    const sidebarEl = (
        <Sidebar
            key="sidebar"
            side={side}
            inset={inset}
            theme={dark ? 'dark' : 'light'}
            search={search}
            searchPlaceholder={searchPlaceholder}
            expandOnHover={expandOnHover}
            tooltips={tooltips}
            footer={footer}
        >
            {sidebar}
        </Sidebar>
    );

    const mainEl = (
        <main
            key="main"
            style={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
            }}
        >
            <PageToolbar
                dark={dark}
                onToggleDark={() => switchTheme(() => setDark((d) => !d))}
                rtl={rtl}
                t={t}
            />

            <div
                style={{
                    flex: 1,
                    minHeight: 0,
                    overflow: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                }}
            >
                {children}
            </div>
        </main>
    );

    // No `inset` here on purpose: it picks it up from the first sidebar.
    // Its own provider and storageKey keep its state and width independent.
    const otherSide = side === 'end' ? 'start' : 'end';
    const secondEl = secondSidebar ? (
        <SidebarProvider key="second" defaultState="partial" forceMode={forceMode}>
            <Sidebar
                side={otherSide}
                theme={dark ? 'dark' : 'light'}
                expandOnHover={expandOnHover}
                tooltips={tooltips}
                storageKey="sb-width-second"
            >
                <SidebarMenu aria-label={t.toolsAndFolders}>
                    <SidebarGroup title={t.general}>
                        <SidebarItem icon={ico(Settings)} label={t.settings} />
                        <SidebarItem icon={ico(Blocks)} label={t.plugins} />
                        <SidebarItem icon={ico(Archive)} label={t.archive} />
                    </SidebarGroup>
                </SidebarMenu>
            </Sidebar>
        </SidebarProvider>
    ) : null;

    // DOM order follows the visual order so tabbing makes sense
    const layout =
        side === 'end' ? [secondEl, mainEl, sidebarEl] : [sidebarEl, mainEl, secondEl];

    return (
        <SidebarProvider
            key={`${defaultState}-${forceMode}`}
            defaultState={defaultState}
            forceMode={forceMode}
        >
            <style>{THEME_CSS}</style>
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'row',
                    height: '100vh',
                    width: '100%',
                    background: dark ? 'var(--gray-975)' : 'var(--gray-25)',
                    color: dark ? 'var(--gray-50)' : 'var(--gray-950)',
                    fontFamily: 'Inter, system-ui, sans-serif',
                    colorScheme: dark ? 'dark' : 'light',
                }}
            >
                {layout}
            </div>
        </SidebarProvider>
    );
}

/* -------------------------------------------------------------------------- */
/*  Story 1: menu with submenus                                               */
/* -------------------------------------------------------------------------- */

function TopMenu({ withFolders, t }) {
    return (
        <SidebarMenu>
            <SidebarGroup title={t.general}>
                <SidebarItem icon={ico(Home)} label={t.home} />
                <SidebarItem icon={ico(Inbox)} label={t.inbox} badge="+9" />
                <SidebarItem icon={ico(Sparkle)} label={t.agents} active />
                <SidebarItem icon={ico(LineChart)} label={t.statistics} />
            </SidebarGroup>

            <SidebarGroup title={t.toolsAndFolders}>
                <SidebarItem icon={ico(Briefcase)} label={t.toolbox} />
                <SidebarItem icon={ico(CheckCircle2)} label={t.tasks} />
                <SidebarItem icon={ico(Workflow)} label={t.workflows} />

                {withFolders ? (
                    <SidebarItem icon={ico(Folder)} openIcon={ico(FolderOpen)} label={t.folders} defaultOpen>
                        <SidebarItem
                            icon={ico(Folder)}
                            openIcon={ico(FolderOpen)}
                            color={COLOR.blue}
                            label={t.projects}
                            defaultOpen
                        >
                            <SidebarItem icon={ico(Globe)} color={COLOR.violet} label={t.websiteRedesign} />
                            <SidebarItem icon={ico(Smartphone)} color={COLOR.green} label={t.mobileApp} />
                        </SidebarItem>

                        <SidebarItem icon={ico(Users)} color={COLOR.orange} label={t.sharedWithMe} />
                        <SidebarItem icon={ico(Archive)} color={COLOR.gray} label={t.archive} />
                    </SidebarItem>
                ) : (
                    <SidebarItem icon={ico(Folder)} label={t.folders} />
                )}
                <SidebarItem icon={ico(Settings)} label={t.settings} />
                <SidebarItem icon={ico(Blocks)} label={t.plugins} />
            </SidebarGroup>
        </SidebarMenu>
    );
}

function MenuDemo(args) {
    const t = args.rtl ? STRINGS.ar : STRINGS.en;

    return (
        <Shell
            {...args}
            t={t}
            sidebar={<TopMenu withFolders={args.withFolders} t={t} />}
            footer={makeFooter(t)}
        >
            <div style={{ padding: SPACE, maxWidth: 640, lineHeight: 1.6 }}>
                <h2 style={{ margin: `0 0 ${GAP}px` }}>{t.mainWindow}</h2>
                <p style={{ margin: 0, opacity: 0.75 }}>{t.description}</p>
            </div>
        </Shell>
    );
}

/* -------------------------------------------------------------------------- */
/*  Story 2: AI chat                                                          */
/* -------------------------------------------------------------------------- */

function ChatMain({ t, rtl }) {
    const [messages, setMessages] = useState([
        { role: 'user', text: t.userMsg },
        { role: 'assistant', text: t.assistantMsg },
    ]);
    const [draft, setDraft] = useState('');
    const flip = rtl ? { transform: 'scaleX(-1)' } : undefined;

    const send = () => {
        const text = draft.trim();
        if (!text) return;
        setMessages((m) => [...m, { role: 'user', text }]);
        setDraft('');
    };

    return (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <div
                style={{
                    flex: 1,
                    minHeight: 0,
                    overflow: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: GAP,
                    padding: SPACE,
                }}
            >
                {messages.map((m, i) => {
                    const user = m.role === 'user';
                    return (
                        <div
                            key={i}
                            style={{
                                maxWidth: '80%',
                                alignSelf: user ? 'flex-end' : 'flex-start',
                                padding: '8px 12px',
                                borderRadius: 12,
                                lineHeight: 1.5,
                                background: user
                                    ? 'color-mix(in srgb, currentColor 10%, transparent)'
                                    : 'transparent',
                                border: user ? 'none' : SOFT_BORDER,
                            }}
                        >
                            {m.text}
                        </div>
                    );
                })}
            </div>

            <div
                style={{
                    flex: 'none',
                    display: 'flex',
                    gap: GAP,
                    padding: SPACE,
                    borderTop: SOFT_BORDER,
                }}
            >
                <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && send()}
                    placeholder={t.messagePlaceholder}
                    aria-label={t.messagePlaceholder}
                    style={{
                        flex: 1,
                        minWidth: 0,
                        height: 36,
                        padding: '0 12px',
                        borderRadius: 10,
                        border: SOFT_BORDER,
                        background: 'transparent',
                        color: 'inherit',
                        font: 'inherit',
                    }}
                />
                <Button variant="secondary" size="medium" monochrome="true" onClick={send}>
                    <Send size={16} style={flip} />
                    {t.send}
                </Button>
            </div>
        </div>
    );
}

function ChatDemo(args) {
    const t = args.rtl ? STRINGS.ar : STRINGS.en;
    const c = t.chats;

    const chat = (key, props) => (
        <SidebarItem icon={ico(MessageSquare)} label={c[key]} {...props} />
    );

    const sidebar = (
        <SidebarMenu aria-label={t.newChat}>
            <SidebarGroup>
                <SidebarItem icon={ico(MessageSquarePlus)} label={t.newChat} />
            </SidebarGroup>

            <SidebarGroup title={t.today}>
                {chat('trip', { active: true })}
                {chat('hook')}
                {chat('notes')}
            </SidebarGroup>

            <SidebarGroup title={t.yesterday}>
                {chat('email')}
                {chat('sql')}
            </SidebarGroup>

            <SidebarGroup title={t.previous7}>
                {chat('recipes')}
                {chat('spanish')}
            </SidebarGroup>

            <SidebarGroup title={t.chatProjects}>
                <SidebarItem
                    icon={ico(Folder)}
                    openIcon={ico(FolderOpen)}
                    color={COLOR.blue}
                    label={c.thesis}
                    defaultOpen
                >
                    <SidebarItem icon={ico(BookOpen)} color={COLOR.violet} label={c.thesisSources} />
                    <SidebarItem icon={ico(ListOrdered)} color={COLOR.green} label={c.thesisOutline} />
                </SidebarItem>
                <SidebarItem
                    icon={ico(Folder)}
                    openIcon={ico(FolderOpen)}
                    color={COLOR.pink}
                    label={c.sideProject}
                >
                    <SidebarItem icon={ico(Lightbulb)} color={COLOR.orange} label={c.sideProjectNames} />
                </SidebarItem>
            </SidebarGroup>
        </SidebarMenu>
    );

    return (
        <Shell {...args} t={t} sidebar={sidebar} footer={makeFooter(t)}>
            {/* key: reseed the demo conversation when the language changes */}
            <ChatMain key={String(args.rtl)} t={t} rtl={args.rtl} />
        </Shell>
    );
}

/* -------------------------------------------------------------------------- */
/*  Story 3: shopping cart                                                    */
/* -------------------------------------------------------------------------- */

const PRODUCTS = [
    { id: 'shirt', icon: Shirt, price: 48 },
    { id: 'coffee', icon: Coffee, price: 18 },
    { id: 'lamp', icon: Lamp, price: 64 },
    { id: 'notebook', icon: Notebook, price: 12 },
    { id: 'headphones', icon: Headphones, price: 120 },
];

const SAVED = [
    { id: 'sneakers', icon: Footprints },
    { id: 'backpack', icon: Package },
];

function CartDemo(args) {
    const { rtl } = args;
    const t = rtl ? STRINGS.ar : STRINGS.en;
    const [cart, setCart] = useState({ shirt: 1, coffee: 2 });

    const fmt = new Intl.NumberFormat(rtl ? 'ar-u-nu-latn' : 'en-US', {
        style: 'currency',
        currency: 'USD',
    }).format;

    const inCart = PRODUCTS.filter((p) => cart[p.id]);
    const count = inCart.reduce((n, p) => n + cart[p.id], 0);
    const total = inCart.reduce((sum, p) => sum + p.price * cart[p.id], 0);

    const add = (id) => setCart((c) => ({ ...c, [id]: (c[id] || 0) + 1 }));

    const sidebar = (
        <SidebarMenu aria-label={t.cart}>
            {/* an empty group hides itself, so the cart section vanishes when empty */}
            <SidebarGroup title={`${t.cart} (${count})`}>
                {inCart.map((p) => (
                    <SidebarItem
                        key={p.id}
                        icon={ico(p.icon)}
                        label={t.products[p.id]}
                        badge={`×${cart[p.id]}`}
                    />
                ))}
            </SidebarGroup>

            <SidebarGroup title={t.savedForLater}>
                {SAVED.map((p) => (
                    <SidebarItem key={p.id} icon={ico(p.icon)} label={t.products[p.id]} />
                ))}
            </SidebarGroup>
        </SidebarMenu>
    );

    // icons only on the rail, labels when open, so it needs no special collapsed layout
    const footer = (
        <SidebarMenu aria-label={t.cart}>
            <SidebarGroup title={t.total}>
                <SidebarItem icon={ico(Receipt)} label={fmt(total)} />
                <SidebarItem icon={ico(CreditCard)} label={t.checkout} active disabled={count === 0} />
                <SidebarItem
                    icon={ico(Trash2)}
                    label={t.clearCart}
                    disabled={count === 0}
                    onClick={() => setCart({})}
                />
            </SidebarGroup>
        </SidebarMenu>
    );

    return (
        <Shell {...args} t={t} sidebar={sidebar} footer={footer}>
            <div style={{ padding: SPACE }}>
                <h2 style={{ margin: `0 0 ${GAP}px` }}>{t.shop}</h2>
                {count === 0 && <p style={{ margin: `0 0 ${SPACE}px`, opacity: 0.75 }}>{t.cartEmpty}</p>}

                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                        gap: SPACE,
                        marginTop: SPACE,
                    }}
                >
                    {PRODUCTS.map((p) => {
                        const Icon = p.icon;
                        return (
                            <div
                                key={p.id}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: GAP,
                                    padding: SPACE,
                                    borderRadius: 12,
                                    border: SOFT_BORDER,
                                }}
                            >
                                <Icon size={28} strokeWidth={1.5} />
                                <b>{t.products[p.id]}</b>
                                <span style={{ opacity: 0.7 }}>{fmt(p.price)}</span>
                                <div style={{ display: 'grid' }}>
                                    <Button
                                        variant="secondary"
                                        size="medium"
                                        monochrome="true"
                                        onClick={() => add(p.id)}
                                    >
                                        {t.addToCart}
                                    </Button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </Shell>
    );
}

/* -------------------------------------------------------------------------- */
/*  Storybook configuration                                                   */
/* -------------------------------------------------------------------------- */

const meta = {
    title: 'Z-kit/Sidebar',
    component: Sidebar,

    decorators: [withRTLControl],

    parameters: {
        layout: 'fullscreen',
    },

    argTypes: {
        /* Display */

        darkmode: {
            control: 'boolean',
            table: { category: 'Display' },
        },

        rtl: {
            control: 'boolean',
            table: { category: 'Display' },
        },

        /* Sidebar */

        side: {
            control: 'inline-radio',
            options: ['start', 'end'],
            description:
                'Which inline edge the sidebar expands from. "start" is the left in LTR and the right in RTL; "end" is the opposite.',
            table: { category: 'Sidebar' },
        },

        inset: {
            control: 'boolean',
            description: 'Show the main content as a rounded card',
            table: { category: 'Sidebar' },
        },

        secondSidebar: {
            control: 'boolean',
            description: 'Add an independent sidebar on the opposite side',
            table: { category: 'Sidebar' },
        },

        defaultState: {
            control: 'inline-radio',
            options: ['open', 'partial', 'closed'],
            table: { category: 'Sidebar' },
        },

        forceMode: {
            control: 'inline-radio',
            options: [undefined, 'desktop', 'mobile'],
            table: { category: 'Sidebar' },
        },

        tooltips: {
            control: 'boolean',
            description: 'Show item labels in tooltips',
            table: { category: 'Sidebar' },
        },

        expandOnHover: {
            control: 'boolean',
            table: { category: 'Sidebar' },
        },

        /* Search */

        search: {
            control: 'boolean',
            table: { category: 'Search' },
        },

        searchPlaceholder: {
            control: 'text',
            table: { category: 'Search' },
        },

        /* Content */

        withFolders: {
            control: 'boolean',
            table: { category: 'Content' },
        },
    },

    args: {
        darkmode: false,
        rtl: false,
        side: 'start',
        inset: false,
        secondSidebar: false,
        defaultState: 'open',
        expandOnHover: false,
        tooltips: true,
        search: true,
        searchPlaceholder: 'Search...',
        withFolders: false,
    },
};

export default meta;

/* -------------------------------------------------------------------------- */
/*  Shared args                                                               */
/* -------------------------------------------------------------------------- */

/** Shared by every RTL story: flips direction; all demo text switches to Arabic. */
const RTL_ARGS = { rtl: true, searchPlaceholder: 'بحث...' };

/* -------------------------------------------------------------------------- */
/*  Menu stories                                                              */
/* -------------------------------------------------------------------------- */

export const WithSubmenus = {
    name: 'Submenus / folders',
    render: (args) => <MenuDemo {...args} />,
    args: { withFolders: true },
};

export const WithSubmenusRTL = {
    name: 'Submenus / folders (rtl)',
    render: (args) => <MenuDemo {...args} />,
    args: { ...RTL_ARGS, withFolders: true },
};

/* -------------------------------------------------------------------------- */
/*  Inset stories                                                             */
/* -------------------------------------------------------------------------- */

export const Inset = {
    name: 'Inset',
    render: (args) => <MenuDemo {...args} />,
    args: { inset: true, withFolders: true },
};

export const InsetTwoSidebars = {
    name: 'Inset, two sidebars',
    render: (args) => <MenuDemo {...args} />,
    args: { inset: true, secondSidebar: true, withFolders: true },
};

/* -------------------------------------------------------------------------- */
/*  AI chat stories                                                           */
/* -------------------------------------------------------------------------- */

export const AIChat = {
    name: 'AI chat',
    render: (args) => <ChatDemo {...args} />,
    args: { searchPlaceholder: 'Search chats...' },
};

export const AIChatRTL = {
    name: 'AI chat (rtl)',
    render: (args) => <ChatDemo {...args} />,
    args: { ...RTL_ARGS, searchPlaceholder: 'بحث في المحادثات...' },
};

/* -------------------------------------------------------------------------- */
/*  Shopping cart stories (expand from the end edge)                          */
/* -------------------------------------------------------------------------- */

export const ShoppingCart = {
    name: 'Shopping cart',
    render: (args) => <CartDemo {...args} />,
    args: { side: 'end', searchPlaceholder: 'Search cart...' },
};

export const ShoppingCartRTL = {
    name: 'Shopping cart (rtl)',
    render: (args) => <CartDemo {...args} />,
    args: { ...RTL_ARGS, side: 'end', searchPlaceholder: 'بحث في السلة...' },
};