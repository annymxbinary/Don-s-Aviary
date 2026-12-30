/* ================= RUANG OBROLAN ================= */
(() => {
/* URL database diatur di config.js */
const DATABASE_URL = window.AVIARY_DB_URL || "";

const db = DATABASE_URL.replace(/\/$/, "");
const NAME_KEY = "aviary-nama", DEMO_KEY = "aviary-chat-demo";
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
        <button id="chatRename" title="Ganti nama" aria-label="Ganti nama">⋯</button>
        <button id="chatClose" aria-label="Tutup obrolan">✕</button>
      </div>
    </header>
    <form class="chat-join" id="chatJoin">
      <p>Isi nama dulu untuk ikut ngobrol.</p>
      <input id="chatName" maxlength="20" placeholder="Nama kamu" autocomplete="nickname" required>
      <button class="chat-enter">Masuk obrolan</button>
    </form>
    <div class="chat-list" id="chatList" aria-live="polite"></div>
    <p class="chat-status" id="chatStatus"></p>
    <div class="chat-replybar" id="chatReplyBar" hidden>
      <div><b id="replyName"></b><span id="replyText"></span></div>
      <button type="button" id="replyCancel" aria-label="Batal balas">✕</button>
    </div>
    <form class="chat-form" id="chatForm">
      <input id="chatText" maxlength="300" placeholder="Tulis pesan" autocomplete="off" aria-label="Tulis pesan">
      <button id="chatSend" aria-label="Kirim">↑</button>
    </form>
  </section>`);

const $ = id => document.getElementById(id);
const panel = $("chatPanel"), list = $("chatList"), status = $("chatStatus");
const openBtn = $("chatOpen"), joinForm = $("chatJoin"), chatForm = $("chatForm");
let name = store.get(NAME_KEY) || "";
let messages = {}, connected = false;
let replyTo = null, historyLoaded = false;
const nodes = new Map();   // elemen pesan yang sudah dibuat

function showView(){
  joinForm.hidden = !!name;
  list.hidden = chatForm.hidden = !name;
  $("chatReplyBar").hidden = !name || !replyTo;
  if(!panel.hidden) (name ? $("chatText") : $("chatName")).focus();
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

  const reply = () => setReply({ id:key, name:m.name, text:Array.from(m.text).slice(0,80).join("") });
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "chat-reply";
  btn.textContent = "↩";
  btn.setAttribute("aria-label", `Balas pesan ${m.name}`);
  btn.addEventListener("click", reply);
  row.append(bubble, btn);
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
    item.classList.toggle("mine", m.name === name);
    /* nama & jam hanya di pesan pertama dari orang yang sama */
    item.classList.toggle("grouped", m.name === previous);
    previous = m.name;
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

function loadDemo(){
  try{ messages = JSON.parse(store.get(DEMO_KEY)) || {}; }catch(e){ messages = {}; }
  render();
  historyLoaded = true;
}

/* sambungkan hanya saat obrolan pertama kali dibuka */
function connect(){
  if(connected) return;
  connected = true;
  if(!db){
    status.textContent = "Mode demo: pesan hanya tersimpan di browser ini.";
    loadDemo();
    window.addEventListener("storage", e => { if(e.key === DEMO_KEY) loadDemo(); });
    return;
  }
  render();
  const source = new EventSource(`${db}/messages.json?orderBy="$key"&limitToLast=100`);
  const apply = e => {
    const { path, data } = JSON.parse(e.data);
    if(path === "/"){
      if(e.type === "put") messages = data || {};
      else Object.assign(messages, data);
    }else{
      const key = path.split("/")[1];
      if(data === null) delete messages[key];
      else if(path.split("/").length === 2) messages[key] = data;
    }
    render();
    historyLoaded = true;
  };
  source.addEventListener("put", apply);
  source.addEventListener("patch", apply);
  source.onopen = () => status.textContent = "";
  source.onerror = () => status.textContent = "Koneksi terputus, mencoba lagi…";
}

async function send(text, reply){
  if(!db){
    loadDemo();
    messages[`${Date.now()}-${Math.random().toString(36).slice(2,6)}`] = { name, text, time: Date.now(), ...(reply && { reply }) };
    store.set(DEMO_KEY, JSON.stringify(messages));
    render();
    return;
  }
  const res = await fetch(`${db}/messages.json`, {
    method: "POST",
    body: JSON.stringify({ name, text, time: { ".sv": "timestamp" }, ...(reply && { reply }) })
  });
  if(!res.ok) throw new Error(res.status);
}

let closeTimer;
function toggle(open){
  clearTimeout(closeTimer);
  openBtn.setAttribute("aria-expanded", open);
  if(open){
    panel.classList.remove("closing");
    panel.hidden = false;
    openBtn.hidden = true;
    connect(); showView(); list.scrollTop = list.scrollHeight;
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

joinForm.addEventListener("submit", e => {
  e.preventDefault();
  const value = $("chatName").value.trim();
  if(!value) return;
  name = value;
  store.set(NAME_KEY, name);
  showView();
  render();
  list.scrollTop = list.scrollHeight;
});
$("chatRename").addEventListener("click", () => {
  $("chatName").value = name;
  name = "";
  showView();
});

/* ---------- cooldown 3 detik ---------- */
const COOLDOWN = 3000, SENT_KEY = "aviary-chat-terakhir";
const sendBtn = $("chatSend");
let cooldownTimer;
const remaining = () => Math.max(0, COOLDOWN - (Date.now() - Number(store.get(SENT_KEY) || 0)));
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
  if(!text || remaining() > 0) return;   // teks tetap ada, kirim setelah hitungan habis
  const reply = replyTo;
  store.set(SENT_KEY, Date.now());
  showCooldown();
  input.value = "";
  setReply(null);
  try{
    await send(text, reply);
    if(db) status.textContent = "";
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