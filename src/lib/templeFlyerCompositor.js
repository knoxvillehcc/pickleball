/**
 * ═══════════════════════════════════════════════════════════════════
 * templeFlyerCompositor.js
 * High-Resolution (1080×1350 Portrait) Temple Flyer Compositor
 * Uses `sharp` + SVG vector layers to generate publication-grade
 * Hindu Community Center (HCC Knoxville) temple event flyers.
 * ═══════════════════════════════════════════════════════════════════
 */

import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';

export const FLYER_THEMES = {
  'royal-maroon': {
    id: 'royal-maroon',
    name: 'Royal Maroon & Antique Gold',
    bgTop: '#3B080E',
    bgMid: '#581018',
    bgBottom: '#2A0509',
    cardBg: '#FFFBF2',
    cardBorder: '#D4AF37',
    primaryText: '#680E1B',
    secondaryText: '#3A2314',
    accentGold: '#D4AF37',
    accentSaffron: '#C84B11',
    pillBg: '#680E1B',
    pillText: '#FFF8E7',
    sponsorBoxBg: '#FDF4E3',
    sponsorHeaderBg: '#680E1B',
    sponsorHeaderText: '#FFE299',
  },
  'saffron-gold': {
    id: 'saffron-gold',
    name: 'Sacred Saffron & Warm Ivory',
    bgTop: '#8C2308',
    bgMid: '#B8390E',
    bgBottom: '#5A1203',
    cardBg: '#FFFDF7',
    cardBorder: '#E5A93B',
    primaryText: '#9B240B',
    secondaryText: '#2F1D12',
    accentGold: '#E6AF3E',
    accentSaffron: '#D44613',
    pillBg: '#9B240B',
    pillText: '#FFF9EB',
    sponsorBoxBg: '#FFF5E1',
    sponsorHeaderBg: '#9B240B',
    sponsorHeaderText: '#FFE7A3',
  },
  'festive-garland': {
    id: 'festive-garland',
    name: 'Festive Toran & Temple Gold',
    bgTop: '#16284C',
    bgMid: '#213B6E',
    bgBottom: '#0F1C36',
    cardBg: '#FFFDF8',
    cardBorder: '#D4AF37',
    primaryText: '#7D111C',
    secondaryText: '#1D293D',
    accentGold: '#D4AF37',
    accentSaffron: '#C94A14',
    pillBg: '#16284C',
    pillText: '#FFE59E',
    sponsorBoxBg: '#F9F3E5',
    sponsorHeaderBg: '#7D111C',
    sponsorHeaderText: '#FFE8A3',
  },
  'ivory-heritage': {
    id: 'ivory-heritage',
    name: 'Classic Sandstone & Temple Ivory',
    bgTop: '#5E2B14',
    bgMid: '#7D3C1E',
    bgBottom: '#421C0A',
    cardBg: '#FFFDF9',
    cardBorder: '#C59638',
    primaryText: '#6D1812',
    secondaryText: '#2E1E14',
    accentGold: '#C59638',
    accentSaffron: '#B84014',
    pillBg: '#6D1812',
    pillText: '#FFF8EA',
    sponsorBoxBg: '#FAF1DF',
    sponsorHeaderBg: '#5E2B14',
    sponsorHeaderText: '#FFE39C',
  },
};

function escapeXml(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Formats an input date string (YYYY-MM-DD or MM-DD-YYYY) into both:
 * - strict MM-DD-YYYY
 * - human readable weekday + date (e.g. "Saturday, Nov 21, 2026  |  11-21-2026")
 */
export function formatEventDisplayDate(dateStr = '') {
  if (!dateStr) return 'Date TBA';
  const trimmed = String(dateStr).trim();

  // Match YYYY-MM-DD
  let year, month, day;
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const usMatch = trimmed.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (usMatch) {
    month = Number(usMatch[1]);
    day = Number(usMatch[2]);
    year = Number(usMatch[3]);
  } else {
    return trimmed;
  }

  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const mmddyyyy = `${mm}-${dd}-${year}`;

  try {
    const dt = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    const weekday = dt.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
    const monthShort = dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    return `${weekday}, ${monthShort} ${day}, ${year}   •   ${mmddyyyy}`;
  } catch {
    return mmddyyyy;
  }
}

/**
 * Splits a long title into 1 or 2 balanced lines
 */
function wrapTextLines(text = '', maxChars = 30) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['Temple Event'];
  const lines = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current + ' ' + w).length <= maxChars) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

