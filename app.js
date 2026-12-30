/* Firebase bersama: akun, profil, admin, ban/mute, galeri */
(() => {
const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
const load = f => new Promise((ok, no) => { const s = document.createElement("script"); s.src = SDK + f; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if(text) e.textContent = text; if(cls) e.className = cls; return e; };
function toast(text){
  let box = $("toasts");
  if(!box){ box = el("div"); box.id = "toasts"; box.setAttribute("role","status"); document.body.append(box); }
  const t = el("div", "✓ " + text, "toast");
  box.append(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 300); }, 3000);
}
const A = window.Aviary = {
  user:null, admin:false, profiles:{}, ban:0, mute:0, db:null, listeners:[],
  on(fn){ this.listeners.push(fn); },
  emit(){ this.listeners.forEach(f => f()); },
  get profile(){ return this.user && this.profiles[this.user.uid]; },
  banned(){ return !this.admin && this.ban > Date.now(); },
  muted(){ return !this.admin && this.mute > Date.now(); },
  when: t => new Date(t).toLocaleString("id-ID", {dateStyle:"short", timeStyle:"short"}),
  login(){ return firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()).then(r => toast(`Berhasil login, halo ${A.profiles[r.user.uid]?.name || r.user.displayName || "kawan"}!`)).catch(e => alert("Login gagal: " + e.code)); }
};

/* kecilkan foto di browser sebelum disimpan */
async function shrink(file, max, square){
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const sw = square ? side : img.width, sh = square ? side : img.height;
  const k = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement("canvas"); c.width = sw * k; c.height = sh * k;
  c.getContext("2d").drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", .8);
}
const fail = e => alert("Gagal: " + (e.code || e.message));

function drawAccount(){
  const u = A.user, p = A.profile, photo = p?.photo || u?.photoURL;
  const nav = $("navProfile"); nav.textContent = photo ? "" : "👤";
  nav.style.backgroundImage = photo ? `url("${photo}")` : "";
  $("profileLogin").hidden = !!u; $("profileBox").hidden = !u;
  $("adminLink").hidden = !A.admin;
  $("adminBox").hidden = !A.admin;
  $("adminDenied").hidden = A.admin;
  if(!u) return;
  $("profilePhoto").src = photo || "";
  if(document.activeElement !== $("profileName")) $("profileName").value = p?.name || "";
  if(A.admin) drawMembers();
}

function drawMembers(){
  const box = $("memberList"); box.replaceChildren();
  Object.entries(A.profiles).forEach(([uid, p]) => {
    if(uid === A.user.uid) return;
    const row = el("div", "", "admin-row"), info = el("span", p.name);
    const time = document.createElement("select");
    [["10 menit",10],["1 jam",60],["1 hari",1440],["7 hari",10080]].forEach(([t, v]) => time.add(new Option(t, v)));
    row.append(info, time);
    [["mute","mutes"],["ban","bans"]].forEach(([label, path]) => {
      const until = A.lists?.[path]?.[uid] || 0, active = until > Date.now();
      const b = el("button", active ? `Cabut ${label}` : label, "filter-btn");
      if(active) info.append(el("small", ` ${label} s.d. ${A.when(until)}`));
      b.onclick = () => A.db.ref(`${path}/${uid}`).set(active ? null : {until: Date.now() + time.value * 60000}).catch(fail);
      row.append(b);
    });
    box.append(row);
  });
}

let watched = [], expiry;
function watch(path, fn){
  const ref = A.db.ref(path);
  const cb = ref.on("value", s => { fn(s.val()); refresh(); }, () => {});
  watched.push(() => ref.off("value", cb));
}
function refresh(){
  clearTimeout(expiry);
  const next = Math.min(...[A.ban, A.mute].filter(t => t > Date.now()));
  if(isFinite(next)) expiry = setTimeout(refresh, Math.min(next - Date.now() + 500, 2e9));
  drawAccount(); A.emit();
}

