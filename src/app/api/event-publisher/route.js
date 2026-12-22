/**
 * ═══════════════════════════════════════════════════════════════════
 * /api/event-publisher/route.js
 * Event Flyer Compositor, WhatsApp Flyer Drop-in Parser, Template CRUD,
 * and Live Odoo Website (knoxvillemandir.org/event) Publisher API.
 * Protected by per-user page permissions (`event_publisher`).
 * ═══════════════════════════════════════════════════════════════════
 */

import { NextResponse } from 'next/server';
import { getSessionAndPermissions, requireEditPermission } from '@/lib/auth';
import { getCredentials, odooAuth, odooCall } from '@/lib/odooClient';
import {
  getEventPublisherState,
  saveEventPublisherState,
  DEFAULT_TEMPLATES,
} from '@/lib/templeEventsStore';
import {
  compositeTempleFlyer,
  buildWhatsAppAnnouncementCaption,
  formatEventDisplayDate,
  FLYER_THEMES,
} from '@/lib/templeFlyerCompositor';

/**
 * Helper to convert MM-DD-YYYY or YYYY-MM-DD + HH:MM (EST/EDT) into Odoo UTC string YYYY-MM-DD HH:MM:SS
 */
function toOdooUtcDateTime(dateStr = '', timeStr = '17:00') {
  let year, month, day;
  const trimmed = String(dateStr || '').trim();
  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const us = trimmed.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else if (us) {
    month = Number(us[1]);
    day = Number(us[2]);
    year = Number(us[3]);
  } else {
    const now = new Date();
    year = now.getFullYear();
    month = now.getMonth() + 1;
    day = now.getDate();
  }

  const rawTime = String(timeStr || '17:00').trim();
  const ampmMatch = rawTime.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  let hh, mm;
  if (ampmMatch) {
    hh = parseInt(ampmMatch[1], 10);
    mm = parseInt(ampmMatch[2], 10);
    const meridiem = ampmMatch[3].toUpperCase();
    if (meridiem === 'PM' && hh < 12) hh += 12;
    if (meridiem === 'AM' && hh === 12) hh = 0;
  } else {
    [hh, mm] = rawTime.split(':').map((n) => parseInt(n, 10));
  }
  if (isNaN(hh)) hh = 17;
  if (isNaN(mm)) mm = 0;

  // Knoxville is America/New_York (UTC-5 in winter, UTC-4 in DST).
  // Use Intl to compute exact UTC timestamp for America/New_York
  const approxUtc = new Date(Date.UTC(year, month - 1, day, hh + 5, mm, 0));
  const nyParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(approxUtc);
  const nyHour = Number(nyParts.find((p) => p.type === 'hour')?.value ?? hh);
  const diffHours = hh - nyHour;
  const finalUtc = new Date(approxUtc.getTime() + diffHours * 3600 * 1000);

  const pad = (n) => String(n).padStart(2, '0');
  return `${finalUtc.getUTCFullYear()}-${pad(finalUtc.getUTCMonth() + 1)}-${pad(finalUtc.getUTCDate())} ${pad(finalUtc.getUTCHours())}:${pad(finalUtc.getUTCMinutes())}:00`;
}

/**
 * Formats an Odoo UTC date string `YYYY-MM-DD HH:MM:SS` into `MM-DD-YYYY` in America/New_York
 */
function odooUtcToMmDdYyyy(utcStr) {
  if (!utcStr) return '';
  try {
    const dt = new Date(utcStr.replace(' ', 'T') + 'Z');
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(dt);
    const mm = parts.find((p) => p.type === 'month')?.value || '01';
    const dd = parts.find((p) => p.type === 'day')?.value || '01';
    const yyyy = parts.find((p) => p.type === 'year')?.value || '2026';
    return `${mm}-${dd}-${yyyy}`;
  } catch {
    return utcStr;
  }
}

/**
 * Builds the 2-column Odoo Website (`knoxvillemandir.org/event`) HTML description
 * matching the official HCC website layout (Flyer on left + Schedule & Sponsors on right)
 */
