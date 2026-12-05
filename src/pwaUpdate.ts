/**
 * Recharge automatiquement la page lorsqu'une nouvelle version du Service Worker
 * prend la main, afin d'éviter de rester bloqué sur un ancien cache PWA.
 */
export function setupAutoReloadOnSwUpdate(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.update())))
      .catch(() => {});
  });
}
