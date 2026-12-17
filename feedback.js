/* Site feedback: 1–5 stars + short comment, stored in Firebase (project excise-strategy-watch,
   collection site_reviews, one review per anonymous visitor). The home page shows the average
   and, automatically, comments rated 4–5 stars (at least 10 characters). An admin can hide one by
   setting hidden = true, or pin one to the front with featured = true, in the Firebase Console. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, signInAnonymously } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, collection, query, where, limit, getDocs, getAggregateFromServer, average, count, increment, writeBatch }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const CONFIG = {
  apiKey: 'AIzaSyDPb1i76AyD_mwqTb-ACmABxlriZeBzblc',
  authDomain: 'excise-strategy-watch.firebaseapp.com',
  projectId: 'excise-strategy-watch',
  appId: '1:38259575473:web:7b9d5d77a751a124943090'
};
const COL = 'site_reviews', MAX = 300;
const ROLES = [['staff', 'บุคลากรกรมสรรพสามิต'], ['business', 'ผู้ประกอบการ'], ['public', 'ประชาชนทั่วไป'], ['other', 'อื่น ๆ']];
const ROLE = Object.fromEntries(ROLES);
const MOOD = ['', 'ต้องปรับเยอะ', 'พอใช้', 'ดี', 'ดีมาก', 'ยอดเยี่ยม'];

let app, auth, db, ready;
function connect() {
  if (!ready) {
    ready = (async () => {
      app = initializeApp(CONFIG, 'balance-site');
      auth = getAuth(app); db = getFirestore(app);
      if (!auth.currentUser) await signInAnonymously(auth);
      return auth.currentUser;
    })();
    ready.catch(() => { ready = null; });
  }
  return ready;
}

const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; };
const stars = (n) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);

/* ---------- floating button + dialog (every page) ---------- */
const fab = el('button', 'position: fixed; right: 18px; bottom: 18px; z-index: 60; border: 0; cursor: pointer; background: #123069; color: #fff; font: 700 15px Arimo, "Noto Sans Thai", sans-serif; padding: 13px 18px; border-radius: 999px; box-shadow: 0 6px 18px rgba(18,48,105,.3)', '★ ให้คะแนนเว็บ');
fab.type = 'button'; fab.setAttribute('aria-haspopup', 'dialog');
document.body.append(fab);

const dlg = el('dialog', 'border: 0; padding: 0; border-radius: 20px; width: min(520px, calc(100vw - 32px)); color: #2d3648; font-family: Arimo, "Noto Sans Thai", sans-serif');
dlg.setAttribute('aria-labelledby', 'fb-title');
document.body.append(dlg);
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

