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
            // Device-local reminders are checked while any suite page is open.
            const checkTherapyReminder = async () => {
                try {
                    if (!('Notification' in window) || Notification.permission !== 'granted') return;
                    const saved = JSON.parse(localStorage.getItem('tts_therapy_plan_v1') || 'null');
                    const plan = saved && saved.version === 1 ? saved.plan : null;
                    if (!plan || !plan.remindersEnabled || !plan.reminderTime || !Array.isArray(plan.days)) return;
                    const now = new Date();
                    const duration = plan.reminderDuration;
                    if (duration !== 'ongoing' && now.getTime() >= Number(plan.reminderStart || 0) + Number(duration || 4) * 7 * 86400000) return;
                    if (!plan.days.includes(String(now.getDay()))) return;
                    const [hour, minute] = plan.reminderTime.split(':').map(Number);
                    const elapsed = now.getHours() * 60 + now.getMinutes() - (hour * 60 + minute);
                    if (elapsed < 0 || elapsed > 15) return;
                    const dateKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
                    if (localStorage.getItem('tts_therapy_reminder_last_date') === dateKey) return;
                    const labels = { cbt: 'the coping or wellbeing activity you chose', sound: 'the sound enrichment you chose', other: 'the activity in your plan' };
                    await registration.showNotification('A gentle reminder from your plan', {
                        body: `You planned to try ${labels[plan.strategy] || 'your activity'} today. Change or skip it if today is not right for you.`,
                        tag: 'tts-therapy-plan',
                        data: { url: new URL('./therapy-plan.html', registration.scope).href }
                    });
                    localStorage.setItem('tts_therapy_reminder_last_date', dateKey);
                } catch (error) { console.warn('Therapy plan reminder was not shown.', error); }
            };
            checkTherapyReminder();
            window.setInterval(checkTherapyReminder, 60000);
        })
        .catch(error => console.error('PWA: ServiceWorker registration failed', error));
}
