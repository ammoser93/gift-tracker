/**
 * Build & version metadata.
 * Update with .\scripts\stamp-version.ps1 before pushing a new release to main.
 */
export const BUILD_INFO = {
  version: '1.0.1',
  date: '2026-12-11',
  commit: 'a431a8a',
};

let swRegistration = null;

export async function registerServiceWorker(onUpdateReady) {
  if (!('serviceWorker' in navigator)) return null;

  try {
    const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
    swRegistration = reg;

    if (reg.waiting) {
      onUpdateReady?.();
    }

    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          onUpdateReady?.();
        }
      });
    });

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (window.__giftTrackerReloading) return;
      window.__giftTrackerReloading = true;
      window.location.reload();
    });

    return reg;
  } catch (err) {
    console.warn('Service worker registration skipped:', err);
    return null;
  }
}

/**
 * Checks both the Service Worker and live ./version.json (bypassing HTTP cache)
 * to tell the user definitively if they are on the latest version.
 */
export async function checkForAppUpdate() {
  if (!navigator.onLine) {
    return { status: 'offline', message: 'Offline — connect to check' };
  }

  let swUpdateWaiting = false;

  if (swRegistration) {
    try {
      await swRegistration.update();
      if (swRegistration.waiting) {
        swUpdateWaiting = true;
      }
    } catch {
      // Fall through to version.json check
    }
  }

  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });

    if (res.ok) {
      const remote = await res.json();
      const remoteCommit = String(remote?.commit || '');
      const remoteVersion = String(remote?.version || '');
      const isDifferent =
        (remoteCommit && remoteCommit !== BUILD_INFO.commit) ||
        (remoteVersion && remoteVersion !== BUILD_INFO.version);

      if (isDifferent || swUpdateWaiting) {
        return {
          status: 'update-available',
          remote,
          message: remoteCommit
            ? `Update available (${remoteCommit.slice(0, 7)}) — tap to reload`
            : 'Update available — tap to reload',
        };
      }
      return { status: 'up-to-date', remote, message: 'You’re on the latest version' };
    }
  } catch {
    if (swUpdateWaiting) {
      return { status: 'update-available', message: 'Update available — tap to reload' };
    }
    return { status: 'error', message: 'Could not reach server' };
  }

  if (swUpdateWaiting) {
    return { status: 'update-available', message: 'Update available — tap to reload' };
  }
  return { status: 'up-to-date', message: 'You’re on the latest version' };
}

/**
 * Activates a waiting Service Worker (or clears caches & hard-reloads) so the
 * latest deployed version loads cleanly.
 */
export async function applyAppUpdate() {
  if (swRegistration?.waiting) {
    swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    setTimeout(() => {
      if (!window.__giftTrackerReloading) {
        window.__giftTrackerReloading = true;
        window.location.reload();
      }
    }, 1500);
    return;
  }

  if (swRegistration?.installing) {
    await new Promise((resolve) => {
      const installing = swRegistration.installing;
      const done = () => resolve();
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' || installing.state === 'redundant') {
          done();
        }
      });
      setTimeout(done, 2500);
    });
    if (swRegistration.waiting) {
      swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
      setTimeout(() => {
        if (!window.__giftTrackerReloading) {
          window.__giftTrackerReloading = true;
          window.location.reload();
        }
      }, 1500);
      return;
    }
  }

  // Clear PWA caches and reload to pick up freshly deployed assets
  if ('caches' in window) {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch {
      // ignore
    }
  }
  window.location.reload();
}
