const API = '/api';
const state = { token: localStorage.getItem('foundry-token') || '', user: JSON.parse(localStorage.getItem('foundry-user') || 'null'), page: 'home', items: [] };
const $ = selector => document.querySelector(selector);
const grid = $('#item-grid');
const dialog = $('#app-dialog');
const dialogContent = $('#dialog-content');
let toastTimer;

function esc(value = '') { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function dateLabel(value) { return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value)); }
function toast(message) { const element = $('#toast'); element.textContent = message; element.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => element.classList.remove('show'), 2800); }
async function api(route, options = {}) {
  const headers = { ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}), ...(options.headers || {}) };
  const response = await fetch(`${API}${route}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
function syncAccount() {
  const signedIn = !!state.user;
  $('#account-actions').hidden = signedIn; $('#signed-actions').hidden = !signedIn;
  $('#dashboard-link').hidden = !signedIn; $('#admin-link').hidden = state.user?.role !== 'admin';
  if (signedIn) { $('#user-name').textContent = state.user.name.split(' ')[0]; $('#user-avatar').textContent = state.user.name.charAt(0).toUpperCase(); }
}
function saveSession(data) { state.token = data.token; state.user = data.user; localStorage.setItem('foundry-token', state.token); localStorage.setItem('foundry-user', JSON.stringify(state.user)); syncAccount(); }
function clearSession() { state.token = ''; state.user = null; localStorage.removeItem('foundry-token'); localStorage.removeItem('foundry-user'); syncAccount(); }
function openDialog(content) { dialogContent.innerHTML = content; dialog.showModal(); }
function closeDialog() { dialog.close(); dialogContent.innerHTML = ''; }
function errorMessage(error) { toast(error.message || 'Something went wrong. Please try again.'); }

function itemCard(item) {
  const mine = state.user && String(item.owner?._id || item.owner) === String(state.user.id || state.user._id);
  const status = item.status || 'open';
  const visual = item.imageUrl ? `<img src="${esc(item.imageUrl)}" alt="Photo of ${esc(item.title)}">` : `<span class="image-placeholder" aria-hidden="true">${item.type === 'lost' ? '⌕' : '✳'}</span>`;
  const action = mine ? `<span class="status-pill ${status === 'returned' ? 'returned' : ''}">${esc(status)}</span>` : status === 'open' ? `<button class="claim-button" data-claim="${item._id}">Claim this ↗</button>` : `<span class="status-pill ${status === 'returned' ? 'returned' : ''}">${status === 'claimed' ? 'Claim in progress' : 'Returned'}</span>`;
  return `<article class="item-card"><div class="item-image">${visual}<span class="badge ${esc(item.type)}">${esc(item.type)}</span></div><div class="item-content"><div class="item-meta"><span>${esc(item.category)}</span><span>${dateLabel(item.itemDate)}</span></div><h3>${esc(item.title)}</h3><p>${esc(item.description)}</p><div class="item-bottom"><span class="location">⌖&nbsp; ${esc(item.location)}</span>${action}</div></div></article>`;
}
function renderItems(items) {
  state.items = items;
  grid.innerHTML = items.map(itemCard).join('');
  $('#result-count').textContent = `${items.length} ${items.length === 1 ? 'listing' : 'listings'}`;
  $('#empty-state').hidden = items.length > 0; grid.hidden = items.length === 0;
}
async function loadItems() {
  const params = new URLSearchParams();
  if ($('#search-input').value.trim()) params.set('q', $('#search-input').value.trim());
  if ($('#category-filter').value) params.set('category', $('#category-filter').value);
  if ($('#type-filter').value) params.set('type', $('#type-filter').value);
  if ($('#sort-filter').value === 'oldest') params.set('sort', 'oldest');
  try { renderItems(await api(`/items?${params}`)); } catch (error) { $('#result-count').textContent = error.message; renderItems([]); }
}
function go(page) {
  if (page === 'dashboard' && !state.user) { showAuth('login'); return; }
  if (page === 'admin' && state.user?.role !== 'admin') { toast('Administrator access is required.'); return; }
  state.page = page;
  document.querySelectorAll('.nav-link').forEach(link => link.classList.toggle('active', link.dataset.page === page));
  if (page === 'home') { $('#listings').querySelector('.section-heading h2').textContent = 'Recently reported'; loadItems(); }
  if (page === 'dashboard') showDashboard();
  if (page === 'admin') showAdmin();
  window.scrollTo({ top: document.querySelector('main').offsetTop, behavior: 'smooth' });
}

function showAuth(mode = 'login') {
  const register = mode === 'register';
  openDialog(`<div class="dialog-body"><p class="dialog-kicker">${register ? 'JOIN THE COMMUNITY' : 'WELCOME BACK'}</p><h2>${register ? 'Create your account' : 'Log in to Foundry'}</h2><p class="dialog-intro">${register ? 'Set up your account to post an item and follow a claim.' : 'Sign in to post listings and manage your claims.'}</p><form id="auth-form">${register ? '<div class="field"><label for="auth-name">Full name</label><input id="auth-name" name="name" required maxlength="80" autocomplete="name" placeholder="Your name"></div>' : ''}<div class="field"><label for="auth-email">University email</label><input id="auth-email" name="email" type="email" required autocomplete="email" placeholder="you@university.edu"></div><div class="field"><label for="auth-password">Password</label><input id="auth-password" name="password" type="password" minlength="8" required autocomplete="${register ? 'new-password' : 'current-password'}" placeholder="At least 8 characters"></div><button class="button button-dark dialog-submit" type="submit">${register ? 'Create account' : 'Log in'} ↗</button></form><p class="dialog-foot">${register ? 'Already a member?' : 'New to Foundry?'} <button type="button" data-switch-auth="${register ? 'login' : 'register'}">${register ? 'Log in' : 'Create an account'}</button></p></div>`);
}
function showReport() {
  if (!state.user) { toast('Create an account or log in to post an item.'); showAuth('login'); return; }
  openDialog(`<div class="dialog-body"><p class="dialog-kicker">HELP SOMEONE FIND THEIR WAY</p><h2>Post a listing</h2><p class="dialog-intro">Share enough detail to help someone recognize an item. Keep unique proof of ownership private.</p><form id="report-form"><div class="form-grid"><div class="field"><label for="item-type">I want to</label><select id="item-type" name="type" required><option value="found">Report something found</option><option value="lost">Report something lost</option></select></div><div class="field"><label for="item-category">Category</label><select id="item-category" name="category" required><option value="">Choose category</option><option>Electronics</option><option>ID &amp; Cards</option><option>Books</option><option>Clothing</option><option>Keys</option><option>Bags</option><option>Other</option></select></div><div class="field full"><label for="item-title">Item name</label><input id="item-title" name="title" required maxlength="100" placeholder="e.g. Green water bottle"></div><div class="field full"><label for="item-description">Description</label><textarea id="item-description" name="description" required maxlength="1000" placeholder="Colour, brand, or other helpful details"></textarea></div><div class="field"><label for="item-location">Where was it ${'found'}?</label><input id="item-location" name="location" required maxlength="120" placeholder="Campus building or area"></div><div class="field"><label for="item-date">Date</label><input id="item-date" name="itemDate" type="date" required max="${new Date().toISOString().slice(0,10)}" value="${new Date().toISOString().slice(0,10)}"></div><div class="field full"><label for="item-image">Photo (optional, PNG/JPG/WebP, max 3 MB)</label><input id="item-image" name="image" type="file" accept="image/png,image/jpeg,image/webp"></div></div><button class="button button-dark dialog-submit" type="submit">Publish listing ↗</button></form></div>`);
  $('#item-type').addEventListener('change', event => { document.querySelector('label[for="item-location"]').textContent = `Where was it ${event.target.value === 'lost' ? 'last seen' : 'found'}?`; });
}
function showClaim(itemId) {
  if (!state.user) { toast('Log in to contact the listing owner.'); showAuth('login'); return; }
  const item = state.items.find(entry => entry._id === itemId);
  if (!item) return;
  openDialog(`<div class="dialog-body"><p class="dialog-kicker">CLAIM THIS ITEM</p><h2>${esc(item.title)}</h2><p class="dialog-intro">Tell the listing owner something that helps verify the item is yours. Avoid posting sensitive personal information.</p><form id="claim-form" data-item="${item._id}"><div class="field"><label for="claim-message">Your message</label><textarea id="claim-message" name="message" required maxlength="800" placeholder="Describe a detail only the owner would know…"></textarea></div><button class="button button-dark dialog-submit" type="submit">Send claim request ↗</button></form></div>`);
}
function showEdit(itemId) {
  const item = state.items.find(entry => entry._id === itemId);
  if (!item) { toast('Reload your dashboard to edit this item.'); return; }
  openDialog(`<div class="dialog-body"><p class="dialog-kicker">UPDATE YOUR LISTING</p><h2>Edit item</h2><form id="edit-form" data-item="${item._id}"><div class="form-grid"><div class="field"><label for="edit-type">Listing type</label><select id="edit-type" name="type"><option value="lost" ${item.type==='lost'?'selected':''}>Lost</option><option value="found" ${item.type==='found'?'selected':''}>Found</option></select></div><div class="field"><label for="edit-category">Category</label><select id="edit-category" name="category">${['Electronics','ID & Cards','Books','Clothing','Keys','Bags','Other'].map(category=>`<option ${item.category===category?'selected':''}>${category}</option>`).join('')}</select></div><div class="field full"><label for="edit-title">Item name</label><input id="edit-title" name="title" required maxlength="100" value="${esc(item.title)}"></div><div class="field full"><label for="edit-description">Description</label><textarea id="edit-description" name="description" required maxlength="1000">${esc(item.description)}</textarea></div><div class="field"><label for="edit-location">Location</label><input id="edit-location" name="location" required maxlength="120" value="${esc(item.location)}"></div><div class="field"><label for="edit-date">Date</label><input id="edit-date" name="itemDate" type="date" required value="${new Date(item.itemDate).toISOString().slice(0,10)}"></div></div><button class="button button-dark dialog-submit" type="submit">Save changes ↗</button></form></div>`);
}

async function showDashboard() {
  const section = $('#listings'); section.querySelector('.section-heading h2').textContent = 'My dashboard';
  grid.hidden = true; $('#empty-state').hidden = true; $('#result-count').textContent = 'Your listings and claim requests';
  try {
    const data = await api('/dashboard');
    state.items = [...data.items, ...state.items.filter(item => !data.items.some(own => own._id === item._id))];
    const myItems = data.items.length ? data.items.map(item => `<div class="dashboard-row"><div><strong>${esc(item.title)}</strong><p>${esc(item.type)} · ${esc(item.location)} · ${dateLabel(item.itemDate)}</p></div><div><button class="small-action" data-edit-item="${item._id}">Edit</button> <button class="small-action" data-delete-item="${item._id}">Delete</button> ${item.status === 'open' ? `<button class="small-action" data-status-item="${item._id}" data-status="returned">Mark returned</button>` : `<span class="status-pill ${item.status === 'returned' ? 'returned' : ''}">${esc(item.status)}</span>`} <button class="small-action" data-view-claims="${item._id}">Claims</button></div></div>`).join('') : '<p class="dialog-intro">No listings yet. Post your first lost or found item to get started.</p>';
    const myClaims = data.claims.length ? data.claims.map(claim => `<div class="dashboard-row"><div><strong>${esc(claim.item?.title || 'Listing removed')}</strong><p>${esc(claim.item?.type || '')} · ${esc(claim.message)}</p></div><span class="status-pill ${claim.status === 'approved' ? 'returned' : ''}">${esc(claim.status)}</span></div>`).join('') : '<p class="dialog-intro">You have not submitted any claims.</p>';
    section.querySelector('.filters').hidden = true;
    grid.insertAdjacentHTML('beforebegin', `<div id="dashboard-content"><div class="dashboard-panel"><h3>My listings</h3><div class="dashboard-list">${myItems}</div></div><div class="dashboard-panel"><h3>My claim requests</h3><div class="dashboard-list">${myClaims}</div></div><button class="button button-lime" data-open="report">+ Report an item</button></div>`);
  } catch (error) { toast(error.message); }
}
async function showItemClaims(itemId) {
  try {
    const claims = await api(`/items/${itemId}/claims`);
    const rows = claims.length ? claims.map(claim => `<div class="dashboard-row"><div><strong>${esc(claim.claimant?.name || 'Student')}</strong><p>${esc(claim.claimant?.email || '')} · ${esc(claim.message)}</p></div><div>${claim.status === 'pending' ? `<button class="small-action" data-review-claim="${claim._id}" data-status="approved">Approve</button> <button class="small-action" data-review-claim="${claim._id}" data-status="rejected">Reject</button>` : `<span class="status-pill">${esc(claim.status)}</span>`}</div></div>`).join('') : '<p class="dialog-intro">No claims yet for this listing.</p>';
    openDialog(`<div class="dialog-body"><p class="dialog-kicker">CLAIM REVIEW</p><h2>Responses</h2><div class="dashboard-list">${rows}</div></div>`);
  } catch (error) { errorMessage(error); }
}
async function showAdmin() {
  const section = $('#listings'); section.querySelector('.section-heading h2').textContent = 'Admin dashboard';
  section.querySelector('.filters').hidden = true; grid.hidden = true; $('#empty-state').hidden = true;
  try {
    const [summary, claims, items] = await Promise.all([api('/admin/summary'), api('/admin/claims'), api('/items')]);
    const stats = [['Users', summary.users], ['Listings', summary.items], ['Open items', summary.openItems], ['Pending claims', summary.pendingClaims], ['Total claims', summary.claims], ['Returned', summary.returnedItems]];
    const claimRows = claims.slice(0, 15).map(claim => `<div class="dashboard-row"><div><strong>${esc(claim.item?.title || 'Listing removed')}</strong><p>${esc(claim.claimant?.name || 'Student')} · ${esc(claim.message)}</p></div><span class="status-pill">${esc(claim.status)}</span></div>`).join('') || '<p class="dialog-intro">No claims yet.</p>';
    const itemRows = items.map(item => `<div class="dashboard-row"><div><strong>${esc(item.title)}</strong><p>${esc(item.type)} · ${esc(item.location)} · ${esc(item.owner?.name || 'Student')}</p></div><select class="small-action" data-admin-status="${item._id}" aria-label="Update ${esc(item.title)} status"><option ${item.status==='open'?'selected':''} value="open">Open</option><option ${item.status==='claimed'?'selected':''} value="claimed">Claimed</option><option ${item.status==='returned'?'selected':''} value="returned">Returned</option></select></div>`).join('') || '<p class="dialog-intro">No listings yet.</p>';
    grid.insertAdjacentHTML('beforebegin', `<div id="dashboard-content"><div class="stat-grid">${stats.map(([label,value])=>`<div class="stat"><strong>${value}</strong><span>${label}</span></div>`).join('')}</div><div class="dashboard-panel"><h3>Recent claims</h3><div class="dashboard-list">${claimRows}</div></div><div class="dashboard-panel"><h3>Manage item status</h3><div class="dashboard-list">${itemRows}</div></div></div>`);
  } catch (error) { toast(error.message); }
}
function removeDashboard() { $('#dashboard-content')?.remove(); $('#listings').querySelector('.filters').hidden = false; }

document.addEventListener('click', async event => {
  const trigger = event.target.closest('[data-open]');
  if (trigger) { if (trigger.dataset.open === 'report') showReport(); else showAuth(trigger.dataset.open); return; }
  const nav = event.target.closest('[data-page]');
  if (nav) { removeDashboard(); go(nav.dataset.page); return; }
  const switcher = event.target.closest('[data-switch-auth]');
  if (switcher) { showAuth(switcher.dataset.switchAuth); return; }
  const claim = event.target.closest('[data-claim]'); if (claim) { showClaim(claim.dataset.claim); return; }
  const viewClaims = event.target.closest('[data-view-claims]'); if (viewClaims) { showItemClaims(viewClaims.dataset.viewClaims); return; }
  const editItem = event.target.closest('[data-edit-item]'); if (editItem) { showEdit(editItem.dataset.editItem); return; }
  const deleteItem = event.target.closest('[data-delete-item]');
  if (deleteItem) { if (!window.confirm('Delete this listing and its claim requests? This cannot be undone.')) return; try { await api(`/items/${deleteItem.dataset.deleteItem}`, { method: 'DELETE' }); toast('Listing deleted.'); showDashboard(); } catch (error) { errorMessage(error); } return; }
  const returned = event.target.closest('[data-status-item]');
  if (returned) { try { await api(`/items/${returned.dataset.statusItem}`, { method: 'PATCH', body: JSON.stringify({ status: returned.dataset.status }) }); toast('Listing status updated.'); showDashboard(); } catch (error) { errorMessage(error); } return; }
  const review = event.target.closest('[data-review-claim]');
  if (review) { try { await api(`/claims/${review.dataset.reviewClaim}`, { method: 'PATCH', body: JSON.stringify({ status: review.dataset.status }) }); toast(`Claim ${review.dataset.status}.`); closeDialog(); go('dashboard'); } catch (error) { errorMessage(error); } }
});

document.addEventListener('submit', async event => {
  if (event.target.id === 'auth-form') {
    event.preventDefault(); const form = new FormData(event.target); const register = !!form.get('name');
    try { const data = await api(register ? '/auth/register' : '/auth/login', { method: 'POST', body: JSON.stringify(Object.fromEntries(form)) }); saveSession(data); closeDialog(); toast(`Welcome${data.user.name ? `, ${data.user.name.split(' ')[0]}` : ''}!`); loadItems(); }
    catch (error) { errorMessage(error); } return;
  }
  if (event.target.id === 'report-form') {
    event.preventDefault(); const form = event.target; const fields = new FormData(form); const image = fields.get('image');
    const payload = Object.fromEntries(fields); delete payload.image;
    try {
      const item = await api('/items', { method: 'POST', body: JSON.stringify(payload) });
      if (image?.size) { const upload = new FormData(); upload.append('image', image); await api(`/items/${item._id}/image`, { method: 'POST', body: upload }); }
      closeDialog(); toast('Your listing is live. Thank you!'); removeDashboard(); go('home');
    } catch (error) { errorMessage(error); } return;
  }
  if (event.target.id === 'claim-form') {
    event.preventDefault(); const form = new FormData(event.target);
    try { await api(`/items/${event.target.dataset.item}/claims`, { method: 'POST', body: JSON.stringify({ message: form.get('message') }) }); closeDialog(); toast('Claim sent to the listing owner.'); }
    catch (error) { errorMessage(error); } return;
  }
  if (event.target.id === 'edit-form') {
    event.preventDefault(); const form = new FormData(event.target);
    try { await api(`/items/${event.target.dataset.item}`, { method: 'PATCH', body: JSON.stringify(Object.fromEntries(form)) }); closeDialog(); toast('Listing updated.'); showDashboard(); }
    catch (error) { errorMessage(error); } return;
  }
});

document.addEventListener('change', async event => {
  if (event.target.matches('[data-admin-status]')) {
    try { await api(`/admin/items/${event.target.dataset.adminStatus}/status`, { method: 'PATCH', body: JSON.stringify({ status: event.target.value }) }); toast('Item status updated.'); }
    catch (error) { errorMessage(error); }
  }
});
$('#logout-button').addEventListener('click', async () => { try { if (state.token) await api('/auth/logout', { method: 'POST' }); } catch (_error) { /* Local session is cleared either way. */ } clearSession(); removeDashboard(); go('home'); toast('You are logged out.'); });
$('#search-input').addEventListener('input', () => { clearTimeout(window.searchDelay); window.searchDelay = setTimeout(loadItems, 260); });
['category-filter', 'type-filter', 'sort-filter'].forEach(id => $(`#${id}`).addEventListener('change', loadItems));

async function init() {
  syncAccount();
  if (state.token) {
    try { const user = await api('/auth/me'); state.user = user; localStorage.setItem('foundry-user', JSON.stringify(user)); syncAccount(); }
    catch (_error) { clearSession(); }
  }
  loadItems();
}
init();
