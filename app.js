const $ = i => document.getElementById(i);
const V = i => $(i).value.trim();

// Renseignez vos identifiants Supabase ici pour que tous les appareils soient connectés dès l'ouverture
const DEFAULT_SB_URL = '';
const DEFAULT_SB_KEY = '';

let D = { cfg: null, items: [], ops: [], queue: [], sb: { url: DEFAULT_SB_URL, key: DEFAULT_SB_KEY } };
let role = null, tab = 'Vendre', cart = {}, edit = null, mod = null, itemSearch = '', itemCategory = 'Tous', messageDraft = '', syncing = false;

try {
  const saved = JSON.parse(localStorage.cyber);
  if (saved) D = Object.assign(D, saved);
  if (!Array.isArray(D.queue)) D.queue = [];
  if (!D.sb) D.sb = { url: DEFAULT_SB_URL, key: DEFAULT_SB_KEY };
  if (DEFAULT_SB_URL && !D.sb.url) D.sb.url = DEFAULT_SB_URL;
  if (DEFAULT_SB_KEY && !D.sb.key) D.sb.key = DEFAULT_SB_KEY;
} catch (e) {}

const save = () => {
  try { localStorage.cyber = JSON.stringify(D); }
  catch (e) { alert('ERREUR : mémoire pleine.'); }
};
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const h = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const F = n => (Number(n) || 0).toLocaleString('fr-FR') + ' F';
const day = d => new Date(d).toLocaleDateString('fr-CA');
const ops = () => D.ops.filter(o => !o.del);
const items = () => D.items.filter(i => !i.del);
const sold = k => ops().reduce((s, o) => s + (o.lines || []).filter(l => l.id == k).reduce((a, l) => a + l.q, 0), 0);
const due = c => c.total - ops().filter(o => o.cid == c.id).reduce((s, o) => s + o.total, 0);
const old = () => D.ops.find(o => o.id == mod);
const px = k => old()?.lines.find(l => l.id == k)?.prix ?? D.items.find(i => i.id == k).prix;

/* --- SYNCHRONISATION SUPABASE + FILE HORS LIGNE --- */
function updateSyncBadge(onlineOk = null) {
  const el = $('syncStatus');
  if (!el) return;
  const hasSb = Boolean(D.sb?.url && D.sb?.key);
  if (!hasSb) { el.innerHTML = `<span class="sync-dot off"></span>Local seul`; return; }
  if (syncing) { el.innerHTML = `<span class="sync-dot"></span>Synchro...`; return; }
  if (D.queue.length > 0) { el.innerHTML = `<span class="sync-dot off"></span>${D.queue.length} en attente`; return; }
  if (navigator.onLine && onlineOk !== false) { el.innerHTML = `<span class="sync-dot"></span>Synchronisé`; }
  else { el.innerHTML = `<span class="sync-dot off"></span>Hors ligne`; }
}

function enqueue(kind, obj) {
  const recId = obj.id || 'cfg';
  D.queue = D.queue.filter(q => q.id !== recId);
  D.queue.push({ id: recId, kind, payload: obj, updated_at: obj.u || Date.now() });
  save();
  syncCloud();
}

async function syncCloud(silent = true) {
  if (!D.sb?.url || !D.sb?.key || !navigator.onLine || syncing) return updateSyncBadge();
  syncing = true;
  updateSyncBadge();
  const base = D.sb.url.replace(/\/+$/, '') + '/rest/v1/cyber_sync';
  const headers = {
    'apikey': D.sb.key,
    'Authorization': 'Bearer ' + D.sb.key,
    'Content-Type': 'application/json',
    'Prefer': 'resolution=merge-duplicates'
  };
  try {
    if (D.queue.length) {
      const res = await fetch(base, { method: 'POST', headers, body: JSON.stringify(D.queue) });
      if (res.ok) { D.queue = []; save(); }
    }
    const r = await fetch(base + '?select=*', {
      headers: { 'apikey': D.sb.key, 'Authorization': 'Bearer ' + D.sb.key }
    });
    if (r.ok) {
      const rows = await r.json();
      let changed = false;
      for (const row of rows) {
        if (row.kind === 'cfg') {
          if (!D.cfg || row.updated_at > (D.cfg.u || 0)) { D.cfg = row.payload; changed = true; }
        } else if (row.kind === 'item') {
          const idx = D.items.findIndex(x => x.id === row.id);
          if (idx < 0) { D.items.push(row.payload); changed = true; }
          else if (row.updated_at > (D.items[idx].u || 0)) { D.items[idx] = row.payload; changed = true; }
        } else if (row.kind === 'op') {
          const idx = D.ops.findIndex(x => x.id === row.id);
          if (idx < 0) { D.ops.push(row.payload); changed = true; }
          else if (row.updated_at > (D.ops[idx].u || 0)) { D.ops[idx] = row.payload; changed = true; }
        }
      }
      if (changed) { save(); draw(); }
      syncing = false;
      updateSyncBadge(true);
      if (!silent) alert('Synchronisation réussie !');
      return;
    }
  } catch (e) {}
  syncing = false;
  updateSyncBadge(false);
  if (!silent) alert('Impossible de joindre le serveur. Vos données restent enregistrées en local.');
}

