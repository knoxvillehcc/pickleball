/**
 * ═══════════════════════════════════════════════════════════════════
 * hccWhatsappService.js
 * Multi-Device WhatsApp QR Connection & Group/Status Broadcaster
 * Powered by @whiskeysockets/baileys + qrcode.
 * Strictly permission-gated by `whatsapp_connect` (Super Admin or
 * users explicitly granted WhatsApp Device & Broadcast access).
 * ═══════════════════════════════════════════════════════════════════
 */

import path from 'path';
import fs from 'fs';
import QRCode from 'qrcode';

const SESSION_DIR = path.join(process.cwd(), 'data', 'whatsapp_auth_info');

if (!global.__hccWhatsappState) {
  global.__hccWhatsappState = {
    sock: null,
    status: 'DISCONNECTED', // 'DISCONNECTED' | 'INITIALIZING' | 'QR_READY' | 'CONNECTED'
    qrDataUrl: null,
    connectedPhone: null,
    connectedName: null,
    groupsCache: [],
    lastError: null,
  };
}

const waState = global.__hccWhatsappState;

/**
 * Initializes the Baileys multi-device socket and generates a QR code Data URL.
 */
export async function connectWhatsappDevice() {
  if (waState.status === 'CONNECTED' && waState.sock) {
    return getWhatsappDeviceStatus();
  }

  try {
    waState.status = 'INITIALIZING';
    waState.lastError = null;

    if (!fs.existsSync(SESSION_DIR)) {
      fs.mkdirSync(SESSION_DIR, { recursive: true });
    }

    const baileys = await import('@whiskeysockets/baileys');
    const makeWASocket = baileys.default?.default || baileys.default || baileys.makeWASocket;
    const loadMultiFileAuth = baileys.useMultiFileAuthState;
    const {
      DisconnectReason,
      fetchLatestBaileysVersion,
    } = baileys;
    const pinoMod = await import('pino');
    const pino = pinoMod.default || pinoMod;

    const { state, saveCreds } = await loadMultiFileAuth(SESSION_DIR);
    let version = [2, 3000, 1015901307];
    try {
      const latest = await fetchLatestBaileysVersion();
      if (latest?.version) version = latest.version;
    } catch {
      // Fallback to default version
    }

    const sock = makeWASocket({
      version,
      auth: state,
      printQRInTerminal: false,
      logger: pino({ level: 'silent' }),
      browser: ['HCC Knoxville Mandir Dashboard', 'Chrome', '1.0.0'],
      syncFullHistory: false,
    });

    waState.sock = sock;

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        waState.status = 'QR_READY';
        try {
          waState.qrDataUrl = await QRCode.toDataURL(qr, { width: 300, margin: 2 });
        } catch (err) {
          console.error('[HCC WhatsApp] QR generation error:', err.message);
        }
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
        waState.status = 'DISCONNECTED';
        waState.qrDataUrl = null;
        waState.sock = null;
        waState.connectedPhone = null;
        waState.connectedName = null;

        if (!shouldReconnect) {
          try {
            if (fs.existsSync(SESSION_DIR)) {
              fs.rmSync(SESSION_DIR, { recursive: true, force: true });
            }
          } catch {}
        }
      } else if (connection === 'open') {
        waState.status = 'CONNECTED';
        waState.qrDataUrl = null;
        waState.connectedPhone = sock.user?.id ? sock.user.id.split(':')[0] : 'Linked Device';
        waState.connectedName = sock.user?.name || 'HCC Mandir WhatsApp';

        // Pre-fetch participating WhatsApp groups
        try {
          await refreshWhatsappGroups();
        } catch {}
      }
    });

    return getWhatsappDeviceStatus();
  } catch (err) {
    waState.status = 'DISCONNECTED';
    waState.lastError = err.message;
    throw err;
  }
}

/**
 * Fetches live participating WhatsApp groups from the linked phone.
 */
export async function refreshWhatsappGroups() {
  if (!waState.sock || waState.status !== 'CONNECTED') {
    return waState.groupsCache || [];
  }
  try {
    const groupsObj = await waState.sock.groupFetchAllParticipating();
    const list = Object.values(groupsObj || {}).map((g) => ({
      id: g.id,
      jid: g.id,
      name: g.subject || g.id,
      participantsCount: Array.isArray(g.participants) ? g.participants.length : 0,
      isLiveDeviceGroup: true,
    }));
    list.sort((a, b) => a.name.localeCompare(b.name));
    waState.groupsCache = list;
    return list;
  } catch (err) {
    console.warn('[HCC WhatsApp] Failed to fetch groups:', err.message);
    return waState.groupsCache || [];
  }
}

/**
 * Disconnects and logs out the currently linked WhatsApp device.
 */
export async function disconnectWhatsappDevice() {
  try {
    if (waState.sock) {
      try {
        await waState.sock.logout();
      } catch {}
    }
  } finally {
    waState.sock = null;
    waState.status = 'DISCONNECTED';
    waState.qrDataUrl = null;
    waState.connectedPhone = null;
    waState.connectedName = null;
    waState.groupsCache = [];
    try {
      if (fs.existsSync(SESSION_DIR)) {
        fs.rmSync(SESSION_DIR, { recursive: true, force: true });
      }
    } catch {}
  }
  return getWhatsappDeviceStatus();
}

/**
 * Returns current connection status, QR code (if waiting for scan), and groups list.
 */
export function getWhatsappDeviceStatus() {
  return {
    status: waState.status,
    qrDataUrl: waState.qrDataUrl,
    connectedPhone: waState.connectedPhone,
    connectedName: waState.connectedName,
    liveGroups: waState.groupsCache || [],
    lastError: waState.lastError,
  };
}

/**
 * Sends a flyer image buffer + caption text directly to selected WhatsApp JIDs
 * and optionally to 24-hour WhatsApp Status (`status@broadcast`).
 */
export async function sendFlyerViaConnectedDevice({
  targetJids = [],
  postToStatus = false,
  imageBase64 = '',
  caption = '',
}) {
  if (!waState.sock || waState.status !== 'CONNECTED') {
    throw new Error('WhatsApp device is not connected. Please scan the QR code first.');
  }

  const rawBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
  const imgBuffer = Buffer.from(rawBase64, 'base64');

  const deliveredTo = [];
  const errors = [];

  for (const jid of targetJids) {
    if (!jid) continue;
    try {
      const formattedJid = jid.includes('@') ? jid : `${jid}@g.us`;
      await waState.sock.sendMessage(formattedJid, {
        image: imgBuffer,
        caption: caption || '',
      });
      deliveredTo.push(formattedJid);
    } catch (err) {
      errors.push(`${jid}: ${err.message}`);
    }
  }

  if (postToStatus) {
    try {
      await waState.sock.sendMessage('status@broadcast', {
        image: imgBuffer,
        caption: caption || '',
      });
      deliveredTo.push('status@broadcast');
    } catch (err) {
      errors.push(`Status: ${err.message}`);
    }
  }

  return {
    deliveredCount: deliveredTo.length,
    deliveredTo,
    errors,
  };
}
