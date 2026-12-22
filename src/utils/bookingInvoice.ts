import { formatRupiah, formatIndonesianDate } from '@/utils/formatters';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Open a clean, luxury print-ready Booking Proof & Invoice window
 * allowing clients or admins to save as PDF or print directly.
 */
export function openPrintableBookingInvoice(
  booking: any,
  settings: {
    bank_name: string;
    bank_account_number: string;
    bank_account_holder: string;
    whatsapp_number: string;
  }
): boolean {
  if (typeof window === 'undefined' || !booking) return false;

  const printWin = window.open('', '_blank', 'width=840,height=920');
  if (!printWin) return false;

  const totalAmount = Number(booking.total_amount || 0);
  const depositAmount = Number(booking.deposit_amount || 0);
  const transportCost = Number(booking.transport_cost || 0);
  const addonsTotal = Number(booking.addons_total || 0);
  const packagePrice = Number(booking.package_price_snapshot || 0);
  const computedGrandTotal =
    packagePrice > 0 ? packagePrice + addonsTotal + transportCost : totalAmount;

  const isDpPaid = booking.status === 'CONFIRMED' || booking.status === 'COMPLETED';
  const remainingAmount = isDpPaid
    ? Math.max(0, computedGrandTotal - depositAmount)
    : computedGrandTotal;
  const statusLabel = escapeHtml(booking.status);

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Bukti Reservasi - ${escapeHtml(booking.booking_code)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      background: #faf7f2;
      color: #2d2424;
      margin: 0;
      padding: 32px;
    }
    .sheet {
      max-width: 720px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #e8ddd0;
      border-radius: 18px;
      padding: 36px;
      box-shadow: 0 10px 30px rgba(74, 62, 61, 0.08);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #f3ece2;
      padding-bottom: 20px;
      margin-bottom: 24px;
    }
    .brand-title {
      font-family: Georgia, serif;
      font-size: 26px;
      margin: 0;
      color: #2d2424;
      letter-spacing: 0.5px;
    }
    .brand-sub {
      font-size: 11px;
      letter-spacing: 2px;
      text-transform: uppercase;
      color: #a68244;
      margin-top: 4px;
    }
    .doc-meta { text-align: right; }
    .code {
      font-family: monospace;
      font-size: 18px;
      font-weight: 700;
      color: #2d2424;
    }
    .badge {
      display: inline-block;
      margin-top: 6px;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      background: ${isDpPaid ? '#dcfce7' : '#fbf8f2'};
      color: ${isDpPaid ? '#166534' : '#8a6832'};
      border: 1px solid ${isDpPaid ? '#86efac' : '#eadec2'};
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 24px;
      font-size: 13px;
    }
    .box {
      background: #fbf9f6;
      border: 1px solid #f3ece2;
      border-radius: 12px;
      padding: 14px;
    }
    .label {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #7e6d68;
      margin-bottom: 4px;
    }
    .value { font-weight: 600; color: #2d2424; line-height: 1.45; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
      font-size: 13px;
    }
    th {
      text-align: left;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #7e6d68;
      border-bottom: 1px solid #e8ddd0;
      padding: 10px 8px;
    }
    td {
      padding: 12px 8px;
      border-bottom: 1px solid #f3ece2;
    }
    .num { text-align: right; font-weight: 600; }
    .summary {
      background: #fbf8f2;
      border: 1px solid #eadec2;
      border-radius: 12px;
      padding: 16px;
      font-size: 13px;
    }
    .summary-row {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
    }
    .summary-total {
      border-top: 1px solid #eadec2;
      padding-top: 10px;
      margin-top: 8px;
      font-size: 15px;
      font-weight: 700;
      color: #8a6832;
    }
    .footer {
      margin-top: 26px;
      padding-top: 16px;
      border-top: 1px dashed #d9c8b5;
      font-size: 11px;
      color: #7e6d68;
      display: flex;
      justify-content: space-between;
      gap: 16px;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .sheet { box-shadow: none; border: none; padding: 12px; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <h1 class="brand-title">Dita Henna Art</h1>
        <div class="brand-sub">Bukti Reservasi &amp; Rincian Biaya</div>
      </div>
      <div class="doc-meta">
        <div class="code">${escapeHtml(booking.booking_code)}</div>
        <div class="badge">${statusLabel}</div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <div class="label">Data Klien</div>
        <div class="value">${escapeHtml(booking.customer_name)}</div>
        <div>WhatsApp: ${escapeHtml(booking.customer_whatsapp)}</div>
        ${booking.customer_email ? `<div>Email: ${escapeHtml(booking.customer_email)}</div>` : ''}
      </div>
      <div class="box">
        <div class="label">Jadwal &amp; Lokasi Acara</div>
        <div class="value">${escapeHtml(formatIndonesianDate(booking.event_date))} • ${escapeHtml(booking.event_time)} WITA</div>
        <div>${escapeHtml(booking.event_type)}</div>
        <div>${escapeHtml(booking.event_address)}, ${escapeHtml(booking.event_city)}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Deskripsi Layanan</th>
          <th class="num">Nominal</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${escapeHtml(booking.package_name_snapshot)}</td>
          <td class="num">${escapeHtml(formatRupiah(packagePrice))}</td>
        </tr>
        ${
          addonsTotal > 0
            ? `<tr>
                <td>Layanan Tambahan (Bridesmaid / Telapak Tangan)</td>
                <td class="num">${escapeHtml(formatRupiah(addonsTotal))}</td>
              </tr>`
            : ''
        }
        <tr>
          <td>Biaya Transportasi (${escapeHtml(booking.event_city)})</td>
          <td class="num">${transportCost > 0 ? escapeHtml(formatRupiah(transportCost)) : 'Sesuai Konfirmasi Admin'}</td>
        </tr>
      </tbody>
    </table>

    <div class="summary">
      <div class="summary-row">
        <span>Total Estimasi Layanan</span>
        <strong>${escapeHtml(formatRupiah(computedGrandTotal))}</strong>
      </div>
      <div class="summary-row">
        <span>Down Payment (DP) ${isDpPaid ? '— TERVERIFIKASI' : '(Sesuai Kesepakatan Admin)'}</span>
        <strong>${isDpPaid ? escapeHtml(formatRupiah(depositAmount)) : 'Menunggu DP'}</strong>
      </div>
      <div class="summary-row summary-total">
        <span>Sisa Pelunasan saat Acara</span>
        <span>${escapeHtml(formatRupiah(remainingAmount))}</span>
      </div>
    </div>

    <div class="footer">
      <div>
        <strong>Rekening Resmi:</strong><br/>
        ${escapeHtml(settings.bank_name)} • ${escapeHtml(settings.bank_account_number)} (a.n. ${escapeHtml(settings.bank_account_holder)})
      </div>
      <div style="text-align:right">
        Dicetak pada ${escapeHtml(formatIndonesianDate(new Date()))}<br/>
        WhatsApp Admin: +${escapeHtml(settings.whatsapp_number)}
      </div>
    </div>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  return true;
}
