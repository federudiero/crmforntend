// src/lib/adminZones.js
// Helpers compartidos para que el panel admin pueda trabajar por zonas
// sin depender únicamente del vendedor asignado.

export const ALL_ZONES_VALUE = "(todas)";
export const NO_ZONE_LABEL = "Sin zona";

export function normalizeText(value) {
  return String(value || "").trim();
}

export function normalizeLower(value) {
  return normalizeText(value).toLowerCase();
}

export function normalizePhoneId(value) {
  return normalizeText(value);
}

export function normalizeZoneLabel(value) {
  return normalizeText(value) || NO_ZONE_LABEL;
}

export function normalizeZoneKey(value) {
  return normalizeZoneLabel(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "sin_zona";
}

export function isPhoneNumberIdLike(value) {
  return /^\d{8,}$/.test(normalizePhoneId(value));
}

export function getVendorUid(vendor) {
  return normalizeText(vendor?.ownerUid || vendor?.userUid || vendor?.uid || vendor?.id);
}

export function getVendorEmail(vendor) {
  return normalizeLower(vendor?.ownerEmail || vendor?.userEmail || vendor?.email);
}

export function getVendorLabel(vendor) {
  return (
    normalizeText(vendor?.alias) ||
    normalizeText(vendor?.owner) ||
    normalizeText(vendor?.name) ||
    normalizeText(vendor?.displayName) ||
    normalizeText(vendor?.phone) ||
    getVendorEmail(vendor) ||
    getVendorUid(vendor) ||
    "Sin nombre"
  );
}

export function getVendorPhoneIds(vendor) {
  const candidates = [
    vendor?.waPhoneId,
    vendor?.phoneId,
    vendor?.phoneNumberId,
    vendor?.businessPhoneId,
    vendor?.lastInboundPhoneId,
    vendor?.scopedPhoneNumberId,
    vendor?.id,
  ];

  return Array.from(
    new Set(
      candidates
        .map(normalizePhoneId)
        .filter(Boolean)
        .filter(isPhoneNumberIdLike)
    )
  );
}

export function getConversationPhoneId(conversation) {
  return normalizePhoneId(
    conversation?.scopedPhoneNumberId ||
      conversation?.lastInboundPhoneId ||
      conversation?.lastInboundPhoneID ||
      conversation?.businessPhoneId ||
      conversation?.businessPhoneID ||
      conversation?.phoneNumberId ||
      conversation?.waPhoneId ||
      ""
  );
}

export function getConversationAssignedUid(conversation) {
  return normalizeText(conversation?.assignedToUid || conversation?.assignedUid);
}

export function getConversationAssignedEmail(conversation) {
  return normalizeLower(conversation?.assignedToEmail || conversation?.assignedEmail);
}

export function getConversationAssignedName(conversation) {
  return normalizeText(conversation?.assignedToName || conversation?.assignedName);
}

export function isConversationUnassigned(conversation) {
  return (
    !getConversationAssignedUid(conversation) &&
    !getConversationAssignedEmail(conversation) &&
    !getConversationAssignedName(conversation)
  );
}

export function buildAdminZones(vendors = []) {
  const byKey = new Map();

  for (const vendor of vendors || []) {
    if (!vendor?.active) continue;

    const label = normalizeZoneLabel(vendor?.zone || vendor?.regionLabel || vendor?.regionKey);
    const key = normalizeZoneKey(label);

    if (!byKey.has(key)) {
      byKey.set(key, {
        key,
        label,
        phoneIds: [],
        phoneIdSet: new Set(),
        vendors: [],
        vendorUidSet: new Set(),
        vendorEmailSet: new Set(),
        vendorNameSet: new Set(),
      });
    }

    const zone = byKey.get(key);
    zone.vendors.push(vendor);

    const uid = getVendorUid(vendor);
    const email = getVendorEmail(vendor);
    const name = getVendorLabel(vendor);

    if (uid) zone.vendorUidSet.add(uid);
    if (email) zone.vendorEmailSet.add(email);
    if (name) zone.vendorNameSet.add(normalizeLower(name));

    for (const phoneId of getVendorPhoneIds(vendor)) {
      if (!zone.phoneIdSet.has(phoneId)) {
        zone.phoneIdSet.add(phoneId);
        zone.phoneIds.push(phoneId);
      }
    }
  }

  return Array.from(byKey.values()).sort((a, b) => a.label.localeCompare(b.label));
}

export function findAdminZoneByLabelOrKey(zones = [], value) {
  const raw = normalizeText(value);
  if (!raw || raw === ALL_ZONES_VALUE) return null;

  const wantedKey = normalizeZoneKey(raw);
  const wantedLabel = normalizeLower(raw);

  return (
    zones.find(
      (zone) => zone.key === wantedKey || normalizeLower(zone.label) === wantedLabel
    ) || null
  );
}

export function getConversationZone(conversation, zones = []) {
  const explicit =
    normalizeText(conversation?.regionLabel) ||
    normalizeText(conversation?.regionName) ||
    normalizeText(conversation?.regionKey) ||
    normalizeText(conversation?.zone) ||
    normalizeText(conversation?.assignedZone);

  if (explicit) {
    const found = findAdminZoneByLabelOrKey(zones, explicit);
    if (found) return found;
  }

  const phoneId = getConversationPhoneId(conversation);
  if (phoneId) {
    const byPhone = zones.find((zone) => zone.phoneIdSet?.has(phoneId));
    if (byPhone) return byPhone;
  }

  const assignedUid = getConversationAssignedUid(conversation);
  const assignedEmail = getConversationAssignedEmail(conversation);
  const assignedName = normalizeLower(getConversationAssignedName(conversation));

  return (
    zones.find((zone) => {
      if (assignedUid && zone.vendorUidSet?.has(assignedUid)) return true;
      if (assignedEmail && zone.vendorEmailSet?.has(assignedEmail)) return true;
      if (assignedName && zone.vendorNameSet?.has(assignedName)) return true;
      return false;
    }) || null
  );
}

export function isConversationInAdminZone(conversation, zoneFilter, zones = []) {
  if (!zoneFilter || zoneFilter === ALL_ZONES_VALUE) return true;
  const selected = findAdminZoneByLabelOrKey(zones, zoneFilter);
  if (!selected) return false;

  const detected = getConversationZone(conversation, zones);
  return detected?.key === selected.key;
}

export function buildZoneStats({ conversations = [], zones = [], getAgentName, getIsOnline }) {
  const statsByKey = new Map(
    zones.map((zone) => [
      zone.key,
      {
        key: zone.key,
        label: zone.label,
        total: 0,
        asignadas: 0,
        sinAsignar: 0,
        vendidas: 0,
        conversion: 0,
        phoneIds: zone.phoneIds?.length || 0,
        vendedores: zone.vendors?.length || 0,
        online: typeof getIsOnline === "function" ? zone.vendors.filter(getIsOnline).length : 0,
        porAgente: {},
      },
    ])
  );

  const sinZona = {
    key: "sin_zona_detectada",
    label: NO_ZONE_LABEL,
    total: 0,
    asignadas: 0,
    sinAsignar: 0,
    vendidas: 0,
    conversion: 0,
    phoneIds: 0,
    vendedores: 0,
    online: 0,
    porAgente: {},
  };

  for (const conversation of conversations || []) {
    const zone = getConversationZone(conversation, zones);
    const bucket = zone ? statsByKey.get(zone.key) : sinZona;
    if (!bucket) continue;

    bucket.total += 1;

    if (isConversationUnassigned(conversation)) {
      bucket.sinAsignar += 1;
    } else {
      bucket.asignadas += 1;
    }

    const labels = Array.isArray(conversation?.labels) ? conversation.labels : [];
    if (labels.some((label) => normalizeLower(label) === "vendido")) {
      bucket.vendidas += 1;
    }

    const agent = typeof getAgentName === "function" ? getAgentName(conversation) : "Sin asignar";
    bucket.porAgente[agent] = (bucket.porAgente[agent] || 0) + 1;
  }

  const output = Array.from(statsByKey.values());
  if (sinZona.total > 0) output.push(sinZona);

  return output.map((item) => ({
    ...item,
    conversion: item.total ? Math.round((item.vendidas / item.total) * 1000) / 10 : 0,
  }));
}