let pick = 0, role = 'staff';
function form(existing) {
  pick = existing ? existing.stars : 0; role = existing ? existing.role : 'staff';
  dlg.replaceChildren();
  const box = el('form', 'padding: 26px 28px 28px; display: flex; flex-direction: column; gap: 16px');
  box.method = 'dialog';
  const h = el('h2', 'font-family: Kanit, sans-serif; font-size: 23px; line-height: 1.35; color: #123069; margin: 0', existing ? 'แก้ไขความเห็นของคุณ' : 'เว็บนี้ช่วยให้คุณเข้าใจแผน BALANCE แค่ไหน?');
  h.id = 'fb-title';
  const row = el('div', 'display: flex; align-items: center; gap: 6px; flex-wrap: wrap');
  row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', 'ให้คะแนน 1 ถึง 5 ดาว');
  const mood = el('span', 'font-size: 15px; font-weight: 700; color: #1e5ac6; margin-left: 8px', pick ? MOOD[pick] : 'แตะดาวเพื่อให้คะแนน');
  const btns = [1, 2, 3, 4, 5].map((n) => {
    const b = el('button', 'width: 48px; height: 48px; border: 0; background: none; cursor: pointer; font-size: 36px; line-height: 1; padding: 0', '★');
    b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', n + ' ดาว');
    b.addEventListener('click', () => { pick = n; paint(); });
    return b;
  });
  function paint() { btns.forEach((b, i) => { b.style.color = i < pick ? '#ffb400' : '#d5deea'; b.setAttribute('aria-checked', String(i + 1 === pick)); }); mood.textContent = pick ? MOOD[pick] : 'แตะดาวเพื่อให้คะแนน'; }
  row.append(...btns, mood); paint();

  const roles = el('div', 'display: flex; flex-wrap: wrap; gap: 8px');
  const rb = ROLES.map(([k, t]) => {
    const b = el('button', 'border: 0; cursor: pointer; font: 700 14px Arimo, "Noto Sans Thai", sans-serif; padding: 9px 14px; border-radius: 999px', t);
    b.type = 'button'; b.addEventListener('click', () => { role = k; paintRoles(); });
    return [k, b];
  });
  function paintRoles() { rb.forEach(([k, b]) => { const on = k === role; b.style.background = on ? '#123069' : '#eaf0f9'; b.style.color = on ? '#fff' : '#123069'; b.setAttribute('aria-pressed', String(on)); }); }
  roles.append(...rb.map((x) => x[1])); paintRoles();

  const ta = el('textarea', 'width: 100%; box-sizing: border-box; min-height: 96px; border: 0; box-shadow: inset 0 0 0 2px #d5deea; border-radius: 12px; padding: 12px 14px; font: 16px/1.55 Arimo, "Noto Sans Thai", sans-serif; resize: vertical');
  ta.maxLength = MAX; ta.placeholder = 'ชอบตรงไหน หรืออยากให้ปรับอะไร (ไม่บังคับ)'; ta.value = existing ? existing.comment : '';
  ta.setAttribute('aria-label', 'ความเห็นสั้น ๆ');
  const cnt = el('span', 'font-size: 13px; color: #485466; align-self: flex-end', '');
  const upd = () => { cnt.textContent = ta.value.length + '/' + MAX; }; ta.addEventListener('input', upd); upd();
  const msg = el('p', 'font-size: 14px; color: #b42323; margin: 0; min-height: 1em', '');
  const note = el('p', 'font-size: 13px; line-height: 1.5; color: #485466; margin: 0', 'ไม่เก็บชื่อหรืออีเมล · ความเห็นที่ให้ 4–5 ดาวจะแสดงในส่วน “Review ผู้ใช้จริง” บนหน้าแรก');
  const act = el('div', 'display: flex; justify-content: flex-end; gap: 10px');
  const cancel = el('button', 'border: 0; cursor: pointer; background: #eaf0f9; color: #123069; font: 700 16px Arimo, "Noto Sans Thai", sans-serif; padding: 12px 22px; border-radius: 999px', 'ปิด');
  cancel.type = 'button'; cancel.addEventListener('click', () => dlg.close());
  const send = el('button', 'border: 0; cursor: pointer; background: #1e5ac6; color: #fff; font: 700 16px Arimo, "Noto Sans Thai", sans-serif; padding: 12px 24px; border-radius: 999px', existing ? 'บันทึกการแก้ไข' : 'ส่งความเห็น');
  send.type = 'submit';
  act.append(cancel, send);
  box.append(h, row, el('b', 'font-size: 14px; color: #123069', 'คุณคือ'), roles, ta, cnt, note, msg, act);
  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!pick) { msg.textContent = 'กรุณาเลือกจำนวนดาวก่อน'; return; }
    send.disabled = true; send.textContent = 'กำลังส่ง…'; msg.textContent = '';
    try {
      const user = await connect(), now = Date.now();
      await setDoc(doc(db, COL, user.uid), {
        uid: user.uid, stars: pick, comment: ta.value.trim().slice(0, MAX), role,
        page: (location.pathname || '/').slice(0, 40), createdAt: existing ? existing.createdAt : now, updatedAt: now,
        featured: existing ? existing.featured : false, hidden: existing ? existing.hidden : false
      });
      thanks();
      loadHome();
    } catch (err) {
      send.disabled = false; send.textContent = 'ลองส่งอีกครั้ง';
      msg.textContent = 'ส่งไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
    }
  });
  dlg.append(box);
}
function thanks() {
  dlg.replaceChildren();
  const box = el('div', 'padding: 32px 28px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 12px');
  box.append(el('span', 'font-size: 48px; color: #ffb400', '★'), el('h2', 'font-family: Kanit, sans-serif; font-size: 24px; color: #123069; margin: 0', 'ขอบคุณสำหรับความเห็น'),
    el('p', 'font-size: 16px; line-height: 1.6; margin: 0', 'เราจะนำไปปรับปรุงเว็บและการสื่อสารแผน BALANCE กลับมาแก้ไขความเห็นได้ทุกเมื่อจากปุ่มเดิม'));
  const ok = el('button', 'border: 0; cursor: pointer; background: #123069; color: #fff; font: 700 16px Arimo, "Noto Sans Thai", sans-serif; padding: 12px 26px; border-radius: 999px; margin-top: 6px', 'ปิด');
  ok.addEventListener('click', () => dlg.close()); box.append(ok); dlg.append(box);
}
async function open() {
  dlg.replaceChildren(el('p', 'padding: 32px; text-align: center; font-size: 16px', 'กำลังเปิด…'));
  dlg.showModal();
  try {
    const user = await connect();
    const snap = await getDoc(doc(db, COL, user.uid));
    form(snap.exists() ? snap.data() : null);
  } catch (e) {
    dlg.replaceChildren(el('p', 'padding: 32px; text-align: center; font-size: 16px; line-height: 1.6', 'ตอนนี้ระบบรับความเห็นยังไม่พร้อม ลองใหม่ภายหลังนะครับ'));
  }
}
fab.addEventListener('click', open);
const homeBtn = document.getElementById('rv-open');
if (homeBtn) homeBtn.addEventListener('click', open);

