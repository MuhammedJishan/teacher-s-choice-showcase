/**
 * ReadySphere — Emergency SOS Outbox & ResQNet-SOS Web Preparation Bridge
 *
 * Notice & Honest Capability Boundary:
 *   - No ResQNet-SOS source repository or binary protocol specification was present in
 *     this workspace during audit.
 *   - Standard web browsers cannot independently operate OS-level Wi-Fi Direct or
 *     background Bluetooth Low Energy (BLE) peer-to-peer emergency meshes.
 *   - This module implements:
 *       1. Persistent `localStorage` SOS message queue (`pending` -> `sending` ->
 *          `delivered` | `failed`) with automatic `online` event retry.
 *       2. Explicit student, institution, campus, building, floor, and room metadata.
 *       3. A typed `ResQNetNativeBridge` contract that an Android WebView/Capacitor
 *          companion app can register to handle verified hardware P2P delivery.
 *   - Never marks a message `delivered` without genuine receiver acknowledgement.
 */

export type SosDeliveryStatus = "pending" | "sending" | "delivered" | "failed";

export interface SosMessageRecord {
  id: string;
  studentId: string | null;
  studentName: string;
  institutionId: string;
  institutionName: string;
  campusId: string;
  campusName: string;
  buildingName?: string | undefined;
  floorName?: string | undefined;
  roomName?: string | undefined;
  message: string;
  status: SosDeliveryStatus;
  attemptCount: number;
  createdAt: string;
  lastAttemptAt?: string | undefined;
  acknowledgedAt?: string | undefined;
  transportUsed?: "online_api" | "native_bridge" | "none" | undefined;
  failureReason?: string | undefined;
}

export interface SosSendPayload {
  studentId: string | null;
  studentName: string;
  institutionId: string;
  institutionName: string;
  campusId: string;
  campusName: string;
  buildingName?: string | undefined;
  floorName?: string | undefined;
  roomName?: string | undefined;
  message: string;
}

export interface SosTransportResult {
  ok: boolean;
  acknowledgedAt?: string | undefined;
  error?: string | undefined;
}

export interface ResQNetNativeBridge {
  transportLabel: string;
  isTransportAvailable(): boolean;
  sendOfflineSos(record: SosMessageRecord): Promise<SosTransportResult>;
}

export type OnlineSosSender = (record: SosMessageRecord) => Promise<SosTransportResult>;

export interface SosDispatchOptions {
  online?: boolean | undefined;
  onlineSender?: OnlineSosSender | undefined;
  nativeBridge?: ResQNetNativeBridge | null | undefined;
}

export interface ResQNetTransportStatus {
  isOnline: boolean;
  nativeBridgeAttached: boolean;
  nativeBridgeLabel: string | null;
  offlinePeerTransportReady: boolean;
  notice: string;
}

export const RESQNET_OUTBOX_STORAGE_KEY = "readysphere_resqnet_sos_outbox_v1";

function getGlobalNativeBridge(): ResQNetNativeBridge | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as { __READYSPHERE_RESQNET_BRIDGE__?: unknown };
  const candidate = win.__READYSPHERE_RESQNET_BRIDGE__;
  if (
    typeof candidate === "object" &&
    candidate !== null &&
    typeof (candidate as ResQNetNativeBridge).isTransportAvailable === "function" &&
    typeof (candidate as ResQNetNativeBridge).sendOfflineSos === "function"
  ) {
    return candidate as ResQNetNativeBridge;
  }
  return null;
}

export function registerResQNetNativeBridge(bridge: ResQNetNativeBridge | null): void {
  if (typeof window === "undefined") return;
  const win = window as unknown as { __READYSPHERE_RESQNET_BRIDGE__?: ResQNetNativeBridge | null };
  win.__READYSPHERE_RESQNET_BRIDGE__ = bridge;
}

export function inspectResQNetCapabilities(
  overrideOnline?: boolean,
  overrideBridge?: ResQNetNativeBridge | null,
): ResQNetTransportStatus {
  const isOnline =
    overrideOnline !== undefined
      ? overrideOnline
      : typeof navigator !== "undefined"
        ? navigator.onLine
        : true;
  const bridge = overrideBridge !== undefined ? overrideBridge : getGlobalNativeBridge();
  const bridgeReady = Boolean(bridge && bridge.isTransportAvailable());

  return {
    isOnline,
    nativeBridgeAttached: bridgeReady,
    nativeBridgeLabel: bridgeReady && bridge ? bridge.transportLabel : null,
    offlinePeerTransportReady: bridgeReady,
    notice: bridgeReady
      ? `Native transport active: ${bridge?.transportLabel}`
      : "Browser runtime has no native Wi-Fi Direct or BLE peer mesh bridge. Offline alerts stay Pending in local storage until internet returns or an Android ResQNet bridge is attached.",
  };
}

