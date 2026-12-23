const fs = require('fs');
const {
  ALLOWED_ORIGIN_SET,
  MODEL_PARTITIONS,
  resolveClearPartitions,
  getOriginsForPartition,
  getProviderNameForOrigin,
  extractOrigin
} = require('../security');
const { writeJsonAtomic } = require('./fs-utils');

function createPermissionsManager({
  session,
  micPermsPath,
  getAppIcon,
  showDialog,
  tr,
  getDialogLock,
  setDialogLock
}) {
  const persistedMicPerms = new Map();
  const sessionMicAllows = new Set();
  const pendingMicPrompts = new Map();

  function loadMicPermissions() {
    try {
      if (!fs.existsSync(micPermsPath)) return;
      const raw = JSON.parse(fs.readFileSync(micPermsPath, 'utf8'));
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
      for (const [origin, decision] of Object.entries(raw)) {
        if (ALLOWED_ORIGIN_SET.has(origin) && (decision === 'allow' || decision === 'deny')) {
          persistedMicPerms.set(origin, decision);
        }
      }
    } catch (err) {
      console.warn('[privacy] loadMicPermissions failed:', err?.message || err);
    }
  }

  function saveMicPermissions() {
    try {
      const obj = {};
      for (const [origin, decision] of persistedMicPerms.entries()) {
        obj[origin] = decision;
      }
      writeJsonAtomic(micPermsPath, obj);
    } catch (err) {
      console.warn('[privacy] saveMicPermissions failed:', err?.message || err);
    }
  }

  function isPermissionOriginAllowed(wc, rawOrigin, details, allowEmbeddingCheck, allowNullWc = false) {
    if (wc ? wc.isDestroyed() : !allowNullWc) {
      return false;
    }
    const origin = extractOrigin(rawOrigin);
    if (!origin || !ALLOWED_ORIGIN_SET.has(origin)) {
      return false;
    }
    if (allowEmbeddingCheck && details?.embeddingOrigin) {
      const embOrigin = extractOrigin(details.embeddingOrigin);
      if (!embOrigin || !ALLOWED_ORIGIN_SET.has(embOrigin)) {
        return false;
      }
    }
    if (details?.isMainFrame === false && wc && origin !== extractOrigin(wc.getURL())) {
      return false;
    }
    return true;
  }

  function isAudioGranted(origin) {
    return persistedMicPerms.get(origin) === 'allow' || sessionMicAllows.has(origin);
  }

  function isAudioAllowedByPolicy(origin) {
    return persistedMicPerms.get(origin) !== 'deny';
  }

  function getMicPermissionsSummary() {
    const items = [];
    for (const origin of ALLOWED_ORIGIN_SET) {
      if (persistedMicPerms.has(origin)) {
        items.push({
          origin,
          name: getProviderNameForOrigin(origin),
          decision: persistedMicPerms.get(origin)
        });
      } else if (sessionMicAllows.has(origin)) {
        items.push({
          origin,
          name: getProviderNameForOrigin(origin),
          decision: 'session'
        });
      }
    }
    return items;
  }

  function resetMicPermissions(targetOrigin) {
    if (targetOrigin === undefined || targetOrigin === null) {
      sessionMicAllows.clear();
      if (persistedMicPerms.size > 0) {
        persistedMicPerms.clear();
        saveMicPermissions();
      }
    } else if (typeof targetOrigin === 'string' && ALLOWED_ORIGIN_SET.has(targetOrigin)) {
      sessionMicAllows.delete(targetOrigin);
      if (persistedMicPerms.delete(targetOrigin)) {
        saveMicPermissions();
      }
    }
    return getMicPermissionsSummary();
  }

  async function promptMicrophonePermission(origin) {
    const saved = persistedMicPerms.get(origin);
    if (saved === 'allow') return true;
    if (saved === 'deny') return false;
    if (sessionMicAllows.has(origin)) return true;

    if (pendingMicPrompts.has(origin)) {
      return pendingMicPrompts.get(origin);
    }

    if (getDialogLock()) {
      return false;
    }

    const promptPromise = (async () => {
      setDialogLock(true);
      try {
        const providerName = getProviderNameForOrigin(origin);
        const { response } = await showDialog({
          type: 'question',
          title: tr('dlg.micTitle'),
          icon: getAppIcon(),
          buttons: [
            tr('dlg.micAllowPerm', { name: providerName }),
            tr('dlg.micAllowSession'),
            tr('dlg.micDeny'),
            tr('dlg.micNotNow')
          ],
          defaultId: 3,
          cancelId: 3,
          message: tr('dlg.micMsg', { name: providerName }),
          detail: tr('dlg.micDetail', { origin })
        });

        if (response === 0) {
          persistedMicPerms.set(origin, 'allow');
          saveMicPermissions();
          return true;
        }
        if (response === 1) {
          sessionMicAllows.add(origin);
          return true;
        }
        if (response === 2) {
          persistedMicPerms.set(origin, 'deny');
          saveMicPermissions();
          return false;
        }
        // response === 3 ("Not Now" / Esc / Close): do not persist a permanent decision
        return false;
      } catch {
        return false;
      } finally {
        setDialogLock(false);
        pendingMicPrompts.delete(origin);
      }
    })();

    pendingMicPrompts.set(origin, promptPromise);
    return promptPromise;
  }

  async function clearPartitionData(partitionName) {
    let micChanged = false;
    for (const origin of getOriginsForPartition(partitionName)) {
      sessionMicAllows.delete(origin);
      if (persistedMicPerms.delete(origin)) {
        micChanged = true;
      }
    }
    if (micChanged) {
      saveMicPermissions();
    }

    const ses = session.fromPartition(partitionName);
    const results = await Promise.allSettled([
      ses.clearStorageData(),
      ses.clearCache(),
      typeof ses.clearAuthCache === 'function' ? ses.clearAuthCache() : Promise.resolve(),
      typeof ses.clearCodeCaches === 'function' ? ses.clearCodeCaches({}) : Promise.resolve()
    ]);

    const rejected = results.filter((r) => r.status === 'rejected');
    if (rejected.length > 0) {
      for (const r of rejected) {
        console.warn(`[privacy] clearPartitionData(${partitionName}) step failed:`, r.reason?.message || r.reason);
      }
    }

    if (typeof ses.flushStorageData === 'function') {
      ses.flushStorageData();
    }

    // Cookies/localStorage (index 0) is the privacy-critical step; caches are best-effort
    if (results[0].status === 'rejected') {
      throw results[0].reason || new Error('Failed to clear storage data');
    }
  }

  async function promptAndClearSessionData(modelKey) {
    if (getDialogLock()) {
      return { scope: 'busy', clearedPartitions: [] };
    }
    if (typeof modelKey !== 'string' || !Object.hasOwn(MODEL_PARTITIONS, modelKey)) {
      return { scope: 'cancel', clearedPartitions: [] };
    }

    setDialogLock(true);
    try {
      const info = MODEL_PARTITIONS[modelKey];
      const sharedGoogleNote = info.partition === 'persist:google'
        ? tr('dlg.clearSharedGoogle')
        : '';

      const { response } = await showDialog({
        type: 'warning',
        title: tr('dlg.clearTitle'),
        icon: getAppIcon(),
        buttons: [
          tr('dlg.clearBtnCurrent', { name: info.name }),
          tr('dlg.clearBtnAll'),
          tr('dlg.cancel')
        ],
        defaultId: 2,
        cancelId: 2,
        message: tr('dlg.clearMsg'),
        detail: tr('dlg.clearDetail', { name: info.name }) + sharedGoogleNote
      });

      if (response !== 0 && response !== 1) {
        return { scope: 'cancel', clearedPartitions: [] };
      }

      const scope = response === 0 ? 'current' : 'all';
      const partitions = resolveClearPartitions(scope, modelKey);
      const settled = await Promise.allSettled(partitions.map(clearPartitionData));
      const clearedPartitions = [];
      for (let i = 0; i < partitions.length; i++) {
        if (settled[i].status === 'fulfilled') {
          clearedPartitions.push(partitions[i]);
        } else {
          console.warn(`[privacy] Failed clearing ${partitions[i]}:`, settled[i].reason?.message || settled[i].reason);
        }
      }

      if (clearedPartitions.length === 0) {
        return { scope: 'error', clearedPartitions: [] };
      }

      return {
        scope,
        clearedPartitions,
        targetName: scope === 'current' ? info.name : tr('dlg.allAgents')
      };
    } catch (err) {
      console.warn('[privacy] clearSessionData failed:', err?.message || err);
      return { scope: 'error', clearedPartitions: [] };
    } finally {
      setDialogLock(false);
    }
  }

  return {
    loadMicPermissions,
    isPermissionOriginAllowed,
    isAudioGranted,
    isAudioAllowedByPolicy,
    getMicPermissionsSummary,
    resetMicPermissions,
    promptMicrophonePermission,
    promptAndClearSessionData
  };
}

module.exports = { createPermissionsManager };