function buildOdooEventWebsiteHtml({
  title,
  subtitle,
  displayDate,
  timings = [],
  sponsorMode,
  mainSponsor,
  additionalSponsors = [],
  priestContact,
  attachmentUrl,
}) {
  const safeTimings = timings
    .filter((t) => (t.label && t.label.trim()) || (t.time && t.time.trim()))
    .map((t) => {
      const label = (t.label || '').trim();
      const time = (t.time || '').trim();
      return `<li style="margin-bottom: 8px; font-size: 1.05rem;"><strong>${label}${time ? ':' : ''}</strong> ${time}</li>`;
    })
    .join('\n');

  let sponsorHtml = '';
  const isNeeded =
    sponsorMode === 'needed' ||
    (!mainSponsor && (!additionalSponsors || additionalSponsors.length === 0));

  if (isNeeded) {
    sponsorHtml = `
      <div style="margin-top: 18px; padding: 14px 18px; background: #FFF8EB; border-left: 4px solid #C84B11; border-radius: 8px;">
        <p style="margin: 0 0 4px 0; font-weight: 700; color: #7D111C;">SPONSORS WELCOME &amp; NEEDED</p>
        <p style="margin: 0; color: #3A2314;">To sponsor this Puja or Mahaprasad: <strong>${priestContact || 'Call Mauniji (865-300-3857)'}</strong></p>
      </div>
    `;
  } else {
    const addList = Array.isArray(additionalSponsors)
      ? additionalSponsors
      : String(additionalSponsors || '')
          .split(/\r?\n|,/)
          .map((s) => s.trim())
          .filter(Boolean);

    sponsorHtml = `
      <div style="margin-top: 18px; padding: 14px 18px; background: #FFF8EB; border-left: 4px solid #D4AF37; border-radius: 8px;">
        ${
          mainSponsor
            ? `<p style="margin: 0 0 8px 0; font-size: 1.05rem; color: #7D111C;"><strong>Main Sponsor:</strong> ${mainSponsor}</p>`
            : ''
        }
        ${
          addList.length > 0
            ? `<p style="margin: 0 0 4px 0; font-weight: 700; color: #3A2314;">${mainSponsor ? 'Additional Sponsors:' : 'Event Sponsors:'}</p>
               <p style="margin: 0; color: #3A2314; line-height: 1.6;">${addList.join(' &bull; ')}</p>`
            : ''
        }
      </div>
    `;
  }

  return `
<div class="o_wevent_event_main_description">
  <section class="s_text_image pt32 pb32 o_colored_level" data-snippet="s_image_text">
    <div class="container">
      <div class="row align-items-start">
        <div class="col-lg-6 pt16 pb16">
          <img src="${attachmentUrl}" class="img img-fluid mx-auto rounded shadow" alt="${title}" loading="lazy" style="max-height: 680px; width: auto; border: 2px solid #D4AF37;"/>
        </div>
        <div class="col-lg-6 pt16 pb16">
          <p style="text-transform: uppercase; letter-spacing: 1.5px; color: #C84B11; font-weight: 700; margin-bottom: 4px;">
            ${subtitle || 'All are cordially invited to'}
          </p>
          <h2 style="color: #680E1B; font-weight: 800; margin-bottom: 12px;">${title}</h2>
          <p style="display: inline-block; background: #680E1B; color: #FFF8E7; padding: 6px 16px; border-radius: 999px; font-weight: 700; margin-bottom: 20px;">
            ${displayDate}
          </p>
          <h4 style="color: #3A2314; font-weight: 700; margin-bottom: 10px;">Schedule &amp; Timings</h4>
          <ul style="padding-left: 20px; color: #2F1D12;">
            ${safeTimings}
          </ul>
          ${sponsorHtml}
          <hr style="margin: 22px 0; border-color: #E5D5B5;"/>
          <p style="margin: 0; font-size: 0.95rem; color: #4A3525;">
            <strong>Location:</strong> Hindu Community Center (Knoxville Mandir)<br/>
            8580 Hickory Creek Road, Lenoir City, TN 37771 &bull; (865) 988-3820
          </p>
        </div>
      </div>
    </div>
  </section>
</div>
  `.trim();
}

/**
 * Intelligent text/caption parser so when a user drops a WhatsApp flyer or pastes
 * a WhatsApp message, it extracts Title, Date (converted to MM-DD-YYYY), Timings, and Sponsors.
 */
