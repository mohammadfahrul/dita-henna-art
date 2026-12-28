import { formatRupiah, formatIndonesianDate } from '@/utils/formatters';

function getStatusBadgeConfig(status: string): {
  label: string;
  bg: string;
  border: string;
  text: string;
} {
  switch (status) {
    case 'CONFIRMED':
      return {
        label: 'TERKONFIRMASI RESMI',
        bg: '#ECFDF5',
        border: '#A7F3D0',
        text: '#065F46',
      };
    case 'COMPLETED':
      return {
        label: 'ACARA SELESAI',
        bg: '#F0FDF4',
        border: '#BBF7D0',
        text: '#166534',
      };
    case 'DP_VERIFICATION':
      return {
        label: 'VERIFIKASI BUKTI DP',
        bg: '#F5F3FF',
        border: '#DDD6FE',
        text: '#5B21B6',
      };
    case 'APPROVED':
      return {
        label: 'DISETUJUI • MENUNGGU DP',
        bg: '#FFFBEB',
        border: '#FDE68A',
        text: '#92400E',
      };
    default:
      return {
        label: 'MENUNGGU KONFIRMASI ADMIN',
        bg: '#FBF8F2',
        border: '#E5D3B3',
        text: '#8A6832',
      };
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = String(text || '').trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ') !== lines.join(' ')) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, -1)}…` : `${last}…`;
  }
  return lines;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Generate and download an aesthetic, luxury PNG reservation schedule card
 * matching Dita Henna Art's ivory, champagne, taupe, and gold palette.
 */
export async function downloadBookingScheduleCard(
  booking: any,
  settings: {
    brand_logo?: string;
    whatsapp_number?: string;
  }
): Promise<boolean> {
  if (typeof window === 'undefined' || !booking) return false;

  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
  } catch {
    // ignore font readiness errors
  }

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // 1. Luxury Ivory-Champagne Radial Backdrop
  const bgGrad = ctx.createRadialGradient(W / 2, H * 0.25, 80, W / 2, H * 0.5, H * 0.85);
  bgGrad.addColorStop(0, '#FFFDF9');
  bgGrad.addColorStop(0.55, '#FAF7F2');
  bgGrad.addColorStop(1, '#EFE5D6');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient gold glow
  const glow = ctx.createRadialGradient(W * 0.85, H * 0.12, 10, W * 0.85, H * 0.12, 340);
  glow.addColorStop(0, 'rgba(197, 168, 128, 0.16)');
  glow.addColorStop(1, 'rgba(197, 168, 128, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 2. Outer & Inner Editorial Hairline Frames
  ctx.strokeStyle = 'rgba(197, 168, 128, 0.55)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 36);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(197, 168, 128, 0.28)';
  ctx.lineWidth = 1.25;
  drawRoundedRect(ctx, 58, 58, W - 116, H - 116, 28);
  ctx.stroke();

  // Corner diamond accents
  const corners = [
    [58, 58],
    [W - 58, 58],
    [58, H - 58],
    [W - 58, H - 58],
  ];
  ctx.fillStyle = '#C5A880';
  for (const [cx, cy] of corners) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }

  // 3. Brand Logo Medallion
  const logoImg =
    (settings.brand_logo ? await loadImageSafe(settings.brand_logo) : null) ||
    (await loadImageSafe('/icon-192.png'));

  const logoCenterX = W / 2;
  const logoCenterY = 154;
  const logoRadius = 52;

  ctx.save();
  ctx.shadowColor = 'rgba(74, 62, 61, 0.12)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(logoCenterX, logoCenterY, logoRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#C5A880';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(logoCenterX, logoCenterY, logoRadius + 5, 0, Math.PI * 2);
  ctx.stroke();

  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(logoCenterX, logoCenterY, logoRadius - 4, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(
      logoImg,
      logoCenterX - (logoRadius - 4),
      logoCenterY - (logoRadius - 4),
      (logoRadius - 4) * 2,
      (logoRadius - 4) * 2
    );
    ctx.restore();
  }

  // Brand Title & Subtitle
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2D2424';
  ctx.font = '600 44px "Cormorant Garamond", "Playfair Display", Georgia, serif';
  ctx.fillText('Dita Henna Art', W / 2, 260);

  ctx.fillStyle = '#9A7B4F';
  ctx.font = '600 17px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.fillText('BRIDAL & EVENT STUDIO', W / 2, 294);

  // Ornamental Divider
  const divY = 328;
  ctx.strokeStyle = 'rgba(197, 168, 128, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 140, divY);
  ctx.lineTo(W / 2 - 18, divY);
  ctx.moveTo(W / 2 + 18, divY);
  ctx.lineTo(W / 2 + 140, divY);
  ctx.stroke();

  ctx.save();
  ctx.translate(W / 2, divY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#C5A880';
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();

  // 4. Status Pill & Booking Code
  const badge = getStatusBadgeConfig(booking.status);
  ctx.font = '700 18px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  const badgeTextW = ctx.measureText(badge.label).width;
  const badgeW = badgeTextW + 52;
  const badgeH = 42;
  const badgeX = (W - badgeW) / 2;
  const badgeY = 364;

  ctx.fillStyle = badge.bg;
  ctx.strokeStyle = badge.border;
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 21);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = badge.text;
  ctx.fillText(badge.label, W / 2, badgeY + 27);

  ctx.fillStyle = '#6D5D5C';
  ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(String(booking.booking_code || '').toUpperCase(), W / 2, 444);

  // 5. Client Name Highlight
  ctx.fillStyle = '#8A6832';
  ctx.font = '500 20px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.fillText('Kartu Jadwal Reservasi Untuk', W / 2, 502);

  ctx.fillStyle = '#2D2424';
  ctx.font = '600 54px "Cormorant Garamond", "Playfair Display", Georgia, serif';
  const nameLines = wrapTextLines(ctx, booking.customer_name || 'Calon Pengantin', W - 200, 1);
  ctx.fillText(nameLines[0] || '', W / 2, 566);

  // 6. Main Details White Card
  const cardX = 104;
  const cardY = 612;
  const cardW = W - 208;
  const cardH = 420;

  ctx.save();
  ctx.shadowColor = 'rgba(74, 62, 61, 0.06)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(218, 200, 174, 0.85)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.stroke();

  const detailItems = [
    {
      label: 'PAKET LAYANAN',
      value: booking.package_name_snapshot || 'Paket Henna Art',
    },
    {
      label: 'TANGGAL & WAKTU ACARA',
      value: `${formatIndonesianDate(booking.event_date)} • Pukul ${booking.event_time || '-'} WITA`,
    },
    {
      label: 'JENIS ACARA',
      value: booking.event_type || '-',
    },
    {
      label: 'LOKASI ACARA',
      value: `${booking.event_address ? `${booking.event_address}, ` : ''}${booking.event_city || ''}`,
    },
  ];

  let curY = cardY + 56;
  const innerPadX = cardX + 44;
  const innerMaxW = cardW - 88;

  detailItems.forEach((item, index) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9A7B4F';
    ctx.font = '700 15px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(item.label, innerPadX, curY);

    ctx.fillStyle = '#2D2424';
    ctx.font = '600 23px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    const lines = wrapTextLines(ctx, item.value, innerMaxW, index === 3 ? 2 : 1);
    lines.forEach((line, li) => {
      ctx.fillText(line, innerPadX, curY + 32 + li * 28);
    });

    const rowHeight = index === 3 && lines.length > 1 ? 106 : 92;
    if (index < detailItems.length - 1) {
      ctx.strokeStyle = 'rgba(232, 221, 208, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(innerPadX, curY + rowHeight - 24);
      ctx.lineTo(cardX + cardW - 44, curY + rowHeight - 24);
      ctx.stroke();
    }
    curY += rowHeight;
  });

  // 7. Payment Summary Strip
  const pkgPrice = Number(booking.package_price_snapshot || 0);
  const addonsTotal = Number(booking.addons_total || 0);
  const transportCost = Number(booking.transport_cost || 0);
  const totalAmount = pkgPrice > 0 ? pkgPrice + addonsTotal + transportCost : Number(booking.total_amount || 0);
  const depositAmount = Number(booking.deposit_amount || 0);
  const isDpPaid = booking.status === 'CONFIRMED' || booking.status === 'COMPLETED';
  const remainingAmount = isDpPaid ? Math.max(0, totalAmount - depositAmount) : totalAmount;

  const sumX = 104;
  const sumY = 1062;
  const sumW = W - 208;
  const sumH = 132;

  ctx.fillStyle = '#2D2424';
  drawRoundedRect(ctx, sumX, sumY, sumW, sumH, 24);
  ctx.fill();

  const colW = sumW / 3;
  const summaryCols = [
    { label: 'TOTAL BIAYA', value: formatRupiah(totalAmount), color: '#FAF7F2' },
    {
      label: isDpPaid ? 'DP TERBAYAR' : 'DOWN PAYMENT',
      value: isDpPaid ? formatRupiah(depositAmount) : 'Menunggu DP',
      color: '#6EE7B7',
    },
    { label: 'SISA PELUNASAN', value: formatRupiah(remainingAmount), color: '#E5C697' },
  ];

  summaryCols.forEach((col, i) => {
    const cx = sumX + colW * i + colW / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#A89B96';
    ctx.font = '600 14px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(col.label, cx, sumY + 46);

    ctx.fillStyle = col.color;
    ctx.font = '700 26px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(col.value, cx, sumY + 88);

    if (i < 2) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sumX + colW * (i + 1), sumY + 26);
      ctx.lineTo(sumX + colW * (i + 1), sumY + sumH - 26);
      ctx.stroke();
    }
  });

  // 8. Footer Note
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7A6C6A';
  ctx.font = '400 17px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  const waText = settings.whatsapp_number ? ` • WhatsApp: +${settings.whatsapp_number}` : '';
  ctx.fillText(`Simpan kartu ini sebagai pengingat jadwal Anda${waText}`, W / 2, 1254);

  // Trigger PNG Download
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = `Kartu-Jadwal-${booking.booking_code || 'DitaHennaArt'}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return true;
}