/* ---------- home page: average + featured reviews ---------- */
async function loadHome() {
  const list = document.getElementById('rv-list'); if (!list) return;
  try {
    await connect();
    const col = collection(db, COL);
    const agg = await getAggregateFromServer(col, { n: count(), avg: average('stars') });
    const n = agg.data().n, avg = agg.data().avg;
    if (n) {
      document.getElementById('rv-avg').textContent = avg.toFixed(1);
      document.getElementById('rv-stars').textContent = stars(Math.round(avg));
      document.getElementById('rv-count').textContent = 'คะแนนเฉลี่ยจากผู้ให้คะแนน ' + n.toLocaleString('th-TH') + ' คน';
    }
    const snap = await getDocs(query(col, where('stars', '>=', 4), limit(60)));
    const items = snap.docs.map((d) => d.data())
      .filter((r) => !r.hidden && r.comment && r.comment.trim().length >= 10)
      .sort((a, b) => (b.featured === true) - (a.featured === true) || b.updatedAt - a.updatedAt).slice(0, 12);
    if (!items.length) return;
    list.replaceChildren(...items.map((r) => {
      const c = el('figure', 'flex: 0 0 clamp(260px, 30%, 360px); scroll-snap-align: start; margin: 0; background: #fff; border-radius: 16px; padding: 22px 24px; display: flex; flex-direction: column; gap: 12px');
      c.append(el('span', 'color: #ffb400; font-size: 20px; letter-spacing: 2px', stars(r.stars)));
      c.firstChild.setAttribute('aria-label', r.stars + ' จาก 5 ดาว');
      c.append(el('blockquote', 'margin: 0; font-size: 16px; line-height: 1.65; color: #2d3648; flex: 1', '“' + r.comment + '”'));
      const d = new Date(r.updatedAt);
      c.append(el('figcaption', 'font-size: 14px; color: #485466', (ROLE[r.role] || 'ผู้ใช้') + ' · ' + d.toLocaleDateString('th-TH', { month: 'short', year: 'numeric' })));
      return c;
    }));
  } catch (e) { /* keep the static text */ }
}
loadHome();

/* ---------- public visitor counter (footer of every page) ----------
   Each browser is counted once per day (Bangkok time). Totals live in site_stats/visits,
   daily counts in site_stats_daily/<yyyy-mm-dd>. */
const START = 'เริ่มนับ 16 ธ.ค. 2569';
async function visits() {
  const foot = document.querySelector('footer > div'); if (!foot) return;
  foot.parentElement.style.paddingBottom = '72px'; /* keep the rating button off the footer links */
  const badge = el('p', 'display: flex; align-items: center; gap: 8px; margin: 0; font-size: 14px; color: #123069; background: #eaf0f9; padding: 8px 14px; border-radius: 999px');
  badge.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1e5ac6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const txt = el('span', '', 'กำลังนับผู้เข้าชม…'); badge.append(txt);
  const home = foot.querySelector('a'); foot.insertBefore(badge, home || null);
  const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const KEY = 'balance-visit-day';
  let seen = false; try { seen = localStorage.getItem(KEY) === day; } catch (e) {}
  try {
    await connect();
    const tRef = doc(db, 'site_stats', 'visits'), dRef = doc(db, 'site_stats_daily', day);
    if (!seen) {
      const b = writeBatch(db);
      b.set(tRef, { total: increment(1) }, { merge: true });
      b.set(dRef, { count: increment(1) }, { merge: true });
      await b.commit();
      try { localStorage.setItem(KEY, day); } catch (e) {}
    }
    const [t, d] = await Promise.all([getDoc(tRef), getDoc(dRef)]);
    const n = (x, f) => (x.exists() ? x.data()[f] || 0 : 0).toLocaleString('th-TH');
    txt.innerHTML = '';
    txt.append('ผู้เข้าชมวันนี้ ', el('b', 'font-size: 16px', n(d, 'count')), ' คน · รวม ', el('b', 'font-size: 16px', n(t, 'total')), ' ครั้ง');
    badge.title = START + ' · นับ 1 ครั้งต่อเครื่องต่อวัน';
  } catch (e) { badge.remove(); }
}
visits();