function parseWhatsAppTextOrFilename({ rawText = '', fileName = '', templates = DEFAULT_TEMPLATES }) {
  const combined = `${fileName.replace(/\.[a-zA-Z0-9]+$/, '').replace(/[_-]+/g, ' ')}\n${rawText}`.trim();
  const lines = combined
    .split(/\r?\n/)
    .map((l) => l.replace(/^[•*◦\-–—\s]+/, '').trim())
    .filter(Boolean);

  // 1. Try matching one of the 25 known templates by keyword
  let matchedTemplate = null;
  const lowerAll = combined.toLowerCase();
  for (const tpl of templates) {
    const keywords = tpl.title.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    if (keywords.some((kw) => lowerAll.includes(kw))) {
      matchedTemplate = tpl;
      break;
    }
  }

  let title = matchedTemplate ? matchedTemplate.title : '';
  if (!title && lines.length > 0) {
    // Pick first meaningful line that isn't "all are cordially invited"
    const candidate = lines.find(
      (l) =>
        !/cordially invited|hcc presents|jai shree|namaste|date:|sponsors?:/i.test(l) &&
        l.length >= 4 &&
        l.length <= 65
    );
    title = candidate || 'Temple Special Puja & Celebration';
  }

  // 2. Date extraction -> normalize to MM-DD-YYYY
  let eventDate = '';
  const mmddyyyyMatch = combined.match(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/);
  const yyyymmddMatch = combined.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  const monthNameMatch = combined.match(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(20\d{2}))?/i
  );

  if (mmddyyyyMatch) {
    const mm = String(mmddyyyyMatch[1]).padStart(2, '0');
    const dd = String(mmddyyyyMatch[2]).padStart(2, '0');
    eventDate = `${mm}-${dd}-${mmddyyyyMatch[3]}`;
  } else if (yyyymmddMatch) {
    const mm = String(yyyymmddMatch[2]).padStart(2, '0');
    const dd = String(yyyymmddMatch[3]).padStart(2, '0');
    eventDate = `${mm}-${dd}-${yyyymmddMatch[1]}`;
  } else if (monthNameMatch) {
    const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const mIdx = monthNames.findIndex((m) => monthNameMatch[1].toLowerCase().startsWith(m));
    const mm = String(mIdx >= 0 ? mIdx + 1 : 1).padStart(2, '0');
    const dd = String(monthNameMatch[2]).padStart(2, '0');
    const yyyy = monthNameMatch[3] || String(new Date().getFullYear());
    eventDate = `${mm}-${dd}-${yyyy}`;
  } else {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    eventDate = `${mm}-${dd}-${now.getFullYear()}`;
  }

  // 3. Timings extraction
  const timings = [];
  const timeRegex = /\b(\d{1,2}(?::\d{2})?\s*(?:AM|PM|am|pm)(?:\s*[-–to]+\s*\d{1,2}(?::\d{2})?\s*(?:AM|PM|am|pm))?)\b/;
  for (const line of lines) {
    const tm = line.match(timeRegex);
    if (tm) {
      const timePart = tm[1].trim().toUpperCase();
      const labelPart = line
        .replace(tm[0], '')
        .replace(/[:\-–|]+/g, ' ')
        .trim();
      timings.push({
        label: labelPart || 'Puja / Event',
        time: timePart,
      });
    } else if (/followed by mahaprasad|mahaprasad/i.test(line) && timings.length < 5) {
      timings.push({ label: 'Followed by Mahaprasad', time: '' });
    }
  }

  // 4. Sponsors extraction
  let mainSponsor = '';
  const additionalSponsors = [];
  let inSponsorsBlock = false;
  let sponsorMode = 'list';

  for (const line of lines) {
    if (/sponsors?\s*:\s*needed/i.test(line)) {
      sponsorMode = 'needed';
      inSponsorsBlock = false;
      continue;
    }
    const mainMatch = line.match(/^main\s+sponsors?\s*:\s*(.+)$/i);
    if (mainMatch) {
      mainSponsor = mainMatch[1].trim();
      sponsorMode = 'main_and_additional';
      inSponsorsBlock = true;
      continue;
    }
    const addMatch = line.match(/^(?:additional\s+)?sponsors?\s*:\s*(.*)$/i);
    if (addMatch) {
      inSponsorsBlock = true;
      const rest = addMatch[1].trim();
      if (rest && !/sponsors?$/i.test(rest)) {
        additionalSponsors.push(rest);
      }
      continue;
    }
    if (inSponsorsBlock) {
      if (/8580 hickory|lenoir city|knoxvillemandir|location:/i.test(line)) {
        inSponsorsBlock = false;
      } else if (line.length >= 3) {
        additionalSponsors.push(line);
      }
    }
  }

  return {
    templateId: matchedTemplate?.id || 'satyanarayan-katha',
    title,
    subtitle: matchedTemplate?.subtitle || 'All are cordially invited to',
    shloka: matchedTemplate?.shloka || 'Hindu Community Center of Knoxville',
    deityImage: matchedTemplate?.deityImage || '/temple-assets/satyanarayan.png',
    theme: matchedTemplate?.theme || 'saffron-gold',
    eventDate,
    timings:
      timings.length > 0
        ? timings
        : matchedTemplate?.defaultTimings || [
            { label: 'Puja', time: '5:00 PM' },
            { label: 'Aarti', time: '7:00 PM' },
            { label: 'Followed by Mahaprasad', time: '' },
          ],
    sponsorMode,
    mainSponsor,
    additionalSponsors,
    priestContact:
      matchedTemplate?.priestContact || 'Call Mauniji (865-300-3857)',
  };
}

