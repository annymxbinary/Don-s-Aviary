/* Profil lengkap, halaman Members, Discord, dan clear chat */
(() => {
const A = window.Aviary, $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if(text) e.textContent = text; if(cls) e.className = cls; return e; };
const skin = p => p.mc && p.platform !== "Bedrock" ? `https://mc-heads.net/body/${encodeURIComponent(p.mc)}/120` : "";
const note = t => $("profileNote").textContent = t;
let mine = "", all = "", discordName = "", cards = {}, listening = false;

/* kembali dari Discord */
const hash = new URLSearchParams(location.hash.slice(1));
if(hash.has("access_token")){
  const ok = hash.get("state") === sessionStorage.getItem("discord-state");
  history.replaceState(null, "", "#profile");
  $("navProfile").click();
  if(ok) fetch("https://discord.com/api/users/@me", {headers:{Authorization:`Bearer ${hash.get("access_token")}`}})
    .then(r => r.ok ? r.json() : Promise.reject()).then(d => { discordName = d.username; A.emit(); })
    .catch(() => note("Gagal mengambil akun Discord."));
}
$("discordBtn").onclick = () => {
  if(!window.DISCORD_CLIENT_ID) return note("Discord belum diatur oleh admin.");
  if(!A.profile) return note("Simpan nama dulu.");
  if(A.profile.discord) return A.db.ref(`profiles/${A.user.uid}/discord`).remove();
  const state = crypto.randomUUID(); sessionStorage.setItem("discord-state", state);
  location.href = "https://discord.com/oauth2/authorize?" + new URLSearchParams({
    response_type:"token", client_id:window.DISCORD_CLIENT_ID, scope:"identify", state,
    redirect_uri: location.origin + location.pathname });
};

/* satu tombol simpan untuk semua bagian */
$("detailSave").onclick = async () => {
  const uid = A.user.uid, old = A.profile?.name;
  const name = $("profileName").value.trim().replace(/\s+/g, " ");
  if(!/^[A-Za-z0-9_ ]{3,20}$/.test(name)) return note("Nama 3–20 karakter: huruf, angka, spasi, atau _.");
  const clean = id => $(id).value.trim().replace(/^@/, "") || null;
  const base = `profiles/${uid}/`;
  const up = {
    [base+"name"]:name, [base+"mc"]:clean("mcName"), [base+"platform"]:$("mcPlatform").value,
    [base+"bio"]:$("bio").value.trim() || null, [base+"tiktok"]:clean("tiktok"), [base+"instagram"]:clean("instagram"),
    [`usernames/${name.toLowerCase()}`]:uid
  };
  if(old && old.toLowerCase() !== name.toLowerCase()) up[`usernames/${old.toLowerCase()}`] = null;
  try{ await A.db.ref().update(up); note("Perubahan tersimpan ✓"); }
  catch(e){ note("Gagal. Nama mungkin sudah dipakai, atau username berisi karakter yang tidak didukung."); }
};

/* menu samping */
document.querySelectorAll("[data-tab]").forEach(btn => btn.onclick = () => {
  document.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("on", b === btn));
  document.querySelectorAll(".panel").forEach(p => p.hidden = p.id !== btn.dataset.tab);
  note("");
});

function drawProfile(){
  const u = A.user, p = A.profile;
  if(!u) return;
  $("cardName").textContent = p?.name || u.displayName;
  $("badge").textContent = A.admin ? "Admin" : "Member";
  $("joined").textContent = "Bergabung " + new Date(u.metadata.creationTime).toLocaleDateString("id-ID", {dateStyle:"long"});
  if(!p) return;
  /* catat tanggal gabung & badge untuk halaman Members */
  const joined = Date.parse(u.metadata.creationTime);
  if(p.joined !== joined) A.db.ref(`profiles/${u.uid}/joined`).set(joined).catch(() => {});
  if(!!p.admin !== A.admin) A.db.ref(`profiles/${u.uid}/admin`).set(A.admin || null).catch(() => {});
  if(discordName){ const d = discordName; discordName = ""; A.db.ref(`profiles/${u.uid}/discord`).set(d).then(() => note("Discord terhubung.")); }
  $("discordBtn").textContent = p.discord ? `Putuskan Discord (${p.discord})` : "Hubungkan akun Discord";
  const src = skin(p); $("skin").hidden = !src; if(src) $("skin").src = src;
  const now = JSON.stringify([u.uid, p.mc, p.platform, p.bio, p.tiktok, p.instagram]);
  if(now === mine) return;
  mine = now;
  $("mcName").value = p.mc || ""; $("mcPlatform").value = p.platform || "Java";
  $("bio").value = p.bio || ""; $("tiktok").value = p.tiktok || ""; $("instagram").value = p.instagram || "";
}