function galleryCard(id, g){
  const item = el("div", "", "gallery-item reveal show"); item.dataset.category = g.category; item.dataset.id = id;
  const img = el("img"); img.src = g.src; img.alt = g.title;
  const cap = el("div", "", "gallery-caption"); cap.append(el("small", g.category), el("h3", g.title));
  item.append(img, cap);
  const del = el("button", "Hapus", "gallery-del filter-btn");
  del.onclick = e => { e.stopPropagation(); if(del.dataset.sure) A.db.ref("gallery/" + id).remove().catch(fail); else { del.dataset.sure = 1; del.textContent = "Yakin hapus?"; } };
  item.append(del);
  item.onclick = () => openLightbox(g.src);
  const f = document.querySelector("#filters .active").dataset.filter;
  item.classList.toggle("hide", f !== "all" && f !== g.category);
  return item;
}

async function start(){
  try{
    for(const f of ["app","auth","database"]) await load(`firebase-${f}-compat.js`);
    firebase.initializeApp(window.AVIARY_FIREBASE);
  }catch(e){ return; }
  A.db = firebase.database();
  A.db.ref("gallery").on("child_added", s => $("galleryGrid").prepend(galleryCard(s.key, s.val())));
  A.db.ref("gallery").on("child_removed", s => $("galleryGrid").querySelector(`[data-id="${s.key}"]`)?.remove());
  A.db.ref("profiles").on("value", s => { A.profiles = s.val() || {}; refresh(); });
  firebase.auth().onAuthStateChanged(u => {
    watched.forEach(off => off()); watched = [];
    Object.assign(A, {user:u, admin:false, ban:0, mute:0, lists:{}});
    document.body.classList.remove("is-admin");
    if(u){
      watch("bans/" + u.uid, v => A.ban = v?.until || 0);
      watch("mutes/" + u.uid, v => A.mute = v?.until || 0);
      watch("admins/" + u.email.toLowerCase().replaceAll(".", ","), v => {
        A.admin = v === true; document.body.classList.toggle("is-admin", A.admin);
        if(A.admin) ["bans","mutes"].forEach(path => watch(path, list => A.lists[path] = Object.fromEntries(Object.entries(list || {}).map(([k, x]) => [k, x.until]))));
      });
    }
    refresh();
  });
}

$("profileLogin").onclick = () => A.db && A.login();
$("profileLogout").onclick = () => firebase.auth().signOut();
$("profileSave").onclick = async () => {
  const name = $("profileName").value.trim().replace(/\s+/g, " "), uid = A.user.uid, old = A.profile?.name;
  const note = $("profileNote");
  if(!/^[A-Za-z0-9_ ]{3,20}$/.test(name)) return note.textContent = "Nama 3–20 karakter: huruf, angka, spasi, atau _.";
  const up = {[`profiles/${uid}/name`]: name, [`usernames/${name.toLowerCase()}`]: uid};
  if(old && old.toLowerCase() !== name.toLowerCase()) up[`usernames/${old.toLowerCase()}`] = null;
  try{ await A.db.ref().update(up); note.textContent = ""; toast("Nama berhasil diganti."); }
  catch(e){ note.textContent = "Nama sudah dipakai orang lain."; }
};
$("profileFile").onchange = async e => {
  if(!e.target.files[0]) return;
  if(!A.profile) return $("profileNote").textContent = "Simpan nama dulu, baru ganti foto.";
  try{ await A.db.ref(`profiles/${A.user.uid}/photo`).set(await shrink(e.target.files[0], 128, true)); toast("Foto profil berhasil diganti."); }catch(err){ fail(err); }
};
$("uploadBtn").onclick = async () => {
  const file = $("uploadFile").files[0], title = $("uploadTitle").value.trim();
  if(!file || !title) return alert("Pilih foto dan isi judul.");
  $("uploadBtn").disabled = true;
  try{
    await A.db.ref("gallery").push({src: await shrink(file, 1280), title, category: $("uploadCategory").value});
    $("uploadFile").value = $("uploadTitle").value = ""; toast("Foto berhasil ditambahkan ke gallery.");
  }catch(err){ fail(err); }
  $("uploadBtn").disabled = false;
};
start();
})();