'use strict';
/**
 * SKYBOUND AIR — Non-Destructive Save Schema v3 Backup, Migration & Session Resume
 * Safely snapshots existing `skybound*` localStorage keys to `skybound.saveBackup.v3`
 * before migrating to schema v3 (`skybound.saveSchemaVersion = '3'`), with automatic
 * rollback on any parse or storage write error.
 */
(function (root) {
  const SCHEMA_VERSION_KEY = 'skybound.saveSchemaVersion';
  const TARGET_SCHEMA_VERSION = 3;
  const BACKUP_KEY = 'skybound.saveBackup.v3';
  const LAST_SESSION_KEY = 'skybound.lastSession.v3';

  const TARGET_KEYS = Object.freeze({
    career: 'skybound.career.v1',
    controls: 'skybound.controls.v2',
    tutorial: 'skybound.tutorial.v2',
    campaign: 'skybound.campaignProgress.v1',
    missionSaves: 'skybound.missionSaves.v1'
  });

  const DEFAULT_DRIVING_ASSISTS = Object.freeze({
    steerAssist: 0.6,
    tcs: true,
    cameraShake: 'conservative'
  });

  function resolveStorage(storage) {
    if (storage && typeof storage === 'object') return storage;
    try {
      if (root && root.localStorage) return root.localStorage;
    } catch (_) {}
    return null;
  }

  function storageGet(storage, key) {
    if (!storage) return null;
    if (typeof storage.getItem === 'function') {
      const val = storage.getItem(key);
      return val === undefined ? null : val;
    }
    return Object.prototype.hasOwnProperty.call(storage, key) ? String(storage[key]) : null;
  }

  function storageSet(storage, key, value) {
    if (!storage) throw new Error('Storage unavailable');
    const strVal = String(value);
    if (typeof storage.setItem === 'function') {
      storage.setItem(key, strVal);
      return;
    }
    storage[key] = strVal;
  }

  function storageRemove(storage, key) {
    if (!storage) return;
    if (typeof storage.removeItem === 'function') {
      storage.removeItem(key);
      return;
    }
    delete storage[key];
  }

  function listSkyboundKeys(storage) {
    if (!storage) return [];
    const keys = new Set();
    if (typeof storage.key === 'function' && Number.isFinite(storage.length)) {
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (typeof k === 'string' && k.startsWith('skybound') && k !== BACKUP_KEY) {
          keys.add(k);
        }
      }
    }
    for (const k of Object.keys(storage)) {
      if (
        k.startsWith('skybound') &&
        k !== BACKUP_KEY &&
        typeof storage[k] !== 'function'
      ) {
        keys.add(k);
      }
    }
    return [...keys];
  }

  function isPlainObject(val) {
    return Boolean(val && typeof val === 'object' && !Array.isArray(val));
  }

  function mergeDrivingAssists(existing) {
    const src = isPlainObject(existing) ? existing : {};
    return {
      steerAssist: Number.isFinite(Number(src.steerAssist)) ? Number(src.steerAssist) : DEFAULT_DRIVING_ASSISTS.steerAssist,
      tcs: typeof src.tcs === 'boolean' ? src.tcs : DEFAULT_DRIVING_ASSISTS.tcs,
      cameraShake: typeof src.cameraShake === 'string' && src.cameraShake ? src.cameraShake : DEFAULT_DRIVING_ASSISTS.cameraShake,
      ...src
    };
  }

  function parseRequiredJson(raw, keyName, allowArray = false) {
    if (raw === null || raw === undefined || raw === '') return null;
    const parsed = JSON.parse(raw);
    if (allowArray && Array.isArray(parsed)) return parsed;
    if (!isPlainObject(parsed)) {
      throw new Error(`Invalid JSON root type in ${keyName}`);
    }
    return parsed;
  }

  function parseOptionalJson(raw) {
    if (raw === null || raw === undefined || raw === '') return null;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function rollbackSaveMigration(storage = resolveStorage()) {
    const target = resolveStorage(storage);
    if (!target) return { ok: false, restoredKeys: [] };
    try {
      const backupRaw = storageGet(target, BACKUP_KEY);
      if (!backupRaw) return { ok: false, restoredKeys: [] };
      const parsed = JSON.parse(backupRaw);
      const entries = isPlainObject(parsed?.entries)
        ? parsed.entries
        : isPlainObject(parsed)
          ? parsed
          : null;
      if (!entries) return { ok: false, restoredKeys: [] };

      const currentKeys = listSkyboundKeys(target);
      for (const k of currentKeys) {
        if (!Object.prototype.hasOwnProperty.call(entries, k)) {
          storageRemove(target, k);
        }
      }

      const restoredKeys = [];
      for (const [k, v] of Object.entries(entries)) {
        if (k === BACKUP_KEY || !k.startsWith('skybound')) continue;
        if (v === null || v === undefined) {
          storageRemove(target, k);
        } else {
          storageSet(target, k, v);
          restoredKeys.push(k);
        }
      }
      return { ok: true, restoredKeys };
    } catch (_) {
      return { ok: false, restoredKeys: [] };
    }
  }

  function migrateSaves(storage = resolveStorage()) {
    const target = resolveStorage(storage);
    if (!target) {
      return {
        ok: false,
        fromVersion: 0,
        toVersion: TARGET_SCHEMA_VERSION,
        backedUpKeys: [],
        migrated: [],
        error: 'Storage unavailable'
      };
    }

    const rawVersion = storageGet(target, SCHEMA_VERSION_KEY);
    const parsedVersion = Number(rawVersion || 0);
    const fromVersion = Number.isFinite(parsedVersion) && parsedVersion > 0 ? parsedVersion : 0;

    let backedUpKeys = [];
    const existingSkyboundKeys = listSkyboundKeys(target);
    const existingBackupRaw = storageGet(target, BACKUP_KEY);

    try {
      if (!existingBackupRaw || fromVersion < TARGET_SCHEMA_VERSION) {
        const prevBackup = parseOptionalJson(existingBackupRaw);
        const prevEntries = isPlainObject(prevBackup?.entries) ? prevBackup.entries : {};
        const snapshotEntries = { ...prevEntries };
        for (const k of existingSkyboundKeys) {
          const val = storageGet(target, k);
          if (val !== null) snapshotEntries[k] = val;
        }
        backedUpKeys = Object.keys(snapshotEntries);
        const backupPayload = {
          ...(isPlainObject(prevBackup) ? prevBackup : {}),
          schemaVersion: TARGET_SCHEMA_VERSION,
          fromVersion,
          backedUpAt: new Date().toISOString(),
          entries: snapshotEntries
        };
        storageSet(target, BACKUP_KEY, JSON.stringify(backupPayload));
      } else {
        const prevBackup = parseOptionalJson(existingBackupRaw);
        backedUpKeys = isPlainObject(prevBackup?.entries) ? Object.keys(prevBackup.entries) : [];
      }

      const migrated = [];

      // 1. skybound.career.v1 — preserve money, owned aircraft, liveries, receipts, active flight & unknown fields
      const careerExisting = parseRequiredJson(storageGet(target, TARGET_KEYS.career), TARGET_KEYS.career);
      const legacyMoney = Math.max(0, Number(storageGet(target, 'skybound.money')) || 0);
      const legacyUiMode = storageGet(target, 'skybound.uiMode');
      const nextCareer = {
        ...(careerExisting || {}),
        money: careerExisting && Number.isFinite(careerExisting.money) ? careerExisting.money : legacyMoney,
        active: careerExisting && Object.prototype.hasOwnProperty.call(careerExisting, 'active') ? careerExisting.active : null,
        receipts: isPlainObject(careerExisting?.receipts) ? careerExisting.receipts : {},
        owned: isPlainObject(careerExisting?.owned) ? careerExisting.owned : {},
        drivingAssists: mergeDrivingAssists(careerExisting?.drivingAssists),
        uiMode: typeof careerExisting?.uiMode === 'string' && careerExisting.uiMode
          ? careerExisting.uiMode
          : (legacyUiMode === 'legacy' ? 'legacy' : 'hq'),
        lastSession: careerExisting && Object.prototype.hasOwnProperty.call(careerExisting, 'lastSession')
          ? careerExisting.lastSession
          : null,
        schemaVersion: TARGET_SCHEMA_VERSION
      };
      storageSet(target, TARGET_KEYS.career, JSON.stringify(nextCareer));
      migrated.push(TARGET_KEYS.career);

      // 2. skybound.controls.v2 — preserve keybindings, sensitivity, mode, invert & unknown fields
      const controlsExisting = parseRequiredJson(storageGet(target, TARGET_KEYS.controls), TARGET_KEYS.controls);
      const legacyCtrlMode = storageGet(target, 'skybound.controlMode.v1') || storageGet(target, 'skybound.controlMode');
      const nextControls = {
        ...(controlsExisting || {}),
        drivingAssists: mergeDrivingAssists(controlsExisting?.drivingAssists),
        uiMode: typeof controlsExisting?.uiMode === 'string' && controlsExisting.uiMode
          ? controlsExisting.uiMode
          : (legacyUiMode === 'legacy' ? 'legacy' : 'hq'),
        schemaVersion: TARGET_SCHEMA_VERSION
      };
      if (!nextControls.mode && legacyCtrlMode) {
        nextControls.mode = legacyCtrlMode;
      }
      storageSet(target, TARGET_KEYS.controls, JSON.stringify(nextControls));
      migrated.push(TARGET_KEYS.controls);

      // 3. skybound.tutorial.v2 — preserve completedStages & first-flight progress (lifting v1 if v2 absent)
      const tutorialExisting = parseRequiredJson(storageGet(target, TARGET_KEYS.tutorial), TARGET_KEYS.tutorial);
      const legacyTut = !tutorialExisting
        ? (parseOptionalJson(storageGet(target, 'skybound.tutorial6.v1')) ||
           parseOptionalJson(storageGet(target, 'skybound.tutorial.v1')))
        : null;
      const baseTut = tutorialExisting || (isPlainObject(legacyTut) ? legacyTut : {});
      const completedStages = isPlainObject(baseTut.completedStages) ? baseTut.completedStages : {};
      const nextTutorial = {
        ...baseTut,
        completedStages,
        firstFlightCompleted: typeof baseTut.firstFlightCompleted === 'boolean'
          ? baseTut.firstFlightCompleted
          : Object.keys(completedStages).length > 0,
        schemaVersion: TARGET_SCHEMA_VERSION
      };
      storageSet(target, TARGET_KEYS.tutorial, JSON.stringify(nextTutorial));
      migrated.push(TARGET_KEYS.tutorial);

      // 4. skybound.campaignProgress.v1 — preserve chapter stars, records & unknown fields without polluting chapter keys
      const campaignExisting = parseRequiredJson(storageGet(target, TARGET_KEYS.campaign), TARGET_KEYS.campaign);
      const nextCampaign = {
        ...(campaignExisting || {})
      };
      storageSet(target, TARGET_KEYS.campaign, JSON.stringify(nextCampaign));
      migrated.push(TARGET_KEYS.campaign);

      // 5. skybound.missionSaves.v1 — preserve array or object mission checkpoints non-destructively
      const missionExisting = parseRequiredJson(storageGet(target, TARGET_KEYS.missionSaves), TARGET_KEYS.missionSaves, true);
      let nextMissionSaves;
      if (Array.isArray(missionExisting)) {
        nextMissionSaves = [...missionExisting];
      } else if (isPlainObject(missionExisting)) {
        nextMissionSaves = {
          ...missionExisting,
          saves: Array.isArray(missionExisting.saves) ? missionExisting.saves : [],
          schemaVersion: TARGET_SCHEMA_VERSION
        };
      } else {
        const legacyCheckpoint = parseOptionalJson(storageGet(target, 'skybound.missionCheckpoint.v1'));
        const liftedSaves = Array.isArray(legacyCheckpoint)
          ? legacyCheckpoint
          : isPlainObject(legacyCheckpoint) && legacyCheckpoint.flight
            ? [legacyCheckpoint]
            : [];
        nextMissionSaves = {
          schemaVersion: TARGET_SCHEMA_VERSION,
          saves: liftedSaves
        };
      }
      storageSet(target, TARGET_KEYS.missionSaves, JSON.stringify(nextMissionSaves));
      migrated.push(TARGET_KEYS.missionSaves);

      storageSet(target, SCHEMA_VERSION_KEY, String(TARGET_SCHEMA_VERSION));

      return {
        ok: true,
        fromVersion,
        toVersion: TARGET_SCHEMA_VERSION,
        backedUpKeys,
        migrated
      };
    } catch (err) {
      rollbackSaveMigration(target);
      return {
        ok: false,
        rolledBack: true,
        error: err && err.message ? err.message : String(err)
      };
    }
  }

  function recordLastSession(info, storage = resolveStorage()) {
    const target = resolveStorage(storage);
    if (!target || !isPlainObject(info)) return null;
    const validModes = ['flight', 'drive', 'mission'];
    const mode = validModes.includes(info.mode) ? info.mode : 'flight';
    const record = {
      mode,
      vehicleId: info.vehicleId != null ? String(info.vehicleId) : null,
      vehicleName: info.vehicleName != null ? String(info.vehicleName) : null,
      locationId: info.locationId != null ? String(info.locationId) : null,
      locationLabel: info.locationLabel != null ? String(info.locationLabel) : null,
      updatedAt: info.updatedAt ? String(info.updatedAt) : new Date().toISOString()
    };
    try {
      storageSet(target, LAST_SESSION_KEY, JSON.stringify(record));
      return record;
    } catch (_) {
      return null;
    }
  }

  function extractMissionSaveSession(parsed) {
    if (!parsed) return null;
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.saves)
        ? parsed.saves
        : parsed.flight
          ? [parsed]
          : [];
    const entry = list.find((item) => item && !item.finished && !item.flight?.finished);
    if (!entry) return null;
    const f = entry.flight || entry;
    const acObj = isPlainObject(f.aircraft) ? f.aircraft : null;
    const vehicleId = acObj?.id || f.aircraftId || (typeof f.aircraft === 'string' ? f.aircraft : null);
    const vehicleName = acObj?.name || f.aircraftName || vehicleId || '任務機型';
    const depObj = isPlainObject(f.departure) ? f.departure : null;
    const locationId = depObj?.code || depObj?.icao || (typeof f.departure === 'string' ? f.departure : null) || entry.options?.departure || null;
    const dstCode = isPlainObject(f.destination) ? (f.destination.code || f.destination.icao) : (typeof f.destination === 'string' ? f.destination : entry.options?.destination);
    const locationLabel = f.title || entry.title || (locationId && dstCode ? `${locationId} → ${dstCode}` : (locationId || '未完成任務存檔'));
    return {
      mode: 'mission',
      source: 'missionSave',
      vehicleId: vehicleId ? String(vehicleId) : null,
      vehicleName: String(vehicleName),
      locationId: locationId ? String(locationId) : null,
      locationLabel: String(locationLabel),
      updatedAt: entry.savedAt || entry.updatedAt || null
    };
  }

  function extractCareerActiveSession(career) {
    if (!isPlainObject(career)) return null;
    const receipts = isPlainObject(career.receipts) ? career.receipts : {};
    const candidates = [];
    if (isPlainObject(career.active)) candidates.push(career.active);
    if (isPlainObject(career.passengerSaves)) {
      for (const s of Object.values(career.passengerSaves)) {
        if (isPlainObject(s)) candidates.push(s);
      }
    }
    const active = candidates.find((f) => !f.finished && !(f.service?.id && receipts[f.service.id]));
    if (active) {
      const acObj = isPlainObject(active.aircraft) ? active.aircraft : null;
      const vehicleId = acObj?.id || active.aircraftId || (typeof active.aircraft === 'string' ? active.aircraft : null);
      const vehicleName = acObj?.name || active.aircraftName || vehicleId || '民航客機';
      const depCode = isPlainObject(active.departure) ? (active.departure.code || active.departure.icao) : (typeof active.departure === 'string' ? active.departure : active.service?.from || null);
      const dstCode = isPlainObject(active.destination) ? (active.destination.code || active.destination.icao) : (typeof active.destination === 'string' ? active.destination : active.service?.to || null);
      const locationLabel = depCode && dstCode ? `${depCode} → ${dstCode}` : (depCode || active.service?.routeLabel || '進行中載客航班');
      return {
        mode: 'mission',
        source: 'careerActive',
        vehicleId: vehicleId ? String(vehicleId) : null,
        vehicleName: String(vehicleName),
        locationId: depCode ? String(depCode) : null,
        locationLabel: String(locationLabel),
        updatedAt: active.savedAt || active.updatedAt || null
      };
    }
    if (isPlainObject(career.lastSession) && (career.lastSession.vehicleId || career.lastSession.locationId || career.lastSession.mode)) {
      return { ...career.lastSession };
    }
    return null;
  }

  function getLastSession(storage = resolveStorage()) {
    const target = resolveStorage(storage);
    if (!target) return null;

    const direct = parseOptionalJson(storageGet(target, LAST_SESSION_KEY));
    if (isPlainObject(direct) && (direct.mode || direct.vehicleId || direct.locationId || direct.vehicleName)) {
      return direct;
    }

    const missionV1 = parseOptionalJson(storageGet(target, TARGET_KEYS.missionSaves));
    const fromMissionV1 = extractMissionSaveSession(missionV1);
    if (fromMissionV1) return fromMissionV1;

    const missionCheckpoint = parseOptionalJson(storageGet(target, 'skybound.missionCheckpoint.v1'));
    const fromCheckpoint = extractMissionSaveSession(missionCheckpoint);
    if (fromCheckpoint) return fromCheckpoint;

    const career = parseOptionalJson(storageGet(target, TARGET_KEYS.career));
    const fromCareer = extractCareerActiveSession(career);
    if (fromCareer) return fromCareer;

    return null;
  }

  const api = {
    SCHEMA_VERSION_KEY,
    TARGET_SCHEMA_VERSION,
    BACKUP_KEY,
    LAST_SESSION_KEY,
    migrateSaves,
    rollbackSaveMigration,
    recordLastSession,
    getLastSession
  };

  root.SkyboundSaveMigration = api;

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      migrateSaves(window.localStorage);
    } catch (_) {}
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