/**
 * Resolves a local asset image path or base64 data URI to a Buffer.
 */
async function loadImageBuffer(src) {
  if (!src) return null;
  try {
    if (src.startsWith('data:image/')) {
      const base64Data = src.split(',')[1];
      return Buffer.from(base64Data, 'base64');
    }
    const cleanRel = src.replace(/^\//, '');
    const fullPath = path.join(process.cwd(), 'public', cleanRel);
    return await fs.readFile(fullPath);
  } catch (err) {
    console.warn('[templeFlyerCompositor] Could not load image:', src, err.message);
    return null;
  }
}

/**
 * Generates the 1080×1350 PNG Buffer and Base64 Data URL for a temple event flyer.
 */
export async function compositeTempleFlyer(eventData = {}) {
  const width = 1080;
  const height = 1350;

  const themeKey = eventData.theme && FLYER_THEMES[eventData.theme]
    ? eventData.theme
    : 'saffron-gold';
  const theme = FLYER_THEMES[themeKey];

  const title = eventData.title || 'Shree Satyanarayan Katha';
  const subtitle = eventData.subtitle || 'All are cordially invited to';
  const shloka = eventData.shloka || 'Hindu Community Center of Knoxville';
  const displayDate = formatEventDisplayDate(eventData.eventDate || eventData.date || '');
  const timings = Array.isArray(eventData.timings) && eventData.timings.length > 0
    ? eventData.timings.filter((t) => (t.label && t.label.trim()) || (t.time && t.time.trim()))
    : [
        { label: 'Puja', time: '5:00 PM' },
        { label: 'Aarti', time: '7:00 PM' },
        { label: 'Followed by Mahaprasad', time: '' },
      ];

  const sponsorMode = eventData.sponsorMode || 'list'; // 'needed' | 'main_and_additional' | 'list'
  const mainSponsor = (eventData.mainSponsor || '').trim();
  const rawAdditional = Array.isArray(eventData.additionalSponsors)
    ? eventData.additionalSponsors
    : String(eventData.additionalSponsors || '')
        .split(/\r?\n|,/)
        .map((s) => s.trim())
        .filter(Boolean);
  const additionalSponsors = rawAdditional.map((s) => String(s).trim()).filter(Boolean);
  const priestContact = (eventData.priestContact || 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)').trim();

  // Title wrapping
  const titleLines = wrapTextLines(title, 28);
  const titleFontSize = titleLines.length === 1
    ? (title.length > 22 ? 46 : 52)
    : 42;

  // Timings layout (Start Y = 695)
  const timingsStartY = titleLines.length > 1 ? 715 : 695;
  const maxTimings = timings.slice(0, 5);
  const timingRowGap = maxTimings.length >= 5 ? 38 : 44;

  const timingsSvg = maxTimings
    .map((item, idx) => {
      const y = timingsStartY + idx * timingRowGap;
      const label = escapeXml(item.label || '');
      const time = escapeXml(item.time || '');
      const fullLine = time ? `${label}:  ${time}` : label;
      return `
        <g transform="translate(150, ${y})">
          <circle cx="0" cy="-10" r="6" fill="${theme.accentSaffron}" />
          <circle cx="0" cy="-10" r="3" fill="${theme.accentGold}" />
          <text x="24" y="0" font-family="Georgia, 'Times New Roman', serif" font-size="27" font-weight="bold" fill="${theme.secondaryText}">
            ${fullLine}
          </text>
        </g>
      `;
    })
    .join('\n');

  // Sponsors Box layout (Start Y = 915, Height = 265)
  const sponsorBoxY = 910;
  const sponsorBoxH = 272;
  let sponsorContentSvg = '';

  const isSponsorsNeeded =
    sponsorMode === 'needed' ||
    (!mainSponsor && additionalSponsors.length === 0);

  if (isSponsorsNeeded) {
    sponsorContentSvg = `
      <text x="540" y="${sponsorBoxY + 115}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="bold" fill="${theme.primaryText}">
        SPONSORS WELCOME &amp; NEEDED
      </text>
      <text x="540" y="${sponsorBoxY + 165}" text-anchor="middle" font-family="Arial, sans-serif" font-size="23" font-weight="bold" fill="${theme.secondaryText}">
        To sponsor this sacred Puja or Mahaprasad:
      </text>
      <text x="540" y="${sponsorBoxY + 205}" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="${theme.accentSaffron}">
        ${escapeXml(priestContact)}
      </text>
    `;
  } else {
    let curY = sponsorBoxY + 86;
    if (mainSponsor) {
      const mainFontSize = mainSponsor.length > 42 ? 24 : 28;
      sponsorContentSvg += `
        <text x="540" y="${curY}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${mainFontSize}" font-weight="bold" fill="${theme.primaryText}">
          MAIN SPONSOR: ${escapeXml(mainSponsor)}
        </text>
      `;
      curY += 38;
    }

    if (additionalSponsors.length > 0) {
      if (mainSponsor) {
        sponsorContentSvg += `
          <text x="540" y="${curY - 6}" text-anchor="middle" font-family="Arial, sans-serif" font-size="17" font-weight="bold" letter-spacing="1.5" fill="${theme.accentSaffron}">
            ADDITIONAL SPONSORS
          </text>
        `;
        curY += 24;
      }

      const list = additionalSponsors.slice(0, 12);
      if (list.length <= 4) {
        const lineStep = list.length === 4 ? 32 : 36;
        const fSize = list.length === 4 ? 23 : 25;
        list.forEach((sp, i) => {
          sponsorContentSvg += `
            <text x="540" y="${curY + i * lineStep}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${fSize}" font-weight="bold" fill="${theme.secondaryText}">
              ${escapeXml(sp)}
            </text>
          `;
        });
      } else {
        // 2-Column balanced layout for 5 to 12 sponsors
        const mid = Math.ceil(list.length / 2);
        const leftCol = list.slice(0, mid);
        const rightCol = list.slice(mid);
        const rows = Math.max(leftCol.length, rightCol.length);
        const lineStep = rows >= 6 ? 25 : rows === 5 ? 28 : 32;
        const fSize = rows >= 6 ? 19 : rows === 5 ? 20 : 22;

        leftCol.forEach((sp, i) => {
          sponsorContentSvg += `
            <text x="315" y="${curY + i * lineStep}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${fSize}" font-weight="bold" fill="${theme.secondaryText}">
              • ${escapeXml(sp)}
            </text>
          `;
        });
        rightCol.forEach((sp, i) => {
          sponsorContentSvg += `
            <text x="765" y="${curY + i * lineStep}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${fSize}" font-weight="bold" fill="${theme.secondaryText}">
              • ${escapeXml(sp)}
            </text>
          `;
        });
      }
    }
  }

  // Build full 1080×1350 SVG Canvas
  const svgOverlay = `
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${theme.bgTop}" />
        <stop offset="50%" stop-color="${theme.bgMid}" />
        <stop offset="100%" stop-color="${theme.bgBottom}" />
      </linearGradient>
      <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#B68928" />
        <stop offset="50%" stop-color="#F7DC8B" />
        <stop offset="100%" stop-color="#B68928" />
      </linearGradient>
      <linearGradient id="cardGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${theme.cardBg}" />
        <stop offset="100%" stop-color="#FDF5E4" />
      </linearGradient>
    </defs>

    <!-- Rich Temple Background -->
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#bgGrad)" />

    <!-- Outer Antique Gold Borders -->
    <rect x="22" y="22" width="1036" height="1306" rx="22" fill="none" stroke="url(#goldGrad)" stroke-width="5" />
    <rect x="34" y="34" width="1012" height="1282" rx="16" fill="none" stroke="${theme.accentGold}" stroke-width="1.5" stroke-dasharray="10,6" />

    <!-- Inner Cream Parchment Card -->
    <rect x="46" y="46" width="988" height="1258" rx="16" fill="url(#cardGrad)" stroke="${theme.cardBorder}" stroke-width="3" />

    <!-- Decorative Corner Mandalas / Accents -->
    <path d="M 46 96 L 96 46 M 46 112 L 112 46" stroke="${theme.accentGold}" stroke-width="2.5" opacity="0.7" />
    <path d="M 1034 96 L 984 46 M 1034 112 L 968 46" stroke="${theme.accentGold}" stroke-width="2.5" opacity="0.7" />
    <path d="M 46 1254 L 96 1304 M 46 1238 L 112 1304" stroke="${theme.accentGold}" stroke-width="2.5" opacity="0.7" />
    <path d="M 1034 1254 L 984 1304 M 1034 1238 L 968 1304" stroke="${theme.accentGold}" stroke-width="2.5" opacity="0.7" />

    <!-- Top Temple Banner Header -->
    <rect x="46" y="46" width="988" height="72" rx="14" fill="${theme.pillBg}" />
    <text x="540" y="77" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="22" font-weight="bold" letter-spacing="2" fill="#FFE6A3">
      HINDU COMMUNITY CENTER OF KNOXVILLE
    </text>
    <text x="540" y="103" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="16" font-style="italic" letter-spacing="1" fill="#FFF8E7">
      ${escapeXml(shloka)}
    </text>

    <!-- Deity Picture Ornate Gold Frame Placeholder (Y: 136 to 510, X: 180 to 900) -->
    <rect x="174" y="132" width="732" height="382" rx="18" fill="${theme.pillBg}" stroke="url(#goldGrad)" stroke-width="7" />

    <!-- Invitation Subtitle -->
    <text x="540" y="552" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="25" font-style="italic" font-weight="bold" fill="${theme.secondaryText}">
      ${escapeXml(subtitle)}
    </text>

    <!-- Event Main Title (1 or 2 Lines) -->
    ${
      titleLines.length === 1
        ? `<text x="540" y="604" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${titleFontSize}" font-weight="bold" fill="${theme.primaryText}">
            ${escapeXml(titleLines[0])}
          </text>`
        : `<text x="540" y="592" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${titleFontSize}" font-weight="bold" fill="${theme.primaryText}">
            ${escapeXml(titleLines[0])}
          </text>
          <text x="540" y="638" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${titleFontSize}" font-weight="bold" fill="${theme.primaryText}">
            ${escapeXml(titleLines[1])}
          </text>`
    }

    <!-- Date Pill Badge -->
    <rect x="160" y="${titleLines.length > 1 ? 654 : 624}" width="760" height="46" rx="23" fill="${theme.pillBg}" stroke="${theme.accentGold}" stroke-width="2" />
    <text x="540" y="${titleLines.length > 1 ? 685 : 655}" text-anchor="middle" font-family="Arial, sans-serif" font-size="23" font-weight="bold" letter-spacing="0.5" fill="${theme.pillText}">
      ${escapeXml(displayDate)}
    </text>

    <!-- Schedule / Timings Rows -->
    ${timingsSvg}

    <!-- Sponsors Card -->
    <rect x="82" y="${sponsorBoxY}" width="916" height="${sponsorBoxH}" rx="16" fill="${theme.sponsorBoxBg}" stroke="${theme.cardBorder}" stroke-width="2.5" />
    <rect x="82" y="${sponsorBoxY}" width="916" height="44" rx="14" fill="${theme.sponsorHeaderBg}" />
    <text x="540" y="${sponsorBoxY + 30}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="21" font-weight="bold" letter-spacing="2" fill="${theme.sponsorHeaderText}">
      EVENT SPONSORS &amp; SEVA
    </text>
    ${sponsorContentSvg}

    <!-- Official HCC Footer -->
    <line x1="82" y1="1202" x2="998" y2="1202" stroke="${theme.cardBorder}" stroke-width="2" />
    <text x="490" y="1238" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="22" font-weight="bold" fill="${theme.primaryText}">
      Hindu Community Center (Knoxville Mandir)
    </text>
    <text x="490" y="1267" text-anchor="middle" font-family="Arial, sans-serif" font-size="19" font-weight="bold" fill="${theme.secondaryText}">
      8580 Hickory Creek Road, Lenoir City, TN 37771  •  (865) 988-3820
    </text>
    <text x="490" y="1293" text-anchor="middle" font-family="Arial, sans-serif" font-size="17" font-weight="bold" fill="${theme.accentSaffron}">
      www.knoxvillemandir.org
    </text>
  </svg>
  `;

  // 1. Render base SVG layer
  let compositeLayers = [];

  // 2. Load and resize Deity centerpiece image (720×370 inside the 732×382 gold frame at x=180, y=138)
  const deitySrc = eventData.customDeityImage || eventData.deityImage || '/temple-assets/satyanarayan.png';
  const deityBuf = await loadImageBuffer(deitySrc);
  if (deityBuf) {
    try {
      const resizedDeity = await sharp(deityBuf)
        .resize(720, 370, { fit: 'cover', position: 'center' })
        .png()
        .toBuffer();

      // Apply rounded corners mask to deity image
      const roundedMask = Buffer.from(
        `<svg width="720" height="370"><rect x="0" y="0" width="720" height="370" rx="14" ry="14" fill="#fff"/></svg>`
      );
      const maskedDeity = await sharp(resizedDeity)
        .composite([{ input: roundedMask, blend: 'dest-in' }])
        .png()
        .toBuffer();

      compositeLayers.push({
        input: maskedDeity,
        top: 138,
        left: 180,
      });
    } catch (err) {
      console.warn('[templeFlyerCompositor] Failed to process deity image:', err.message);
    }
  }

  // 3. Load and place official HCC Logo in bottom-right footer (x=905, y=1208, 86×86)
  const logoBuf = await loadImageBuffer('/temple-assets/hcc_logo.png');
  if (logoBuf) {
    try {
      const resizedLogo = await sharp(logoBuf)
        .resize(86, 86, { fit: 'contain', background: { r: 255, g: 251, b: 242, alpha: 0 } })
        .png()
        .toBuffer();
      compositeLayers.push({
        input: resizedLogo,
        top: 1208,
        left: 904,
      });
    } catch (err) {
      console.warn('[templeFlyerCompositor] Failed to process HCC logo:', err.message);
    }
  }

  const finalBuffer = await sharp(Buffer.from(svgOverlay))
    .composite(compositeLayers)
    .jpeg({ quality: 92 })
    .toBuffer();

  return {
    buffer: finalBuffer,
    base64: `data:image/jpeg;base64,${finalBuffer.toString('base64')}`,
    mimeType: 'image/jpeg',
    width,
    height,
  };
}

/**
 * Generates a formatted WhatsApp Announcement Caption for an event.
 */
export function buildWhatsAppAnnouncementCaption(eventData = {}) {
  const title = (eventData.title || 'Temple Event').trim();
  const subtitle = (eventData.subtitle || 'All are cordially invited to').trim();
  const displayDate = formatEventDisplayDate(eventData.eventDate || eventData.date || '');
  const timings = Array.isArray(eventData.timings) ? eventData.timings : [];
  const mainSponsor = (eventData.mainSponsor || '').trim();
  const additionalSponsors = Array.isArray(eventData.additionalSponsors)
    ? eventData.additionalSponsors
    : String(eventData.additionalSponsors || '')
        .split(/\r?\n|,/)
        .map((s) => s.trim())
        .filter(Boolean);
  const priestContact = (eventData.priestContact || 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)').trim();

  const lines = [
    `*Jai Shree Krishna / Namaste HCC Family!*`,
    ``,
    `${subtitle}`,
    `*${title.toUpperCase()}*`,
    `*Date:* ${displayDate}`,
    ``,
    `*Schedule & Timings:*`,
  ];

  for (const t of timings) {
    if (!t.label && !t.time) continue;
    lines.push(t.time ? `• *${t.label}:* ${t.time}` : `• ${t.label}`);
  }

  lines.push(``);
  if (eventData.sponsorMode === 'needed' || (!mainSponsor && additionalSponsors.length === 0)) {
    lines.push(`*Sponsors:* Needed — ${priestContact}`);
  } else {
    if (mainSponsor) {
      lines.push(`*Main Sponsor:* ${mainSponsor}`);
    }
    if (additionalSponsors.length > 0) {
      lines.push(`*Sponsors:* ${additionalSponsors.join(', ')}`);
    }
  }

  lines.push(
    ``,
    `*Location:* Hindu Community Center (Knoxville Mandir)`,
    `8580 Hickory Creek Road, Lenoir City, TN 37771`,
    `*Website:* https://www.knoxvillemandir.org/event`
  );

  return lines.join('\n');
}
