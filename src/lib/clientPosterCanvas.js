/**
 * ═══════════════════════════════════════════════════════════════════
 * clientPosterCanvas.js
 * Pure Browser HTML5 Canvas 1080×1920 Full-HD Devotional Poster Engine.
 *
 * Why this exists:
 * Vercel Linux serverless containers often lack system TrueType/OpenType
 * fonts for `sharp`/librsvg SVG `<text>`, which caused the text layer to
 * render blank on production! Rendering via HTML5 2D Canvas in the browser
 * guarantees 100% crisp, retina-sharp typography, exact color matching for
 * all 25 temple posters, and zero-latency live preview updates.
 * ═══════════════════════════════════════════════════════════════════
 */

export const POSTER_COLOR_PROFILES = {
  '/temple-assets/satyanarayan.png': {
    bgHex: '#152C24',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'left',
  },
  '/temple-assets/holi.png': {
    bgHex: '#32152B',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/balaji.png': {
    bgHex: '#312016',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'left',
  },
  '/temple-assets/umiya_mata.png': {
    bgHex: '#441D22',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'left',
  },
  '/temple-assets/shreenathji.png': {
    bgHex: '#1A2B25',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'left',
  },
  '/temple-assets/ganesh.png': {
    bgHex: '#401D24',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'left',
    showGaneshShloka: true,
  },
  '/temple-assets/havan.png': {
    bgHex: '#2D2018',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/havan_alt1.png': {
    bgHex: '#322016',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/havan_alt2.png': {
    bgHex: '#15332B',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/shivratri.png': {
    bgHex: '#151C36',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/anniversary.png': {
    bgHex: '#302718',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/patotsav.png': {
    bgHex: '#361C27',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/ugadi.png': {
    bgHex: '#24381D',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/gita_jayanti.png': {
    bgHex: '#312018',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/dussehra.png': {
    bgHex: '#3C211A',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/laxmi_puja.png': {
    bgHex: '#3E1F2F',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/sharad_purnima.png': {
    bgHex: '#151C36',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/durga_ashtami.png': {
    bgHex: '#391821',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/navratri_garba.png': {
    bgHex: '#391821',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/annakut.png': {
    bgHex: '#312517',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/tulsi_vivah.png': {
    bgHex: '#1D3424',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/ram_navami.png': {
    bgHex: '#23351F',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
  '/temple-assets/ram_sita_kalyanam.png': {
    bgHex: '#3A2124',
    titleColor: '#FFF6E7',
    accentGold: '#F3C889',
    align: 'center',
  },
};

export const THEME_OVERRIDES = {
  'auto-poster': null,
  'emerald-sanctuary': { bgHex: '#152C24', titleColor: '#FFF6E7', accentGold: '#F3C889' },
  'espresso-gold': { bgHex: '#2D2018', titleColor: '#FFF6E7', accentGold: '#F3C889' },
  'royal-burgundy': { bgHex: '#3E1B23', titleColor: '#FFF6E7', accentGold: '#F3C889' },
  'midnight-indigo': { bgHex: '#151C36', titleColor: '#FFF6E7', accentGold: '#F3C889' },
};

export function formatPosterDisplayDate(dateStr = '') {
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

export function splitPosterTitle(fullTitle = '') {
  const clean = String(fullTitle || 'Shree Satyanarayan Katha').trim();

  const knownSplits = [
    [/^(Shree Satyanarayan)\s+(Katha)$/i, '$1', '$2'],
    [/^(Holi)\s+(Festival|Celebration|Dahan)$/i, '$1', '$2'],
    [/^(Holika)\s+(Dahan)$/i, '$1', '$2'],
    [/^(Balaji\s*&\s*Mahalakshmi)\s+(Abhishekam)$/i, '$1', '$2'],
    [/^(Shree Umiya Mata(?:ji)?)\s+(Bhajan Nights|Puja)$/i, '$1', '$2'],
    [/^(Shreenathji|Shrinathji)\s+(Bhajan Nights|Bhajan & Kirtan)$/i, '$1', '$2'],
    [/^(Monthly)\s+(Ganesh Puja|Havan)$/i, '$1', '$2'],
    [/^(Ganesh Chaturthi)\s+(Celebration|Puja)$/i, 'Monthly', 'Ganesh Puja'],
    [/^(Maha)?\s*(Shivratri)(?:\s+Celebration)?$/i, '', 'Shivratri'],
    [/^(Temple Anniversary|Mandir Anniversary)\s+(& Havan|Celebration)$/i, 'Temple Anniversary', 'Celebration'],
    [/^(Umiya Mataji\s*&\s*Shrinathji|Annual Murti)\s+(Patotsav)$/i, 'Umiya Mataji & Shrinathji', 'Patotsav'],
    [/^(Ugadi\s*\/\s*Gudi Padwa.*|Happy Ugadi)$/i, 'Happy', 'Ugadi'],
    [/^(Vijaya Dashami\s*\/\s*Dussehra.*|Happy Dussehra)$/i, 'Happy', 'Dussehra'],
    [/^(Diwali Sharda\s*\/\s*Laxmi Puja|Happy Laxmi Puja)$/i, 'Happy', 'Laxmi Puja'],
    [/^(Gita)\s+(Jayanti)(?:\s+Celebration)?$/i, '$1', '$2'],
    [/^(Sharad)\s+(Purnima)(?:\s*&?\s*Raas Garba)?$/i, '$1', '$2'],
    [/^(Navratri\s+)?(Durga)\s+(Ashthmi|Ashtami)(?:\s+(?:Havan|Puja))?$/i, 'Durga', 'Ashtami Puja'],
    [/^(Navratri Garba)\s+(Mahotsav)$/i, '$1', '$2'],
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
    if (regex.test(clean)) {
      return {
        topItalic: t1 ? clean.replace(regex, t1).trim() : '',
        bottomMain: clean.replace(regex, t2).trim(),
      };
    }
  }

  const words = clean.split(/\s+/);
  if (words.length === 1) return { topItalic: '', bottomMain: words[0] };
  if (words.length === 2) return { topItalic: words[0], bottomMain: words[1] };
  const bottomCount = words[words.length - 1].length <= 6 && words.length >= 3 ? 2 : 1;
  return {
    topItalic: words.slice(0, words.length - bottomCount).join(' '),
    bottomMain: words.slice(words.length - bottomCount).join(' '),
  };
}

const imageCache = new Map();
let fontsLoadPromise = null;

/**
 * Ensures Google Fonts (`Cormorant Garamond` + `Plus Jakarta Sans`) are
 * loaded into `document.fonts` before rendering onto HTML5 Canvas.
 */
function ensurePosterFontsLoaded() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve();
  }
  if (fontsLoadPromise) return fontsLoadPromise;

  fontsLoadPromise = (async () => {
    try {
      const linkId = 'hcc-poster-google-fonts';
      if (!document.getElementById(linkId)) {
        const link = document.createElement('link');
        link.id = linkId;
        link.rel = 'stylesheet';
        link.href =
          'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,400;1,500;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';
        document.head.appendChild(link);
      }

      if (document.fonts && document.fonts.load) {
        await Promise.allSettled([
          document.fonts.load('400 34px "Plus Jakarta Sans"'),
          document.fonts.load('600 34px "Plus Jakarta Sans"'),
          document.fonts.load('700 25px "Plus Jakarta Sans"'),
          document.fonts.load('600 156px "Cormorant Garamond"'),
          document.fonts.load('italic 500 78px "Cormorant Garamond"'),
          document.fonts.load('italic 500 40px "Cormorant Garamond"'),
        ]);
        await document.fonts.ready;
      }
    } catch {
      // Graceful fallback to system serif/sans if offline
    }
  })();

  return fontsLoadPromise;
}