export async function GET() {
  const auth = await getSessionAndPermissions('event_publisher');
  if (!auth.success) {
    return NextResponse.json({ error: auth.error || 'Unauthorized access to Event Publisher.' }, { status: auth.status || 403 });
  }
  const { canEdit } = auth;

  try {
    const state = await getEventPublisherState();

    // Also fetch live published/draft events from Odoo (knoxvillemandir.org/event)
    let odooEvents = [];
    try {
      const creds = await getCredentials();
      const uid = await odooAuth(creds);
      if (uid) {
        const rawEvents = await odooCall(
          creds,
          uid,
          'event.event',
          'search_read',
          [[['active', '=', true]]],
          {
            fields: [
              'id',
              'name',
              'date_begin',
              'date_end',
              'is_published',
              'website_url',
              'stage_id',
            ],
            order: 'date_begin desc',
            limit: 40,
          }
        );
        odooEvents = (rawEvents || []).map((ev) => ({
          id: ev.id,
          name: ev.name,
          dateBeginUtc: ev.date_begin,
          dateEndUtc: ev.date_end,
          displayDate: odooUtcToMmDdYyyy(ev.date_begin),
          isPublished: !!ev.is_published,
          websiteUrl: ev.website_url
            ? `https://www.knoxvillemandir.org${ev.website_url}`
            : `https://www.knoxvillemandir.org/event`,
          stageName: Array.isArray(ev.stage_id) ? ev.stage_id[1] : '',
        }));
      }
    } catch (odooErr) {
      console.warn('[event-publisher GET] Odoo fetch warning:', odooErr.message);
    }

    return NextResponse.json({
      success: true,
      canEdit,
      themes: Object.values(FLYER_THEMES),
      settings: state.settings,
      templates: state.templates,
      savedEvents: state.savedEvents,
      odooEvents,
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  const authCheck = await requireEditPermission('event_publisher');
  if (!authCheck.success) {
    return NextResponse.json({ error: authCheck.error || 'Forbidden' }, { status: authCheck.status || 403 });
  }

  try {
    const body = await request.json();
    const { action } = body;
    const state = await getEventPublisherState();

    // ── 1. Render High-Res Flyer Preview & Caption ─────────────────────────
    if (action === 'render-flyer') {
      const eventData = body.eventData || {};
      const useUploadedFlyerOnly = !!eventData.useUploadedFlyerAsFinal && !!eventData.uploadedFlyerBase64;

      let flyerBase64 = '';
      if (useUploadedFlyerOnly) {
        flyerBase64 = eventData.uploadedFlyerBase64;
      } else {
        const rendered = await compositeTempleFlyer(eventData);
        flyerBase64 = rendered.base64;
      }

      const caption = buildWhatsAppAnnouncementCaption(eventData);

      return NextResponse.json({
        success: true,
        flyerBase64,
        caption,
        displayDate: formatEventDisplayDate(eventData.eventDate),
      });
    }

    // ── 2. Parse Dropped WhatsApp Flyer Image / Caption ────────────────────
    if (action === 'extract-from-whatsapp') {
      const parsed = parseWhatsAppTextOrFilename({
        rawText: body.rawText || '',
        fileName: body.fileName || '',
        templates: state.templates,
      });

      return NextResponse.json({
        success: true,
        extracted: parsed,
      });
    }

    // ── 3. Save or Update an Event Template (Add/Edit Events Anytime) ──────
    if (action === 'save-template') {
      const tpl = body.template || {};
      if (!tpl.title || !tpl.title.trim()) {
        return NextResponse.json({ error: 'Template title is required.' }, { status: 400 });
      }
      const id =
        tpl.id ||
        tpl.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') +
          '-' +
          Date.now().toString(36);

      const cleanTemplate = {
        id,
        title: tpl.title.trim(),
        category: tpl.category || 'Monthly Pujas',
        subtitle: tpl.subtitle || 'All are cordially invited to',
        shloka: tpl.shloka || 'Hindu Community Center of Knoxville',
        deityImage: tpl.deityImage || '/temple-assets/satyanarayan.png',
        theme: tpl.theme || 'saffron-gold',
        defaultStartTime: tpl.defaultStartTime || '17:00',
        defaultEndTime: tpl.defaultEndTime || '20:00',
        defaultTimings: Array.isArray(tpl.defaultTimings)
          ? tpl.defaultTimings
          : [
              { label: 'Puja', time: '5:00 PM' },
              { label: 'Aarti', time: '7:00 PM' },
              { label: 'Followed by Mahaprasad', time: '' },
            ],
        defaultSponsorMode: tpl.defaultSponsorMode || 'list',
        defaultMainSponsor: tpl.defaultMainSponsor || '',
        defaultAdditionalSponsors: Array.isArray(tpl.defaultAdditionalSponsors)
          ? tpl.defaultAdditionalSponsors
          : [],
        priestContact:
          tpl.priestContact || 'Call Mauniji (865-300-3857)',
        notes: tpl.notes || '',
      };

      const existingIdx = state.templates.findIndex((t) => t.id === id);
      if (existingIdx >= 0) {
        state.templates[existingIdx] = cleanTemplate;
      } else {
        state.templates.unshift(cleanTemplate);
      }

      await saveEventPublisherState(state);
      return NextResponse.json({
        success: true,
        template: cleanTemplate,
        templates: state.templates,
      });
    }

    // ── 4. Delete an Event Template ────────────────────────────────────────
    if (action === 'delete-template') {
      const { templateId } = body;
      state.templates = state.templates.filter((t) => t.id !== templateId);
      await saveEventPublisherState(state);
      return NextResponse.json({
        success: true,
        templates: state.templates,
      });
    }

    // ── 5. Toggle WhatsApp Auto-Post Setting (ON / OFF) ────────────────────
    if (action === 'update-settings') {
      state.settings = {
        ...state.settings,
        ...(body.settings || {}),
        updatedAt: new Date().toISOString(),
      };
      await saveEventPublisherState(state);
      return NextResponse.json({
        success: true,
        settings: state.settings,
      });
    }

    // ── 6. Publish Flyer & Details to knoxvillemandir.org (Odoo Website) ───
    if (action === 'publish-website') {
      const eventData = body.eventData || {};
      if (!eventData.title) {
        return NextResponse.json({ error: 'Event title is required.' }, { status: 400 });
      }

      // 1. Render or use uploaded flyer image
      let flyerBase64DataUrl = eventData.flyerBase64;
      if (!flyerBase64DataUrl) {
        if (eventData.useUploadedFlyerAsFinal && eventData.uploadedFlyerBase64) {
          flyerBase64DataUrl = eventData.uploadedFlyerBase64;
        } else {
          const rendered = await compositeTempleFlyer(eventData);
          flyerBase64DataUrl = rendered.base64;
        }
      }
      const rawBase64 = flyerBase64DataUrl.includes(',')
        ? flyerBase64DataUrl.split(',')[1]
        : flyerBase64DataUrl;

      // 2. Connect to Odoo
      const creds = await getCredentials();
      const uid = await odooAuth(creds);
      if (!uid) {
        return NextResponse.json({ error: 'Failed to authenticate with Odoo.' }, { status: 500 });
      }

      // 3. Upload public attachment in Odoo (`ir.attachment`)
      const safeSlug = eventData.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/(^_|_$)/g, '');
      const attachmentName = `hcc_flyer_${safeSlug}_${Date.now()}.jpg`;

      const attachmentId = await odooCall(creds, uid, 'ir.attachment', 'create', [
        {
          name: attachmentName,
          type: 'binary',
          datas: rawBase64,
          mimetype: 'image/jpeg',
          public: true,
        },
      ]);

      const attachmentUrl = `/web/image/${attachmentId}/${encodeURIComponent(attachmentName)}`;

      // 4. Build cover_properties & HTML description
      const displayDate = formatEventDisplayDate(eventData.eventDate);
      const descriptionHtml = buildOdooEventWebsiteHtml({
        title: eventData.title,
        subtitle: eventData.subtitle,
        displayDate,
        timings: eventData.timings || [],
        sponsorMode: eventData.sponsorMode,
        mainSponsor: eventData.mainSponsor,
        additionalSponsors: eventData.additionalSponsors,
        priestContact: eventData.priestContact,
        attachmentUrl,
      });

      const coverProps = JSON.stringify({
        'background-image': `url("${attachmentUrl}")`,
        'background_color_class': 'o_cc3',
        'opacity': '0.2',
        'resize_class': 'o_half_screen_height',
      });

      const dateBeginUtc = toOdooUtcDateTime(
        eventData.eventDate,
        eventData.startTime || '17:00'
      );
      const dateEndUtc = toOdooUtcDateTime(
        eventData.eventDate,
        eventData.endTime || '20:00'
      );

      // Resolve Odoo Event Tags from title / category
      const resolveOdooTagIds = () => {
        if (Array.isArray(eventData.tagIds) && eventData.tagIds.length > 0) {
          return eventData.tagIds.map(Number).filter(Boolean);
        }
        const hay = `${eventData.title || ''} ${eventData.category || ''}`.toLowerCase();
        const tagRules = [
          [/\bkatha\b/, 262],
          [/\b(puja|pooja)\b/, 261],
          [/\b(bhajan|kirtan)\b/, 263],
          [/\b(havan|yagna)\b/, 264],
          [/abhishek/, 265],
          [/india\s*fest/, 270],
          [/janmashtami/, 271],
          [/diwali|annakut|nutan varsh/, 272],
          [/adhik/, 268],
          [/shravan/, 269],
          [/festival|shivratri|holi|navratri|ganesh|tulsi|ram navami|hanuman/, 266],
        ];
        const matched = [];
        for (const [re, id] of tagRules) {
          if (re.test(hay) && !matched.includes(id)) matched.push(id);
        }
        return matched.length > 0 ? matched : [273]; // 273 = Temple Event
      };

      // Build plain-text website_meta_description matching Odoo Website SEO / card preview
      const buildMetaDescription = () => {
        const lines = [eventData.title || 'Temple Event', ''];
        const mainSp = (eventData.mainSponsor || '').trim();
        const addSp = Array.isArray(eventData.additionalSponsors)
          ? eventData.additionalSponsors.map((s) => s.trim()).filter(Boolean)
          : String(eventData.additionalSponsors || '')
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean);
        const allSp = [mainSp, ...addSp].filter(Boolean);
        if (eventData.sponsorMode === 'needed' || allSp.length === 0) {
          lines.push('Sponsor: TBD');
        } else {
          lines.push(`Sponsor: ${allSp.join(', ')}`);
        }
        lines.push('');
        for (const t of eventData.timings || []) {
          const lbl = (t.label || '').trim();
          const tm = (t.time || '').trim();
          if (!lbl && !tm) continue;
          lines.push(tm ? `${lbl}: ${tm}` : lbl);
        }
        if (eventData.sponsorMode === 'needed' || allSp.length === 0) {
          lines.push('', `To Sponsor: ${eventData.priestContact || 'Call Mauniji (865-300-3857)'}`);
        }
        return lines.join('\n').trim();
      };

      const odooEventValues = {
        name: eventData.title,
        date_begin: dateBeginUtc,
        date_end: dateEndUtc,
        date_tz: 'America/New_York',
        event_type_id: Number(eventData.eventTypeId) || 2, // 2 = General Temple Event
        tag_ids: [[6, 0, resolveOdooTagIds()]],
        website_meta_description: buildMetaDescription(),
        organizer_id: 27, // Hindu Community Center of Knoxville
        address_id: 1,    // Hindu Community Center
        description: descriptionHtml,
        cover_properties: coverProps,
        is_published: true,
      };

      let odooEventId = eventData.odooEventId ? Number(eventData.odooEventId) : null;

      // Check if an event with same ID exists, or update/create
      if (odooEventId) {
        await odooCall(creds, uid, 'event.event', 'write', [
          [odooEventId],
          odooEventValues,
        ]);
      } else {
        odooEventId = await odooCall(creds, uid, 'event.event', 'create', [
          odooEventValues,
        ]);
      }

      // Link attachment to the event record
      await odooCall(creds, uid, 'ir.attachment', 'write', [
        [attachmentId],
        {
          res_model: 'event.event',
          res_id: odooEventId,
        },
      ]);

      // Fetch website_url from Odoo
      const createdArr = await odooCall(
        creds,
        uid,
        'event.event',
        'search_read',
        [[['id', '=', odooEventId]]],
        { fields: ['id', 'name', 'website_url', 'is_published'], limit: 1 }
      );
      const websitePath = createdArr?.[0]?.website_url || `/event/${odooEventId}`;
      const liveUrl = `https://www.knoxvillemandir.org${websitePath}`;

      // Save to history in Supabase state
      const savedRecord = {
        id: eventData.id || `evt_${Date.now()}`,
        odooEventId,
        attachmentId,
        title: eventData.title,
        subtitle: eventData.subtitle,
        eventDate: eventData.eventDate,
        displayDate,
        startTime: eventData.startTime || '17:00',
        endTime: eventData.endTime || '20:00',
        timings: eventData.timings || [],
        sponsorMode: eventData.sponsorMode || 'list',
        mainSponsor: eventData.mainSponsor || '',
        additionalSponsors: eventData.additionalSponsors || [],
        priestContact: eventData.priestContact || '',
        theme: eventData.theme || 'saffron-gold',
        deityImage: eventData.deityImage || '/temple-assets/satyanarayan.png',
        liveUrl,
        publishedAt: new Date().toISOString(),
        publishedBy: authCheck.user?.name || authCheck.user?.email || 'Admin',
      };

      const existingIdx = state.savedEvents.findIndex(
        (e) => e.id === savedRecord.id || (e.odooEventId && e.odooEventId === odooEventId)
      );
      if (existingIdx >= 0) {
        state.savedEvents[existingIdx] = savedRecord;
      } else {
        state.savedEvents.unshift(savedRecord);
      }

      await saveEventPublisherState(state);

      return NextResponse.json({
        success: true,
        odooEventId,
        attachmentId,
        liveUrl,
        savedRecord,
        savedEvents: state.savedEvents,
      });
    }

    // ── 7. Unpublish or Delete an Odoo Website Event ───────────────────────
    if (action === 'toggle-odoo-publish') {
      const { odooEventId, isPublished } = body;
      if (!odooEventId) {
        return NextResponse.json({ error: 'odooEventId is required.' }, { status: 400 });
      }
      const creds = await getCredentials();
      const uid = await odooAuth(creds);
      await odooCall(creds, uid, 'event.event', 'write', [
        [Number(odooEventId)],
        { is_published: !!isPublished },
      ]);

      return NextResponse.json({
        success: true,
        odooEventId,
        isPublished: !!isPublished,
      });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err) {
    console.error('[event-publisher POST] Error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
