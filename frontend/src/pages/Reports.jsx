import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { Download, FileText, RefreshCw, Search } from 'lucide-react';
import { downloadExcel } from '../utils/exportExcel';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function Reports() {
    const [tenants, setTenants] = useState([]);
    const [loadingTenants, setLoadingTenants] = useState(true);
    const [loadingReport, setLoadingReport] = useState(false);
    const [tenantId, setTenantId] = useState('');
    const [period, setPeriod] = useState('monthly');
    const [month, setMonth] = useState(new Date().getMonth() + 1);
    const [year, setYear] = useState(new Date().getFullYear());
    const [report, setReport] = useState(null);
    const [search, setSearch] = useState('');

    useEffect(() => {
        api.get('/tenants')
            .then((res) => setTenants(res.data.data || []))
            .catch(() => toast.error('Failed to load tenants'))
            .finally(() => setLoadingTenants(false));
    }, []);

    const filteredTenants = useMemo(() => {
        if (!search.trim()) return tenants;
        const term = search.toLowerCase();
        return tenants.filter((tenant) =>
            [tenant.name, tenant.meter_number, tenant.unit_number, tenant.property_name]
                .filter(Boolean)
                .some((value) => String(value).toLowerCase().includes(term))
        );
    }, [tenants, search]);

    const selectedTenant = tenants.find((tenant) => String(tenant.id) === String(tenantId));

    const periodLabel = period === 'monthly'
        ? `${months[month - 1]} ${year}`
        : period === 'yearly'
            ? `${year}`
            : 'All Time';

    const fetchReport = async () => {
        if (!tenantId) {
            toast.error('Please select a tenant first');
            return;
        }

        setLoadingReport(true);
        try {
            const params = { tenant_id: tenantId, period };
            if (period === 'monthly') {
                params.month = month;
                params.year = year;
            } else if (period === 'yearly') {
                params.year = year;
            }

            const res = await api.get('/reports/client', { params });
            setReport(res.data.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load report');
            setReport(null);
        } finally {
            setLoadingReport(false);
        }
    };

    const handleDownload = () => {
        if (!tenantId) {
            toast.error('Please select a tenant first');
            return;
        }

        const params = { tenant_id: tenantId, period };
        if (period === 'monthly') {
            params.month = month;
            params.year = year;
        } else if (period === 'yearly') {
            params.year = year;
        }

        const safeName = (selectedTenant?.name || 'client').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
        const suffix = period === 'monthly'
            ? `${year}_${String(month).padStart(2, '0')}`
            : period === 'yearly'
                ? `${year}`
                : 'all_time';

        downloadExcel('/exports/client-report', params, `${safeName}_report_${suffix}.xlsx`);
    };

    return (
        <div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
                    <p className="text-sm text-gray-500 mt-1">Generate a full client report for a selected period and download it if needed.</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleDownload}
                        disabled={!tenantId}
                        className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50 transition"
                    >
                        <Download size={16} /> Download Excel
                    </button>
                    <button
                        onClick={fetchReport}
                        disabled={loadingReport || !tenantId}
                        className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition"
                    >
                        <FileText size={16} />
                        {loadingReport ? 'Generating...' : 'Generate Report'}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 xl:col-span-1">
                    <h2 className="text-lg font-semibold text-gray-900 mb-4">Report Filters</h2>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Search Tenant</label>
                            <div className="relative">
                                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Name, meter, unit, property"
                                    className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Tenant</label>
                            <select
                                value={tenantId}
                                onChange={(e) => setTenantId(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                            >
                                <option value="">Select a tenant</option>
                                {loadingTenants ? (
                                    <option disabled>Loading tenants...</option>
                                ) : (
                                    filteredTenants.map((tenant) => (
                                        <option key={tenant.id} value={tenant.id}>
                                            {tenant.name} {tenant.unit_number ? `- Unit ${tenant.unit_number}` : ''}
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Report Type</label>
                            <select
                                value={period}
                                onChange={(e) => setPeriod(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                            >
                                <option value="monthly">Monthly</option>
                                <option value="yearly">Yearly</option>
                                <option value="all">All Time</option>
                            </select>
                        </div>

                        {period === 'monthly' && (
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
                                    <select
                                        value={month}
                                        onChange={(e) => setMonth(Number(e.target.value))}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                    >
                                        {months.map((name, index) => (
                                            <option key={name} value={index + 1}>{name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Year</label>
                                    <input
                                        type="number"
                                        value={year}
                                        onChange={(e) => setYear(Number(e.target.value))}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                    />
                                </div>
                            </div>
                        )}

                        {period === 'yearly' && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Year</label>
                                <input
                                    type="number"
                                    value={year}
                                    onChange={(e) => setYear(Number(e.target.value))}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                            </div>
                        )}

                        <button
                            onClick={fetchReport}
                            disabled={loadingReport || !tenantId}
                            className="w-full flex items-center justify-center gap-2 bg-gray-900 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-800 disabled:opacity-50 transition"
                        >
                            <RefreshCw size={16} />
                            {loadingReport ? 'Generating Report...' : 'Load Report'}
                        </button>
                    </div>
                </div>

                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 xl:col-span-2">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900">Client Summary</h2>
                            <p className="text-sm text-gray-500">{report ? report.reportLabel : 'Select a tenant and generate a report'}</p>
                        </div>
                        {report && (
                            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 capitalize">
                                {report.tenant.status}
                            </span>
                        )}
                    </div>

                    {!report ? (
                        <div className="border border-dashed border-gray-200 rounded-xl p-10 text-center text-gray-500">
                            Generate a report to see the tenant overview, billing history, payments, and meter readings.
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="bg-gray-50 rounded-lg p-4">
                                    <p className="text-xs text-gray-500">Total Expected</p>
                                    <p className="text-lg font-bold text-gray-900">KES {report.summary.totalExpected.toLocaleString()}</p>
                                </div>
                                <div className="bg-gray-50 rounded-lg p-4">
                                    <p className="text-xs text-gray-500">Total Paid</p>
                                    <p className="text-lg font-bold text-green-600">KES {report.summary.totalPaid.toLocaleString()}</p>
                                </div>
                                <div className="bg-gray-50 rounded-lg p-4">
                                    <p className="text-xs text-gray-500">Balance</p>
                                    <p className="text-lg font-bold text-red-600">KES {report.summary.balance.toLocaleString()}</p>
                                </div>
                                <div className="bg-gray-50 rounded-lg p-4">
                                    <p className="text-xs text-gray-500">Readings</p>
                                    <p className="text-lg font-bold text-gray-900">{report.summary.readingCount}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                <div className="border rounded-lg p-4">
                                    <p className="text-xs uppercase tracking-wide text-gray-400 mb-3">Tenant Details</p>
                                    <div className="space-y-2 text-gray-700">
                                        <p><span className="font-medium">Name:</span> {report.tenant.name}</p>
                                        <p><span className="font-medium">Phone:</span> {report.tenant.phone_number}</p>
                                        <p><span className="font-medium">Meter:</span> {report.tenant.meter_number}</p>
                                        <p><span className="font-medium">Unit:</span> {report.tenant.unit_number}</p>
                                        <p><span className="font-medium">Property:</span> {report.tenant.property_name || '—'}</p>
                                        <p><span className="font-medium">Move-in Date:</span> {report.tenant.move_in_date}</p>
                                        <p><span className="font-medium">Latest Reading:</span> {report.tenant.latest_reading ?? '—'}</p>
                                        <p><span className="font-medium">Latest Reading Date:</span> {report.tenant.latest_reading_date || '—'}</p>
                                    </div>
                                </div>

                                <div className="border rounded-lg p-4">
                                    <p className="text-xs uppercase tracking-wide text-gray-400 mb-3">Report Overview</p>
                                    <div className="space-y-2 text-gray-700">
                                        <p><span className="font-medium">Report Type:</span> {report.reportPeriod}</p>
                                        <p><span className="font-medium">Bills:</span> {report.summary.billCount}</p>
                                        <p><span className="font-medium">Payments:</span> {report.summary.paymentCount}</p>
                                        <p><span className="font-medium">All Time Billed:</span> KES {Number(report.tenant.total_billed_all_time || 0).toLocaleString()}</p>
                                        <p><span className="font-medium">All Time Paid:</span> KES {Number(report.tenant.total_paid_all_time || 0).toLocaleString()}</p>
                                        <p><span className="font-medium">Report Period:</span> {periodLabel}</p>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h3 className="font-semibold text-gray-900 mb-3">Bills in Period</h3>
                                <div className="overflow-x-auto border rounded-lg">
                                    <table className="w-full text-sm">
                                        <thead className="bg-gray-50">
                                            <tr>
                                                <th className="text-left px-4 py-3 font-medium text-gray-600">Period</th>
                                                <th className="text-right px-4 py-3 font-medium text-gray-600">Units</th>
                                                <th className="text-right px-4 py-3 font-medium text-gray-600">Amount</th>
                                                <th className="text-right px-4 py-3 font-medium text-gray-600">Paid</th>
                                                <th className="text-right px-4 py-3 font-medium text-gray-600">Balance</th>
                                                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {report.bills.length === 0 ? (
                                                <tr>
                                                    <td colSpan="6" className="px-4 py-6 text-center text-gray-400">No bills found for this period.</td>
                                                </tr>
                                            ) : report.bills.map((bill) => (
                                                <tr key={bill.id} className="border-t">
                                                    <td className="px-4 py-3">{months[bill.billing_month - 1]} {bill.billing_year}</td>
                                                    <td className="px-4 py-3 text-right">{bill.units_consumed}</td>
                                                    <td className="px-4 py-3 text-right">KES {Number(bill.total_amount || 0).toLocaleString()}</td>
                                                    <td className="px-4 py-3 text-right text-green-600">KES {Number(bill.total_paid || 0).toLocaleString()}</td>
                                                    <td className="px-4 py-3 text-right text-red-600">KES {Number(bill.balance || 0).toLocaleString()}</td>
                                                    <td className="px-4 py-3 capitalize">{bill.status}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div>
                                <h3 className="font-semibold text-gray-900 mb-3">Payments in Period</h3>
                                <div className="overflow-x-auto border rounded-lg">
                                    <table className="w-full text-sm">
                                        <thead className="bg-gray-50">
                                            <tr>
                                                <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                                                <th className="text-right px-4 py-3 font-medium text-gray-600">Amount</th>
                                                <th className="text-left px-4 py-3 font-medium text-gray-600">Method</th>
                                                <th className="text-left px-4 py-3 font-medium text-gray-600">Reference</th>
                                                <th className="text-left px-4 py-3 font-medium text-gray-600">Recorded By</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {report.payments.length === 0 ? (
                                                <tr>
                                                    <td colSpan="5" className="px-4 py-6 text-center text-gray-400">No payments found for this period.</td>
                                                </tr>
                                            ) : report.payments.map((payment) => (
                                                <tr key={payment.id} className="border-t">
                                                    <td className="px-4 py-3">{payment.payment_date}</td>
                                                    <td className="px-4 py-3 text-right">KES {Number(payment.amount || 0).toLocaleString()}</td>
                                                    <td className="px-4 py-3 capitalize">{payment.payment_method}</td>
                                                    <td className="px-4 py-3">{payment.reference_number || '—'}</td>
                                                    <td className="px-4 py-3">{payment.recorded_by_name || '—'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div>
                                <h3 className="font-semibold text-gray-900 mb-3">Meter Readings in Period</h3>
                                <div className="overflow-x-auto border rounded-lg">
                                    <table className="w-full text-sm">
                                        <thead className="bg-gray-50">
                                            <tr>
                                                <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                                                <th className="text-right px-4 py-3 font-medium text-gray-600">Reading</th>
                                                <th className="text-left px-4 py-3 font-medium text-gray-600">Notes</th>
                                                <th className="text-left px-4 py-3 font-medium text-gray-600">Recorded By</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {report.readings.length === 0 ? (
                                                <tr>
                                                    <td colSpan="4" className="px-4 py-6 text-center text-gray-400">No readings found for this period.</td>
                                                </tr>
                                            ) : report.readings.map((reading) => (
                                                <tr key={reading.id} className="border-t">
                                                    <td className="px-4 py-3">{reading.reading_date}</td>
                                                    <td className="px-4 py-3 text-right">{reading.reading_value}</td>
                                                    <td className="px-4 py-3">{reading.notes || '—'}</td>
                                                    <td className="px-4 py-3">{reading.recorded_by_name || '—'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}