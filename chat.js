/* ================= RUANG OBROLAN ================= */
(() => {
/* Tempel URL Realtime Database Firebase di sini, contoh:
   "https://nama-proyek-default-rtdb.asia-southeast1.firebasedatabase.app"
   Kalau kosong: mode demo (pesan hanya terlihat di browser ini). */
const DATABASE_URL = "https://dons-aviary-default-rtdb.asia-southeast1.firebasedatabase.app/";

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
    <form class="chat-form" id="chatForm">
      <input id="chatText" maxlength="300" placeholder="Tulis pesan" autocomplete="off" aria-label="Tulis pesan">
      <button aria-label="Kirim">↑</button>
    </form>
  </section>`);

const $ = id => document.getElementById(id);
const panel = $("chatPanel"), list = $("chatList"), status = $("chatStatus");
const openBtn = $("chatOpen"), joinForm = $("chatJoin"), chatForm = $("chatForm");
let name = store.get(NAME_KEY) || "";
let messages = {}, connected = false;

function showView(){
  joinForm.hidden = !!name;
  list.hidden = chatForm.hidden = !name;
  if(!panel.hidden) (name ? $("chatText") : $("chatName")).focus();
}

function render(){
  const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  list.textContent = "";
  const keys = Object.keys(messages).sort().slice(-100);
  if(!keys.length){
    const p = document.createElement("p");
    p.className = "chat-empty";
    p.textContent = "Belum ada pesan. Sapa duluan!";
    list.appendChild(p);
  }
  keys.forEach(k => {
    const m = messages[k];
    if(!m || !m.text) return;
    const item = document.createElement("div");
    item.className = "chat-msg" + (m.name === name ? " mine" : "");
    const meta = document.createElement("small");
    const jam = new Date(m.time).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"});
    meta.textContent = `${m.name} · ${jam}`;
    const text = document.createElement("p");
    text.textContent = m.text;              // textContent: aman dari kode sisipan
    item.append(meta, text);
    list.appendChild(item);
  });
  if(nearBottom) list.scrollTop = list.scrollHeight;
}

function loadDemo(){
  try{ messages = JSON.parse(store.get(DEMO_KEY)) || {}; }catch(e){ messages = {}; }
  render();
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
  };
  source.addEventListener("put", apply);
  source.addEventListener("patch", apply);
  source.onopen = () => status.textContent = "";
  source.onerror = () => status.textContent = "Koneksi terputus, mencoba lagi…";
}

async function send(text){
  if(!db){
    loadDemo();
    messages[`${Date.now()}-${Math.random().toString(36).slice(2,6)}`] = { name, text, time: Date.now() };
    store.set(DEMO_KEY, JSON.stringify(messages));
    render();
    return;
  }
  const res = await fetch(`${db}/messages.json`, {
    method: "POST",
    body: JSON.stringify({ name, text, time: { ".sv": "timestamp" } })
  });
  if(!res.ok) throw new Error(res.status);
}

function toggle(open){
  panel.hidden = !open;
  openBtn.hidden = open;
  openBtn.setAttribute("aria-expanded", open);
  if(open){ connect(); showView(); list.scrollTop = list.scrollHeight; }
}
openBtn.addEventListener("click", () => toggle(true));
$("chatClose").addEventListener("click", () => toggle(false));
panel.addEventListener("keydown", e => { if(e.key === "Escape") toggle(false); });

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

let lastSent = 0;
chatForm.addEventListener("submit", async e => {
  e.preventDefault();
  const input = $("chatText"), text = input.value.trim();
  if(!text || Date.now() - lastSent < 1500) return;   // jeda anti-spam ringan
  lastSent = Date.now();
  input.value = "";
  try{
    await send(text);
    status.textContent = db ? "" : status.textContent;
    list.scrollTop = list.scrollHeight;
  }catch(err){
    input.value = text;
    status.textContent = "Pesan gagal terkirim. Coba lagi.";
  }
});
showView();
})();