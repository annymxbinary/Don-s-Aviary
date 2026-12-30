/* ================= RUANG OBROLAN ================= */
(() => {
const store = {
  get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
  set(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
};

document.body.insertAdjacentHTML("beforeend", `
  <button class="chat-open" id="chatOpen" aria-expanded="false" aria-controls="chatPanel">Obrolan</button>
  <section class="chat-panel" id="chatPanel" aria-label="Obrolan umum" hidden>
    <header class="chat-head">
      <h2>Obrolan umum</h2>
      <div>
        <button id="chatLogout" title="Keluar akun" aria-label="Keluar akun" hidden>⎋</button>
        <button id="chatFull" aria-label="Layar penuh" title="Layar penuh">⛶</button>
        <button id="chatClose" aria-label="Tutup obrolan">✕</button>
      </div>
    </header>
    <div class="chat-list" id="chatList" aria-live="polite"></div>
    <p class="chat-status" id="chatStatus"></p>
    <div class="chat-replybar" id="chatReplyBar" hidden>
      <div><b id="replyName"></b><span id="replyText"></span></div>
      <button type="button" id="replyCancel" aria-label="Batal balas">✕</button>
    </div>
    <button type="button" class="chat-google" id="chatLogin">Masuk dengan Google</button>
    <form class="chat-form" id="chatForm">
      <input id="chatText" maxlength="300" placeholder="Tulis pesan" autocomplete="off" aria-label="Tulis pesan">
      <button id="chatSend" aria-label="Kirim">↑</button>
    </form>
  </section>`);

const $ = id => document.getElementById(id);
const panel = $("chatPanel"), list = $("chatList"), status = $("chatStatus");
const openBtn = $("chatOpen"), loginBtn = $("chatLogin"), chatForm = $("chatForm");
const A = window.Aviary;
let ref = null;
let messages = {}, connected = false;
let replyTo = null, historyLoaded = false;
const nodes = new Map();   // elemen pesan yang sudah dibuat

function showView(){
  const u = A.user, named = !!A.profile, muted = A.muted();
  loginBtn.hidden = !!u && named;
  loginBtn.textContent = u ? "Pilih nama di Profil dulu" : "Masuk dengan Google";
  chatForm.hidden = !u || !named;
  $("chatLogout").hidden = !u;
  $("chatText").disabled = muted;
  $("chatText").placeholder = muted ? `Di-mute s.d. ${A.when(A.mute)}` : "Tulis pesan";
  $("chatReplyBar").hidden = chatForm.hidden || !replyTo;
}

function setReply(target){
  replyTo = target;
  $("chatReplyBar").hidden = !target;
  if(!target) return;
  $("replyName").textContent = `Membalas ${target.name}`;
  $("replyText").textContent = target.text;
  $("chatText").focus();
}
$("replyCancel").addEventListener("click", () => setReply(null));

function jumpTo(id){
  const el = nodes.get(id);
  if(!el) return;
  el.scrollIntoView({ block:"center", behavior:"smooth" });
  el.classList.remove("flash");
  void el.offsetWidth;          // ulangi animasi sorot
  el.classList.add("flash");
}

function createMessage(key, m){
  const item = document.createElement("div");
  item.className = "chat-msg";
  const meta = document.createElement("small");
  const jam = new Date(m.time).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"});
  meta.textContent = `${m.name} · ${jam}`;
  const avatar = A.profiles[m.uid]?.photo || m.photo;
  if(avatar){
    const photo = document.createElement("img");
    photo.src = avatar; photo.alt = ""; photo.referrerPolicy = "no-referrer";
    meta.prepend(photo);
  }

  const row = document.createElement("div");
  row.className = "chat-row";
  const bubble = document.createElement("div");
  bubble.className = "chat-bubble";
  bubble.title = `${m.name} · ${jam}`;
  if(m.reply){
    const quote = document.createElement("button");
    quote.type = "button";
    quote.className = "chat-quote";
    const who = document.createElement("b"), what = document.createElement("span");
    who.textContent = m.reply.name;
    what.textContent = m.reply.text;
    quote.append(who, what);
    quote.addEventListener("click", () => jumpTo(m.reply.id));
    bubble.appendChild(quote);
  }
  const text = document.createElement("p");
  text.textContent = m.text;              // textContent: aman dari kode sisipan
  bubble.appendChild(text);

  const reply = () => A.profile && setReply({ id:key, name:m.name, text:Array.from(m.text).slice(0,80).join("") });
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "chat-reply";
  btn.textContent = "↩";
  btn.setAttribute("aria-label", `Balas pesan ${m.name}`);
  btn.addEventListener("click", reply);
  row.append(bubble, btn);
  if(A.admin){
    const del = document.createElement("button");
    del.type = "button"; del.className = "chat-reply"; del.textContent = "🗑"; del.setAttribute("aria-label","Hapus pesan");
    del.addEventListener("click", () => A.db.ref("messages/" + key).remove());
    row.append(del);
  }
  item.append(meta, row);

  /* geser ke kanan untuk membalas (layar sentuh) */
  let startX = 0, startY = 0, dx = 0;
  item.addEventListener("touchstart", e => {
    startX = e.touches[0].clientX; startY = e.touches[0].clientY; dx = 0;
  }, { passive:true });
  item.addEventListener("touchmove", e => {
    const x = e.touches[0].clientX - startX, y = e.touches[0].clientY - startY;
    dx = x > 0 && x > Math.abs(y) * 1.5 ? Math.min(x, 70) : 0;
    row.style.transform = `translateX(${dx}px)`;
  }, { passive:true });
  const release = () => {
    row.style.transform = "";
    if(dx > 50) reply();
    dx = 0;
  };
  item.addEventListener("touchend", release);
  item.addEventListener("touchcancel", () => { dx = 0; release(); });
  item.addEventListener("animationend", () => item.classList.remove("new","flash"));
  return item;
}

function render(){
  const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  const oldTop = list.scrollTop;
  const keys = Object.keys(messages).sort().slice(-100).filter(k => messages[k] && messages[k].text);
  let previous = null, hasNew = false;
  const items = keys.map(k => {
    const m = messages[k];
    let item = nodes.get(k);
    if(!item){
      item = createMessage(k, m);
      nodes.set(k, item);
      if(historyLoaded){ item.classList.add("new"); hasNew = true; }
    }
    item.classList.toggle("mine", !!A.user && m.uid === A.user.uid);
    /* nama & jam hanya di pesan pertama dari orang yang sama */
    const sender = m.uid || m.name;
    item.classList.toggle("grouped", sender === previous);
    previous = sender;
    return item;
  });
  nodes.forEach((_, k) => { if(!keys.includes(k)) nodes.delete(k); });
  if(!items.length){
    const p = document.createElement("p");
    p.className = "chat-empty";
    p.textContent = "Belum ada pesan. Sapa duluan!";
    items.push(p);
  }
  list.replaceChildren(...items);
  list.scrollTop = nearBottom ? list.scrollHeight : oldTop;
  if(nearBottom && hasNew) list.scrollTo({ top:list.scrollHeight, behavior:"smooth" });
}

/* dengarkan pesan hanya jika login dan tidak diblokir */
let listening = "";
function sync(){
  const want = A.user && !A.banned() ? A.user.uid : "";
  if(want !== listening){
    if(ref) ref.off();
    ref = null; messages = {}; historyLoaded = false; listening = want;
    if(want){
      ref = A.db.ref("messages").limitToLast(100);
      ref.on("value", snap => { messages = snap.val() || {}; render(); historyLoaded = true; },
        () => { listening = ""; status.textContent = "Obrolan tidak bisa dimuat."; });
    }
  }
  /* gambar ulang supaya foto & tombol admin ikut berubah */
  const old = historyLoaded; historyLoaded = false; nodes.clear(); render(); historyLoaded = old;
  if(!A.user) setReply(null);
  if(A.banned() && !panel.hidden) toggle(false);
  showView(); showCooldown();
}
A.on(sync);

loginBtn.addEventListener("click", () => {
  if(!A.db) return;
  if(!A.user) return A.login();
  toggle(false);
  document.getElementById("navProfile").click();
});
$("chatLogout").addEventListener("click", () => firebase.auth().signOut());
$("chatFull").addEventListener("click", () => {
  const box = () => {
    const r = panel.getBoundingClientRect();
    return { top:`${r.top}px`, left:`${r.left}px`, width:`${r.width}px`, height:`${r.height}px`,
             right:"auto", bottom:"auto", borderRadius:getComputedStyle(panel).borderRadius };
  };
  const from = box();
  panel.classList.toggle("full");
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches)
    panel.animate([from, box()], { duration:380, easing:"cubic-bezier(.22,.8,.24,1)" });
  list.scrollTop = list.scrollHeight;
});

function send(text, reply){
  const id = A.db.ref("messages").push().key;
  const time = firebase.database.ServerValue.TIMESTAMP;
  const message = { uid:A.user.uid, name:A.profile.name, text, time };
  if(reply) message.reply = reply;
  return A.db.ref().update({ [`messages/${id}`]: message, [`users/${A.user.uid}/lastSent`]: time });
}

let closeTimer;
function toggle(open){
  clearTimeout(closeTimer);
  if(open && A.banned()){
    openBtn.textContent = `Diblokir s.d. ${A.when(A.ban)}`;
    setTimeout(() => openBtn.textContent = "Obrolan", 4000);
    return;
  }
  openBtn.setAttribute("aria-expanded", open);
  if(open){
    panel.classList.remove("closing");
    panel.hidden = false;
    openBtn.hidden = true;
    showView(); list.scrollTop = list.scrollHeight;
    return;
  }
  panel.classList.add("closing");
  closeTimer = setTimeout(() => {
    panel.hidden = true;
    panel.classList.remove("closing");
    openBtn.hidden = false;
  }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200);
}
openBtn.addEventListener("click", () => toggle(true));
$("chatClose").addEventListener("click", () => toggle(false));
panel.addEventListener("keydown", e => {
  if(e.key !== "Escape") return;
  if(replyTo) setReply(null); else toggle(false);
});

/* ---------- cooldown 3 detik ---------- */
const COOLDOWN = 3000, SENT_KEY = "aviary-chat-terakhir";
const sendBtn = $("chatSend");
let cooldownTimer;
const remaining = () => A.admin ? 0 : Math.max(0, COOLDOWN - (Date.now() - Number(store.get(SENT_KEY) || 0)));
function showCooldown(){
  clearTimeout(cooldownTimer);
  const left = remaining();
  sendBtn.disabled = left > 0;
  sendBtn.textContent = left > 0 ? Math.ceil(left / 1000) : "↑";
  if(left > 0) cooldownTimer = setTimeout(showCooldown, left % 1000 || 1000);
}

chatForm.addEventListener("submit", async e => {
  e.preventDefault();
  const input = $("chatText"), text = input.value.trim();
  if(!A.profile || A.muted() || !text || remaining() > 0) return;   // teks tetap ada, kirim setelah hitungan habis
  const reply = replyTo;
  store.set(SENT_KEY, Date.now());
  showCooldown();
  input.value = "";
  setReply(null);
  try{
    await send(text, reply);
    status.textContent = "";
    list.scrollTo({ top:list.scrollHeight, behavior:"smooth" });
  }catch(err){
    input.value = text;
    setReply(reply);
    store.set(SENT_KEY, 0);
    showCooldown();
    status.textContent = "Pesan gagal terkirim. Coba lagi.";
  }
});
showCooldown();
showView();
})();