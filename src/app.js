import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js';
import { addDoc, collection, deleteDoc, doc, getFirestore, onSnapshot, orderBy, query, serverTimestamp, updateDoc, where } from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-storage.js';

const firebaseConfig = window.CONFUSED_BRAIN_FIREBASE_CONFIG || {};
const categories = ['Coding', 'Excel', 'BI', 'SQL', 'Power BI', 'Python', 'JavaScript', 'Career'];
const emptyNote = { title: '', category: 'Coding', tags: '', content: '', favorite: false, attachments: [] };
const state = { user: null, notes: [], activeId: null, draft: { ...emptyNote }, search: '', filter: 'All', notice: '' };
const configured = Object.values(firebaseConfig).every(Boolean);
const firebase = configured ? initializeApp(firebaseConfig) : null;
const auth = firebase ? getAuth(firebase) : null;
const db = firebase ? getFirestore(firebase) : null;
const storage = firebase ? getStorage(firebase) : null;
let unsubscribeNotes = null;

marked.setOptions({ breaks: true, highlight: (code, lang) => lang && hljs.getLanguage(lang) ? hljs.highlight(code, { language: lang }).value : hljs.highlightAuto(code).value });

function el(id) { return document.getElementById(id); }
function html(strings, ...values) { return strings.map((string, index) => string + (values[index] ?? '')).join(''); }
function escapeAttr(value = '') { return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;'); }
function setNotice(message) { state.notice = message; render(); }

function filteredNotes() {
  return state.notes.filter((note) => {
    const haystack = `${note.title} ${note.category} ${(note.tags || []).join(' ')} ${note.content}`.toLowerCase();
    const matchesSearch = haystack.includes(state.search.toLowerCase());
    const matchesFilter = state.filter === 'All' || (state.filter === 'Favorites' ? note.favorite : note.category === state.filter);
    return matchesSearch && matchesFilter;
  });
}

function render() {
  if (!configured) return renderSetup();
  if (!state.user) return renderLogin();
  const preview = DOMPurify.sanitize(marked.parse(state.draft.content || '_Your Markdown preview appears here._'));
  el('app').innerHTML = html`<main class="app-shell"><aside class="sidebar"><div class="brand"><div class="logo">🧠</div><div><strong>Confused Brain</strong><span>Coding, Excel & BI memory bank</span></div></div><button id="newNote" class="primary">＋ New concept</button><label class="search">🔎<input id="search" placeholder="Search concepts, tags, snippets..." value="${escapeAttr(state.search)}" /></label><div class="chips">${['All', 'Favorites', ...categories].map((item) => `<button class="${state.filter === item ? 'active' : ''}" data-filter="${item}">${item}</button>`).join('')}</div><div class="note-list">${filteredNotes().map((note) => `<button class="note-card ${state.activeId === note.id ? 'selected' : ''}" data-note="${note.id}"><span>${note.favorite ? '💛 ' : ''}${escapeAttr(note.title)}</span><small>${escapeAttr(note.category)} · ${escapeAttr((note.tags || []).slice(0, 3).join(', ') || 'No tags')}</small></button>`).join('')}</div><button id="signOut" class="ghost">↩ Sign out</button></aside><section class="workspace"><header class="hero"><div><p>✨ Real-time Firebase sync</p><h1>Save today’s lesson. Revisit it anywhere.</h1></div><img src="${escapeAttr(state.user.photoURL || '')}" alt="${escapeAttr(state.user.displayName || 'Profile')}" /></header>${state.notice ? `<div class="notice">✅ ${escapeAttr(state.notice)}<button id="closeNotice">×</button></div>` : ''}<form id="noteForm" class="editor"><div class="panel fields"><input id="title" class="title" placeholder="Concept title, e.g. VLOOKUP vs XLOOKUP" value="${escapeAttr(state.draft.title)}"/><div class="row"><select id="category">${categories.map((cat) => `<option ${state.draft.category === cat ? 'selected' : ''}>${cat}</option>`).join('')}</select><label class="favorite"><input id="favorite" type="checkbox" ${state.draft.favorite ? 'checked' : ''}/> ♡ Favorite</label></div><input id="tags" placeholder="Tags separated by commas" value="${escapeAttr(state.draft.tags)}"/><textarea id="content" placeholder="Write Markdown. Use code fences for highlighted snippets.">${escapeAttr(state.draft.content)}</textarea><div class="attachments"><label>📎 Attach file<input id="attachment" type="file" /></label>${(state.draft.attachments || []).map((file) => `<a href="${file.url}" target="_blank" rel="noreferrer">${escapeAttr(file.name)}</a>`).join('')}</div><div class="actions"><button class="primary">💾 Save note</button><button id="deleteNote" type="button" class="danger" ${!state.activeId ? 'disabled' : ''}>🗑 Delete</button></div></div><article class="panel preview"><h2>📖 Preview</h2><div>${preview}</div></article></form></section></main>`;
  bindEvents();
}

function bindEvents() {
  el('newNote').onclick = () => { state.activeId = null; state.draft = { ...emptyNote }; render(); };
  el('signOut').onclick = () => signOut(auth);
  el('search').oninput = (e) => { state.search = e.target.value; render(); };
  document.querySelectorAll('[data-filter]').forEach((button) => button.onclick = () => { state.filter = button.dataset.filter; render(); });
  document.querySelectorAll('[data-note]').forEach((button) => button.onclick = () => selectNote(button.dataset.note));
  ['title', 'category', 'tags', 'content'].forEach((id) => el(id).oninput = (e) => { state.draft[id] = e.target.value; if (id === 'content') render(); });
  el('favorite').onchange = (e) => state.draft.favorite = e.target.checked;
  el('attachment').onchange = attachFile;
  el('noteForm').onsubmit = saveNote;
  el('deleteNote').onclick = deleteActiveNote;
  if (el('closeNotice')) el('closeNotice').onclick = () => setNotice('');
}

function selectNote(id) {
  const note = state.notes.find((item) => item.id === id);
  state.activeId = id;
  state.draft = { ...emptyNote, ...note, tags: (note.tags || []).join(', ') };
  render();
}
async function saveNote(event) {
  event.preventDefault();
  if (!state.draft.title.trim()) return setNotice('Please add a title before saving.');
  const payload = { ...state.draft, title: state.draft.title.trim(), tags: state.draft.tags.split(',').map((tag) => tag.trim()).filter(Boolean), uid: state.user.uid, updatedAt: serverTimestamp() };
  if (state.activeId) await updateDoc(doc(db, 'notes', state.activeId), payload);
  else state.activeId = (await addDoc(collection(db, 'notes'), { ...payload, createdAt: serverTimestamp() })).id;
  setNotice('Saved and synced across your devices.');
}
async function deleteActiveNote() { if (state.activeId) { await deleteDoc(doc(db, 'notes', state.activeId)); state.activeId = null; state.draft = { ...emptyNote }; setNotice('Note deleted.'); } }
async function attachFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  setNotice('Uploading attachment...');
  const safeName = `${Date.now()}-${file.name.replace(/[^a-z0-9_.-]/gi, '-')}`;
  const fileRef = ref(storage, `users/${state.user.uid}/attachments/${safeName}`);
  await uploadBytes(fileRef, file);
  state.draft.attachments = [...(state.draft.attachments || []), { name: file.name, url: await getDownloadURL(fileRef), size: file.size, type: file.type }];
  setNotice('Attachment ready. Save the note to sync it.');
}
function renderLogin() { el('app').innerHTML = `<section class="login"><div class="login-card"><div class="logo big">🧠</div><h1>Confused Brain</h1><p>Capture key coding, Excel, and BI concepts with Markdown notes, code snippets, tags, favorites, and attachments. Google login keeps your knowledge private and synced across phone, PC, and tablet.</p><button id="login" class="primary">Continue with Google</button></div></section>`; el('login').onclick = () => signInWithPopup(auth, new GoogleAuthProvider()); }
function renderSetup() { el('app').innerHTML = `<section class="login"><div class="login-card"><div class="logo big">⚙️</div><h1>Firebase setup needed</h1><p>Create a Firebase web app, enable Google Auth, Firestore, and Storage, then fill <code>src/firebase-config.js</code> with your web app keys. No custom backend is required.</p></div></section>`; }

if (auth) onAuthStateChanged(auth, (user) => { state.user = user; if (unsubscribeNotes) unsubscribeNotes(); if (user) { const q = query(collection(db, 'notes'), where('uid', '==', user.uid), orderBy('updatedAt', 'desc')); unsubscribeNotes = onSnapshot(q, (snapshot) => { state.notes = snapshot.docs.map((item) => ({ id: item.id, ...item.data() })); render(); }); } render(); });
else render();
