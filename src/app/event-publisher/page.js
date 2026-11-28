'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/components/ClientLayout';

const DEITY_ARTWORK_OPTIONS = [
  { label: 'Shree Satyanarayan Bhagwan', value: '/temple-assets/satyanarayan.png' },
  { label: 'Lord Balaji & Mahalakshmi', value: '/temple-assets/balaji.png' },
  { label: 'Sacred Havan Kund', value: '/temple-assets/havan.png' },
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
  const [theme, setTheme] = useState('royal-maroon');
  const [deityImage, setDeityImage] = useState('/temple-assets/satyanarayan.png');
  const [customDeityImage, setCustomDeityImage] = useState('');
  const [timings, setTimings] = useState([
    { label: 'Puja', time: '5:00 PM' },
    { label: 'Katha', time: '6:00 PM' },
    { label: 'Aarti', time: '7:00 PM' },
    { label: 'Followed by Mahaprasad', time: '' },
  ]);
  const [sponsorMode, setSponsorMode] = useState('main_and_additional'); // 'needed' | 'main_and_additional' | 'list'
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
    setTheme(tpl.theme || 'saffron-gold');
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
    uploadedFlyerBase64,
    useUploadedFlyerAsFinal,
  ]);

  const triggerRenderPreview = useCallback(
    async (customPayload = null) => {
      setRendering(true);
      try {
        const payload = customPayload || buildCurrentEventPayload();
        const res = await fetch('/api/event-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'render-flyer',
            eventData: payload,
          }),
        });
        const data = await res.json();
        if (data.success) {
          setFlyerPreviewBase64(data.flyerBase64);
          setWhatsappCaption(data.caption);
        } else {
          showNotice('error', data.error || 'Failed to render flyer preview');
        }
      } catch (err) {
        showNotice('error', err.message);
      } finally {
        setRendering(false);
      }
    },
    [buildCurrentEventPayload]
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
      if (waData.success && waData.config?.groups) {
        setWaGroups(waData.config.groups);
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
      await loadInitialData();
      if (active) {
        await triggerRenderPreview();
      }
    })();
    return () => {
      active = false;
    };
  }, [loadInitialData, triggerRenderPreview]);

  // Toggle WhatsApp Auto-Post On/Off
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

  // Handle Dropped/Uploaded WhatsApp Flyer Image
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

      // Extract event details from filename + any pasted caption text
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

  // Extract details when user pastes WhatsApp text message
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

  // Custom Deity Picture upload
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

  // Save current form as reusable template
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

  // Publish to knoxvillemandir.org (Odoo Website)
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

  // Toggle Odoo event publish status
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

  // Broadcast to WhatsApp Group
  const handleSendWhatsApp = async () => {
    if (!hasEdit) return;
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-6">
      {/* Top Executive Header */}
      <div className="max-w-7xl mx-auto mb-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-amber-600 text-white shadow-sm">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </span>
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
                  Temple Event Flyers, Website &amp; WhatsApp Publisher
                </h1>
                <p className="text-sm text-slate-500">
                  Design official HCC flyers, edit timings &amp; sponsors, import WhatsApp flyers, and update{' '}
                  <a
                    href="https://www.knoxvillemandir.org/event"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-700 font-semibold underline hover:text-amber-800"
                  >
                    knoxvillemandir.org/event
                  </a>
                </p>
              </div>
            </div>
          </div>

          {/* Right Controls: View-Only badge + WhatsApp Auto-Post Master Toggle */}
          <div className="flex flex-wrap items-center gap-3">
            {viewOnly && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                View Only Access
              </span>
            )}

            {/* Master WhatsApp Auto-Post Toggle (ON / OFF) */}
            <div className="flex items-center gap-3 bg-slate-100 px-4 py-2.5 rounded-xl border border-slate-200">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  WhatsApp Auto-Post
                </div>
                <div className="text-[11px] text-slate-500">
                  {whatsappEnabled ? 'Website + WhatsApp Enabled' : 'OFF (Update Website Only)'}
                </div>
              </div>
              <button
                type="button"
                disabled={!hasEdit}
                onClick={() => handleToggleWhatsappSetting(!whatsappEnabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                  whatsappEnabled ? 'bg-emerald-600' : 'bg-slate-300'
                } ${!hasEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
                title="Turn WhatsApp posting ON or OFF (Website-Only mode)"
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    whatsappEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Temple Event Templates
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{templates.length}</div>
            <div className="text-xs text-slate-500 mt-0.5">Add, edit, or remove anytime</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Live Website Events
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">
              {odooEvents.filter((e) => e.isPublished).length}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Published on knoxvillemandir.org</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Publishing Mode
            </div>
            <div className="text-base font-bold text-amber-700 mt-1.5">
              {whatsappEnabled ? 'Website + WhatsApp' : 'Website Only (Manual WA)'}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {whatsappEnabled ? 'Direct group & status broadcast' : 'Drop WA flyers to sync website'}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Saved / Synced Flyers
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{savedEvents.length}</div>
            <div className="text-xs text-slate-500 mt-0.5">In dashboard history</div>
          </div>
        </div>

        {/* Status Notification Banner */}
        {statusMessage && (
          <div
            className={`mt-4 p-4 rounded-xl border flex items-center justify-between gap-3 ${
              statusMessage.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                {statusMessage.type === 'error' ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                )}
              </svg>
              <span>{statusMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-xs font-semibold underline opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Workflow Mode Tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-5 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
              activeTab === 'studio'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            1. Temple Flyer Designer &amp; Website Publisher
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('whatsapp-import')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
              activeTab === 'whatsapp-import'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            2. Import Flyer from Manual WhatsApp Post (Website-Only Sync)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('website-events')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
              activeTab === 'website-events'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
            </svg>
            3. Live knoxvillemandir.org Events ({odooEvents.length})
          </button>
        </div>
      </div>

      {/* TAB 2: Import Manually Posted WhatsApp Flyer Banner */}
      {activeTab === 'whatsapp-import' && (
        <div className="max-w-7xl mx-auto mb-6">
          <div className="bg-white rounded-2xl border-2 border-dashed border-amber-300 p-6 shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Import a Flyer Already Posted on WhatsApp
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  If a committee member already posted a flyer manually on WhatsApp, drop that flyer image here (and optionally paste their WhatsApp message). The dashboard will grab the details so you can edit timings or sponsors and update{' '}
                  <span className="font-semibold text-amber-800">knoxvillemandir.org/event</span> in one click.
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleWhatsAppFlyerUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={!hasEdit}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 shadow-sm disabled:opacity-50"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    Upload WhatsApp Flyer Image
                  </button>

                  {uploadedFlyerBase64 && (
                    <div className="flex items-center gap-2 bg-slate-100 px-3 py-2 rounded-xl border border-slate-200">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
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
                          className="rounded border-slate-300 text-amber-600"
                        />
                        Keep original uploaded flyer image (unchecked = re-render in clean HCC Temple design)
                      </label>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Paste WhatsApp Post Caption / Details (Auto-Extracts Date, Timings &amp; Sponsors)
                </label>
                <textarea
                  rows={4}
                  value={whatsappPasteText}
                  onChange={(e) => setWhatsappPasteText(e.target.value)}
                  placeholder="Paste the text from the WhatsApp post here (e.g. Shree Satyanarayan Katha, Date: Nov 24 2026, Puja: 5 PM, Katha: 6 PM, Aarti: 7 PM, Main Sponsor: ...)"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-600 focus:outline-none"
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={!hasEdit}
                    onClick={handleExtractFromText}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    Auto-Fill Timings &amp; Sponsors from Text
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Live knoxvillemandir.org Events Table */}
      {activeTab === 'website-events' && (
        <div className="max-w-7xl mx-auto mb-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Live Events on knoxvillemandir.org/event
                </h2>
                <p className="text-xs text-slate-500">
                  Click &ldquo;Load into Editor&rdquo; on any existing website event to update its flyer, timings, or sponsor names.
                </p>
              </div>
              <a
                href="https://www.knoxvillemandir.org/event"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold hover:bg-amber-100"
              >
                Open knoxvillemandir.org/event
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Odoo ID</th>
                    <th className="py-3 px-4">Event Name</th>
                    <th className="py-3 px-4">Event Date (MM-DD-YYYY)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {odooEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">#{ev.id}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{ev.name}</td>
                      <td className="py-3 px-4 text-slate-600 font-medium">{ev.displayDate}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            ev.isPublished
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {ev.isPublished ? 'Published' : 'Unpublished'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setOdooEventId(String(ev.id));
                            setTitle(ev.name);
                            if (ev.displayDate) setEventDate(ev.displayDate);
                            setActiveTab('studio');
                            showNotice(
                              'success',
                              `Loaded Odoo Event #${ev.id} ("${ev.name}") for editing. Publishing will update this exact website event.`
                            );
                          }}
                          className="inline-flex items-center px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold hover:bg-amber-100"
                        >
                          Load into Editor
                        </button>
                        {hasEdit && (
                          <button
                            type="button"
                            onClick={() => handleToggleOdooEventPublish(ev.id, !ev.isPublished)}
                            className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
                          >
                            {ev.isPublished ? 'Unpublish' : 'Publish'}
                          </button>
                        )}
                        <a
                          href={ev.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 underline"
                        >
                          View
                        </a>
                      </td>
                    </tr>
                  ))}
                  {odooEvents.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        No events found in Odoo.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MAIN STUDIO WORKSPACE (3-Column Grid: Templates | Editor Form | Live HD Flyer Preview & Publish) */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN (3 cols): 25 Temple Event Templates Library */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col max-h-[960px]">
          <div className="p-4 border-b border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                Event Templates ({filteredTemplates.length})
              </h2>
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
                    showNotice('success', 'Blank template ready. Fill out the form and click "+ Save as New Template".');
                  }}
                  className="text-xs font-bold text-amber-700 hover:text-amber-800"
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
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-amber-600 focus:outline-none"
            />

            <div className="flex flex-wrap gap-1 mt-2.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                    categoryFilter === cat
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2">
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
                  className={`group p-3 rounded-xl cursor-pointer transition flex items-start justify-between gap-2 ${
                    isSelected
                      ? 'bg-amber-50 border border-amber-300'
                      : 'hover:bg-slate-50 border border-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{tpl.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{tpl.category}</div>
                  </div>
                  {hasEdit && templates.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteTemplate(tpl.id, tpl.title);
                      }}
                      title="Delete template"
                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-600 p-1"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* CENTER COLUMN (5 cols): Timings, Sponsors & Design Form */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Event Details, Schedule &amp; Sponsors
              </h2>
              <p className="text-xs text-slate-500">
                {odooEventId
                  ? `Editing Live Website Event #${odooEventId}`
                  : 'Create new website event or update template'}
              </p>
            </div>
            {odooEventId && (
              <button
                type="button"
                onClick={() => setOdooEventId('')}
                className="text-xs font-semibold text-amber-700 underline"
              >
                Create as New Event Instead
              </button>
            )}
          </div>

          {/* Title & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Event Title
              </label>
              <input
                type="text"
                disabled={!hasEdit}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-amber-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Category
              </label>
              <select
                disabled={!hasEdit}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              >
                <option value="Monthly Pujas">Monthly Pujas</option>
                <option value="Annual Festivals">Annual Festivals</option>
                <option value="Community Pujas">Community Pujas</option>
                <option value="Festival Greetings">Festival Greetings</option>
              </select>
            </div>
          </div>

          {/* Subtitle & Shloka */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Invitation Header
              </label>
              <input
                type="text"
                disabled={!hasEdit}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-amber-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Top Sacred Invocation / Shloka
              </label>
              <input
                type="text"
                disabled={!hasEdit}
                value={shloka}
                onChange={(e) => setShloka(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-amber-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Event Date (MM-DD-YYYY) & Start/End Times */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-amber-50/60 p-3.5 rounded-xl border border-amber-200">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-amber-900 mb-1">
                Date (MM-DD-YYYY)
              </label>
              <input
                type="text"
                disabled={!hasEdit}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                placeholder="MM-DD-YYYY"
                className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-sm font-bold text-slate-900 focus:border-amber-600 focus:outline-none"
              />
              <input
                type="date"
                disabled={!hasEdit}
                value={mmDdYyyyToIso(eventDate)}
                onChange={(e) => {
                  if (e.target.value) setEventDate(isoToMmDdYyyy(e.target.value));
                }}
                className="mt-1 w-full text-[11px] text-slate-500 cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-amber-900 mb-1">
                Website Start Time
              </label>
              <input
                type="time"
                disabled={!hasEdit}
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-sm font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-amber-900 mb-1">
                Website End Time
              </label>
              <input
                type="time"
                disabled={!hasEdit}
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-sm font-medium"
              />
            </div>
          </div>

          {/* Schedule / Timings Builder */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Flyer &amp; Website Schedule / Timings
              </label>
              {hasEdit && timings.length < 5 && (
                <button
                  type="button"
                  onClick={() => setTimings([...timings, { label: '', time: '' }])}
                  className="text-xs font-bold text-amber-700 hover:text-amber-800"
                >
                  + Add Timing Row
                </button>
              )}
            </div>
            <div className="space-y-2">
              {timings.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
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
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold"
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
                    className="w-36 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  {hasEdit && timings.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setTimings(timings.filter((_, i) => i !== idx))}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                      title="Remove timing row"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Sponsors Configuration */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Sponsors Section
              </label>
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'main_and_additional', label: 'Main + Additional' },
                  { id: 'list', label: 'Sponsors List' },
                  { id: 'needed', label: 'Sponsors Needed' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!hasEdit}
                    onClick={() => setSponsorMode(m.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                      sponsorMode === m.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {sponsorMode !== 'needed' ? (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Main Sponsor / Headline Sponsor (Optional)
                  </label>
                  <input
                    type="text"
                    disabled={!hasEdit}
                    value={mainSponsor}
                    onChange={(e) => setMainSponsor(e.target.value)}
                    placeholder="e.g. Ganesh & Ami Joshi"
                    className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Event Sponsors List (One family per line — auto-scales into 1 or 2 columns on flyer)
                  </label>
                  <textarea
                    rows={4}
                    disabled={!hasEdit}
                    value={additionalSponsorsText}
                    onChange={(e) => setAdditionalSponsorsText(e.target.value)}
                    placeholder={'Sirisha and Srinivas Tummala\nPavani and Vivek Mongolu\nUsha & Kishan'}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs leading-relaxed"
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Priest / Sponsorship Contact Line
                </label>
                <input
                  type="text"
                  disabled={!hasEdit}
                  value={priestContact}
                  onChange={(e) => setPriestContact(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
            )}
          </div>

          {/* Theme & Deity Artwork Selector */}
          <div className="border-t border-slate-200 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Temple Border Theme
              </label>
              <select
                disabled={!hasEdit}
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                {themes.map((th) => (
                  <option key={th.id} value={th.id}>
                    {th.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Deity / Festival Centerpiece
              </label>
              <div className="flex items-center gap-1.5">
                <select
                  disabled={!hasEdit}
                  value={deityImage}
                  onChange={(e) => {
                    setDeityImage(e.target.value);
                    setCustomDeityImage('');
                  }}
                  className="flex-1 rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-semibold truncate"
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
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={!hasEdit}
                  onClick={() => deityUploadRef.current?.click()}
                  title="Upload custom Deity or Festival photo"
                  className="px-2.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold hover:bg-slate-100"
                >
                  Upload
                </button>
              </div>
            </div>
          </div>

          {/* Form Footer Actions: Update Flyer Preview + Save Template */}
          <div className="border-t border-slate-200 pt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={rendering}
              onClick={() => triggerRenderPreview()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 shadow-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              {rendering ? 'Rendering HD Flyer...' : 'Update Flyer Preview'}
            </button>

            {hasEdit && (
              <div className="flex items-center gap-2">
                {selectedTemplateId && (
                  <button
                    type="button"
                    onClick={() => handleSaveAsTemplate(false)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Save Template Defaults
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSaveAsTemplate(true)}
                  className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  + Save as New Template
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols): Live HD Flyer Preview, 1-Click Website Sync & WhatsApp */}
        <div className="lg:col-span-4 space-y-5">
          {/* Flyer Image Preview Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Live HD Temple Flyer (1080×1350)
              </span>
              <button
                type="button"
                onClick={handleDownloadFlyer}
                disabled={!flyerPreviewBase64}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:text-amber-800"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download JPG
              </button>
            </div>

            <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-slate-200 aspect-[4/5] flex items-center justify-center">
              {flyerPreviewBase64 ? (
                <img
                  src={flyerPreviewBase64}
                  alt={title}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-xs text-slate-400">Generating preview...</div>
              )}
              {rendering && (
                <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center">
                  <span className="px-4 py-2 rounded-xl bg-white text-slate-900 text-xs font-bold shadow">
                    Compositing Flyer...
                  </span>
                </div>
              )}
            </div>

            {/* Primary Publishing Actions */}
            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                disabled={!hasEdit || publishingWeb}
                onClick={handlePublishToWebsite}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700 shadow-sm disabled:opacity-50"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                </svg>
                {publishingWeb
                  ? 'Publishing to knoxvillemandir.org...'
                  : odooEventId
                  ? `Update Website Event #${odooEventId} (knoxvillemandir.org)`
                  : 'Publish to Website (knoxvillemandir.org)'}
              </button>

              {lastPublishedUrl && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-800">
                    Live on knoxvillemandir.org
                  </span>
                  <a
                    href={lastPublishedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-emerald-900 underline"
                  >
                    Open Event Page
                  </a>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadFlyer}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Download HD Flyer
                </button>
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {copiedCaption ? 'Copied Caption!' : 'Copy WA Caption'}
                </button>
              </div>
            </div>
          </div>

          {/* Conditional WhatsApp Broadcast Card (Shown when WhatsApp Auto-Post is ON) */}
          {whatsappEnabled ? (
            <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                    WhatsApp Group &amp; Status Broadcast
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                  Auto-Post ON
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-600">
                  Target HCC WhatsApp Groups:
                </div>
                {waGroups.map((grp) => (
                  <label
                    key={grp.id}
                    className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedWaGroups.includes(grp.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedWaGroups([...selectedWaGroups, grp.id]);
                        } else {
                          setSelectedWaGroups(selectedWaGroups.filter((id) => id !== grp.id));
                        }
                      }}
                      className="rounded border-slate-300 text-emerald-600"
                    />
                    <span className="font-medium">{grp.name}</span>
                  </label>
                ))}
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={postToWaStatus}
                    onChange={(e) => setPostToWaStatus(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span>Also post flyer to 24-Hour WhatsApp Status</span>
                </label>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  WhatsApp Announcement Caption
                </label>
                <textarea
                  rows={4}
                  value={whatsappCaption}
                  onChange={(e) => setWhatsappCaption(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>

              <button
                type="button"
                disabled={!hasEdit || sendingWa}
                onClick={handleSendWhatsApp}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 shadow-sm disabled:opacity-50"
              >
                {sendingWa
                  ? 'Posting to WhatsApp...'
                  : 'Post Flyer & Caption to WhatsApp Group'}
              </button>
            </div>
          ) : (
            <div className="bg-slate-100 rounded-2xl border border-slate-200 p-4 text-xs text-slate-600">
              <div className="font-bold text-slate-800 mb-1">
                Website-Only Mode Active (WhatsApp Auto-Post is OFF)
              </div>
              <p>
                Flyers and schedules publish exclusively to{' '}
                <span className="font-semibold">knoxvillemandir.org/event</span>. You can still download the HD flyer or copy the formatted WhatsApp caption above, or use Tab 2 to import flyers posted manually on WhatsApp.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