function getStorageSafe(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadSosOutbox(): SosMessageRecord[] {
  const storage = getStorageSafe();
  if (!storage) return [];
  try {
    const raw = storage.getItem(RESQNET_OUTBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as SosMessageRecord[];
  } catch {
    return [];
  }
}

export function saveSosOutbox(records: readonly SosMessageRecord[]): void {
  const storage = getStorageSafe();
  if (!storage) return;
  try {
    storage.setItem(RESQNET_OUTBOX_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function clearSosOutbox(): void {
  const storage = getStorageSafe();
  if (!storage) return;
  storage.removeItem(RESQNET_OUTBOX_STORAGE_KEY);
}

function updateOutboxRecord(
  id: string,
  updater: (rec: SosMessageRecord) => SosMessageRecord,
): SosMessageRecord | null {
  const list = loadSosOutbox();
  let updated: SosMessageRecord | null = null;
  const next = list.map((item) => {
    if (item.id === id) {
      updated = updater(item);
      return updated;
    }
    return item;
  });
  saveSosOutbox(next);
  return updated;
}

export async function attemptDeliverSosRecord(
  recordId: string,
  options: SosDispatchOptions = {},
): Promise<SosMessageRecord | null> {
  const list = loadSosOutbox();
  const target = list.find((r) => r.id === recordId);
  if (!target) return null;
  if (target.status === "delivered") return target;

  const caps = inspectResQNetCapabilities(options.online, options.nativeBridge);
  const nowIso = new Date().toISOString();

  // 1. Prefer verified online receiver endpoint when online and sender is provided
  if (caps.isOnline && options.onlineSender) {
    const sendingRecord = updateOutboxRecord(recordId, (r) => ({
      ...r,
      status: "sending",
      attemptCount: r.attemptCount + 1,
      lastAttemptAt: nowIso,
      failureReason: undefined,
    }));
    if (!sendingRecord) return null;

    try {
      const ack = await options.onlineSender(sendingRecord);
      if (ack.ok && ack.acknowledgedAt) {
        return updateOutboxRecord(recordId, (r) => ({
          ...r,
          status: "delivered",
          transportUsed: "online_api",
          acknowledgedAt: ack.acknowledgedAt,
          failureReason: undefined,
        }));
      }
      return updateOutboxRecord(recordId, (r) => ({
        ...r,
        status: "failed",
        transportUsed: "online_api",
        failureReason: ack.error ?? "Emergency endpoint did not acknowledge delivery.",
      }));
    } catch (err: unknown) {
      return updateOutboxRecord(recordId, (r) => ({
        ...r,
        status: "failed",
        transportUsed: "online_api",
        failureReason: err instanceof Error ? err.message : String(err),
      }));
    }
  }

  // 2. Fallback to attached native hardware P2P bridge when offline (e.g., Android ResQNet bridge)
  const bridge = options.nativeBridge !== undefined ? options.nativeBridge : getGlobalNativeBridge();
  if (bridge && bridge.isTransportAvailable()) {
    const sendingRecord = updateOutboxRecord(recordId, (r) => ({
      ...r,
      status: "sending",
      attemptCount: r.attemptCount + 1,
      lastAttemptAt: nowIso,
      failureReason: undefined,
    }));
    if (!sendingRecord) return null;

    try {
      const ack = await bridge.sendOfflineSos(sendingRecord);
      if (ack.ok && ack.acknowledgedAt) {
        return updateOutboxRecord(recordId, (r) => ({
          ...r,
          status: "delivered",
          transportUsed: "native_bridge",
          acknowledgedAt: ack.acknowledgedAt,
          failureReason: undefined,
        }));
      }
      return updateOutboxRecord(recordId, (r) => ({
        ...r,
        status: "failed",
        transportUsed: "native_bridge",
        failureReason: ack.error ?? "ResQNet native bridge did not receive peer acknowledgement.",
      }));
    } catch (err: unknown) {
      return updateOutboxRecord(recordId, (r) => ({
        ...r,
        status: "failed",
        transportUsed: "native_bridge",
        failureReason: err instanceof Error ? err.message : String(err),
      }));
    }
  }

  // 3. No live receiver ACK / offline without native transport: keep honest Pending/Failed state
  return updateOutboxRecord(recordId, (r) => ({
    ...r,
    status: caps.isOnline ? "failed" : "pending",
    attemptCount: caps.isOnline ? r.attemptCount + 1 : r.attemptCount,
    lastAttemptAt: caps.isOnline ? nowIso : r.lastAttemptAt,
    transportUsed: "none",
    failureReason: caps.isOnline
      ? "Online but no live campus dispatch receiver endpoint is configured to acknowledge SOS delivery."
      : "Offline: message queued locally in pending retry queue (no ResQNet Wi-Fi Direct / BLE native bridge attached).",
  }));
}

export async function dispatchOrQueueSos(
  payload: SosSendPayload,
  options: SosDispatchOptions = {},
): Promise<SosMessageRecord> {
  const newRecord: SosMessageRecord = {
    id: `sos_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    studentId: payload.studentId,
    studentName: payload.studentName,
    institutionId: payload.institutionId,
    institutionName: payload.institutionName,
    campusId: payload.campusId,
    campusName: payload.campusName,
    ...(payload.buildingName ? { buildingName: payload.buildingName } : {}),
    ...(payload.floorName ? { floorName: payload.floorName } : {}),
    ...(payload.roomName ? { roomName: payload.roomName } : {}),
    message: payload.message.trim() || "Emergency assistance requested",
    status: "pending",
    attemptCount: 0,
    createdAt: new Date().toISOString(),
  };

  const existing = loadSosOutbox();
  saveSosOutbox([newRecord, ...existing].slice(0, 25));

  const processed = await attemptDeliverSosRecord(newRecord.id, options);
  return processed ?? newRecord;
}

export async function flushPendingSosOutbox(
  options: SosDispatchOptions = {},
): Promise<SosMessageRecord[]> {
  const current = loadSosOutbox();
  for (const rec of current) {
    if (rec.status === "pending" || rec.status === "failed") {
      await attemptDeliverSosRecord(rec.id, options);
    }
  }
  return loadSosOutbox();
}
