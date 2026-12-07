/* The backend has no payslip PDF endpoint, so payslips are printed (or saved as PDF from the
 * browser's print dialog) from a self-contained HTML document built from the payslip API data. */
import type { Payslip } from '@/api/payroll'
import { fmtDate } from '@/lib/utils'

import { fmtDays, fmtMoney } from './utils'

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

/** Only http(s) / data: image URLs are allowed into the printed document. */
const safeUrl = (u?: string | null) => (u && /^(https?:|data:image\/)/i.test(u) ? u : '')

export function payslipHtml(slip: Payslip): string {
  const cur = slip.currency
  const m = (v: string | number) => esc(fmtMoney(v, cur))
  const info = slip.employee_info ?? {}
  const company = slip.company
  const earnings = slip.lines.filter((l) => l.kind === 'earning')
  const deductions = slip.lines.filter((l) => l.kind === 'deduction')
  const rows = Math.max(earnings.length, deductions.length)
  const pairs = Array.from({ length: rows }, (_, i) => {
    const e = earnings[i]
    const d = deductions[i]
    return `<tr><td>${e ? esc(e.name) : ''}</td><td class="num">${e ? m(e.amount) : ''}</td><td>${d ? esc(d.name) : ''}</td><td class="num">${d ? m(d.amount) : ''}</td></tr>`
  }).join('')
  const details: [string, string | null | undefined][] = [
    ['Employee', info.full_name || slip.employee_detail?.full_name],
    ['Employee code', info.employee_code || slip.employee_detail?.employee_code],
    ['Designation', info.designation],
    ['Department', info.department],
    ['Location', info.location],
    ['Date of joining', info.date_joined ? fmtDate(info.date_joined) : ''],
    ['Bank', info.bank_name],
    ['Account', info.account_masked],
    ['IFSC / SWIFT', info.ifsc],
    ['PAN / tax id', info.pan],
  ]
  const detailHtml = details.filter(([, v]) => v).map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')
  const employer = slip.employer_lines.length
    ? `<h3>Employer contributions (not part of take-home)</h3><table><tbody>${slip.employer_lines.map((l) => `<tr><td>${esc(l.name)}</td><td class="num">${m(l.amount)}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td class="num">${m(slip.employer_contributions)}</td></tr></tbody></table>`
    : ''
  const tds = slip.meta?.tds
  const tdsHtml = tds
    ? `<p class="note">Income tax is an estimate under the ${esc(tds.regime)} regime: projected annual income ${m(tds.projected_annual_income)}, standard deduction ${m(tds.standard_deduction)}, taxable income ${m(tds.taxable_income)}, annual tax ${m(tds.annual_tax)}.</p>`
    : ''
  const logo = safeUrl(company?.logo)

  return `<!doctype html><html><head><meta charset="utf-8"><title>Payslip ${esc(slip.period_label)} - ${esc(info.full_name || slip.employee_detail?.full_name)}</title>
<style>
*{box-sizing:border-box}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0f172a;margin:32px;font-size:13px}
.head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:16px}
.head img{max-height:48px;max-width:160px;margin-bottom:6px}.head h1{font-size:18px;margin:0}.head p{margin:2px 0;color:#475569;white-space:pre-line}
.title{text-align:right}.title h2{margin:0;font-size:16px}.title p{margin:2px 0;color:#475569}
.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px 24px;margin-bottom:16px}.grid div{display:flex;justify-content:space-between;border-bottom:1px dotted #cbd5e1;padding:3px 0}.grid span{color:#64748b}
.days{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #e2e8f0;margin-bottom:16px}.days div{padding:8px;text-align:center;border-right:1px solid #e2e8f0}.days div:last-child{border-right:0}.days span{display:block;color:#64748b;font-size:11px}.days b{font-size:15px}
table{width:100%;border-collapse:collapse;margin-bottom:12px}th,td{padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:left}th{background:#f1f5f9;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#475569}
.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.tot td{font-weight:600;background:#f8fafc}
.net{display:flex;justify-content:space-between;align-items:center;border:2px solid #0f172a;padding:10px 14px;margin:8px 0 16px;font-size:15px}.net b{font-size:20px;font-variant-numeric:tabular-nums}
h3{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#475569;margin:16px 0 6px}.note{color:#64748b;font-size:11px}
@media print{body{margin:12mm}}
</style></head><body>
<div class="head"><div>${logo ? `<img src="${esc(logo)}" alt="">` : ''}<h1>${esc(company?.name ?? '')}</h1>${company?.address ? `<p>${esc(company.address)}</p>` : ''}</div>
<div class="title"><h2>Payslip</h2><p>${esc(slip.period_label)}</p>${slip.payment_date ? `<p>Paid on ${esc(fmtDate(slip.payment_date))}</p>` : ''}</div></div>
<div class="grid">${detailHtml}</div>
<div class="days"><div><span>Days in month</span><b>${esc(fmtDays(slip.days_in_month))}</b></div><div><span>Days employed</span><b>${esc(fmtDays(slip.working_days))}</b></div><div><span>Loss of pay days</span><b>${esc(fmtDays(slip.lop_days))}</b></div><div><span>Paid days</span><b>${esc(fmtDays(slip.paid_days))}</b></div></div>
<table><thead><tr><th>Earnings</th><th class="num">Amount</th><th>Deductions</th><th class="num">Amount</th></tr></thead><tbody>${pairs}
<tr class="tot"><td>Gross earnings</td><td class="num">${m(slip.gross_earnings)}</td><td>Total deductions</td><td class="num">${m(slip.total_deductions)}</td></tr></tbody></table>
<div class="net"><span>Net pay</span><b>${m(slip.net_pay)}</b></div>
${employer}
<p class="note">Annual CTC: ${m(slip.annual_ctc)}</p>
${tdsHtml}
<p class="note">This is a computer-generated payslip and does not require a signature.</p>
</body></html>`
}

/** Open the payslip in a new window and show the print dialog (Save as PDF is available there). */
export function printPayslip(slip: Payslip): boolean {
  const w = window.open('', '_blank')
  if (!w) return false
  w.opener = null
  w.document.open()
  w.document.write(payslipHtml(slip))
  w.document.close()
  const images = Array.from(w.document.images)
  const ready = Promise.all(images.map((img) => (img.complete ? Promise.resolve() : new Promise<void>((res) => { img.onload = () => res(); img.onerror = () => res() }))))
  const timeout = new Promise<void>((res) => setTimeout(res, 1500))
  void Promise.race([ready, timeout]).then(() => {
    w.focus()
    w.print()
  })
  return true
}