function loadBrowserImage(src) {
  if (!src) return Promise.resolve(null);
  if (imageCache.has(src)) return Promise.resolve(imageCache.get(src));

  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawTrackedText(ctx, text, x, y, trackingPx = 0, align = 'left') {
  const chars = Array.from(String(text || ''));
  if (chars.length === 0) return;

  let totalWidth = 0;
  const charWidths = chars.map((ch) => {
    const w = ctx.measureText(ch).width;
    totalWidth += w;
    return w;
  });
  totalWidth += trackingPx * Math.max(0, chars.length - 1);

  let startX = x;
  if (align === 'center') startX = x - totalWidth / 2;
  else if (align === 'right') startX = x - totalWidth;

  let curX = startX;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], curX, y);
    curX += charWidths[i] + trackingPx;
  }
  ctx.textAlign = prevAlign;
}

/**
 * Renders the 1080×1920 Full-HD Devotional Poster on an HTML5 Canvas
 * and returns a crisp `data:image/jpeg;base64,...` data URL.
 */
export async function renderDevotionalPosterInBrowser(eventData = {}) {
  if (typeof window === 'undefined') return null;

  await ensurePosterFontsLoaded();

  const SERIF_FONT = '"Cormorant Garamond", Georgia, "Times New Roman", serif';
  const SANS_FONT = '"Plus Jakarta Sans", "Open Sans", "Inter", Arial, sans-serif';

  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const deityKey = eventData.deityImage || '/temple-assets/satyanarayan.png';
  const baseProfile = POSTER_COLOR_PROFILES[deityKey] || POSTER_COLOR_PROFILES['/temple-assets/satyanarayan.png'];
  const themeOverride = THEME_OVERRIDES[eventData.theme] || null;

  const bgHex = themeOverride?.bgHex || baseProfile.bgHex || '#152C24';
  const titleColor = themeOverride?.titleColor || baseProfile.titleColor || '#FFF6E7';
  const accentGold = themeOverride?.accentGold || baseProfile.accentGold || '#F3C889';
  // Center the main heading, eyebrow, and date across all temple flyers
  const align = eventData.layoutAlign === 'left' ? 'left' : 'center';

  // 1. Fill base background color
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, width, height);

  // 2. Draw 1080×1920 HD Deity / Festival background image
  const bgSrc = eventData.customDeityImage || deityKey;
  const [bgImg, logoImg, ganeshShlokaImg] = await Promise.all([
    loadBrowserImage(bgSrc),
    loadBrowserImage('/temple-assets/hcc_logo.png'),
    baseProfile.showGaneshShloka ? loadBrowserImage('/temple-assets/ganesh_shloka.png') : Promise.resolve(null),
  ]);

  if (bgImg) {
    if (!eventData.customDeityImage) {
      ctx.drawImage(bgImg, 0, 0, width, height);
    } else {
      // Custom uploaded photo: draw in top 1080×1060 and blend into bgHex
      ctx.drawImage(bgImg, 0, 96, width, 1060);
    }
  }

  // If user chose an explicit color theme override or uploaded a custom photo, apply seamless gradient blend
  if (themeOverride || eventData.customDeityImage) {
    // Top bar solid strip
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, width, 96);
    // Smooth gradient fade from Y=950 to Y=1180, then solid bgHex to bottom
    const grad = ctx.createLinearGradient(0, 930, 0, 1185);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, bgHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 930, width, 260);
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 1180, width, height - 1180);
  }

  // 3. Draw Top-Left Circular White HCC Emblem (64×64 at x=42, y=18 — exact match to HCC_Devotional_Posters.pdf)
  const logoCx = 42 + 32;
  const logoCy = 18 + 32;
  ctx.save();
  ctx.beginPath();
  ctx.arc(logoCx, logoCy, 32, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.clip();
  if (logoImg) {
    ctx.drawImage(logoImg, 44, 20, 60, 60);
  }
  ctx.restore();

  // Hairline gold accent ring around emblem
  ctx.save();
  ctx.beginPath();
  ctx.arc(logoCx, logoCy, 32, 0, Math.PI * 2);
  ctx.strokeStyle = accentGold;
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.45;
  ctx.stroke();
  ctx.restore();

  // 4. Draw Top Header Text & Right Gold Rule (aligned flush with 64×64 emblem)
  ctx.fillStyle = titleColor;
  ctx.font = `700 24.5px ${SANS_FONT}`;
  drawTrackedText(ctx, 'HINDU COMMUNITY CENTER', 128, 47, 2.5, 'left');

  ctx.fillStyle = accentGold;
  ctx.font = `500 18px ${SANS_FONT}`;
  drawTrackedText(ctx, 'OF KNOXVILLE', 128, 76, 5.6, 'left');

  ctx.strokeStyle = accentGold;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(705, 50);
  ctx.lineTo(1034, 50);
  ctx.stroke();
  ctx.globalAlpha = 1.0;

  // 5. Invitation Eyebrow ("ALL ARE CORDIALLY INVITED")
  const subtitle = (eventData.subtitle || 'ALL ARE CORDIALLY INVITED').trim().toUpperCase();
  const titleX = align === 'center' ? 540 : 66;

  ctx.fillStyle = accentGold;
  ctx.font = `600 22.5px ${SANS_FONT}`;
  drawTrackedText(ctx, subtitle, titleX, 1106, 5.2, align);

  // 6. Two-Tier Devotional Editorial Title (Cormorant Garamond Display)
  const { topItalic, bottomMain } = splitPosterTitle(eventData.title || 'Shree Satyanarayan Katha');

  ctx.fillStyle = titleColor;
  ctx.textAlign = align;

  if (topItalic) {
    let topSize = topItalic.length > 22 ? 66 : 80;
    ctx.font = `italic 500 ${topSize}px ${SERIF_FONT}`;
    while (ctx.measureText(topItalic).width > 948 && topSize > 44) {
      topSize -= 4;
      ctx.font = `italic 500 ${topSize}px ${SERIF_FONT}`;
    }
    ctx.fillText(topItalic, titleX, 1182);
  }

  let mainSize = 156;
  ctx.font = `600 ${mainSize}px ${SERIF_FONT}`;
  while (ctx.measureText(bottomMain).width > 948 && mainSize > 68) {
    mainSize -= 6;
    ctx.font = `600 ${mainSize}px ${SERIF_FONT}`;
  }
  const mainY = topItalic ? 1312 : 1272;
  ctx.fillText(bottomMain, titleX, mainY);

  // 7. Event Date ("MONDAY, MARCH 2, 2026") — generous clearance below descenders (j, y, g)
  const displayDate = formatPosterDisplayDate(eventData.eventDate || eventData.date || '');
  ctx.fillStyle = accentGold;
  ctx.font = `600 29.5px ${SANS_FONT}`;
  drawTrackedText(ctx, displayDate, titleX, 1404, 3.2, align);

  // 8. Hairline Divider Above Schedule
  ctx.strokeStyle = titleColor;
  ctx.globalAlpha = 0.32;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(66, 1438);
  ctx.lineTo(1014, 1438);
  ctx.stroke();
  ctx.globalAlpha = 1.0;

  // 9. Schedule Rows & Italic Closing Line
  const rawTimings =
    Array.isArray(eventData.timings) && eventData.timings.length > 0
      ? eventData.timings.filter((t) => (t.label && t.label.trim()) || (t.time && t.time.trim()))
      : [
          { label: 'Puja', time: '5:00 PM' },
          { label: 'Katha', time: '6:00 PM' },
          { label: 'Aarti', time: '7:00 PM' },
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
  if (!closingItalicLine) closingItalicLine = 'Followed by Mahaprasad.';

  const maxRows = scheduleRows.slice(0, 4);
  const rowStep = maxRows.length >= 4 ? 50 : 57;
  const scheduleStartY = 1490;

  maxRows.forEach((r, idx) => {
    const y = scheduleStartY + idx * rowStep;
    ctx.fillStyle = titleColor;
    ctx.textAlign = 'left';
    ctx.font = `400 33.5px ${SANS_FONT}`;
    ctx.fillText(r.label, 69, y);

    if (r.time) {
      ctx.textAlign = 'right';
      ctx.font = `600 34.5px ${SANS_FONT}`;
      ctx.fillText(r.time, 1011, y);
    }
  });

  const closingY = scheduleStartY + maxRows.length * rowStep + 6;
  ctx.fillStyle = accentGold;
  ctx.textAlign = 'left';
  ctx.font = `italic 500 42px ${SERIF_FONT}`;
  ctx.fillText(closingItalicLine, 69, closingY);

  // Optional Ganesh Sanskrit Shloka graphic (from Page 6 of HCC_Devotional_Posters.pdf)
  if (ganeshShlokaImg && maxRows.length <= 2) {
    ctx.drawImage(ganeshShlokaImg, 69, closingY + 18, 430, 76);
  }

  // 10. Sponsors Block
  ctx.fillStyle = accentGold;
  ctx.font = `600 21px ${SANS_FONT}`;
  drawTrackedText(ctx, 'SPONSORS', 69, 1736, 4.4, 'left');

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

  const sponsorLines = [];
  if (sponsorMode === 'needed' || allSponsorNames.length === 0) {
    const fallbackText =
      sponsorMode === 'needed'
        ? `Sponsors Needed • ${(eventData.priestContact || 'Call 865-988-3820').trim()}`
        : 'To be announced';
    sponsorLines.push(fallbackText);
  } else if (allSponsorNames.length <= 2) {
    sponsorLines.push(...allSponsorNames);
  } else {
    for (let i = 0; i < allSponsorNames.length; i += 2) {
      sponsorLines.push(allSponsorNames.slice(i, i + 2).join('  •  '));
    }
  }

  const visibleSponsorLines = sponsorLines.slice(0, 3);
  const spFontSize = visibleSponsorLines.length >= 3 ? 24.5 : 29.5;
  const spStep = visibleSponsorLines.length >= 3 ? 30 : 36;

  ctx.fillStyle = titleColor;
  ctx.textAlign = 'left';
  visibleSponsorLines.forEach((line, idx) => {
    let lineSize = spFontSize;
    ctx.font = `400 ${lineSize}px ${SANS_FONT}`;
    while (ctx.measureText(line).width > 942 && lineSize > 18) {
      lineSize -= 1;
      ctx.font = `400 ${lineSize}px ${SANS_FONT}`;
    }
    ctx.fillText(line, 69, 1775 + idx * spStep);
  });

  // 11. Bottom Hairline Divider & Footer
  ctx.strokeStyle = titleColor;
  ctx.globalAlpha = 0.32;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(66, 1842);
  ctx.lineTo(1014, 1842);
  ctx.stroke();
  ctx.globalAlpha = 1.0;

  ctx.fillStyle = titleColor;
  ctx.textAlign = 'left';
  ctx.font = `400 23.5px ${SANS_FONT}`;
  ctx.fillText('8580 Hickory Creek Road, Lenoir City, TN 37771', 66, 1888);

  ctx.textAlign = 'right';
  ctx.font = `600 27.5px ${SANS_FONT}`;
  ctx.fillText('865-988-3820', 1014, 1888);

  return canvas.toDataURL('image/jpeg', 0.98);
}
