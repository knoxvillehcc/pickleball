/**
 * ═══════════════════════════════════════════════════════════════════
 * /api/event-publisher/whatsapp/route.js
 * WhatsApp Multi-Device QR Connection, Group Selector & Broadcast API
 *
 * Security & Permissions:
 * - Viewing status (`GET`): allowed for users with `event_publisher` or `whatsapp_connect`
 * - Connecting / Disconnecting QR Device, Managing Groups, or Posting to WhatsApp:
 *   STRICTLY requires `whatsapp_connect` Edit permission (Super Admin or users
 *   explicitly granted `whatsapp_connect` in Settings -> User Management).
 * ═══════════════════════════════════════════════════════════════════
 */

import { NextResponse } from 'next/server';
import {
  getSessionAndPermissions,
  checkPagePermission,
} from '@/lib/auth';
import {
  getEventPublisherState,
  saveEventPublisherState,
} from '@/lib/templeEventsStore';
import {
  connectWhatsappDevice,
  disconnectWhatsappDevice,
  getWhatsappDeviceStatus,
  refreshWhatsappGroups,
  sendFlyerViaConnectedDevice,
} from '@/lib/hccWhatsappService';

export async function GET() {
  const auth = await getSessionAndPermissions(['event_publisher', 'whatsapp_connect']);
  if (!auth.success) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 403 });
  }

  const waPerm = checkPagePermission(auth.user, 'whatsapp_connect');
  const canConnectWhatsapp = waPerm.canEdit; // True for super_admin or users granted whatsapp_connect:edit

  try {
    const state = await getEventPublisherState();
    const deviceStatus = getWhatsappDeviceStatus();

    const savedGroups = state.settings?.whatsappConfig?.groups || [
      {
        id: 'hcc-main-announcements',
        name: 'HCC Knoxville Mandir Announcements',
        jid: 'hcc-announcements@g.us',
        isDefault: true,
      },
      {
        id: 'hcc-ec-trustees',
        name: 'HCC EC & Trustees Group',
        jid: 'hcc-ec-trustees@g.us',
        isDefault: false,
      },
      {
        id: 'hcc-volunteers',
        name: 'HCC Seva & Volunteers',
        jid: 'hcc-volunteers@g.us',
        isDefault: false,
      },
    ];

    // Merge live groups from connected WhatsApp phone with saved groups
    const liveGroups = deviceStatus.liveGroups || [];
    const combinedGroups = [...liveGroups];
    for (const sg of savedGroups) {
      if (!combinedGroups.some((lg) => lg.jid === sg.jid || lg.id === sg.id)) {
        combinedGroups.push(sg);
      }
    }

    return NextResponse.json({
      success: true,
      canConnectWhatsapp,
      whatsappAutoPostEnabled: !!state.settings?.whatsappAutoPostEnabled,
      deviceStatus: {
        status: deviceStatus.status,
        qrDataUrl: canConnectWhatsapp ? deviceStatus.qrDataUrl : null,
        connectedPhone: deviceStatus.connectedPhone,
        connectedName: deviceStatus.connectedName,
        lastError: deviceStatus.lastError,
      },
      config: {
        ...(state.settings?.whatsappConfig || {}),
        groups: combinedGroups,
        history: state.settings?.whatsappConfig?.history || [],
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  const auth = await getSessionAndPermissions(['event_publisher', 'whatsapp_connect']);
  if (!auth.success) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 403 });
  }

  // Strictly enforce `whatsapp_connect` edit permission for connecting device, managing groups, or posting to WhatsApp
  const waPerm = checkPagePermission(auth.user, 'whatsapp_connect');
  if (!waPerm.canEdit) {
    return NextResponse.json(
      {
        error:
          'Restricted: Only Administrators or users explicitly granted "WhatsApp Device & Broadcast" permission in User Management can connect WhatsApp or broadcast to groups.',
      },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { action } = body;
    const state = await getEventPublisherState();

    if (!state.settings.whatsappConfig) {
      state.settings.whatsappConfig = {
        mode: 'baileys_device',
        bridgeUrl: process.env.WHATSAPP_BRIDGE_URL || '',
        groups: [
          {
            id: 'hcc-main-announcements',
            name: 'HCC Knoxville Mandir Announcements',
            jid: 'hcc-announcements@g.us',
            isDefault: true,
          },
          {
            id: 'hcc-ec-trustees',
            name: 'HCC EC & Trustees Group',
            jid: 'hcc-ec-trustees@g.us',
            isDefault: false,
          },
        ],
        history: [],
      };
    }

    // 1. Start QR Multi-Device Connection
    if (action === 'connect-device') {
      const deviceStatus = await connectWhatsappDevice();
      return NextResponse.json({
        success: true,
        deviceStatus,
      });
    }

    // 2. Disconnect / Logout Linked WhatsApp Device
    if (action === 'disconnect-device') {
      const deviceStatus = await disconnectWhatsappDevice();
      return NextResponse.json({
        success: true,
        deviceStatus,
      });
    }

    // 3. Refresh Participating WhatsApp Groups from Linked Phone
    if (action === 'refresh-groups') {
      const liveGroups = await refreshWhatsappGroups();
      return NextResponse.json({
        success: true,
        liveGroups,
        deviceStatus: getWhatsappDeviceStatus(),
      });
    }

    // 4. Add Custom Target WhatsApp Group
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

    // 5. Delete Target WhatsApp Group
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

    // 6. Send Flyer Image + Custom/Edited Caption to WhatsApp Groups & Status
    if (action === 'send-whatsapp') {
      const {
        eventTitle,
        eventDate,
        groupIds = [],
        postToStatus = false,
        caption = '',
        flyerBase64 = '',
      } = body;

      const deviceStatus = getWhatsappDeviceStatus();
      const allAvailableGroups = [
        ...(deviceStatus.liveGroups || []),
        ...(state.settings.whatsappConfig.groups || []),
      ];
      const selectedGroups = allAvailableGroups.filter(
        (g) => groupIds.includes(g.id) || groupIds.includes(g.jid)
      );

      let directDelivered = false;
      let deliveryResult = null;

      // A. If WhatsApp QR Device is connected via Baileys, send image + caption directly
      if (deviceStatus.status === 'CONNECTED') {
        try {
          deliveryResult = await sendFlyerViaConnectedDevice({
            targetJids: selectedGroups.map((g) => g.jid || g.id),
            postToStatus: !!postToStatus,
            imageBase64: flyerBase64,
            caption,
          });
          directDelivered = deliveryResult.deliveredCount > 0;
        } catch (err) {
          console.warn('[whatsapp POST] Direct Baileys send error:', err.message);
        }
      }

      // B. Fallback to external bridge webhook if configured
      const bridgeUrl = state.settings.whatsappConfig.bridgeUrl || process.env.WHATSAPP_BRIDGE_URL;
      if (!directDelivered && bridgeUrl) {
        try {
          const res = await fetch(`${bridgeUrl.replace(/\/$/, '')}/send-flyer`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              groups: selectedGroups.map((g) => g.jid || g.id),
              postToStatus,
              caption,
              imageBase64: flyerBase64,
            }),
          });
          if (res.ok) {
            directDelivered = true;
            deliveryResult = await res.json();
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
        status: directDelivered ? 'Delivered via Linked WhatsApp' : 'Ready for WhatsApp Web Share',
        createdAt: new Date().toISOString(),
        sentBy: auth.user?.name || auth.user?.email || 'Admin',
        deliveryResult,
      };

      state.settings.whatsappConfig.history = [
        logEntry,
        ...(state.settings.whatsappConfig.history || []).slice(0, 30),
      ];

      await saveEventPublisherState(state);

      return NextResponse.json({
        success: true,
        bridgeDelivered: directDelivered,
        logEntry,
        history: state.settings.whatsappConfig.history,
      });
    }

    return NextResponse.json({ error: `Unknown WhatsApp action: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
