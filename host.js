// Frame page for a training app: loads this person's progress, hands it to the
// app, and saves every change back.
import { boot, api, t, toast, GOOGLE } from './core.js?v=baf6d1ff7f';
import { stateKey } from './rules.mjs?v=baf6d1ff7f';

export async function hostApp(appId) {
  const user = await boot({ active: appId, module: appId });
  const key = stateKey(appId);
  const { data } = await api(`/api/portal/state/${appId}`);
  const initial = {};
  if (appId === 'academy') {
    // Sign the Academy in as the portal user, so nobody signs in twice.
    const store = Object.assign({ tasks: {}, results: {}, outbox: [] }, data || {});
    store.auth = null;
    store.profile = { showroom: '', ...store.profile, name: user.name, email: user.username };
    initial[key] = JSON.stringify(store);
  } else if (data) initial[key] = JSON.stringify(data);

  const status = document.getElementById('saveState');
  let pending = null, saving = 0, timer = null, chain = Promise.resolve();
  const wait = GOOGLE ? 1200 : 250;   // a save to Google takes longer, so gather more changes into each
  const flush = () => {
    if (pending === null) return chain;
    const value = pending; pending = null; clearTimeout(timer);
    saving++;
    chain = chain.then(async () => {
      try {
        await api(`/api/portal/state/${appId}`, { method: 'PUT', body: { data: JSON.parse(value) } });
        status.textContent = t('p_saved');
      } catch {
        if (pending === null) pending = value;            // keep it and try again
        status.textContent = t('p_not_saved');
        toast(t('p_not_saved'), 4000);
        timer = setTimeout(flush, 5000);
      }
      saving--;
    });
    return chain;
  };
  window.__UP_APP__ = {
    initial,
    changed(k, v) { if (k !== key) return; pending = v; status.textContent = t('p_saving'); clearTimeout(timer); timer = setTimeout(flush, wait); },
  };
  addEventListener('beforeunload', e => { if (pending !== null || saving) { flush(); e.preventDefault(); } });
  document.getElementById('app').src = `${appId}-app.html?v=baf6d1ff7f`;
}
