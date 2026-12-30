
import { useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import {
    Button,
    Chart,
    EmailInput,
    Input,
    Search,
    Tag,
} from 'z-kit';

/* Sample data. Each table page: stats, columns, rows. The "status" column drives the filters. */
const rows = (text) => text.trim().split('\n').map((line) => line.trim().split('|'));

const TABLES = {
    Orders: {
        stats: [['Open orders', '84'], ['Shipped today', '31'], ['Average order', '$71']],
        cols: ['Order', 'Customer', 'Date', 'Total', 'Status'],
        rows: rows(`#10482|Amira Ben Salah|27 Dec|$128.00|Processing
            #10481|Lucas Martin|27 Dec|$64.50|Shipped
            #10480|Sara Haddad|26 Dec|$212.90|Delivered
            #10479|Omar Trabelsi|26 Dec|$39.00|Processing
            #10478|Emma Rossi|25 Dec|$87.25|Delivered`),
    },
    Invoices: {
        stats: [['Outstanding', '$12,480'], ['Overdue', '$2,150'], ['Paid this month', '$84,300']],
        cols: ['Invoice', 'Billed to', 'Due', 'Amount', 'Status'],
        rows: rows(`INV-2231|Nordwind Studio|05 Jan|$4,200|Sent
            INV-2230|Atlas Retail|02 Jan|$6,130|Sent
            INV-2229|Blue Cedar Co|18 Dec|$2,150|Overdue
            INV-2228|Maison Lila|15 Dec|$980|Paid`),
    },
    Refunds: {
        stats: [['Pending requests', '7'], ['Refunded this month', '$1,940'], ['Refund rate', '1.8%']],
        cols: ['Order', 'Customer', 'Reason', 'Amount', 'Status'],
        rows: rows(`#10455|Yassine Gharbi|Damaged item|$54.00|Pending
            #10431|Clara Dubois|Wrong size|$39.90|Approved
            #10402|Noah Weber|Not received|$120.00|Pending
            #10388|Lina Mansour|Changed mind|$25.00|Declined`),
    },
    Products: {
        stats: [['Active products', '248'], ['Drafts', '12'], ['Best seller', 'Linen shirt']],
        cols: ['Product', 'SKU', 'Price', 'Sold', 'Status'],
        rows: rows(`Linen shirt|LS-014|$48|1,204|Active
            Canvas tote|CT-002|$22|986|Active
            Ceramic mug|CM-101|$16|743|Active
            Wool scarf|WS-220|$35|0|Draft`),
    },
    Categories: {
        stats: [['Categories', '8'], ['Top category', 'Apparel'], ['Uncategorised', '3']],
        cols: ['Category', 'Products', 'Sales', 'Status'],
        rows: rows(`Apparel|96|$342,000|Visible
            Home|71|$231,000|Visible
            Accessories|58|$164,000|Visible
            Seasonal|23|$24,000|Hidden`),
    },
    Inventory: {
        stats: [['Units in stock', '9,412'], ['Low stock', '14'], ['Out of stock', '5']],
        cols: ['Product', 'SKU', 'On hand', 'Reorder at', 'Status'],
        rows: rows(`Linen shirt|LS-014|320|100|In stock
            Canvas tote|CT-002|64|80|Low
            Ceramic mug|CM-101|0|50|Out
            Wool scarf|WS-220|210|60|In stock`),
    },
    Customers: {
        stats: [['Total customers', '18,204'], ['New this month', '610'], ['Returning', '42%']],
        cols: ['Name', 'Email', 'Orders', 'Spent', 'Status'],
        rows: rows(`Amira Ben Salah|amira@example.com|12|$1,480|Active
            Lucas Martin|lucas@example.com|3|$210|Active
            Sara Haddad|sara@example.com|27|$3,905|VIP
            Noah Weber|noah@example.com|1|$120|Inactive`),
    },
    Team: {
        stats: [['Members', '9'], ['Admins', '2'], ['Pending invites', '1']],
        cols: ['Name', 'Role', 'Last seen', 'Status'],
        rows: rows(`Nour Jlassi|Admin|Today|Active
            Karim Saidi|Operations|Today|Active
            Julia Novak|Support|Yesterday|Active
            Ali Ferchichi|Marketing|Never|Invited`),
    },
};

function Stats({ items }) {
    return (
        <div className="stats">
            {items.map(([label, value]) => (
                <div className="card" key={label}>
                    <span className="card__unit">{label}</span>
                    <span className="card__value">{value}</span>
                </div>
            ))}
        </div>
    );
}

/* Inventory status tags */
function StatusTag({ status }) {
    const config = {
        'In stock': {
            color: 'green',
            icon: CheckCircle2,
        },
        Low: {
            color: 'orange',
            icon: AlertTriangle,
        },
        Out: {
            color: 'red',
            icon: XCircle,
        },
    };

    const { color, icon } = config[status] || {
        color: 'gray',
        icon: null,
    };

    return (
        <Tag
            color={color}
            label={status}
            icon={icon}
        />
    );
}

function TablePage({ name }) {
    const { stats, cols, rows: data } = TABLES[name];
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('All');

    const shown = data.filter(
        (row) =>
            (status === 'All' || row.at(-1) === status) &&
            row.join(' ').toLowerCase().includes(query.toLowerCase())
    );

    const exportCsv = () => {
        const csv = [cols, ...shown]
            .map((r) => r.map((c) => `"${c}"`).join(','))
            .join('\n');

        const link = document.createElement('a');
        link.href = URL.createObjectURL(
            new Blob([csv], { type: 'text/csv' })
        );
        link.download = `${name.toLowerCase()}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
    };

    return (
        <>
            <Stats items={stats} />

            <section className="card">
                <div className="toolbar">
                    <Search
                        placeholder={`Search ${name.toLowerCase()}`}
                        value={query}
                        onChange={(e) =>
                            setQuery(e?.target ? e.target.value : e)
                        }
                    />

                    {['All', ...new Set(data.map((r) => r.at(-1)))].map((s) => (
                        <Button
                            key={s}
                            variant="secondary"
                            monochrome={true}
                            className="chip"
                            aria-pressed={s === status}
                            onClick={() => setStatus(s)}
                        >
                            {s}
                        </Button>
                    ))}

                    <Button
                        variant="secondary"
                        monochrome
                        onClick={exportCsv}
                    >
                        Export CSV
                    </Button>
                </div>

                <div className="table">
                    <table>
                        <thead>
                            <tr>
                                {cols.map((c) => (
                                    <th key={c}>{c}</th>
                                ))}
                            </tr>
                        </thead>

                        <tbody>
                            {shown.map((row) => (
                                <tr key={row[0]}>
                                    {row.map((cell, i) => (
                                        <td key={i}>
                                            {name === 'Inventory' && i === row.length - 1
                                                ? <StatusTag status={cell} />
                                                : cell}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {shown.length === 0 && (
                    <p>No matches. Clear the search or choose All.</p>
                )}
            </section>
        </>
    );
}

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const series = (name, values) => [
    {
        name,
        color: 'blue',
        data: values.map((y, i) => ({
            x: MONTHS[i],
            y,
        })),
    },
];

const REPORTS = [
    ['Orders by month', 'bar', series('Orders', [830, 910, 980, 1020, 1240, 1380])],
    ['Average order value', 'line', series('Order value', [71, 73, 72, 73, 71, 70])],
    ['New customers', 'area', series('Customers', [320, 370, 390, 420, 560, 610])],
    ['Refunds', 'bar', series('Refunds', [14, 17, 12, 19, 22, 18])],
];

function Reports() {
    return (
        <div className="reports">
            {REPORTS.map(([title, type, data]) => (
                <section className="card report" key={title}>
                    <p className="card__title">{title}</p>

                    <div className="card__chart">
                        <Chart
                            chartType={type}
                            series={data}
                            showYAxis
                        />
                    </div>
                </section>
            ))}
        </div>
    );
}

function Settings() {
    const [saved, setSaved] = useState(false);

    return (
        <form
            className="card settings"
            onSubmit={(e) => {
                e.preventDefault();
                setSaved(true);
            }}
            onChange={() => setSaved(false)}
        >
            <Input
                label="Store name"
                placeholder="Your store"
            />

            <EmailInput
                label="Support email"
                placeholder="help@yourstore.com"
            />

            {[
                'Email me about new orders',
                'Warn me when stock is low',
                'Send a weekly summary',
            ].map((label) => (
                <label key={label}>
                    <input type="checkbox" defaultChecked />
                    {' '}{label}
                </label>
            ))}

            <Button variant="primary" submit>
                Save changes
            </Button>

            {saved && (
                <p role="status">
                    Saved for this preview. Connect your API to keep changes.
                </p>
            )}
        </form>
    );
}

export default function Page({ name }) {
    if (name === 'Reports') return <Reports />;
    if (name === 'Settings') return <Settings />;

    return <TablePage name={name} />;
}
