// Register the suite-wide worker from every first-party app page. If an update
// arrives during a therapy session, make refresh an explicit user action.
if ('serviceWorker' in navigator && window.isSecureContext) {
    let hadController = Boolean(navigator.serviceWorker.controller);

    const showUpdateNotice = () => {
        if (document.getElementById('pwaUpdateNotice')) return;
        const notice = document.createElement('div');
        notice.id = 'pwaUpdateNotice';
        notice.setAttribute('role', 'status');
        notice.setAttribute('aria-live', 'polite');
        Object.assign(notice.style, {
            position: 'fixed', bottom: '16px', left: '50%', transform: 'translateX(-50%)',
            zIndex: '100001', display: 'flex', alignItems: 'center', gap: '12px',
            maxWidth: 'calc(100vw - 32px)', padding: '12px 16px', borderRadius: '12px',
            background: '#102333', color: '#fff', border: '1px solid #00bfa5',
            boxShadow: '0 4px 24px rgba(0,0,0,.35)', font: '14px system-ui, sans-serif'
        });

        const message = document.createElement('span');
        message.textContent = 'A suite update is ready. Refresh when your session is finished.';
        const refresh = document.createElement('button');
        refresh.type = 'button';
        refresh.textContent = 'Refresh';
        refresh.setAttribute('aria-label', 'Refresh to load the suite update');
        refresh.addEventListener('click', () => window.location.reload());
        const later = document.createElement('button');
        later.type = 'button';
        later.textContent = 'Later';
        later.addEventListener('click', () => notice.remove());
        notice.append(message, refresh, later);
        document.body.appendChild(notice);
    };

    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController) showUpdateNotice();
        hadController = true;
    });

    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then(registration => {
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') registration.update().catch(() => {});
            });
        })
        .catch(error => console.error('PWA: ServiceWorker registration failed', error));
}
