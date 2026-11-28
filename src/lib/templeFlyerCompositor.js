/**
 * ═══════════════════════════════════════════════════════════════════
 * templeFlyerCompositor.js
 * Exact 1080×1920 Full-HD Devotional Poster Compositor matching
 * `HCC_Devotional_Posters.pdf` specifications:
 * - Full-bleed 1080×1920 cinematic photographic Deity/Festival background
 *   with seamless dark gradient blend
 * - Top-left circular HCC Emblem (`72×72`) + "HINDU COMMUNITY CENTER"
 *   / "O F  K N O X V I L L E" + right gold rule
 * - Two-tier editorial title: Serif Italic top line (`#FFF6E7`) +
 *   Large Serif bottom line (`#FFF6E7`)
 * - Gold uppercase tracked invitation header & date (`#F3C889`)
 * - Hairline divider rule + left-aligned schedule labels / right-aligned times
 *   + Serif Italic closing line (`Followed by Mahaprasad.`)
 * - Gold "S P O N S O R S" section with bullet-separated sponsor families
 * - Bottom hairline divider + left street address & right phone number
 * ═══════════════════════════════════════════════════════════════════
 */

import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';

export const FLYER_THEMES = {
  'auto-poster': {
    id: 'auto-poster',
    name: 'Original Devotional Poster Palette (Auto)',
    overlayColor: null,
  },
  'emerald-sanctuary': {
    id: 'emerald-sanctuary',
    name: 'Deep Emerald Sanctuary (#152C24)',
    overlayColor: '#152C24',
  },
  'espresso-gold': {
    id: 'espresso-gold',
    name: 'Sacred Espresso & Antique Gold (#2D2018)',
    overlayColor: '#2D2018',
  },
  'royal-burgundy': {
    id: 'royal-burgundy',
    name: 'Royal Temple Maroon (#3E1B23)',
    overlayColor: '#3E1B23',
  },
  'midnight-indigo': {
    id: 'midnight-indigo',
    name: 'Midnight Shivratri Indigo (#151C36)',
    overlayColor: '#151C36',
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
 * Formats an input date string (MM-DD-YYYY or YYYY-MM-DD) into:
 * - Poster uppercase date: "MONDAY, MARCH 2, 2026"
 * - Standard MM-DD-YYYY string for admin tables/exports
 */
export function formatEventDisplayDate(dateStr = '') {
  if (!dateStr) return 'DATE TO BE ANNOUNCED';
  const trimmed = String(dateStr).trim();
  if (/to be announced|tba/i.test(trimmed)) return 'DATE TO BE ANNOUNCED';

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
    return trimmed.toUpperCase();
  }

  try {
    const dt = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    const weekday = dt.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }).toUpperCase();
    const monthLong = dt.toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' }).toUpperCase();
    return `${weekday}, ${monthLong} ${day}, ${year}`;
  } catch {
    const mm = String(month).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${mm}-${dd}-${year}`;
  }
}

/**
 * Splits an Event Title into the signature 2-part Devotional Poster Hierarchy:
 * - topItalic: e.g. "Shree Satyanarayan", "Balaji & Mahalakshmi", "Monthly", "Temple Anniversary"
 * - bottomMain: e.g. "Katha", "Abhishekam", "Ganesh Puja", "Celebration"
 */
export function splitDevotionalTitle(fullTitle = '', customTop = '', customBottom = '') {
  if (customTop && customBottom) {
    return { topItalic: customTop.trim(), bottomMain: customBottom.trim() };
  }
  const clean = String(fullTitle || 'Shree Satyanarayan Katha').trim();

  // Known exact splits from HCC_Devotional_Posters.pdf
  const knownSplits = [
    [/^(Shree Satyanarayan)\s+(Katha)$/i, '$1', '$2'],
    [/^(Holi)\s+(Festival|Celebration|Dahan)$/i, '$1', '$2'],
    [/^(Holika)\s+(Dahan)$/i, '$1', '$2'],
    [/^(Balaji\s*&\s*Mahalakshmi)\s+(Abhishekam)$/i, '$1', '$2'],
    [/^(Shree Umiya Mata(?:ji)?)\s+(Bhajan Nights|Puja)$/i, '$1', '$2'],
    [/^(Shreenathji|Shrinathji)\s+(Bhajan Nights|Bhajan & Kirtan)$/i, '$1', '$2'],
    [/^(Monthly)\s+(Ganesh Puja|Havan)$/i, '$1', '$2'],
    [/^(Maha)?\s*(Shivratri)(?:\s+Celebration)?$/i, 'Maha', 'Shivratri'],
    [/^(Temple Anniversary|Mandir Anniversary)\s+(& Havan|Celebration)$/i, 'Temple Anniversary', 'Celebration'],
    [/^(Umiya Mataji\s*&\s*Shrinathji|Annual Murti)\s+(Patotsav)$/i, '$1', '$2'],
    [/^(Happy)\s+(Ugadi|Dussehra|Laxmi Puja)$/i, '$1', '$2'],
    [/^(Gita)\s+(Jayanti)(?:\s+Celebration)?$/i, '$1', '$2'],
    [/^(Sharad)\s+(Purnima)(?:\s*&?\s*Raas Garba)?$/i, '$1', '$2'],
    [/^(Navratri\s+)?(Durga)\s+(Ashthmi|Ashtami)(?:\s+Havan)?$/i, 'Durga', 'Ashtami'],
    [/^(Diwali|Govardhan Puja &)\s+(Annakuth|Annakut)(?:\s+Darshan)?$/i, 'Diwali', 'Annakuth'],
    [/^(Tulsi)\s+(Vivah)$/i, '$1', '$2'],
    [/^(Shree\s+)?(Ram)\s+(Navami)(?:\s+Celebration)?$/i, 'Ram', 'Navami'],
    [/^(Shree\s+)?(Ram Sita|Sita Rama)\s+(Kalyanam)$/i, 'Ram Sita', 'Kalyanam'],
    [/^(Jalaram Jayanti)\s+(Bhajans)$/i, '$1', '$2'],
    [/^(Masik Sravana Nakshatra)\s+(Archana)$/i, '$1', '$2'],
    [/^(Nutan Varsh)\s+(Abhinandan)$/i, '$1', '$2'],
    [/^(Diwali Cultural)\s+(Show & Dinner)$/i, '$1', '$2'],
  ];

  for (const [regex, t1, t2] of knownSplits) {
    const m = clean.match(regex);
    if (m) {
      return {
        topItalic: clean.replace(regex, t1).trim(),
        bottomMain: clean.replace(regex, t2).trim(),
      };
    }
  }

  const words = clean.split(/\s+/);
  if (words.length === 1) {
    return { topItalic: '', bottomMain: words[0] };
  }
  if (words.length === 2) {
    return { topItalic: words[0], bottomMain: words[1] };
  }
  // Put last 1 or 2 words on bottomMain
  const bottomCount = words[words.length - 1].length <= 6 && words.length >= 3 ? 2 : 1;
  return {
    topItalic: words.slice(0, words.length - bottomCount).join(' '),
    bottomMain: words.slice(words.length - bottomCount).join(' '),
  };
}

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
 * Generates the 1080×1920 Full-HD Devotional Poster JPEG Buffer and Base64 Data URL.
 */
export async function compositeTempleFlyer(eventData = {}) {
  const width = 1080;
  const height = 1920;

  const title = eventData.title || 'Shree Satyanarayan Katha';
  const subtitle = (eventData.subtitle || 'ALL ARE CORDIALLY INVITED').trim().toUpperCase();
  const displayDate = formatEventDisplayDate(eventData.eventDate || eventData.date || '');
  const alignCenter =
    eventData.layoutAlign === 'center' ||
    /holi|havan|anniversary|patotsav|ugadi|gita|dussehra|laxmi|sharad|annakut|tulsi|ram/i.test(title);

  const { topItalic, bottomMain } = splitDevotionalTitle(
    title,
    eventData.titleTopItalic,
    eventData.titleBottomMain
  );

  // Separate schedule rows from closing italic note ("Followed by Mahaprasad.")
  const rawTimings = Array.isArray(eventData.timings) && eventData.timings.length > 0
    ? eventData.timings.filter((t) => (t.label && t.label.trim()) || (t.time && t.time.trim()))
    : [
        { label: 'Katha', time: '4:30 – 6:30 PM' },
        { label: 'Aarti', time: '6:30 PM' },
        { label: 'Followed by Mahaprasad.', time: '' },
      ];

  const scheduleRows = [];
  let closingItalicLine = '';

  for (const row of rawTimings) {
    const lbl = (row.label || '').trim();
    const tm = (row.time || '').trim();
    if (!tm && /followed by|mahaprasad|dinner/i.test(lbl)) {
      closingItalicLine = lbl.endsWith('.') ? lbl : `${lbl}.`;
    } else {
      scheduleRows.push({ label: lbl, time: tm });
    }
  }
  if (!closingItalicLine) {
    closingItalicLine = 'Followed by Mahaprasad.';
  }

  // Sponsors formatting
  const sponsorMode = eventData.sponsorMode || 'list';
  const mainSponsor = (eventData.mainSponsor || '').trim();
  const rawAdditional = Array.isArray(eventData.additionalSponsors)
    ? eventData.additionalSponsors
    : String(eventData.additionalSponsors || '')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);

  const allSponsorNames = [];
  if (mainSponsor) allSponsorNames.push(mainSponsor);
  for (const s of rawAdditional) {
    if (s && !allSponsorNames.includes(s)) allSponsorNames.push(s);
  }

  const isSponsorsNeeded =
    sponsorMode === 'needed' || allSponsorNames.length === 0;

  // Group sponsor names into clean lines (2 names per line separated by " • ", up to 3 lines)
  const sponsorLines = [];
  if (isSponsorsNeeded) {
    const fallbackText =
      sponsorMode === 'needed'
        ? `Sponsors Needed • ${(eventData.priestContact || 'Call 865-988-3820').trim()}`
        : 'To be announced';
    sponsorLines.push(fallbackText);
  } else if (allSponsorNames.length <= 2) {
    sponsorLines.push(...allSponsorNames);
  } else {
    for (let i = 0; i < allSponsorNames.length; i += 2) {
      const pair = allSponsorNames.slice(i, i + 2).join('  •  ');
      sponsorLines.push(pair);
    }
  }

  // Dynamic font size for the huge serif bottomMain title so long words never clip
  const mainLen = bottomMain.length;
  const bottomMainFontSize =
    mainLen <= 7 ? 156 : mainLen <= 10 ? 132 : mainLen <= 13 ? 108 : mainLen <= 16 ? 88 : 72;
  const topItalicFontSize =
    (topItalic || '').length > 22 ? 64 : 76;

  const anchor = alignCenter ? 'middle' : 'start';
  const titleX = alignCenter ? 540 : 66;

  // Schedule rows SVG (Y starts at 1485)
  const maxScheduleRows = scheduleRows.slice(0, 4);
  const rowStep = maxScheduleRows.length >= 4 ? 50 : 57;
  const scheduleStartY = 1488;

  const scheduleSvg = maxScheduleRows
    .map((r, idx) => {
      const y = scheduleStartY + idx * rowStep;
      return `
        <text x="69" y="${y}" font-family="'Open Sans', 'Segoe UI', Arial, sans-serif" font-size="35" font-weight="400" fill="#FFF6E7">
          ${escapeXml(r.label)}
        </text>
        <text x="1011" y="${y}" text-anchor="end" font-family="'Open Sans', 'Segoe UI', Arial, sans-serif" font-size="36" font-weight="600" fill="#FFF6E7">
          ${escapeXml(r.time)}
        </text>
      `;
    })
    .join('\n');

  const closingY = scheduleStartY + maxScheduleRows.length * rowStep + 6;

  // Sponsors lines SVG (Y starts at 1775)
  const visibleSponsorLines = sponsorLines.slice(0, 3);
  const sponsorFontSize = visibleSponsorLines.length >= 3 ? 25 : 30;
  const sponsorLineStep = visibleSponsorLines.length >= 3 ? 31 : 36;
  const sponsorsSvg = visibleSponsorLines
    .map((line, idx) => {
      const y = 1775 + idx * sponsorLineStep;
      return `
        <text x="69" y="${y}" font-family="'Open Sans', 'Segoe UI', Arial, sans-serif" font-size="${sponsorFontSize}" font-weight="400" fill="#FFF6E7">
          ${escapeXml(line)}
        </text>
      `;
    })
    .join('\n');

  // Optional color tint if user selects a custom dark theme or uploads a raw photo
  const selectedTheme = FLYER_THEMES[eventData.theme] || FLYER_THEMES['auto-poster'];
  const needsCustomGradient = !!eventData.customDeityImage || !!selectedTheme.overlayColor;
  const gradHex = selectedTheme.overlayColor || '#1E1612';

  const svgOverlay = `
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="customFade" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${gradHex}" stop-opacity="0.92" />
        <stop offset="5%" stop-color="${gradHex}" stop-opacity="0.92" />
        <stop offset="5.1%" stop-color="${gradHex}" stop-opacity="0.0" />
        <stop offset="48%" stop-color="${gradHex}" stop-opacity="0.0" />
        <stop offset="60%" stop-color="${gradHex}" stop-opacity="0.95" />
        <stop offset="100%" stop-color="${gradHex}" stop-opacity="1.0" />
      </linearGradient>
    </defs>

    ${needsCustomGradient ? `<rect x="0" y="0" width="${width}" height="${height}" fill="url(#customFade)" />` : ''}

    <!-- Top Header Bar -->
    <text x="132" y="48" font-family="'Open Sans', 'Segoe UI', Arial, sans-serif" font-size="25" font-weight="600" letter-spacing="2.5" fill="#FFF6E7">
      HINDU COMMUNITY CENTER
    </text>
    <text x="132" y="77" font-family="'Open Sans', 'Segoe UI', Arial, sans-serif" font-size="18.5" font-weight="400" letter-spacing="5.5" fill="#F3C889">
      OF KNOXVILLE
    </text>
    <line x1="705" y1="51" x2="1032" y2="51" stroke="#F3C889" stroke-width="1.5" opacity="0.75" />

    <!-- Invitation Eyebrow -->
    <text x="${titleX}" y="1128" text-anchor="${anchor}" font-family="'Open Sans', 'Segoe UI', Arial, sans-serif" font-size="23.5" font-weight="600" letter-spacing="5.5" fill="#F3C889">
      ${escapeXml(subtitle)}
    </text>

    <!-- Two-Tier Devotional Editorial Title -->
    ${
      topItalic
        ? `<text x="${titleX}" y="1204" text-anchor="${anchor}" font-family="Georgia, 'Liberation Serif', 'Times New Roman', serif" font-size="${topItalicFontSize}" font-style="italic" font-weight="400" fill="#FFF6E7">
            ${escapeXml(topItalic)}
          </text>`
        : ''
    }
    <text x="${titleX}" y="1334" text-anchor="${anchor}" font-family="Georgia, 'Liberation Serif', 'Times New Roman', serif" font-size="${bottomMainFontSize}" font-weight="400" fill="#FFF6E7">
      ${escapeXml(bottomMain)}
    </text>

    <!-- Event Date -->
    <text x="${titleX}" y="1398" text-anchor="${anchor}" font-family="'Open Sans', 'Segoe UI', Arial, sans-serif" font-size="31.5" font-weight="600" letter-spacing="3.2" fill="#F3C889">
      ${escapeXml(displayDate)}
    </text>

    <!-- Hairline Divider Above Schedule -->
    <line x1="66" y1="1438" x2="1014" y2="1438" stroke="#FFF6E7" stroke-width="1.2" opacity="0.32" />

    <!-- Schedule Rows -->
    ${scheduleSvg}

    <!-- Italic Closing Line (Followed by Mahaprasad.) -->
    <text x="69" y="${closingY}" font-family="Georgia, 'Liberation Serif', 'Times New Roman', serif" font-size="40" font-style="italic" fill="#F3C889">
      ${escapeXml(closingItalicLine)}
    </text>

    <!-- Sponsors Block -->
    <text x="69" y="1736" font-family="'Open Sans', 'Segoe UI', Arial, sans-serif" font-size="22" font-weight="600" letter-spacing="4.5" fill="#F3C889">
      SPONSORS
    </text>
    ${sponsorsSvg}

    <!-- Bottom Hairline Divider & Footer -->
    <line x1="66" y1="1842" x2="1014" y2="1842" stroke="#FFF6E7" stroke-width="1.2" opacity="0.32" />
    <text x="66" y="1888" font-family="'Open Sans', 'Segoe UI', Arial, sans-serif" font-size="24" font-weight="400" fill="#FFF6E7" opacity="0.92">
      8580 Hickory Creek Road, Lenoir City, TN 37771
    </text>
    <text x="1014" y="1888" text-anchor="end" font-family="'Open Sans', 'Segoe UI', Arial, sans-serif" font-size="28.5" font-weight="600" fill="#FFF6E7">
      865-988-3820
    </text>
  </svg>
  `;

  // 1. Load the 1080×1920 HD background canvas
  const bgSrc = eventData.customDeityImage || eventData.deityImage || '/temple-assets/satyanarayan.png';
  const bgBuf = await loadImageBuffer(bgSrc);

  let baseCanvas;
  if (bgBuf && !eventData.customDeityImage) {
    // Use the exact 1080×1920 HD poster background extracted from HCC_Devotional_Posters.pdf
    baseCanvas = await sharp(bgBuf)
      .resize(width, height, { fit: 'cover', position: 'top' })
      .toBuffer();
  } else if (bgBuf && eventData.customDeityImage) {
    // Custom uploaded photo: place in upper 1140px over dark base
    const customTopPhoto = await sharp(bgBuf)
      .resize(width, 1060, { fit: 'cover', position: 'center' })
      .toBuffer();
    baseCanvas = await sharp({
      create: {
        width,
        height,
        channels: 3,
        background: gradHex,
      },
    })
      .composite([{ input: customTopPhoto, top: 96, left: 0 }])
      .png()
      .toBuffer();
  } else {
    baseCanvas = await sharp({
      create: {
        width,
        height,
        channels: 3,
        background: '#152C24',
      },
    })
      .png()
      .toBuffer();
  }

  const compositeLayers = [];

  // 2. SVG Typography Layer
  compositeLayers.push({
    input: Buffer.from(svgOverlay),
    top: 0,
    left: 0,
  });

  // 3. Top-left Circular White HCC Emblem (72×72 at x=36, y=14)
  const logoBuf = await loadImageBuffer('/temple-assets/hcc_logo.png');
  if (logoBuf) {
    try {
      const whiteDisc = Buffer.from(
        `<svg width="72" height="72"><circle cx="36" cy="36" r="36" fill="#FFFFFF"/></svg>`
      );
      const resizedLogo = await sharp(logoBuf)
        .flatten({ background: '#FFFFFF' })
        .resize(68, 68, { fit: 'contain', background: '#FFFFFF' })
        .toBuffer();

      const circularLogo = await sharp(whiteDisc)
        .composite([
          { input: resizedLogo, top: 2, left: 2 },
          { input: whiteDisc, blend: 'dest-in' },
        ])
        .png()
        .toBuffer();

      compositeLayers.push({
        input: circularLogo,
        top: 14,
        left: 36,
      });
    } catch (err) {
      console.warn('[templeFlyerCompositor] Logo composite warning:', err.message);
    }
  }

  const finalBuffer = await sharp(baseCanvas)
    .composite(compositeLayers)
    .jpeg({ quality: 94, chromaSubsampling: '4:4:4' })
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
    lines.push(t.time ? `• *${t.label}:* ${t.time}` : `• _${t.label}_`);
  }

  lines.push(``);
  if (eventData.sponsorMode === 'needed' || (!mainSponsor && additionalSponsors.length === 0)) {
    lines.push(`*Sponsors:* Needed — ${priestContact}`);
  } else {
    if (mainSponsor) {
      lines.push(`*Main Sponsor:* ${mainSponsor}`);
    }
    if (additionalSponsors.length > 0) {
      lines.push(`*Sponsors:* ${additionalSponsors.join(' • ')}`);
    }
  }

  lines.push(
    ``,
    `*Location:* Hindu Community Center (Knoxville Mandir)`,
    `8580 Hickory Creek Road, Lenoir City, TN 37771 • 865-988-3820`,
    `*Website:* https://www.knoxvillemandir.org/event`
  );

  const customExtraNotes = (eventData.customCaptionNotes || '').trim();
  if (customExtraNotes) {
    lines.push(``, customExtraNotes);
  }

  return lines.join('\n');
}
