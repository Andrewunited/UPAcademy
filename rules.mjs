// Roles (who manages accounts and sees grades) and result tracking. Used by BOTH the Node server and the
// browser demo, so the two can never disagree about who may do what.
// 'staff' is shown as Sales (the id is kept so existing accounts carry over).
export const ROLES = ['staff', 'service', 'moderator', 'admin'];
// Ordinary employee roles: what a moderator may create and look after.
const PLAIN = ['staff', 'service'];

// The three training tools. Every account can open all of them.
export const MODULES = [
  { id: 'academy', href: 'academy', icon: '🎓' },
  { id: 'sandbox', href: 'sandbox', icon: '🧾' },
  { id: 'decks', href: 'decks', icon: '📊' },
];

const has = (u, ...r) => r.some(x => u.roles.includes(x));
export const isAdmin = u => !!u.owner || has(u, 'admin');
export const canReport = u => isAdmin(u) || has(u, 'moderator');
export const canManageTeam = canReport;
/**
 * Who may change whom.
 *  - Nobody but the owner can touch the owner.
 *  - Only the owner gives or removes the Admin role.
 *  - Admins manage everyone else, including moderators.
 *  - Moderators add sales and customer service people and reset or disable them; they never change roles.
 * Returns an error code, or null when allowed. `target` is null when creating a user.
 */
export function userChangeError(actor, target, change) {
  const roles = change.roles;
  if (target?.owner && !actor.owner) return 'owner_protected';
  if (target && target.id === actor.id) {
    if (change.active === false) return 'cannot_demote_self';
    if (roles && !actor.owner && ['admin', 'moderator'].some(r => actor.roles.includes(r) !== roles.includes(r))) return 'cannot_demote_self';
  }
  if (!actor.owner) {
    const had = !!target?.roles.includes('admin');
    if (roles && roles.includes('admin') !== had) return 'owner_only';
    if (had && target.id !== actor.id) return 'owner_only';
  }
  if (!isAdmin(actor)) {
    if (target) {
      if (roles) return 'forbidden';
      if (target.id !== actor.id && target.roles.some(r => !PLAIN.includes(r))) return 'forbidden';
    } else if (!roles?.length || roles.some(r => !PLAIN.includes(r))) return 'forbidden';
  }
  return null;
}

// ---------- results ----------
export const APPS = ['academy', 'sandbox', 'decks'];
const MAIN_KEY = { academy: 'upa-v2', sandbox: 'sbx-hist', decks: 'decks' };
export const stateKey = app => MAIN_KEY[app];
const pct = v => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
const txt = (v, n = 200) => String(v ?? '').slice(0, n);

/** Turn an app's saved state into gradebook rows. Rows are only ever added, never removed. */
export function deriveResults(app, value, catalog) {
  if (app === 'academy') {
    const names = Object.fromEntries(catalog.academy.map(i => [i.id, i.title]));
    return Object.entries(value?.results || {}).filter(([id, r]) => names[id] && r && typeof r === 'object').map(([id, r]) => ({
      item_id: id, item: names[id], pct: pct(r.pct), passed: !!r.pass, taken_at: txt(r.date, 40),
      detail: { score: Number(r.score) || 0, total: Number(r.total) || 0, grade: txt(r.grade, 4), attempt: Number(r.attempt) || 1,
        missed: (Array.isArray(r.missed) ? r.missed : []).slice(0, 60).map(m => txt(m)) },
    }));
  }
  if (app === 'sandbox') {
    return (Array.isArray(value) ? value : []).slice(0, 50).filter(r => r && /^h\d+$/.test(r.id)).map(r => ({
      item_id: r.id, item: `${txt(r.mkt, 60)} order ${txt(r.no, 30)}`, pct: pct(r.score), passed: pct(r.score) >= 80,
      taken_at: new Date(Number(r.id.slice(1))).toISOString(),
      detail: { level: txt(r.level, 20), missed: (Array.isArray(r.it) ? r.it : []).filter(x => x && !x.ok).slice(0, 40).map(x => `${txt(x.label, 80)}: ${txt(x.msg)}`) },
    }));
  }
  return [];
}
