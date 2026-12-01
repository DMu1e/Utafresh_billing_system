const db = require('../config/database');

function pad(value) {
    return String(value).padStart(2, '0');
}

function monthName(month) {
    const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return names[month - 1] || 'Unknown';
}

function getPeriodConfig(period = 'monthly', month, year) {
    const normalized = String(period || 'monthly').toLowerCase();

    if (normalized === 'all' || normalized === 'all-time' || normalized === 'all_time') {
        return {
            period: 'all',
            label: 'All Time',
            billClause: '',
            billParams: [],
            paymentClause: '',
            paymentParams: [],
            readingClause: '',
            readingParams: [],
        };
    }

    if (normalized === 'yearly') {
        const targetYear = Number(year);
        if (!targetYear) {
            throw new Error('Year is required for yearly reports.');
        }

        const startDate = `${targetYear}-01-01`;
        const endDate = `${targetYear}-12-31`;

        return {
            period: 'yearly',
            label: `Yearly Report — ${targetYear}`,
            billClause: ' AND b.billing_year = ?',
            billParams: [targetYear],
            paymentClause: ' AND date(p.payment_date) BETWEEN date(?) AND date(?)',
            paymentParams: [startDate, endDate],
            readingClause: ' AND date(mr.reading_date) BETWEEN date(?) AND date(?)',
            readingParams: [startDate, endDate],
        };
    }

    const targetMonth = Number(month);
    const targetYear = Number(year);
    if (!targetMonth || !targetYear) {
        throw new Error('Month and year are required for monthly reports.');
    }

    const startDate = `${targetYear}-${pad(targetMonth)}-01`;
    const endDate = new Date(targetYear, targetMonth, 0).toISOString().slice(0, 10);

    return {
        period: 'monthly',
        label: `Monthly Report — ${monthName(targetMonth)} ${targetYear}`,
        billClause: ' AND b.billing_month = ? AND b.billing_year = ?',
        billParams: [targetMonth, targetYear],
        paymentClause: ' AND date(p.payment_date) BETWEEN date(?) AND date(?)',
        paymentParams: [startDate, endDate],
        readingClause: ' AND date(mr.reading_date) BETWEEN date(?) AND date(?)',
        readingParams: [startDate, endDate],
    };
}

function buildClientReportData({ tenantId, period = 'monthly', month, year }) {
    const tenant = db.prepare(`
        SELECT t.*,
               (SELECT reading_value FROM meter_readings WHERE tenant_id = t.id ORDER BY reading_date DESC, id DESC LIMIT 1) as latest_reading,
               (SELECT reading_date FROM meter_readings WHERE tenant_id = t.id ORDER BY reading_date DESC, id DESC LIMIT 1) as latest_reading_date,
               (SELECT COALESCE(SUM(total_amount), 0) FROM bills WHERE tenant_id = t.id) as total_billed_all_time,
               (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE tenant_id = t.id) as total_paid_all_time
        FROM tenants t
        WHERE t.id = ?
    `).get(tenantId);

    if (!tenant) {
        return null;
    }

    const periodConfig = getPeriodConfig(period, month, year);

    const bills = db.prepare(`
        SELECT b.*, COALESCE((SELECT SUM(amount) FROM payments p WHERE p.bill_id = b.id), 0) as total_paid,
               (b.total_amount - COALESCE((SELECT SUM(amount) FROM payments p WHERE p.bill_id = b.id), 0)) as balance
        FROM bills b
        WHERE b.tenant_id = ?${periodConfig.billClause}
        ORDER BY b.billing_year DESC, b.billing_month DESC, b.id DESC
    `).all(tenantId, ...periodConfig.billParams);

    const payments = db.prepare(`
        SELECT p.*, b.billing_month, b.billing_year, b.total_amount as bill_amount, b.status as bill_status,
               u.name as recorded_by_name
        FROM payments p
        JOIN bills b ON p.bill_id = b.id
        LEFT JOIN users u ON p.recorded_by = u.id
        WHERE p.tenant_id = ?${periodConfig.paymentClause}
        ORDER BY p.payment_date DESC, p.id DESC
    `).all(tenantId, ...periodConfig.paymentParams);

    const readings = db.prepare(`
        SELECT mr.*, u.name as recorded_by_name
        FROM meter_readings mr
        LEFT JOIN users u ON mr.recorded_by = u.id
        WHERE mr.tenant_id = ?${periodConfig.readingClause}
        ORDER BY mr.reading_date DESC, mr.id DESC
    `).all(tenantId, ...periodConfig.readingParams);

    const totalExpected = bills.reduce((sum, bill) => sum + Number(bill.total_amount || 0), 0);
    const totalPaid = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

    return {
        tenant,
        reportPeriod: periodConfig.period,
        reportLabel: periodConfig.label,
        summary: {
            billCount: bills.length,
            paymentCount: payments.length,
            readingCount: readings.length,
            totalExpected,
            totalPaid,
            balance: totalExpected - totalPaid,
        },
        bills,
        payments,
        readings,
    };
}

module.exports = {
    buildClientReportData,
    getPeriodConfig,
};