function createUpdaterManager({
  app,
  dialog,
  autoUpdater,
  isStoreBuild,
  releasesUrl,
  getMainWindow,
  showDialog,
  getAppIcon,
  openExternalSafe,
  tr,
  setQuitting
}) {
  let userStartedDownload = false;
  let manualUpdateCheck = false;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  if (!isStoreBuild) {
    autoUpdater.requestHeaders = { 'x-user-staging-id': 'anonymous' };
  }

  function supportsAutoUpdate() {
    if (isStoreBuild) return false;
    return (
      process.platform === 'win32' ||
      (process.platform === 'linux' && !!process.env.APPIMAGE)
    );
  }

  autoUpdater.on('checking-for-update', () => {
    console.log('[updater] checking for update...');
  });

  autoUpdater.on('update-available', async (info) => {
    console.log('[updater] update available:', info.version);
    manualUpdateCheck = false;
    try {
      const { response } = await showDialog({
        type: 'info',
        title: tr('dlg.updateAvailTitle'),
        buttons: [tr('dlg.updateAvailBtn'), tr('dlg.later')],
        defaultId: 0,
        cancelId: 1,
        message: tr('dlg.updateAvailMsg', { version: info.version }),
        detail: tr('dlg.updateAvailDetail')
      });
      if (response === 0) {
        userStartedDownload = true;
        autoUpdater.autoInstallOnAppQuit = true;
        await autoUpdater.downloadUpdate();
      }
    } catch (err) {
      userStartedDownload = false;
      autoUpdater.autoInstallOnAppQuit = false;
      const win = getMainWindow();
      if (win && !win.isDestroyed()) {
        win.setProgressBar(-1);
      }
      console.warn('[updater] update prompt/download failed:', err?.message || err);
    }
  });

  autoUpdater.on('update-not-available', (info) => {
    console.log('[updater] up-to-date:', info.version);
    if (manualUpdateCheck) {
      manualUpdateCheck = false;
      showDialog({
        type: 'info',
        title: tr('dlg.upToDateTitle'),
        buttons: [tr('dlg.ok')],
        message: tr('dlg.upToDateMsg', { version: app.getVersion() }),
        detail: tr('dlg.upToDateDetail')
      }).catch(() => {});
    }
  });

  autoUpdater.on('error', (err) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.setProgressBar(-1);
    }
    console.error('[updater] error:', err?.message || err);
    if (userStartedDownload || manualUpdateCheck) {
      userStartedDownload = false;
      manualUpdateCheck = false;
      autoUpdater.autoInstallOnAppQuit = false;
      dialog.showErrorBox(tr('dlg.updateErrTitle'), String(err?.message || err));
    }
  });

  autoUpdater.on('download-progress', (p) => {
    console.log(`[updater] download ${Math.round(p.percent)}%`);
    const win = getMainWindow();
    if (win && !win.isDestroyed() && Number.isFinite(p.percent)) {
      win.setProgressBar(Math.max(0, Math.min(1, p.percent / 100)));
    }
  });

  autoUpdater.on('update-downloaded', async (info) => {
    console.log('[updater] downloaded:', info.version);
    userStartedDownload = false;
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.setProgressBar(-1);
    }
    try {
      const { response } = await showDialog({
        type: 'info',
        title: tr('dlg.updateReadyTitle'),
        buttons: [tr('dlg.updateInstallNow'), tr('dlg.updateInstallQuit'), tr('dlg.updateSkip')],
        defaultId: 1,
        cancelId: 2,
        message: tr('dlg.updateReadyMsg', { version: info.version }),
        detail: tr('dlg.updateReadyDetail')
      });
      if (response === 0) {
        setQuitting(true);
        autoUpdater.quitAndInstall();
      } else if (response === 2) {
        autoUpdater.autoInstallOnAppQuit = false;
      }
    } catch (err) {
      autoUpdater.autoInstallOnAppQuit = false;
      console.warn('[updater] install prompt failed:', err?.message || err);
    }
  });

  async function checkForUpdatesManual() {
    if (isStoreBuild) return;
    if (!app.isPackaged || !supportsAutoUpdate()) {
      const { response } = await showDialog({
        type: 'info',
        title: tr('dlg.updatesTitle'),
        icon: getAppIcon(),
        buttons: [tr('dlg.updatesOpenReleases'), tr('dlg.close')],
        defaultId: 1,
        cancelId: 1,
        message: tr('dlg.updatesMsg', { version: app.getVersion() }),
        detail: tr('dlg.updatesDetail')
      });
      if (response === 0) {
        openExternalSafe(releasesUrl);
      }
      return;
    }

    manualUpdateCheck = true;
    autoUpdater.checkForUpdates().catch((err) => {
      manualUpdateCheck = false;
      console.warn('[updater] manual check failed:', err?.message || err);
    });
  }

  function checkUpdatesOnLaunch() {
    if (isStoreBuild) {
      console.log('[updater] disabled in Store build');
    } else if (app.isPackaged && supportsAutoUpdate()) {
      autoUpdater.checkForUpdates().catch((err) => {
        console.warn('[updater] check failed:', err?.message || err);
      });
    } else if (app.isPackaged && process.platform === 'linux') {
      console.log('[updater] skipped (in-app auto-update is AppImage-only on Linux)');
    } else if (app.isPackaged && process.platform === 'darwin') {
      console.log('[updater] skipped on unsigned macOS build');
    } else {
      console.log('[updater] skipped (dev mode)');
    }
  }

  return {
    checkForUpdatesManual,
    checkUpdatesOnLaunch
  };
}

module.exports = { createUpdaterManager };
