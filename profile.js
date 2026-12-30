/* Profil lengkap, halaman Members, Discord, dan clear chat */
(() => {
const A = window.Aviary, $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if(text) e.textContent = text; if(cls) e.className = cls; return e; };
const skin = p => p.mc && p.platform !== "Bedrock" ? `https://mc-heads.net/body/${encodeURIComponent(p.mc)}/120` : "";
const note = t => $("profileNote").textContent = t;
let mine = "", all = "", discordName = "";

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

$("detailSave").onclick = async () => {
  if(!A.profile) return note("Simpan nama dulu.");
  const clean = id => $(id).value.trim().replace(/^@/, "") || null;
  try{
    await A.db.ref(`profiles/${A.user.uid}`).update({
      mc:clean("mcName"), platform:$("mcPlatform").value, bio:$("bio").value.trim() || null,
      tiktok:clean("tiktok"), instagram:clean("instagram") });
    note("Profil tersimpan.");
  }catch(e){ note("Gagal menyimpan. Username hanya boleh huruf, angka, titik, dan _."); }
};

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
  const now = JSON.stringify(A.profiles);
  if(now === all) return;
  all = now; clearActiveMember();
  const grid = $("membersGrid"); grid.replaceChildren();
  Object.values(A.profiles).sort((a, b) => a.name.localeCompare(b.name)).forEach(p => {
    const card = el("article", "", "member-card"); card.tabIndex = 0;
    const img = el("img", "", "member-photo"); img.alt = p.name; img.loading = "lazy";
    img.src = p.photo || skin(p) || "https://mc-heads.net/body/MHF_Steve/200";
    card.dataset.quote = [p.bio || "Belum ada kata-kata.", p.mc && `⛏ ${p.mc} (${p.platform})`, p.discord && `Discord: ${p.discord}`].filter(Boolean).join("\n");
    const links = el("div", "", "member-links");
    [["TikTok", p.tiktok, "https://www.tiktok.com/@"], ["Instagram", p.instagram, "https://www.instagram.com/"]].forEach(([label, id, url]) => {
      if(!id) return;
      const a = el("a", label); a.href = url + id; a.target = "_blank"; a.rel = "noopener"; a.onclick = e => e.stopPropagation(); links.append(a);
    });
    card.append(img, el("h3", p.name + (p.admin ? " ★" : ""), "member-name"), el("p", "", "member-quote"), links);
    if(matchMedia("(hover: hover)").matches){ card.onmouseenter = () => activateMember(card); card.onmouseleave = clearActiveMember; }
    else card.onclick = e => { e.stopPropagation(); card.classList.contains("active") ? clearActiveMember() : activateMember(card); };
    card.onfocus = () => activateMember(card);
    grid.append(card);
  });
}
A.on(() => { drawProfile(); drawMembers(); });

$("clearChat").onclick = e => {
  const b = e.target;
  if(!b.dataset.sure){ b.dataset.sure = 1; b.textContent = "Yakin? Klik lagi untuk hapus semua"; setTimeout(() => { delete b.dataset.sure; b.textContent = "Hapus semua chat"; }, 4000); return; }
  delete b.dataset.sure; b.textContent = "Hapus semua chat";
  A.db.ref("messages").remove().then(() => alert("Semua chat sudah dihapus."), err => alert("Gagal: " + err.code));
};
})();
