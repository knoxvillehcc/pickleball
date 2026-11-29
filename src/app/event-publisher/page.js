'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/components/ClientLayout';
import { renderDevotionalPosterInBrowser, formatPosterDisplayDate } from '@/lib/clientPosterCanvas';

const DEITY_ARTWORK_OPTIONS = [
  { label: 'Shree Satyanarayan Bhagwan', value: '/temple-assets/satyanarayan.png' },
  { label: 'Lord Balaji & Mahalakshmi', value: '/temple-assets/balaji.png' },
  { label: 'Sacred Havan Kund (Copper)', value: '/temple-assets/havan.png' },
  { label: 'Sacred Havan Kund (Marigold Altar)', value: '/temple-assets/havan_alt1.png' },
  { label: 'Sacred Havan Kund (Evening Puja)', value: '/temple-assets/havan_alt2.png' },
  { label: 'Mata Tulsi & Lord Vishnu (Tulsi Vivah)', value: '/temple-assets/tulsi_vivah.png' },
  { label: 'Shree Umiya Mataji', value: '/temple-assets/umiya_mata.png' },
  { label: 'Shreenathji Bhagwan', value: '/temple-assets/shreenathji.png' },
  { label: 'Lord Ganesha (Ganesh Chaturthi)', value: '/temple-assets/ganesh.png' },
  { label: 'Lord Shiva (Maha Shivratri)', value: '/temple-assets/shivratri.png' },
  { label: 'Holika Dahan / Festival of Colors', value: '/temple-assets/holi.png' },
  { label: 'Mandir Anniversary & Shikhara', value: '/temple-assets/anniversary.png' },
  { label: 'Annual Murti Patotsav', value: '/temple-assets/patotsav.png' },
  { label: 'Ugadi / Gudi Padwa Kalasha', value: '/temple-assets/ugadi.png' },
  { label: 'Bhagavad Gita Jayanti', value: '/temple-assets/gita_jayanti.png' },
  { label: 'Goddess Durga (Vijaya Dashami / Dussehra)', value: '/temple-assets/dussehra.png' },
  { label: 'Goddess Mahalakshmi (Diwali Puja)', value: '/temple-assets/laxmi_puja.png' },
  { label: 'Sharad Purnima Raas Garba', value: '/temple-assets/sharad_purnima.png' },
  { label: 'Navratri Durga Ashtami Havan', value: '/temple-assets/durga_ashtami.png' },
  { label: 'Navratri Garba Mahotsav', value: '/temple-assets/navratri_garba.png' },
  { label: 'Govardhan Puja & Annakut Darshan', value: '/temple-assets/annakut.png' },
  { label: 'Lord Shree Ram (Ram Navami)', value: '/temple-assets/ram_navami.png' },
  { label: 'Shree Sita Rama Kalyanam', value: '/temple-assets/ram_sita_kalyanam.png' },
];

const cardStyle = {
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border)',
  borderRadius: '14px',
  boxShadow: 'var(--shadow)',
  transition: 'all 0.2s var(--ease)',
};

const inputStyle = {
  width: '100%',
  padding: '10px 14px',
  backgroundColor: 'var(--bg-input)',
  border: '1px solid var(--border)',
  borderRadius: '10px',
  color: 'var(--text-primary)',
  fontSize: '13.5px',
  fontWeight: '500',
  outline: 'none',
  fontFamily: 'inherit',
};

const labelStyle = {
  display: 'block',
  fontSize: '11px',
  fontWeight: '700',
  color: 'var(--text-secondary)',
  textTransform: 'uppercase',
  letterSpacing: '0.6px',
  marginBottom: '6px',
};

function getTodayMmDdYyyy() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${mm}-${dd}-${now.getFullYear()}`;
}

function isoToMmDdYyyy(isoStr) {
  if (!isoStr) return '';
  const m = String(isoStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[2]}-${m[3]}-${m[1]}`;
  return isoStr;
}

function mmDdYyyyToIso(usStr) {
  if (!usStr) return '';
  const m = String(usStr).match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (m) return `${m[3]}-${m[1]}-${m[2]}`;
  return '';
}