function drawMembers(){
  const now = JSON.stringify([A.profiles, cards, A.admin]);
  if(now === all) return;
  all = now; clearActiveMember();
  const grid = $("membersGrid"); grid.replaceChildren();
  Object.entries(A.profiles)
    .sort(([x, a], [y, b]) => !!cards[y]?.pinned - !!cards[x]?.pinned || a.name.localeCompare(b.name))
    .forEach(([uid, p]) => {
    const card = el("article", "", "member-card"); card.tabIndex = 0;
    const img = el("img", "", "member-photo"); img.alt = p.name; img.loading = "lazy";
    img.src = cards[uid]?.photo || p.photo || skin(p) || "https://mc-heads.net/body/MHF_Steve/200";
    card.dataset.quote = [p.bio || "Belum ada kata-kata.", p.mc && `⛏ ${p.mc} (${p.platform})`, p.discord && `Discord: ${p.discord}`].filter(Boolean).join("\n");
    const links = el("div", "", "member-links");
    [["TikTok", p.tiktok, "https://www.tiktok.com/@"], ["Instagram", p.instagram, "https://www.instagram.com/"]].forEach(([label, id, url]) => {
      if(!id) return;
      const a = el("a", label); a.href = url + id; a.target = "_blank"; a.rel = "noopener"; a.onclick = e => e.stopPropagation(); links.append(a);
    });
    card.append(img, el("h3", (cards[uid]?.pinned ? "📌 " : "") + p.name + (p.admin ? " ★" : ""), "member-name"), el("p", "", "member-quote"), links);
    if(matchMedia("(hover: hover)").matches){ card.onmouseenter = () => activateMember(card); card.onmouseleave = clearActiveMember; }
    else card.onclick = e => { e.stopPropagation(); card.classList.contains("active") ? clearActiveMember() : activateMember(card); };
    card.onfocus = () => activateMember(card);
    if(A.admin) card.append(adminTools(uid));
    grid.append(card);
  });
}
/* admin: sematkan kartu & ganti foto kartu (terpisah dari foto profil) */
function adminTools(uid){
  const box = el("div", "", "card-tools");
  box.onclick = e => e.stopPropagation();
  const fail = err => alert("Gagal: " + (err.code || err.message));
  const pin = el("button", cards[uid]?.pinned ? "Lepas pin" : "Pin", "filter-btn");
  pin.onclick = () => A.db.ref(`cards/${uid}/pinned`).set(cards[uid]?.pinned ? null : true).catch(fail);
  const label = el("label", "Ganti foto", "filter-btn");
  const file = el("input"); file.type = "file"; file.accept = "image/*"; file.hidden = true;
  file.onchange = async () => {
    if(!file.files[0]) return;
    try{ await A.db.ref(`cards/${uid}/photo`).set(await A.shrink(file.files[0], 700)); alert("Foto kartu diganti."); }
    catch(err){ fail(err); }
  };
  label.append(file); box.append(pin, label);
  return box;
}
A.on(() => {
  if(A.db && !listening){
    listening = true;
    A.db.ref("cards").on("value", s => { cards = s.val() || {}; drawMembers(); });
  }
  drawProfile(); drawMembers();
});

$("clearChat").onclick = e => {
  const b = e.target;
  if(!b.dataset.sure){ b.dataset.sure = 1; b.textContent = "Yakin? Klik lagi untuk hapus semua"; setTimeout(() => { delete b.dataset.sure; b.textContent = "Hapus semua chat"; }, 4000); return; }
  delete b.dataset.sure; b.textContent = "Hapus semua chat";
  A.db.ref("messages").remove().then(() => alert("Semua chat sudah dihapus."), err => alert("Gagal: " + err.code));
};
})();