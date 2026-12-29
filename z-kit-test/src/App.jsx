import { useEffect, useState } from 'react';
import {
    BarChart3, DollarSign, Folder, FolderOpen, House, Moon, Percent, Settings, ShoppingBag, Sun, Users,
} from 'lucide-react';
import {
    Button,
    Chart,
    Sidebar,
    SidebarGroup,
    SidebarItem,
    SidebarMenu,
    SidebarProvider,
    SidebarTrigger, Tooltip
} from 'z-kit';
import 'z-kit/styles.css';
import Page from './Pages';
import './App.css';

/* Sample data: replace with your own. */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const points = (values) => values.map((y, i) => ({ x: MONTHS[i], y }));

const STATS = [
    {
        title: 'Revenue', value: '$761K', unit: 'USD', color: 'red', Icon: DollarSign,
        data: [42, 45, 51, 49, 58, 61, 59, 66, 71, 74, 88, 97]
    },
    {
        title: 'Orders', value: '10,700', unit: 'orders', color: 'red', Icon: ShoppingBag,
        data: [610, 640, 720, 700, 810, 860, 830, 910, 980, 1020, 1240, 1380]
    },
    {
        title: 'Customers', value: '4,300', unit: 'new', color: 'red', Icon: Users,
        data: [210, 230, 280, 260, 310, 340, 320, 370, 390, 420, 560, 610]
    },
    {
        title: 'Conversion', value: '3.8', unit: 'percent', color: 'red', Icon: Percent,
        data: [2.9, 3.0, 3.3, 3.1, 3.4, 3.5, 3.3, 3.6, 3.5, 3.7, 3.9, 3.8]
    },
];

const REVENUE = [{
    name: 'Revenue',
    color: 'red',
    data: points([42, 45, 51, 49, 58, 61, 59, 66, 71, 74, 88, 97, 51, 62, 59, 57, 84, 62, 95].map((v) => v * 1000)),
}];

const SOURCES = [
    { name: 'Search', color: 'var(--red-500)', value: 18400 },
    { name: 'Social', color: 'var(--red-400)', value: 9700 },
    { name: 'Email', color: 'var(--red-300)', value: 6100 },
    { name: 'Direct', color: 'var(--red-200)', value: 4800 },
];
const VISITS = SOURCES.reduce((total, s) => total + s.value, 0);
const TRAFFIC = SOURCES.map(({ name, color, value }) => (
    { name, color, stack: 'visits', data: [{ x: name, y: value }] }
));

const FOLDERS = [
    { label: 'Sales', items: ['Orders', 'Invoices', 'Refunds'] },
    { label: 'Catalog', items: ['Products', 'Categories', 'Inventory'] },
    { label: 'People', items: ['Customers', 'Team'] },
];

function Card({ title, value, unit, Icon, className = '', children }) {
    return (
        <section className={`card ${className}`}>
            <div className="card__head">
                <p className="card__title">
                    <Icon size={16} aria-hidden="true" />
                    {title}
                </p>
                <div className="card__figure">
                    <span className="card__value">{value}</span>
                    <span className="card__unit">{unit}</span>
                </div>
            </div>
            <div className="card__chart">{children}</div>
        </section>
    );
}

export default function App() {
    const [page, setPage] = useState('Overview');
    const [dark, setDark] = useState(() => document.body.getAttribute('data-dark') === 'true');

    useEffect(() => {
        document.body.setAttribute('data-dark', String(dark));
    }, [dark]);

    const item = (label, Icon) => (
        <Tooltip title={label} direction="right">
            <SidebarItem
                key={label}
                label={label}
                icon={Icon && <Icon />}
                active={page === label}
                color={page === label ? 'var(--primary)' : undefined}
                onClick={() => setPage(label)}
            />
        </Tooltip>
    );

    return (
        <SidebarProvider>
            <div className="dash">
                <Sidebar
                    search
                    footer={
                        <SidebarMenu aria-label="Account">
                            <SidebarGroup>{item('Settings', Settings)}</SidebarGroup>
                        </SidebarMenu>
                    }
                >
                    <SidebarMenu>
                        <SidebarGroup title="Main">
                            {item('Overview', House)}
                            {item('Reports', BarChart3)}
                        </SidebarGroup>
                        <SidebarGroup title="Workspace">
                            {FOLDERS.map((folder, i) => (
                                <Tooltip title={folder.label} direction="right">

                                    <SidebarItem
                                        key={folder.label}
                                        label={folder.label}
                                        icon={<Folder />}
                                        openIcon={<FolderOpen />}
                                        defaultOpen={i === 0}
                                    >
                                        {folder.items.map((label) => item(label))}
                                    </SidebarItem>
                                </Tooltip>
                            ))}
                        </SidebarGroup>
                    </SidebarMenu>
                </Sidebar>

                <main className="dash__main">
                    <div className="dash__top">
                        <SidebarTrigger aria-label="Toggle sidebar" />
                        <h1>{page}</h1>
                        <div className="dash__theme">
                            <Button
                                variant="secondary"
                                monochrome
                                onClick={() => setDark((d) => !d)}
                                aria-label={dark ? 'Use light mode' : 'Use dark mode'}
                            >
                                {dark ? <Sun size={16} /> : <Moon size={16} />}
                            </Button>
                        </div>
                    </div>

                    {page !== 'Overview' ? (
                        <Page key={page} name={page} />
                    ) : (
                        <div className="dash__grid">
                            {STATS.map(({ data, color, ...stat }) => (
                                <Card key={stat.title} className="card--stat" {...stat}>
                                    <Chart
                                        chartType="line"
                                        series={[{ name: stat.title, color, data: points(data) }]}
                                        showXAxis={false}
                                        showYGrid={false}
                                        showAxisLine={false}
                                        showMarker={false}
                                    />
                                </Card>
                            ))}

                            <Card className="card--wide" title="Revenue" value="$761K" unit="this year" Icon={DollarSign}>
                                <Chart
                                    chartType="area"
                                    series={REVENUE}
                                    brush
                                    showMarker
                                    showCursor
                                    showXAxis
                                    showYAxis
                                    showXGrid
                                    showYGrid
                                    showAxisLine
                                />
                            </Card>

                            <Card className="card--side" title="Traffic" value={VISITS.toLocaleString('en-US')} unit="visits" Icon={BarChart3}>
                                <Chart chartType="radial" series={TRAFFIC} centerLabel="visits" />
                                <ul className="legend">
                                    {SOURCES.map(({ name, color, value }) => (
                                        <li key={name}>
                                            <i style={{ background: color }} />
                                            <span>{name}</span>
                                            <b>{value.toLocaleString('en-US')}</b>
                                            <small>{((value / VISITS) * 100).toFixed(1)}%</small>
                                        </li>
                                    ))}
                                </ul>
                            </Card>
                        </div>
                    )}
                </main>
            </div>
        </SidebarProvider>
    );
}