export default function EventPublisherPage() {
  const { canEdit, isViewOnly } = useAuth();
  const hasEdit = canEdit('event_publisher');
  const viewOnly = isViewOnly('event_publisher');
  const hasWhatsappPerm = canEdit('whatsapp_connect');

  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [publishingWeb, setPublishingWeb] = useState(false);
  const [sendingWa, setSendingWa] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  // Store state
  const [templates, setTemplates] = useState([]);
  const [themes, setThemes] = useState([]);
  const [savedEvents, setSavedEvents] = useState([]);
  const [odooEvents, setOdooEvents] = useState([]);
  const [whatsappEnabled, setWhatsappEnabled] = useState(false);
  const [waGroups, setWaGroups] = useState([]);
  const [selectedWaGroups, setSelectedWaGroups] = useState(['hcc-main-announcements']);
  const [postToWaStatus, setPostToWaStatus] = useState(false);

  // WhatsApp Device QR Connection state (restricted to whatsapp_connect permission)
  const [waDeviceStatus, setWaDeviceStatus] = useState({
    status: 'DISCONNECTED',
    qrDataUrl: null,
    connectedPhone: null,
    connectedName: null,
  });
  const [connectingWaDevice, setConnectingWaDevice] = useState(false);
  const [newWaGroupName, setNewWaGroupName] = useState('');
  const [showAddWaGroup, setShowAddWaGroup] = useState(false);

  // Custom extra caption words & manual override flag
  const [customCaptionNotes, setCustomCaptionNotes] = useState('');
  const [captionManuallyEdited, setCaptionManuallyEdited] = useState(false);

  // Filters & search
  const [templateSearch, setTemplateSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [activeTab, setActiveTab] = useState('studio'); // 'studio' | 'whatsapp-import' | 'website-events'

  // Active Event Form State
  const [selectedTemplateId, setSelectedTemplateId] = useState('satyanarayan-katha');
  const [odooEventId, setOdooEventId] = useState('');
  const [title, setTitle] = useState('Shree Satyanarayan Katha');
  const [category, setCategory] = useState('Monthly Pujas');
  const [subtitle, setSubtitle] = useState('All are cordially invited to');
  const [shloka, setShloka] = useState('Om Namo Bhagavate Vasudevaya');
  const [eventDate, setEventDate] = useState(getTodayMmDdYyyy());
  const [startTime, setStartTime] = useState('17:00');
  const [endTime, setEndTime] = useState('20:00');
  const [theme, setTheme] = useState('auto-poster');
  const [deityImage, setDeityImage] = useState('/temple-assets/satyanarayan.png');
  const [customDeityImage, setCustomDeityImage] = useState('');
  const [timings, setTimings] = useState([
    { label: 'Puja', time: '5:00 PM' },
    { label: 'Katha', time: '6:00 PM' },
    { label: 'Aarti', time: '7:00 PM' },
    { label: 'Followed by Mahaprasad', time: '' },
  ]);
  const [sponsorMode, setSponsorMode] = useState('main_and_additional');
  const [mainSponsor, setMainSponsor] = useState('Ganesh & Ami Joshi');
  const [additionalSponsorsText, setAdditionalSponsorsText] = useState(
    'Sirisha and Srinivas Tummala\nPavani and Vivek Mongolu\nLalitha and Rakesh Battineni\nAparna and Kalyan Gottiparthi'
  );
  const [priestContact, setPriestContact] = useState(
    'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)'
  );

  // WhatsApp Import Mode state
  const [uploadedFlyerBase64, setUploadedFlyerBase64] = useState('');
  const [uploadedFlyerName, setUploadedFlyerName] = useState('');
  const [useUploadedFlyerAsFinal, setUseUploadedFlyerAsFinal] = useState(false);
  const [whatsappPasteText, setWhatsappPasteText] = useState('');

  // Live Preview Output
  const [flyerPreviewBase64, setFlyerPreviewBase64] = useState('');
  const [whatsappCaption, setWhatsappCaption] = useState('');
  const [lastPublishedUrl, setLastPublishedUrl] = useState('');
  const [copiedCaption, setCopiedCaption] = useState(false);

  const fileInputRef = useRef(null);
  const deityUploadRef = useRef(null);

  const showNotice = (type, text) => {
    setStatusMessage({ type, text });
    setTimeout(() => {
      setStatusMessage((prev) => (prev?.text === text ? null : prev));
    }, 7000);
  };

  const applyTemplateToForm = useCallback((tpl) => {
    if (!tpl) return;
    setSelectedTemplateId(tpl.id);
    setOdooEventId('');
    setTitle(tpl.title || '');
    setCategory(tpl.category || 'Monthly Pujas');
    setSubtitle(tpl.subtitle || 'All are cordially invited to');
    setShloka(tpl.shloka || 'Hindu Community Center of Knoxville');
    setStartTime(tpl.defaultStartTime || '17:00');
    setEndTime(tpl.defaultEndTime || '20:00');
    setTheme(tpl.theme || 'auto-poster');
    setDeityImage(tpl.deityImage || '/temple-assets/satyanarayan.png');
    setCustomDeityImage('');
    setUseUploadedFlyerAsFinal(false);
    setTimings(
      Array.isArray(tpl.defaultTimings) && tpl.defaultTimings.length > 0
        ? tpl.defaultTimings.map((t) => ({ ...t }))
        : [
            { label: 'Puja', time: '5:00 PM' },
            { label: 'Aarti', time: '7:00 PM' },
            { label: 'Followed by Mahaprasad', time: '' },
          ]
    );
    setSponsorMode(tpl.defaultSponsorMode || 'list');
    setMainSponsor(tpl.defaultMainSponsor || '');
    setAdditionalSponsorsText(
      Array.isArray(tpl.defaultAdditionalSponsors)
        ? tpl.defaultAdditionalSponsors.join('\n')
        : ''
    );
    setPriestContact(
      tpl.priestContact || 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)'
    );
  }, []);

  const buildCurrentEventPayload = useCallback(() => {
    const additionalSponsors = additionalSponsorsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    return {
      templateId: selectedTemplateId,
      odooEventId: odooEventId || null,
      title,
      category,
      subtitle,
      shloka,
      eventDate,
      startTime,
      endTime,
      theme,
      deityImage,
      customDeityImage: customDeityImage || null,
      timings,
      sponsorMode,
      mainSponsor,
      additionalSponsors,
      priestContact,
      customCaptionNotes,
      uploadedFlyerBase64: uploadedFlyerBase64 || null,
      useUploadedFlyerAsFinal,
    };
  }, [
    selectedTemplateId,
    odooEventId,
    title,
    category,
    subtitle,
    shloka,
    eventDate,
    startTime,
    endTime,
    theme,
    deityImage,
    customDeityImage,
    timings,
    sponsorMode,
    mainSponsor,
    additionalSponsorsText,
    priestContact,
    customCaptionNotes,
    uploadedFlyerBase64,
    useUploadedFlyerAsFinal,
  ]);

  const buildClientCaption = useCallback((payload) => {
    const tTitle = (payload.title || 'Temple Event').trim();
    const tSub = (payload.subtitle || 'All are cordially invited to').trim();
    const dispDate = formatPosterDisplayDate(payload.eventDate || '');
    const tTimings = Array.isArray(payload.timings) ? payload.timings : [];
    const mSponsor = (payload.mainSponsor || '').trim();
    const addSponsors = Array.isArray(payload.additionalSponsors) ? payload.additionalSponsors : [];
    const pContact = (payload.priestContact || 'Call Mauniji (865-300-3857) / Durgaji (865-773-5396)').trim();

    const lines = [
      `*Jai Shree Krishna / Namaste HCC Family!*`,
      ``,
      `${tSub}`,
      `*${tTitle.toUpperCase()}*`,
      `*Date:* ${dispDate}`,
      ``,
      `*Schedule & Timings:*`,
    ];

    for (const t of tTimings) {
      if (!t.label && !t.time) continue;
      lines.push(t.time ? `• *${t.label}:* ${t.time}` : `• _${t.label}_`);
    }

    lines.push(``);
    if (payload.sponsorMode === 'needed' || (!mSponsor && addSponsors.length === 0)) {
      lines.push(`*Sponsors:* Needed — ${pContact}`);
    } else {
      if (mSponsor) lines.push(`*Main Sponsor:* ${mSponsor}`);
      if (addSponsors.length > 0) lines.push(`*Sponsors:* ${addSponsors.join(' • ')}`);
    }

    lines.push(
      ``,
      `*Location:* Hindu Community Center (Knoxville Mandir)`,
      `8580 Hickory Creek Road, Lenoir City, TN 37771 • 865-988-3820`,
      `*Website:* https://www.knoxvillemandir.org/event`
    );

    const extra = (payload.customCaptionNotes || '').trim();
    if (extra) lines.push(``, extra);

    return lines.join('\n');
  }, []);

  const triggerRenderPreview = useCallback(
    async (customPayload = null, forceRebuildCaption = false, showSuccessToast = false) => {
      setRendering(true);
      try {
        const payload = customPayload || buildCurrentEventPayload();

        if (payload.useUploadedFlyerAsFinal && payload.uploadedFlyerBase64) {
          setFlyerPreviewBase64(payload.uploadedFlyerBase64);
        } else {
          // Render 1080×1920 Full-HD poster directly on HTML5 Canvas in browser (100% font & color guaranteed)
          const canvasDataUrl = await renderDevotionalPosterInBrowser(payload);
          if (canvasDataUrl) {
            setFlyerPreviewBase64(canvasDataUrl);
          }
        }

        const generatedCaption = buildClientCaption(payload);
        if (!captionManuallyEdited || forceRebuildCaption) {
          setWhatsappCaption(generatedCaption);
          if (forceRebuildCaption) setCaptionManuallyEdited(false);
        } else {
          setWhatsappCaption((prev) => prev || generatedCaption);
        }

        if (showSuccessToast) {
          showNotice('success', 'Updated 1080×1920 Full-HD Devotional Poster preview.');
        }
      } catch (err) {
        showNotice('error', 'Failed to render flyer preview: ' + err.message);
      } finally {
        setRendering(false);
      }
    },
    [buildCurrentEventPayload, buildClientCaption, captionManuallyEdited]
  );

  const loadInitialData = useCallback(async () => {
    try {
      const [pubRes, waRes] = await Promise.all([
        fetch('/api/event-publisher'),
        fetch('/api/event-publisher/whatsapp'),
      ]);
      const pubData = await pubRes.json();
      const waData = await waRes.json();

      if (pubData.success) {
        setTemplates(pubData.templates || []);
        setThemes(pubData.themes || []);
        setSavedEvents(pubData.savedEvents || []);
        setOdooEvents(pubData.odooEvents || []);
        setWhatsappEnabled(!!pubData.settings?.whatsappAutoPostEnabled);
      }
      if (waData.success) {
        if (waData.config?.groups) setWaGroups(waData.config.groups);
        if (waData.deviceStatus) setWaDeviceStatus(waData.deviceStatus);
      }
    } catch (err) {
      showNotice('error', 'Failed to load Event Publisher state: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (active) await loadInitialData();
    })();
    return () => {
      active = false;
    };
  }, [loadInitialData]);

  // Live debounced HTML5 Canvas re-render whenever any flyer field changes
  useEffect(() => {
    const timer = setTimeout(() => {
      triggerRenderPreview();
    }, 150);
    return () => clearTimeout(timer);
  }, [triggerRenderPreview]);

  const handleToggleWhatsappSetting = async (nextVal) => {
    if (!hasEdit) return;
    setWhatsappEnabled(nextVal);
    try {
      await fetch('/api/event-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update-settings',
          settings: { whatsappAutoPostEnabled: nextVal },
        }),
      });
      showNotice(
        'success',
        nextVal
          ? 'WhatsApp Auto-Post enabled. You can now broadcast directly to HCC WhatsApp Groups & Status.'
          : 'WhatsApp Auto-Post turned OFF. Website-only & manual WhatsApp import mode active.'
      );
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleWhatsAppFlyerUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFlyerName(file.name);

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target?.result || '';
      setUploadedFlyerBase64(base64);
      setUseUploadedFlyerAsFinal(true);
      setFlyerPreviewBase64(base64);

      try {
        const res = await fetch('/api/event-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'extract-from-whatsapp',
            fileName: file.name,
            rawText: whatsappPasteText,
          }),
        });
        const data = await res.json();
        if (data.success && data.extracted) {
          const ex = data.extracted;
          setTitle(ex.title || title);
          setSubtitle(ex.subtitle || subtitle);
          setShloka(ex.shloka || shloka);
          setEventDate(ex.eventDate || eventDate);
          setTheme(ex.theme || theme);
          setDeityImage(ex.deityImage || deityImage);
          if (Array.isArray(ex.timings) && ex.timings.length > 0) {
            setTimings(ex.timings);
          }
          setSponsorMode(ex.sponsorMode || 'list');
          if (ex.mainSponsor) setMainSponsor(ex.mainSponsor);
          if (Array.isArray(ex.additionalSponsors) && ex.additionalSponsors.length > 0) {
            setAdditionalSponsorsText(ex.additionalSponsors.join('\n'));
          }
          showNotice(
            'success',
            `Imported WhatsApp flyer "${file.name}". Review timings & sponsors below, then click "Publish to Website (knoxvillemandir.org)".`
          );
        }
      } catch (err) {
        showNotice('error', err.message);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExtractFromText = async () => {
    if (!whatsappPasteText.trim() && !uploadedFlyerName) {
      showNotice('error', 'Paste the WhatsApp message text or upload a WhatsApp flyer image first.');
      return;
    }
    try {
      const res = await fetch('/api/event-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'extract-from-whatsapp',
          fileName: uploadedFlyerName,
          rawText: whatsappPasteText,
        }),
      });
      const data = await res.json();
      if (data.success && data.extracted) {
        const ex = data.extracted;
        setTitle(ex.title);
        setSubtitle(ex.subtitle);
        setShloka(ex.shloka);
        setEventDate(ex.eventDate);
        setTheme(ex.theme);
        setDeityImage(ex.deityImage);
        setTimings(ex.timings);
        setSponsorMode(ex.sponsorMode);
        setMainSponsor(ex.mainSponsor || '');
        setAdditionalSponsorsText((ex.additionalSponsors || []).join('\n'));
        showNotice(
          'success',
          'Auto-extracted Event Title, Date (MM-DD-YYYY), Schedule Timings, and Sponsors from WhatsApp post.'
        );
        if (!useUploadedFlyerAsFinal) {
          setTimeout(() => triggerRenderPreview(), 150);
        }
      }
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleCustomDeityUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = ev.target?.result || '';
      setCustomDeityImage(base64);
      setUseUploadedFlyerAsFinal(false);
      showNotice('success', 'Custom Deity / Event artwork loaded. Click "Update Flyer Preview" to render.');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAsTemplate = async (asNew = false) => {
    if (!hasEdit) return;
    try {
      const additionalSponsors = additionalSponsorsText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/event-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save-template',
          template: {
            id: asNew ? '' : selectedTemplateId,
            title,
            category,
            subtitle,
            shloka,
            deityImage: customDeityImage || deityImage,
            theme,
            defaultStartTime: startTime,
            defaultEndTime: endTime,
            defaultTimings: timings,
            defaultSponsorMode: sponsorMode,
            defaultMainSponsor: mainSponsor,
            defaultAdditionalSponsors: additionalSponsors,
            priestContact,
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        setTemplates(data.templates || []);
        setSelectedTemplateId(data.template.id);
        showNotice(
          'success',
          asNew
            ? `Added new event template "${data.template.title}" to library.`
            : `Updated template "${data.template.title}".`
        );
      } else {
        showNotice('error', data.error || 'Failed to save template.');
      }
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleDeleteTemplate = async (tplId, tplTitle) => {
    if (!hasEdit) return;
    if (!window.confirm(`Remove template "${tplTitle}" from the template library?`)) return;
    try {
      const res = await fetch('/api/event-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete-template',
          templateId: tplId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setTemplates(data.templates || []);
        showNotice('success', `Removed template "${tplTitle}".`);
      }
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handlePublishToWebsite = async () => {
    if (!hasEdit) return;
    setPublishingWeb(true);
    try {
      const payload = {
        ...buildCurrentEventPayload(),
        flyerBase64: flyerPreviewBase64 || null,
      };
      const res = await fetch('/api/event-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'publish-website',
          eventData: payload,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setOdooEventId(String(data.odooEventId));
        setLastPublishedUrl(data.liveUrl);
        setSavedEvents(data.savedEvents || []);
        loadInitialData();
        showNotice(
          'success',
          `Published "${title}" to knoxvillemandir.org (Odoo Event #${data.odooEventId}).`
        );
      } else {
        showNotice('error', data.error || 'Failed to publish to knoxvillemandir.org');
      }
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setPublishingWeb(false);
    }
  };

  const handleToggleOdooEventPublish = async (evId, nextState) => {
    if (!hasEdit) return;
    try {
      const res = await fetch('/api/event-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle-odoo-publish',
          odooEventId: evId,
          isPublished: nextState,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setOdooEvents((prev) =>
          prev.map((e) => (e.id === evId ? { ...e, isPublished: nextState } : e))
        );
        showNotice(
          'success',
          `Event #${evId} is now ${nextState ? 'Published' : 'Unpublished'} on knoxvillemandir.org.`
        );
      }
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleConnectWhatsappDevice = async () => {
    if (!hasWhatsappPerm) {
      showNotice(
        'error',
        'Restricted: Only Administrators or users granted "WhatsApp Device & Broadcast" permission can connect WhatsApp.'
      );
      return;
    }
    setConnectingWaDevice(true);
    try {
      const res = await fetch('/api/event-publisher/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'connect-device' }),
      });
      const data = await res.json();
      if (data.success && data.deviceStatus) {
        setWaDeviceStatus(data.deviceStatus);
        showNotice(
          'success',
          data.deviceStatus.status === 'CONNECTED'
            ? 'WhatsApp device connected!'
            : 'Generating WhatsApp QR Code — scan with your phone in WhatsApp -> Linked Devices.'
        );
      } else {
        showNotice('error', data.error || 'Failed to start WhatsApp connection.');
      }
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setConnectingWaDevice(false);
    }
  };

  const handleDisconnectWhatsappDevice = async () => {
    if (!hasWhatsappPerm) return;
    if (!window.confirm('Disconnect the linked WhatsApp device from the HCC Dashboard?')) return;
    try {
      const res = await fetch('/api/event-publisher/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'disconnect-device' }),
      });
      const data = await res.json();
      if (data.success && data.deviceStatus) {
        setWaDeviceStatus(data.deviceStatus);
        showNotice('success', 'WhatsApp device disconnected.');
      }
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleRefreshWhatsappGroups = async () => {
    if (!hasWhatsappPerm) return;
    try {
      const res = await fetch('/api/event-publisher/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'refresh-groups' }),
      });
      const data = await res.json();
      if (data.success) {
        loadInitialData();
        showNotice('success', 'Refreshed WhatsApp groups from linked device.');
      }
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  const handleAddWhatsappGroup = async () => {
    if (!hasWhatsappPerm || !newWaGroupName.trim()) return;
    try {
      const res = await fetch('/api/event-publisher/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save-group',
          name: newWaGroupName.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setWaGroups(data.groups || []);
        setNewWaGroupName('');
        setShowAddWaGroup(false);
        showNotice('success', 'Added WhatsApp group to broadcast list.');
      }
    } catch (err) {
      showNotice('error', err.message);
    }
  };

  // Poll QR / Connection state while waiting for user to scan QR
  useEffect(() => {
    if (
      !whatsappEnabled ||
      (waDeviceStatus.status !== 'INITIALIZING' && waDeviceStatus.status !== 'QR_READY')
    ) {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const res = await fetch('/api/event-publisher/whatsapp');
        const data = await res.json();
        if (data.success && data.deviceStatus) {
          setWaDeviceStatus(data.deviceStatus);
          if (data.config?.groups) setWaGroups(data.config.groups);
        }
      } catch {}
    }, 3000);
    return () => clearInterval(timer);
  }, [whatsappEnabled, waDeviceStatus.status]);

  const handleSendWhatsApp = async () => {
    if (!hasWhatsappPerm) {
      showNotice(
        'error',
        'Restricted: Only Administrators or users granted "WhatsApp Device & Broadcast" permission can broadcast to WhatsApp.'
      );
      return;
    }
    setSendingWa(true);
    try {
      const res = await fetch('/api/event-publisher/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send-whatsapp',
          eventTitle: title,
          eventDate,
          groupIds: selectedWaGroups,
          postToStatus: postToWaStatus,
          caption: whatsappCaption,
          flyerBase64: flyerPreviewBase64,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showNotice(
          'success',
          data.bridgeDelivered
            ? `Flyer & announcement posted to ${selectedWaGroups.length} WhatsApp group(s)!`
            : `WhatsApp broadcast logged & caption copied! Opening WhatsApp Web share...`
        );
        if (!data.bridgeDelivered && whatsappCaption) {
          await navigator.clipboard.writeText(whatsappCaption);
          window.open(
            `https://web.whatsapp.com/send?text=${encodeURIComponent(whatsappCaption)}`,
            '_blank',
            'noopener,noreferrer'
          );
        }
      } else {
        showNotice('error', data.error || 'WhatsApp broadcast failed');
      }
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setSendingWa(false);
    }
  };

  const handleDownloadFlyer = () => {
    if (!flyerPreviewBase64) return;
    const a = document.createElement('a');
    a.href = flyerPreviewBase64;
    const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    a.download = `HCC_Flyer_${safeName}_${eventDate}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyCaption = async () => {
    if (!whatsappCaption) return;
    await navigator.clipboard.writeText(whatsappCaption);
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 2500);
  };

  const filteredTemplates = templates.filter((t) => {
    const matchesCat = categoryFilter === 'All' || t.category === categoryFilter;
    const matchesSearch =
      !templateSearch.trim() ||
      t.title.toLowerCase().includes(templateSearch.toLowerCase()) ||
      (t.category || '').toLowerCase().includes(templateSearch.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const categories = ['All', 'Monthly Pujas', 'Annual Festivals', 'Community Pujas', 'Festival Greetings'];
  const publishedOdooCount = odooEvents.filter((e) => e.isPublished).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', paddingBottom: '36px', color: 'var(--text-primary)' }}>
      {/* ── HERO HEADER CARD (Matches Banner / LED Ads / Navratri Pages) ── */}
      <div
        style={{
          ...cardStyle,
          padding: '22px 24px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'var(--accent-glow)',
              border: '1px solid var(--border-badge-pill)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent)',
              flexShrink: 0,
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="18" height="18" x="3" y="3" rx="2" />
              <circle cx="9" cy="9" r="2" />
              <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
            </svg>
          </div>
          <div>
            <h1
              style={{
                margin: 0,
                fontSize: '26px',
                fontWeight: '700',
                color: 'var(--text-primary)',
                lineHeight: 1.15,
                letterSpacing: '-0.5px',
              }}
            >
              Event Flyers &amp;{' '}
              <span
                style={{
                  background: 'linear-gradient(135deg, var(--accent) 30%, #D4AF37 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                }}
              >
                Website Publisher
              </span>
            </h1>
            <p
              style={{
                margin: '6px 0 0',
                color: 'var(--text-secondary)',
                fontSize: '13.5px',
                fontWeight: '500',
              }}
            >
              Design official HCC temple flyers, edit timings &amp; sponsors, import WhatsApp flyers, and publish directly to{' '}
              <a
                href="https://www.knoxvillemandir.org/event"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--accent)', fontWeight: '700', textDecoration: 'underline' }}
              >
                knoxvillemandir.org/event
              </a>
            </p>
          </div>
        </div>

        {/* Right Controls: View-Only Badge + Master WhatsApp Auto-Post Switch */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          {viewOnly && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: '700',
                backgroundColor: 'var(--bg-badge-pill)',
                color: 'var(--text-badge-pill)',
                border: '1px solid var(--border-badge-pill)',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              View-Only Access
            </span>
          )}

          {/* WhatsApp Auto-Post On/Off Toggle Card */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 16px',
              borderRadius: '12px',
              backgroundColor: 'var(--bg-input)',
              border: '1px solid var(--border)',
            }}
          >
            <div>
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: '700',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  color: 'var(--text-primary)',
                }}
              >
                WhatsApp Auto-Post
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', fontWeight: '500' }}>
                {whatsappEnabled ? 'ON (Website + WhatsApp)' : 'OFF (Update Website Only)'}
              </div>
            </div>

            <button
              type="button"
              disabled={!hasEdit}
              onClick={() => handleToggleWhatsappSetting(!whatsappEnabled)}
              title="Toggle WhatsApp Auto-Post ON or OFF"
              style={{
                position: 'relative',
                width: '46px',
                height: '26px',
                borderRadius: '999px',
                border: 'none',
                backgroundColor: whatsappEnabled ? 'var(--text-success)' : 'var(--border-hover)',
                cursor: hasEdit ? 'pointer' : 'not-allowed',
                opacity: hasEdit ? 1 : 0.5,
                transition: 'background-color 0.2s',
                padding: 0,
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  top: '3px',
                  left: whatsappEnabled ? '23px' : '3px',
                  width: '20px',
                  height: '20px',
                  borderRadius: '50%',
                  backgroundColor: '#FFFFFF',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                  transition: 'left 0.2s',
                }}
              />
            </button>
          </div>
        </div>
      </div>

      {/* ── KPI STAT CARDS (Matches HCC Dashboard Top Border Accent Cards) ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
        {[
          {
            label: 'Temple Event Templates',
            value: templates.length,
            sub: 'Add, edit, or delete anytime',
            color: 'var(--accent)',
          },
          {
            label: 'Live Website Events',
            value: publishedOdooCount,
            sub: 'Published on knoxvillemandir.org',
            color: 'var(--text-success)',
          },
          {
            label: 'Active Publishing Mode',
            value: whatsappEnabled ? 'Web + WhatsApp' : 'Website Only',
            sub: whatsappEnabled ? 'Group & 24h Status enabled' : 'Manual WA import & web sync',
            color: 'var(--maroon)',
          },
          {
            label: 'Synced Flyers History',
            value: savedEvents.length,
            sub: 'Saved in dashboard archive',
            color: '#0284C7',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            style={{
              ...cardStyle,
              padding: '18px 20px',
              borderTop: `2.5px solid ${kpi.color}`,
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: '700',
                color: 'var(--text-secondary)',
                textTransform: 'uppercase',
                letterSpacing: '0.6px',
                marginBottom: '6px',
              }}
            >
              {kpi.label}
            </div>
            <div style={{ fontSize: '26px', fontWeight: '700', color: 'var(--text-primary)', lineHeight: 1.1 }}>
              {kpi.value}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px', fontWeight: '500' }}>
              {kpi.sub}
            </div>
          </div>
        ))}
      </div>

      {/* ── STATUS BANNER ── */}
      {statusMessage && (
        <div
          style={{
            padding: '14px 18px',
            borderRadius: '12px',
            backgroundColor:
              statusMessage.type === 'error' ? 'var(--bg-error)' : 'rgba(16, 185, 129, 0.10)',
            border: `1px solid ${
              statusMessage.type === 'error' ? 'var(--border-error)' : 'rgba(16, 185, 129, 0.30)'
            }`,
            color: statusMessage.type === 'error' ? 'var(--text-error)' : 'var(--text-success)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            fontSize: '13.5px',
            fontWeight: '600',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              {statusMessage.type === 'error' ? (
                <>
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </>
              ) : (
                <polyline points="20 6 9 17 4 12" />
              )}
            </svg>
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              fontSize: '12px',
              fontWeight: '700',
              textDecoration: 'underline',
              cursor: 'pointer',
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── WORKFLOW TABS BAR ── */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        {[
          {
            id: 'studio',
            label: '1. Temple Flyer Designer & Website Publisher',
            icon: (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            ),
          },
          {
            id: 'whatsapp-import',
            label: '2. Import Flyer from Manual WhatsApp Post (Website-Only Sync)',
            icon: (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            ),
          },
          {
            id: 'website-events',
            label: `3. Live knoxvillemandir.org Events (${odooEvents.length})`,
            icon: (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
            ),
          },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                borderRadius: '11px',
                fontSize: '13px',
                fontWeight: '700',
                cursor: 'pointer',
                border: active ? 'none' : '1px solid var(--border)',
                backgroundColor: active ? 'var(--accent)' : 'var(--bg-card)',
                color: active ? '#FFFFFF' : 'var(--text-secondary)',
                boxShadow: active ? '0 4px 12px var(--accent-glow)' : 'var(--shadow)',
                transition: 'all 0.2s',
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── TAB 2: IMPORT MANUALLY POSTED WHATSAPP FLYER PANEL ── */}
      {activeTab === 'whatsapp-import' && (
        <div
          style={{
            ...cardStyle,
            padding: '22px 24px',
            border: '1.5px dashed var(--accent)',
            background: 'var(--bg-banner-grad)',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '22px',
              alignItems: 'start',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: 'var(--text-primary)' }}>
                Import a Flyer Already Posted on WhatsApp
              </h2>
              <p style={{ margin: '8px 0 0', fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                If the committee decided to post on WhatsApp manually, upload that WhatsApp flyer image here (and optionally paste the WhatsApp text). We will grab the timings &amp; sponsor details so you can edit them and update{' '}
                <strong style={{ color: 'var(--accent)' }}>knoxvillemandir.org/event</strong> in one click.
              </p>

              <div style={{ marginTop: '16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleWhatsAppFlyerUpload}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  disabled={!hasEdit}
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '11px 20px',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: 'var(--accent)',
                    color: '#FFFFFF',
                    fontSize: '13.5px',
                    fontWeight: '700',
                    cursor: hasEdit ? 'pointer' : 'not-allowed',
                    boxShadow: '0 4px 12px var(--accent-glow)',
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  Upload WhatsApp Flyer Image
                </button>

                {uploadedFlyerBase64 && (
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '9px 14px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border)',
                      fontSize: '12.5px',
                      fontWeight: '600',
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={useUploadedFlyerAsFinal}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setUseUploadedFlyerAsFinal(val);
                        if (val && uploadedFlyerBase64) {
                          setFlyerPreviewBase64(uploadedFlyerBase64);
                        } else {
                          triggerRenderPreview({
                            ...buildCurrentEventPayload(),
                            useUploadedFlyerAsFinal: false,
                          });
                        }
                      }}
                    />
                    <span>Keep uploaded flyer image (uncheck to re-render in HCC Temple Design)</span>
                  </label>
                )}
              </div>
            </div>

            <div>
              <label style={labelStyle}>
                Paste WhatsApp Post Caption / Details (Auto-Extracts Date, Timings &amp; Sponsors)
              </label>
              <textarea
                rows={4}
                value={whatsappPasteText}
                onChange={(e) => setWhatsappPasteText(e.target.value)}
                placeholder="Paste the text from the WhatsApp post here (e.g. Shree Satyanarayan Katha, Date: 11-24-2026, Puja: 5 PM, Katha: 6 PM, Aarti: 7 PM, Main Sponsor: ...)"
                style={{ ...inputStyle, resize: 'vertical' }}
              />
              <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  disabled={!hasEdit}
                  onClick={handleExtractFromText}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '9px 16px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-button-secondary)',
                    backgroundColor: 'var(--bg-button-secondary)',
                    color: 'var(--text-button-secondary)',
                    fontSize: '12.5px',
                    fontWeight: '700',
                    cursor: hasEdit ? 'pointer' : 'not-allowed',
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                  </svg>
                  Auto-Fill Timings &amp; Sponsors from Text
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: LIVE KNOXVILLEMANDIR.ORG EVENTS TABLE ── */}
      {activeTab === 'website-events' && (
        <div style={{ ...cardStyle, overflow: 'hidden' }}>
          <div
            style={{
              padding: '18px 24px',
              borderBottom: '1px solid var(--border-table)',
              backgroundColor: 'var(--bg-table-header)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '700', color: 'var(--text-primary)' }}>
                Live Website Events (knoxvillemandir.org/event)
              </h2>
              <span
                style={{
                  backgroundColor: 'var(--bg-badge-pill)',
                  color: 'var(--text-badge-pill)',
                  fontSize: '12px',
                  fontWeight: '700',
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  border: '1px solid var(--border-badge-pill)',
                }}
              >
                {odooEvents.length} events
              </span>
            </div>

            <a
              href="https://www.knoxvillemandir.org/event"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '10px',
                backgroundColor: 'var(--accent-glow)',
                color: 'var(--accent)',
                border: '1px solid var(--border-badge-pill)',
                fontSize: '12.5px',
                fontWeight: '700',
                textDecoration: 'none',
              }}
            >
              <span>Open knoxvillemandir.org/event</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
            </a>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-table-header)', borderBottom: '1px solid var(--border-table)' }}>
                  <th style={{ padding: '13px 20px', fontSize: '11px', fontWeight: '700', color: 'var(--text-table-header)', textTransform: 'uppercase', textAlign: 'left' }}>Odoo ID</th>
                  <th style={{ padding: '13px 20px', fontSize: '11px', fontWeight: '700', color: 'var(--text-table-header)', textTransform: 'uppercase', textAlign: 'left' }}>Event Name</th>
                  <th style={{ padding: '13px 20px', fontSize: '11px', fontWeight: '700', color: 'var(--text-table-header)', textTransform: 'uppercase', textAlign: 'left' }}>Date (MM-DD-YYYY)</th>
                  <th style={{ padding: '13px 20px', fontSize: '11px', fontWeight: '700', color: 'var(--text-table-header)', textTransform: 'uppercase', textAlign: 'center' }}>Status</th>
                  <th style={{ padding: '13px 20px', fontSize: '11px', fontWeight: '700', color: 'var(--text-table-header)', textTransform: 'uppercase', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {odooEvents.map((ev) => (
                  <tr
                    key={ev.id}
                    style={{ borderBottom: '1px solid var(--border-table)' }}
                  >
                    <td style={{ padding: '13px 20px', fontFamily: 'monospace', fontSize: '12px', color: 'var(--text-muted)' }}>
                      #{ev.id}
                    </td>
                    <td style={{ padding: '13px 20px', fontWeight: '700', color: 'var(--text-primary)' }}>
                      {ev.name}
                    </td>
                    <td style={{ padding: '13px 20px', color: 'var(--text-secondary)', fontWeight: '600' }}>
                      {ev.displayDate}
                    </td>
                    <td style={{ padding: '13px 20px', textAlign: 'center' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '4px 12px',
                          borderRadius: '9999px',
                          fontSize: '11px',
                          fontWeight: '700',
                          backgroundColor: ev.isPublished ? 'rgba(16,185,129,0.1)' : 'var(--bg-input)',
                          color: ev.isPublished ? 'var(--text-success)' : 'var(--text-muted)',
                          border: `1px solid ${ev.isPublished ? 'rgba(16,185,129,0.3)' : 'var(--border)'}`,
                        }}
                      >
                        <span
                          style={{
                            width: '6px',
                            height: '6px',
                            borderRadius: '50%',
                            backgroundColor: ev.isPublished ? 'var(--text-success)' : 'var(--text-muted)',
                          }}
                        />
                        {ev.isPublished ? 'Published' : 'Unpublished'}
                      </span>
                    </td>
                    <td style={{ padding: '13px 20px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setOdooEventId(String(ev.id));
                            setTitle(ev.name);
                            if (ev.displayDate) setEventDate(ev.displayDate);
                            setActiveTab('studio');
                            showNotice(
                              'success',
                              `Loaded Odoo Event #${ev.id} ("${ev.name}") into the editor. Clicking Publish will update this exact website event.`
                            );
                          }}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '8px',
                            backgroundColor: 'var(--accent-glow)',
                            color: 'var(--accent)',
                            border: '1px solid var(--border-badge-pill)',
                            fontSize: '12px',
                            fontWeight: '700',
                            cursor: 'pointer',
                          }}
                        >
                          Load into Editor
                        </button>
                        {hasEdit && (
                          <button
                            type="button"
                            onClick={() => handleToggleOdooEventPublish(ev.id, !ev.isPublished)}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '8px',
                              backgroundColor: 'var(--bg-input)',
                              color: 'var(--text-secondary)',
                              border: '1px solid var(--border)',
                              fontSize: '12px',
                              fontWeight: '600',
                              cursor: 'pointer',
                            }}
                          >
                            {ev.isPublished ? 'Unpublish' : 'Publish'}
                          </button>
                        )}
                        <a
                          href={ev.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            fontSize: '12px',
                            fontWeight: '700',
                            color: 'var(--text-secondary)',
                            textDecoration: 'underline',
                          }}
                        >
                          View
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── MAIN 3-COLUMN STUDIO GRID (Templates | Form Editor | Live Flyer Preview & Publish) ── */}
      <div className="ep-studio-grid">
        {/* LEFT COLUMN: 25 Temple Event Templates Library */}
        <div
          style={{
            ...cardStyle,
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '940px',
            overflow: 'hidden',
          }}
        >
          <div style={{ padding: '16px 18px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--text-secondary)' }}>
                Event Templates ({filteredTemplates.length})
              </span>
              {hasEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTemplateId('');
                    setOdooEventId('');
                    setTitle('New Temple Puja / Event');
                    setSubtitle('All are cordially invited to');
                    setEventDate(getTodayMmDdYyyy());
                    setMainSponsor('');
                    setAdditionalSponsorsText('');
                    showNotice('success', 'Blank event ready. Fill out the form and click "+ Save as New Template".');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent)',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  + New Event
                </button>
              )}
            </div>

            <input
              type="text"
              value={templateSearch}
              onChange={(e) => setTemplateSearch(e.target.value)}
              placeholder="Search 25 temple events..."
              style={{ ...inputStyle, padding: '8px 12px', fontSize: '12.5px' }}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '10px' }}>
              {categories.map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    style={{
                      padding: '4px 9px',
                      borderRadius: '7px',
                      fontSize: '11px',
                      fontWeight: '700',
                      border: active ? 'none' : '1px solid var(--border)',
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-input)',
                      color: active ? '#FFFFFF' : 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
            {filteredTemplates.map((tpl) => {
              const isSelected = tpl.id === selectedTemplateId;
              return (
                <div
                  key={tpl.id}
                  onClick={() => {
                    applyTemplateToForm(tpl);
                    setTimeout(() => {
                      triggerRenderPreview({
                        templateId: tpl.id,
                        title: tpl.title,
                        subtitle: tpl.subtitle,
                        shloka: tpl.shloka,
                        eventDate,
                        startTime: tpl.defaultStartTime,
                        endTime: tpl.defaultEndTime,
                        theme: tpl.theme,
                        deityImage: tpl.deityImage,
                        timings: tpl.defaultTimings,
                        sponsorMode: tpl.defaultSponsorMode,
                        mainSponsor: tpl.defaultMainSponsor,
                        additionalSponsors: tpl.defaultAdditionalSponsors,
                        priestContact: tpl.priestContact,
                      });
                    }, 50);
                  }}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    marginBottom: '4px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    backgroundColor: isSelected ? 'var(--accent-glow)' : 'transparent',
                    border: `1px solid ${isSelected ? 'var(--border-badge-pill)' : 'transparent'}`,
                    transition: 'background-color 0.15s',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: isSelected ? '700' : '600',
                        color: isSelected ? 'var(--accent)' : 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {tpl.title}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {tpl.category}
                    </div>
                  </div>
                  {hasEdit && templates.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteTemplate(tpl.id, tpl.title);
                      }}
                      title="Delete template"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        padding: '4px',
                        flexShrink: 0,
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* CENTER COLUMN: Event Details, Timings & Sponsors Form */}
        <div style={{ ...cardStyle, padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid var(--border)',
              paddingBottom: '14px',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '700', color: 'var(--text-primary)' }}>
                Event Details, Schedule &amp; Sponsors
              </h2>
              <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                {odooEventId
                  ? `Updating Live Website Event #${odooEventId} on knoxvillemandir.org`
                  : 'Customize flyer text, timings, and sponsor names below'}
              </p>
            </div>
            {odooEventId && (
              <button
                type="button"
                onClick={() => setOdooEventId('')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--accent)',
                  fontSize: '12px',
                  fontWeight: '700',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                }}
              >
                Create as New Event Instead
              </button>
            )}
          </div>

          {/* Title & Category */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Event Title</label>
              <input
                type="text"
                disabled={!hasEdit}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{ ...inputStyle, fontWeight: '700' }}
              />
            </div>
            <div>
              <label style={labelStyle}>Category</label>
              <select
                disabled={!hasEdit}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={inputStyle}
              >
                <option value="Monthly Pujas">Monthly Pujas</option>
                <option value="Annual Festivals">Annual Festivals</option>
                <option value="Community Pujas">Community Pujas</option>
                <option value="Festival Greetings">Festival Greetings</option>
              </select>
            </div>
          </div>

          {/* Subtitle & Shloka */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Invitation Subtitle</label>
              <input
                type="text"
                disabled={!hasEdit}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Sacred Invocation / Shloka</label>
              <input
                type="text"
                disabled={!hasEdit}
                value={shloka}
                onChange={(e) => setShloka(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          {/* Event Date (MM-DD-YYYY) & Start/End Times */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: '12px',
              padding: '14px',
              borderRadius: '12px',
              backgroundColor: 'var(--accent-glow)',
              border: '1px solid var(--border-badge-pill)',
            }}
          >
            <div>
              <label style={{ ...labelStyle, color: 'var(--accent)' }}>Date (MM-DD-YYYY)</label>
              <input
                type="text"
                disabled={!hasEdit}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                placeholder="MM-DD-YYYY"
                style={{ ...inputStyle, backgroundColor: 'var(--bg-card)', fontWeight: '700' }}
              />
              <input
                type="date"
                disabled={!hasEdit}
                value={mmDdYyyyToIso(eventDate)}
                onChange={(e) => {
                  if (e.target.value) setEventDate(isoToMmDdYyyy(e.target.value));
                }}
                style={{
                  marginTop: '6px',
                  width: '100%',
                  fontSize: '11.5px',
                  color: 'var(--text-secondary)',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                }}
              />
            </div>
            <div>
              <label style={{ ...labelStyle, color: 'var(--accent)' }}>Website Start Time</label>
              <input
                type="time"
                disabled={!hasEdit}
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                style={{ ...inputStyle, backgroundColor: 'var(--bg-card)' }}
              />
            </div>
            <div>
              <label style={{ ...labelStyle, color: 'var(--accent)' }}>Website End Time</label>
              <input
                type="time"
                disabled={!hasEdit}
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                style={{ ...inputStyle, backgroundColor: 'var(--bg-card)' }}
              />
            </div>
          </div>

          {/* Schedule / Timings Rows */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>Flyer &amp; Website Schedule / Timings</label>
              {hasEdit && timings.length < 5 && (
                <button
                  type="button"
                  onClick={() => setTimings([...timings, { label: '', time: '' }])}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent)',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  + Add Timing Row
                </button>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {timings.map((row, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="text"
                    disabled={!hasEdit}
                    value={row.label}
                    onChange={(e) => {
                      const next = [...timings];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setTimings(next);
                    }}
                    placeholder="Activity (e.g. Puja, Katha, Aarti)"
                    style={{ ...inputStyle, flex: 1, fontWeight: '600' }}
                  />
                  <input
                    type="text"
                    disabled={!hasEdit}
                    value={row.time}
                    onChange={(e) => {
                      const next = [...timings];
                      next[idx] = { ...next[idx], time: e.target.value };
                      setTimings(next);
                    }}
                    placeholder="Time (e.g. 5:00 PM)"
                    style={{ ...inputStyle, width: '150px' }}
                  />
                  {hasEdit && timings.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setTimings(timings.filter((_, i) => i !== idx))}
                      title="Remove timing row"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        padding: '6px',
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Sponsors Configuration */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>Sponsors Section</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                {[
                  { id: 'main_and_additional', label: 'Main + Additional' },
                  { id: 'list', label: 'Sponsors List' },
                  { id: 'needed', label: 'Sponsors Needed' },
                ].map((m) => {
                  const active = sponsorMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={!hasEdit}
                      onClick={() => setSponsorMode(m.id)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '8px',
                        fontSize: '11.5px',
                        fontWeight: '700',
                        border: active ? 'none' : '1px solid var(--border)',
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg-input)',
                        color: active ? '#FFFFFF' : 'var(--text-secondary)',
                        cursor: hasEdit ? 'pointer' : 'not-allowed',
                      }}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {sponsorMode !== 'needed' ? (
              <>
                <div>
                  <label style={labelStyle}>Main Sponsor / Headline Sponsor (Optional)</label>
                  <input
                    type="text"
                    disabled={!hasEdit}
                    value={mainSponsor}
                    onChange={(e) => setMainSponsor(e.target.value)}
                    placeholder="e.g. Ganesh & Ami Joshi"
                    style={{ ...inputStyle, fontWeight: '600' }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>
                    Event Sponsors List (One family per line — auto-scales into 1 or 2 columns)
                  </label>
                  <textarea
                    rows={4}
                    disabled={!hasEdit}
                    value={additionalSponsorsText}
                    onChange={(e) => setAdditionalSponsorsText(e.target.value)}
                    placeholder={'Sirisha and Srinivas Tummala\nPavani and Vivek Mongolu\nUsha & Kishan'}
                    style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.5 }}
                  />
                </div>
              </>
            ) : (
              <div>
                <label style={labelStyle}>Priest / Sponsorship Contact Line</label>
                <input
                  type="text"
                  disabled={!hasEdit}
                  value={priestContact}
                  onChange={(e) => setPriestContact(e.target.value)}
                  style={inputStyle}
                />
              </div>
            )}
          </div>

          {/* Theme & Deity Centerpiece Selector */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '16px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Temple Border Theme</label>
              <select
                disabled={!hasEdit}
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                style={inputStyle}
              >
                {themes.map((th) => (
                  <option key={th.id} value={th.id}>
                    {th.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Deity / Festival Centerpiece</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <select
                  disabled={!hasEdit}
                  value={deityImage}
                  onChange={(e) => {
                    setDeityImage(e.target.value);
                    setCustomDeityImage('');
                  }}
                  style={{ ...inputStyle, flex: 1 }}
                >
                  {DEITY_ARTWORK_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <input
                  ref={deityUploadRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCustomDeityUpload}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  disabled={!hasEdit}
                  onClick={() => deityUploadRef.current?.click()}
                  title="Upload custom Deity or Festival photo"
                  style={{
                    padding: '0 12px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-button-secondary)',
                    backgroundColor: 'var(--bg-button-secondary)',
                    color: 'var(--text-button-secondary)',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: hasEdit ? 'pointer' : 'not-allowed',
                  }}
                >
                  Upload
                </button>
              </div>
            </div>
          </div>

          {/* Extra Custom Words / Message for WhatsApp Caption */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>
                Additional Message / Custom Words for WhatsApp Post (Optional)
              </label>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '500' }}>
                Appended to WhatsApp Caption
              </span>
            </div>
            <textarea
              rows={2}
              disabled={!hasEdit}
              value={customCaptionNotes}
              onChange={(e) => setCustomCaptionNotes(e.target.value)}
              placeholder="Add any extra words, RSVP link, parking instructions, or special announcement lines for the WhatsApp caption..."
              style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.5 }}
            />
          </div>

          {/* Form Footer Actions */}
          <div
            style={{
              borderTop: '1px solid var(--border)',
              paddingTop: '16px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <button
              type="button"
              disabled={rendering}
              onClick={() => triggerRenderPreview(null, false, true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                borderRadius: '10px',
                border: '1px solid var(--border-button-secondary)',
                backgroundColor: 'var(--bg-button-secondary)',
                color: 'var(--text-button-secondary)',
                fontSize: '13px',
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              <span>{rendering ? 'Rendering HD Flyer...' : 'Update Flyer Preview'}</span>
            </button>

            {hasEdit && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {selectedTemplateId && (
                  <button
                    type="button"
                    onClick={() => handleSaveAsTemplate(false)}
                    style={{
                      padding: '9px 14px',
                      borderRadius: '10px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--bg-input)',
                      color: 'var(--text-secondary)',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer',
                    }}
                  >
                    Save Template Defaults
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSaveAsTemplate(true)}
                  style={{
                    padding: '9px 14px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-badge-pill)',
                    backgroundColor: 'var(--accent-glow)',
                    color: 'var(--accent)',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  + Save as New Template
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Live HD Flyer Preview, 1-Click Website Publish & WhatsApp */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ ...cardStyle, padding: '18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--text-secondary)' }}>
                Live HD Devotional Poster (1080×1920)
              </span>
              <button
                type="button"
                onClick={handleDownloadFlyer}
                disabled={!flyerPreviewBase64}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--accent)',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Download JPG
              </button>
            </div>

            <div
              style={{
                position: 'relative',
                borderRadius: '12px',
                overflow: 'hidden',
                backgroundColor: '#141416',
                border: '1px solid var(--border)',
                aspectRatio: '9 / 16',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {flyerPreviewBase64 ? (
                <img
                  src={flyerPreviewBase64}
                  alt={title}
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                />
              ) : (
                <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Generating flyer preview...</span>
              )}
              {rendering && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundColor: 'rgba(0,0,0,0.45)',
                    backdropFilter: 'blur(3px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <span
                    style={{
                      padding: '8px 16px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--text-primary)',
                      fontSize: '12.5px',
                      fontWeight: '700',
                      boxShadow: 'var(--shadow)',
                    }}
                  >
                    Compositing Flyer...
                  </span>
                </div>
              )}
            </div>

            {/* Primary Publishing Actions */}
            <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                type="button"
                disabled={!hasEdit || publishingWeb}
                onClick={handlePublishToWebsite}
                style={{
                  width: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '13px 18px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: '#FFFFFF',
                  fontSize: '14px',
                  fontWeight: '700',
                  cursor: hasEdit && !publishingWeb ? 'pointer' : 'not-allowed',
                  opacity: hasEdit && !publishingWeb ? 1 : 0.6,
                  boxShadow: '0 4px 14px var(--accent-glow)',
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
                <span>
                  {publishingWeb
                    ? 'Publishing to knoxvillemandir.org...'
                    : odooEventId
                    ? `Update Website Event #${odooEventId}`
                    : 'Publish to Website (knoxvillemandir.org)'}
                </span>
              </button>

              {lastPublishedUrl && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(16, 185, 129, 0.10)',
                    border: '1px solid rgba(16, 185, 129, 0.30)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '12.5px',
                  }}
                >
                  <span style={{ fontWeight: '700', color: 'var(--text-success)' }}>
                    Live on knoxvillemandir.org
                  </span>
                  <a
                    href={lastPublishedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontWeight: '700', color: 'var(--text-success)', textDecoration: 'underline' }}
                  >
                    Open Event Page
                  </a>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleDownloadFlyer}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-button-secondary)',
                    backgroundColor: 'var(--bg-button-secondary)',
                    color: 'var(--text-button-secondary)',
                    fontSize: '12.5px',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  Download HD Flyer
                </button>
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-button-secondary)',
                    backgroundColor: 'var(--bg-button-secondary)',
                    color: copiedCaption ? 'var(--text-success)' : 'var(--text-button-secondary)',
                    fontSize: '12.5px',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  {copiedCaption ? 'Copied Caption!' : 'Copy WA Caption'}
                </button>
              </div>
            </div>
          </div>

          {/* Conditional WhatsApp Broadcast Card */}
          {whatsappEnabled ? (
            <div
              style={{
                ...cardStyle,
                padding: '18px',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor:
                        waDeviceStatus.status === 'CONNECTED'
                          ? 'var(--text-success)'
                          : 'var(--accent)',
                    }}
                  />
                  <span style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-primary)' }}>
                    WhatsApp Connection &amp; Broadcast
                  </span>
                </div>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    color:
                      waDeviceStatus.status === 'CONNECTED'
                        ? 'var(--text-success)'
                        : 'var(--accent)',
                    backgroundColor:
                      waDeviceStatus.status === 'CONNECTED'
                        ? 'rgba(16, 185, 129, 0.12)'
                        : 'var(--accent-glow)',
                    padding: '2px 8px',
                    borderRadius: '999px',
                  }}
                >
                  {waDeviceStatus.status === 'CONNECTED' ? 'Device Linked' : 'Web / QR Mode'}
                </span>
              </div>

              {/* Permission-Gated WhatsApp QR Device Connection Box */}
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-input)',
                  border: '1px solid var(--border)',
                }}
              >
                {hasWhatsappPerm ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-primary)' }}>
                          {waDeviceStatus.status === 'CONNECTED'
                            ? `Connected: ${waDeviceStatus.connectedName || 'HCC WhatsApp'} (${waDeviceStatus.connectedPhone || ''})`
                            : waDeviceStatus.status === 'QR_READY'
                            ? 'Scan QR Code with WhatsApp'
                            : waDeviceStatus.status === 'INITIALIZING'
                            ? 'Starting WhatsApp QR Session...'
                            : 'No WhatsApp Phone Linked'}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {waDeviceStatus.status === 'CONNECTED'
                            ? 'Direct auto-posting to WhatsApp groups & 24h status is active.'
                            : 'Link an official HCC phone via QR code for 1-click direct group posting.'}
                        </div>
                      </div>

                      {waDeviceStatus.status === 'CONNECTED' ? (
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={handleRefreshWhatsappGroups}
                            style={{
                              padding: '6px 10px',
                              borderRadius: '8px',
                              border: '1px solid var(--border)',
                              backgroundColor: 'var(--bg-card)',
                              color: 'var(--text-primary)',
                              fontSize: '11.5px',
                              fontWeight: '700',
                              cursor: 'pointer',
                            }}
                          >
                            Sync Groups
                          </button>
                          <button
                            type="button"
                            onClick={handleDisconnectWhatsappDevice}
                            style={{
                              padding: '6px 10px',
                              borderRadius: '8px',
                              border: '1px solid var(--border-error)',
                              backgroundColor: 'var(--bg-error)',
                              color: 'var(--text-error)',
                              fontSize: '11.5px',
                              fontWeight: '700',
                              cursor: 'pointer',
                            }}
                          >
                            Disconnect
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={connectingWaDevice}
                          onClick={handleConnectWhatsappDevice}
                          style={{
                            padding: '7px 13px',
                            borderRadius: '8px',
                            border: 'none',
                            backgroundColor: 'var(--accent)',
                            color: '#FFFFFF',
                            fontSize: '12px',
                            fontWeight: '700',
                            cursor: 'pointer',
                          }}
                        >
                          {connectingWaDevice ? 'Generating QR...' : 'Connect WhatsApp QR'}
                        </button>
                      )}
                    </div>

                    {waDeviceStatus.status === 'QR_READY' && waDeviceStatus.qrDataUrl && (
                      <div
                        style={{
                          marginTop: '12px',
                          padding: '14px',
                          borderRadius: '10px',
                          backgroundColor: '#FFFFFF',
                          textAlign: 'center',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <img
                          src={waDeviceStatus.qrDataUrl}
                          alt="WhatsApp QR Code"
                          style={{ width: '210px', height: '210px', margin: '0 auto', display: 'block' }}
                        />
                        <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#1D1D1F', marginTop: '8px' }}>
                          Open WhatsApp on Phone &rarr; Linked Devices &rarr; Link a Device
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    <span>
                      <strong>WhatsApp Device Connection Restricted:</strong> Only Administrators or users granted <em>WhatsApp Device &amp; Broadcast</em> permission in User Management can link or broadcast to WhatsApp.
                    </span>
                  </div>
                )}
              </div>

              {/* Target WhatsApp Groups List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--text-secondary)' }}>
                    Target HCC WhatsApp Groups:
                  </span>
                  {hasWhatsappPerm && (
                    <button
                      type="button"
                      onClick={() => setShowAddWaGroup(!showAddWaGroup)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--accent)',
                        fontSize: '11.5px',
                        fontWeight: '700',
                        cursor: 'pointer',
                      }}
                    >
                      {showAddWaGroup ? 'Cancel' : '+ Add Group'}
                    </button>
                  )}
                </div>

                {showAddWaGroup && hasWhatsappPerm && (
                  <div style={{ display: 'flex', gap: '6px', marginBottom: '4px' }}>
                    <input
                      type="text"
                      value={newWaGroupName}
                      onChange={(e) => setNewWaGroupName(e.target.value)}
                      placeholder="Group Name (e.g. HCC Youth & Cultural)"
                      style={{ ...inputStyle, padding: '6px 10px', fontSize: '12px', flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={handleAddWhatsappGroup}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: 'var(--accent)',
                        color: '#FFFFFF',
                        fontSize: '12px',
                        fontWeight: '700',
                        cursor: 'pointer',
                      }}
                    >
                      Add
                    </button>
                  </div>
                )}

                <div style={{ maxHeight: '130px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {waGroups.map((grp) => (
                    <label
                      key={grp.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontSize: '12.5px',
                        color: 'var(--text-primary)',
                        cursor: hasWhatsappPerm ? 'pointer' : 'not-allowed',
                      }}
                    >
                      <input
                        type="checkbox"
                        disabled={!hasWhatsappPerm}
                        checked={selectedWaGroups.includes(grp.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedWaGroups([...selectedWaGroups, grp.id]);
                          } else {
                            setSelectedWaGroups(selectedWaGroups.filter((id) => id !== grp.id));
                          }
                        }}
                      />
                      <span style={{ fontWeight: '600' }}>{grp.name}</span>
                      {grp.participantsCount ? (
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          ({grp.participantsCount})
                        </span>
                      ) : null}
                    </label>
                  ))}
                </div>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '12.5px',
                    color: 'var(--text-secondary)',
                    cursor: hasWhatsappPerm ? 'pointer' : 'not-allowed',
                    marginTop: '4px',
                  }}
                >
                  <input
                    type="checkbox"
                    disabled={!hasWhatsappPerm}
                    checked={postToWaStatus}
                    onChange={(e) => setPostToWaStatus(e.target.checked)}
                  />
                  <span>Also post flyer to 24-Hour WhatsApp Status</span>
                </label>
              </div>

              {/* Editable WhatsApp Announcement Caption Box */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <label style={{ ...labelStyle, marginBottom: 0 }}>
                    WhatsApp Announcement Caption (Freely Add or Edit Words)
                  </label>
                  <button
                    type="button"
                    onClick={() => triggerRenderPreview(null, true)}
                    title="Reset caption back to auto-generated event details"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent)',
                      fontSize: '11px',
                      fontWeight: '700',
                      cursor: 'pointer',
                    }}
                  >
                    Reset Auto-Caption
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={whatsappCaption}
                  onChange={(e) => {
                    setWhatsappCaption(e.target.value);
                    setCaptionManuallyEdited(true);
                  }}
                  placeholder="Type or edit the WhatsApp message caption here..."
                  style={{ ...inputStyle, fontFamily: 'monospace', fontSize: '12px', lineHeight: 1.45, resize: 'vertical' }}
                />
                {captionManuallyEdited && (
                  <div style={{ fontSize: '11px', color: 'var(--accent)', marginTop: '4px', fontWeight: '600' }}>
                    Custom caption edits active (your custom words are preserved when updating the flyer image).
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!hasWhatsappPerm || sendingWa}
                onClick={handleSendWhatsApp}
                style={{
                  width: '100%',
                  padding: '11px 16px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: 'var(--text-success)',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: '700',
                  cursor: hasWhatsappPerm ? 'pointer' : 'not-allowed',
                  opacity: hasWhatsappPerm ? 1 : 0.55,
                }}
              >
                {sendingWa
                  ? 'Posting to WhatsApp...'
                  : waDeviceStatus.status === 'CONNECTED'
                  ? 'Post Flyer & Caption Directly to WhatsApp Group'
                  : 'Post Flyer & Caption to WhatsApp'}
              </button>
            </div>
          ) : (
            <div
              style={{
                ...cardStyle,
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '11.5px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-secondary)' }}>
                  WhatsApp Caption (Editable for Manual Sharing)
                </span>
                <button
                  type="button"
                  onClick={() => triggerRenderPreview(null, true)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent)',
                    fontSize: '11px',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  Reset Auto-Caption
                </button>
              </div>
              <textarea
                rows={5}
                value={whatsappCaption}
                onChange={(e) => {
                  setWhatsappCaption(e.target.value);
                  setCaptionManuallyEdited(true);
                }}
                placeholder="Edit caption or add more words before clicking Copy WA Caption..."
                style={{ ...inputStyle, fontFamily: 'monospace', fontSize: '12px', lineHeight: 1.45, resize: 'vertical' }}
              />
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                <strong>Website-Only Mode Active:</strong> You can freely add or edit words in the caption above and click <strong>Copy WA Caption</strong>, or turn <strong>WhatsApp Auto-Post ON</strong> at the top right to link a WhatsApp device via QR code.
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .ep-studio-grid {
          display: grid;
          grid-template-columns: 280px minmax(0, 1fr) 360px;
          gap: 18px;
          align-items: start;
        }
        @media (max-width: 1180px) {
          .ep-studio-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