window.addEventListener('online', () => syncCloud());
setInterval(() => syncCloud(), 20000);

/* --- ICONES SVG --- */
const icons = {
  Accueil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  Vendre: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>',
  Stock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
  Crédits: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
  Caisse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
  Gérer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'
};

/* --- COMPOSANTS UI --- */
const row = (title, sub, actions = '') => `<div class="row"><div class="row-info"><div class="row-title">${title}</div>${sub ? `<div class="row-sub">${sub}</div>` : ''}</div>${actions ? `<div class="row-actions">${actions}</div>` : ''}</div>`;
const btn = (l, f, c = '') => `<button type="button" class="${c}" onclick="${f}">${l}</button>`;
const inp = (i, p, v = '', t = 'text', lbl = '') => `<div class="field">${lbl ? `<label for="${i}">${lbl}</label>` : ''}<input id="${i}" type="${t}" placeholder="${p}" aria-label="${lbl || p}" value="${h(v)}"></div>`;
const sel = (i, a, lbl = '') => `<div class="field">${lbl ? `<label for="${i}">${lbl}</label>` : ''}<select id="${i}">${a.map(x => `<option value="${h(x)}">${h(x)}</option>`).join('')}</select></div>`;

function filterItems() {
  document.querySelectorAll('.sale-item').forEach(el => {
    el.hidden = (itemCategory != 'Tous' && el.dataset.category != itemCategory) || !el.dataset.search.includes(itemSearch);
  });
}

const modes = ['Espèces', 'Orange Money', 'Moov Money', 'Wave'];
const fileCard = `
<div class="card" style="margin-top:16px">
  <h2 style="margin-top:0">Sauvegarde & Transfert manuel</h2>
  <p style="font-size:.84rem;color:var(--text-muted);margin-top:0">Exportez ou fusionnez un fichier JSON si vous travaillez sans connexion internet.</p>
  ${btn('Exporter la sauvegarde (.json)', 'exporter()', 'btn-primary')}
  <div class="field" style="margin-top:12px;margin-bottom:0">
    <label for="impFile">Importer / Fusionner un fichier (.json)</label>
    <input id="impFile" type="file" accept=".json" onchange="importer(this.files[0])">
  </div>
</div>`;

/* --- ACTIONS METIER --- */
function add(o) {
  const op = { id: id(), date: Date.now(), u: Date.now(), who: role, ...o };
  D.ops.push(op);
  save();
  enqueue('op', op);
}

function setup() {
  const p = V('p'), e = V('e');
  if (p.length < 4 || e.length < 4 || p == e) return alert('Saisissez deux codes différents de 4 chiffres minimum.');
  D.cfg = { id: 'cfg', p, e, u: Date.now() };
  save();
  enqueue('cfg', D.cfg);
  draw();
}

function login() {
  const c = V('c');
  role = (c == D.cfg.p) ? 'Patron' : (c == D.cfg.e) ? 'Employé' : null;
  if (!role) return alert('Code d’accès incorrect');
  tab = (role === 'Patron') ? 'Accueil' : 'Vendre';
  syncCloud();
  draw();
}

function setQty(k, val) {
  const i = D.items.find(x => x.id == k);
  const q = Math.max(0, Math.floor(Number(val) || 0));
  const maxStock = i.stock - sold(k) + (old()?.lines.find(l => l.id == k)?.q || 0);
  if (i.type == 'Produit' && q > maxStock) {
    alert('Stock insuffisant (maximum disponible : ' + maxStock + ')');
    cart[k] = Math.max(0, maxStock);
    if (!cart[k]) delete cart[k];
  } else if (q > 0) {
    cart[k] = q;
  } else {
    delete cart[k];
  }
  draw();
}

function qty(k, d) {
  setQty(k, (cart[k] || 0) + d);
}

function vendre() {
  const lines = Object.entries(cart).map(([k, q]) => {
    const i = D.items.find(x => x.id == k);
    return { id: k, n: i.n, q, prix: px(k) };
  });
  if (!lines.length) return alert('Ajoutez au moins un article au panier.');
  const mode = V('mode');
  const o = { t: 'vente', lines, total: lines.reduce((s, l) => s + l.q * l.prix, 0), mode, ref: V('ref'), message: V('message') };
  if (mode == 'Crédit') {
    Object.assign(o, { client: V('cl'), tel: V('tel'), ech: V('ech') });
