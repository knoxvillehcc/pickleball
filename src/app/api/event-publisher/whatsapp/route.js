/**
 * ═══════════════════════════════════════════════════════════════════
 * /api/event-publisher/whatsapp/route.js
 * Optional WhatsApp Multi-Device / Webhook / Broadcast Manager API
 * Used when the "WhatsApp Auto-Post: ON" switch is enabled on the
 * Event Flyers & Website Publisher page.
 * Supports:
 * 1. Saving/listing target HCC WhatsApp Groups & Webhook/Bridge URL
 * 2. Dispatching Flyer Image + Formatted Caption to WhatsApp Group(s)
 *    and 24h Status (via local Baileys bridge or configured WhatsApp API)
 * 3. Scheduling WhatsApp broadcasts and tracking delivery history
 * ═══════════════════════════════════════════════════════════════════
 */

import { NextResponse } from 'next/server';
import { getSessionAndPermissions, requireEditPermission } from '@/lib/auth';
import { getEventPublisherState, saveEventPublisherState } from '@/lib/templeEventsStore';

export async function GET() {
  const auth = await getSessionAndPermissions('event_publisher');
  if (!auth.success) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 403 });
  }

  try {
    const state = await getEventPublisherState();
    const waConfig = state.settings?.whatsappConfig || {
      enabled: !!state.settings?.whatsappAutoPostEnabled,
      mode: 'bridge_or_manual', // 'cloud_api' | 'baileys_bridge' | 'manual_share'
      bridgeUrl: process.env.WHATSAPP_BRIDGE_URL || '',
      groups: [
        { id: 'hcc-main-announcements', name: 'HCC Knoxville Mandir Announcements', jid: 'hcc-announcements@g.us', isDefault: true },
        { id: 'hcc-ec-trustees', name: 'HCC EC & Trustees Group', jid: 'hcc-ec-trustees@g.us', isDefault: false },
        { id: 'hcc-volunteers', name: 'HCC Seva & Volunteers', jid: 'hcc-volunteers@g.us', isDefault: false },
      ],
      history: [],
    };

    return NextResponse.json({
      success: true,
      whatsappAutoPostEnabled: !!state.settings?.whatsappAutoPostEnabled,
      config: waConfig,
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

    if (!state.settings.whatsappConfig) {
      state.settings.whatsappConfig = {
        mode: 'bridge_or_manual',
        bridgeUrl: process.env.WHATSAPP_BRIDGE_URL || '',
        groups: [
          { id: 'hcc-main-announcements', name: 'HCC Knoxville Mandir Announcements', jid: 'hcc-announcements@g.us', isDefault: true },
          { id: 'hcc-ec-trustees', name: 'HCC EC & Trustees Group', jid: 'hcc-ec-trustees@g.us', isDefault: false },
          { id: 'hcc-volunteers', name: 'HCC Seva & Volunteers', jid: 'hcc-volunteers@g.us', isDefault: false },
        ],
        history: [],
      };
    }

    // 1. Add or Update Target WhatsApp Group
    if (action === 'save-group') {
      const { name, jid } = body;
      if (!name || !name.trim()) {
        return NextResponse.json({ error: 'Group name is required.' }, { status: 400 });
      }
      const id = 'grp_' + Date.now().toString(36);
      state.settings.whatsappConfig.groups.push({
        id,
        name: name.trim(),
        jid: (jid || name).trim(),
        isDefault: false,
      });
      await saveEventPublisherState(state);
      return NextResponse.json({
        success: true,
        groups: state.settings.whatsappConfig.groups,
      });
    }

    // 2. Delete Target WhatsApp Group
    if (action === 'delete-group') {
      const { groupId } = body;
      state.settings.whatsappConfig.groups = state.settings.whatsappConfig.groups.filter(
        (g) => g.id !== groupId
      );
      await saveEventPublisherState(state);
      return NextResponse.json({
        success: true,
        groups: state.settings.whatsappConfig.groups,
      });
    }

    // 3. Send or Schedule WhatsApp Broadcast
    if (action === 'send-whatsapp') {
      const {
        eventTitle,
        eventDate,
        groupIds = [],
        postToStatus = false,
        caption = '',
        flyerBase64 = '',
        scheduleAt = null,
      } = body;

      const selectedGroups = state.settings.whatsappConfig.groups.filter((g) =>
        groupIds.includes(g.id)
      );

      let bridgeDelivered = false;
      let bridgeResponse = null;
      const bridgeUrl = state.settings.whatsappConfig.bridgeUrl || process.env.WHATSAPP_BRIDGE_URL;

      if (bridgeUrl && !scheduleAt) {
        try {
          const res = await fetch(`${bridgeUrl.replace(/\/$/, '')}/send-flyer`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              groups: selectedGroups.map((g) => g.jid),
              postToStatus,
              caption,
              imageBase64: flyerBase64,
            }),
          });
          if (res.ok) {
            bridgeDelivered = true;
            bridgeResponse = await res.json();
          }
        } catch (err) {
          console.warn('[whatsapp POST] Bridge connection warning:', err.message);
        }
      }

      const logEntry = {
        id: 'wa_' + Date.now().toString(36),
        eventTitle: eventTitle || 'Temple Event',
        eventDate: eventDate || '',
        targetGroups: selectedGroups.map((g) => g.name),
        postToStatus: !!postToStatus,
        status: scheduleAt ? 'Scheduled' : bridgeDelivered ? 'Sent via Bridge' : 'Ready for WhatsApp Web Share',
        scheduleAt: scheduleAt || null,
        createdAt: new Date().toISOString(),
        sentBy: authCheck.user?.name || authCheck.user?.email || 'Admin',
        bridgeResponse,
      };

      state.settings.whatsappConfig.history = [
        logEntry,
        ...(state.settings.whatsappConfig.history || []).slice(0, 30),
      ];

      await saveEventPublisherState(state);

      return NextResponse.json({
        success: true,
        bridgeDelivered,
        logEntry,
        history: state.settings.whatsappConfig.history,
      });
    }

    return NextResponse.json({ error: `Unknown WhatsApp action: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
