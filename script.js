/* ========================= DATA (ganti dengan data asli) ========================= */
const heroImages = [
  "https://cdn.discordapp.com/attachments/1579132703373008976/1587847204167622707/image1.png?ex=6b366d72&is=6b351bf2&hm=3bad4f0ec08d8bed6fac9d7214aa2b66a2a5d55af2cbd6b29a8488254b2ef634&",
  "https://cdn.discordapp.com/attachments/1579132703373008976/1587847203509112985/image2.png?ex=6b366d72&is=6b351bf2&hm=f84354213648e2ce61af00a51fc349648088d2c26ba9cbb6ad3d7454918af5ad&",
  "https://cdn.discordapp.com/attachments/1579132703373008976/1587847202989015152/image3.png?ex=6b366d71&is=6b351bf1&hm=cb1fcbc2134d40449fdf48948096518b8e88495656e49a1b0e76f57cf44e2538&",
  "https://cdn.discordapp.com/attachments/1579132703373008976/1587847202502615121/image_4.png?ex=6b366d71&is=6b351bf1&hm=29f3be6ed2ff97bd7b333c3066c132766082df93574260305bad06ff0e0d667a&"
];

const members = Array.from({ length: 20 }, (_, i) => ({
  name: `Member ${i + 1}`,
  photo: `https://picsum.photos/seed/member${i + 1}/300/400`,
  quote: "Tulis pesan atau kata‑kata dari member di sini."
}));

const galleryItems = [
  { src: "https://picsum.photos/seed/g1/900/560", title: "Fotbar Season 1", category: "fotbar" },
  { src: "https://picsum.photos/seed/g2/900/560", title: "Fotbar Anniversary", category: "fotbar" },
  { src: "https://picsum.photos/seed/g3/900/560", title: "Fotbar Akhir Tahun", category: "fotbar" },
  { src: "https://picsum.photos/seed/g4/900/560", title: "Kolaborasi Build", category: "kolaborasi" },
  { src: "https://picsum.photos/seed/g5/900/560", title: "Kolaborasi Event", category: "kolaborasi" },
  { src: "https://picsum.photos/seed/g6/900/560", title: "Kolaborasi Komunitas", category: "kolaborasi" },
  { src: "https://picsum.photos/seed/g7/900/560", title: "Personal Shot 1", category: "personal" },
  { src: "https://picsum.photos/seed/g8/900/560", title: "Personal Shot 2", category: "personal" },
  { src: "https://picsum.photos/seed/g9/900/560", title: "Personal Shot 3", category: "personal" }
];

/* ========================= DARK MODE ========================= */
const root = document.documentElement;
const themeToggle = document.getElementById("themeToggle");
function setTheme(t){
  root.setAttribute("data-theme", t);
  themeToggle.textContent = t === "dark" ? "Light" : "Dark";
}
setTheme(localStorage.getItem("aviary-theme-pilihan") || "dark");
themeToggle.addEventListener("click", () => {
  const apply = () => {
  const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
  setTheme(next);
  localStorage.setItem("aviary-theme-pilihan", next);
  };
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
  if(!document.startViewTransition){        // browser lama: pudar halus
    root.classList.add("theme-fade");
    apply();
    setTimeout(() => root.classList.remove("theme-fade"), 500);
    return;
  }
  /* tema baru melebar melingkar dari tombol */
  const r = themeToggle.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(apply).ready.then(() => root.animate(
    { clipPath:[`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
    { duration:600, easing:"ease-in-out", pseudoElement:"::view-transition-new(root)" }
  ));
});

/* ========================= RANDOM HERO ========================= */
const randomHero = heroImages[Math.floor(Math.random()*heroImages.length)];
document.getElementById("heroBg").style.backgroundImage = `url("${randomHero}")`;

/* ========================= PARTICLES ========================= */
const particles = document.getElementById("particles");
for(let i=0;i<22;i++){
  const p=document.createElement("span");
  const size=3+Math.random()*6;
  p.style.width=`${size}px`;
  p.style.height=`${size*2.4}px`;
  p.style.left=`${Math.random()*100}%`;
  p.style.animationDuration=`${8+Math.random()*10}s`;
  p.style.animationDelay=`${Math.random()*10}s`;
  particles.appendChild(p);
}

/* ========================= RENDER MEMBERS ========================= */
const membersGrid = document.getElementById("membersGrid");
members.forEach((m,i)=>{
  const card=document.createElement("article");
  card.className="member-card reveal";
  card.style.setProperty("--d",`${(i%6)*0.07}s`);
  card.tabIndex=0;
  card.innerHTML=`
    <img class="member-photo" src="${m.photo}" alt="${m.name}" loading="lazy">
    <h3 class="member-name">${m.name}</h3>
    <p class="member-quote"></p>`;
  card.dataset.quote=m.quote;
  membersGrid.appendChild(card);
});

const canHover = window.matchMedia("(hover: hover)").matches;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let typingTimer;

function clearActiveMember(){
  clearInterval(typingTimer);
  document.querySelectorAll(".member-card.active")
    .forEach(c=>c.classList.remove("active"));
}
/* efek mengetik lewat JS, supaya teks panjang tetap turun baris */
function activateMember(card){
  if(card.classList.contains("active")) return;
  clearActiveMember();
  card.classList.add("active");
  const el=card.querySelector(".member-quote");
  const text=card.dataset.quote;
  let n=reduceMotion ? text.length : 0;
  el.textContent=text.slice(0,n);
  typingTimer=setInterval(()=>{
    el.textContent=text.slice(0,++n);
    if(n>=text.length) clearInterval(typingTimer);
  },28);
}
membersGrid.querySelectorAll(".member-card").forEach(card=>{
  if(canHover){
    card.addEventListener("mouseenter",()=>activateMember(card));
    card.addEventListener("mouseleave",clearActiveMember);
  }else{
    card.addEventListener("click",e=>{
      e.stopPropagation();
      if(card.classList.contains("active")) clearActiveMember();
      else activateMember(card);
    });
  }
  card.addEventListener("focus",()=>activateMember(card));
  card.addEventListener("blur",clearActiveMember);
});
if(!canHover) document.addEventListener("click",clearActiveMember);

/* ========================= RENDER GALLERY ========================= */
const galleryGrid = document.getElementById("galleryGrid");
galleryItems.forEach((g,i)=>{
  const item=document.createElement("div");
  item.className="gallery-item reveal";
  item.dataset.category=g.category;
  item.style.setProperty("--d",`${(i%3)*0.1}s`);
  item.innerHTML=`
    <img src="${g.src}" alt="${g.title}" loading="lazy">
    <div class="gallery-caption"><small>${g.category}</small><h3>${g.title}</h3></div>`;
  item.addEventListener("click",()=>openLightbox(g.src));
  galleryGrid.appendChild(item);
});

/* ----- FILTER ----- */
document.querySelectorAll(".filter-btn").forEach(btn=>{
  btn.addEventListener("click",()=>{
    document.querySelector(".filter-btn.active").classList.remove("active");
    btn.classList.add("active");
    const f=btn.dataset.filter;
    galleryGrid.querySelectorAll(".gallery-item").forEach(item=>{
      const show = f==="all" || item.dataset.category===f;
      item.classList.toggle("hide",!show);
    });
  });
});

/* ========================= LIGHTBOX ========================= */
const lightbox=document.getElementById("lightbox");
const lightboxImg=document.getElementById("lightboxImg");
function openLightbox(src){
  lightboxImg.src=src;
  lightbox.classList.add("open");
}
lightbox.addEventListener("click",()=>lightbox.classList.remove("open"));
document.addEventListener("keydown",e=>{
  if(e.key==="Escape") lightbox.classList.remove("open");
});

/* ========================= NAVIGATION ========================= */
const navLinks=document.querySelectorAll(".nav-link");
const indicator=document.getElementById("navIndicator");
const pages=["home","members","gallery","profile","admin"];

function moveIndicator(){
  const active=document.querySelector(".nav-link.active");
  if(!active){ indicator.style.width="0px"; return; }
  indicator.style.left=`${active.offsetLeft}px`;
  indicator.style.width=`${active.offsetWidth}px`;
}
function showPage(id){
  if(!pages.includes(id)) id="home";
  const current=document.querySelector(".page.active");
  const step=current ? pages.indexOf(id)-pages.indexOf(current.id) : 0;
  /* maju: masuk dari kanan, mundur: masuk dari kiri */
  document.documentElement.style.setProperty("--slide-from",`${Math.sign(step)*25}%`);
  document.querySelectorAll(".page")
    .forEach(p=>p.classList.toggle("active",p.id===id));
  navLinks.forEach(l=>l.classList.toggle("active",l.dataset.page===id));
  moveIndicator();
  clearActiveMember();
  window.scrollTo({top:0,behavior:"instant"});
}
document.querySelectorAll("[data-page]").forEach(link=>{
  link.addEventListener("click",e=>{
    e.preventDefault();
    history.pushState(null,"",`#${link.dataset.page}`);
    showPage(link.dataset.page);
  });
});
window.addEventListener("popstate",()=>showPage(location.hash.slice(1)));
window.addEventListener("resize",moveIndicator);
window.addEventListener("load",moveIndicator);
if(document.fonts) document.fonts.ready.then(moveIndicator);
showPage(location.hash.slice(1)||"home");

/* ----- SCROLL TO ABOUT ----- */
document.getElementById("scrollBtn").addEventListener("click",e=>{
  e.preventDefault();
  document.getElementById("about").scrollIntoView({behavior:"smooth"});
});

/* ========================= NAVBAR SCROLL EFFECT ========================= */
function updateNavbar(){
  const nav=document.getElementById("navbar");
  const hero=document.querySelector(".hero");
  const onHome=document.getElementById("home").classList.contains("active");
  nav.classList.toggle("scrolled",window.scrollY>40);
  nav.classList.toggle("on-hero",onHome && window.scrollY<hero.offsetHeight-60);
  moveIndicator();
}
window.addEventListener("scroll",updateNavbar,{passive:true});
window.addEventListener("resize",updateNavbar);
window.addEventListener("popstate",updateNavbar);
document.querySelectorAll("[data-page]").forEach(l=>l.addEventListener("click",updateNavbar));
updateNavbar();

/* ========================= REVEAL ON SCROLL ========================= */
const observer=new IntersectionObserver(entries=>{
  entries.forEach(entry=>{
    if(entry.isIntersecting){
      entry.target.classList.add("show");
      observer.unobserve(entry.target);
    }
  });
}, {threshold:0.18});
document.querySelectorAll(".reveal").forEach(el=>observer.observe(el));

/* ========================= RIAK AIR DI NAVBAR ========================= */
const navbarEl=document.getElementById("navbar");
const SVG_NS="http://www.w3.org/2000/svg";

/* peta pembiasan berbentuk cincin: merah = geser X, hijau = geser Y */
const waterMap=(()=>{
  const S=256,c=document.createElement("canvas");
  c.width=c.height=S;
  const ctx=c.getContext("2d"),img=ctx.createImageData(S,S);
  for(let y=0;y<S;y++) for(let x=0;x<S;x++){
    const dx=(x-S/2)/(S/2),dy=(y-S/2)/(S/2),r=Math.hypot(dx,dy),i=(y*S+x)*4;
    const t=(r-.5)/.5;
    const wave=t>0&&t<1 ? Math.sin(t*Math.PI*2)*Math.sin(t*Math.PI) : 0;
    img.data[i]=128+127*wave*(r?dx/r:0);
    img.data[i+1]=128+127*wave*(r?dy/r:0);
    img.data[i+2]=128;
    img.data[i+3]=255*Math.max(0,Math.min(1,(1-r)*20));
  }
  ctx.putImageData(img,0,0);
  return c.toDataURL();
})();

function svgEl(tag,attrs){
  const el=document.createElementNS(SVG_NS,tag);
  for(const k in attrs) el.setAttribute(k,attrs[k]);
  return el;
}
const waterSvg=svgEl("svg",{width:0,height:0,"aria-hidden":"true"});
waterSvg.style.position="absolute";
document.body.appendChild(waterSvg);
let waterCount=0;

function makeRipple(clientX,clientY){
  const box=navbarEl.getBoundingClientRect();
  const w=box.width,h=box.height,x=clientX-box.left,y=clientY-box.top;
  const maxR=Math.min(Math.max(x,w-x),220);
  const id=`water${++waterCount}`;

  const filter=svgEl("filter",{id,x:0,y:0,width:w,height:h,filterUnits:"userSpaceOnUse",primitiveUnits:"userSpaceOnUse","color-interpolation-filters":"sRGB"});
  const flood=svgEl("feFlood",{"flood-color":"rgb(128,128,128)",result:"flat"});
  const image=svgEl("feImage",{href:waterMap,x,y,width:1,height:1,preserveAspectRatio:"none",result:"ring"});
  const merge=svgEl("feMerge",{result:"map"});
  merge.append(svgEl("feMergeNode",{in:"flat"}),svgEl("feMergeNode",{in:"ring"}));
  const disp=svgEl("feDisplacementMap",{in:"SourceGraphic",in2:"map",scale:0,xChannelSelector:"R",yChannelSelector:"G"});
  filter.append(flood,image,merge,disp);
  waterSvg.appendChild(filter);

  const layer=document.createElement("span");
  layer.className="water-layer";
  layer.style.backdropFilter=`url(#${id})`;
  const ring=document.createElement("span");
  ring.className="water-ring";
  layer.appendChild(ring);
  navbarEl.appendChild(layer);

  const start=performance.now(),duration=550;
  (function frame(now){
    const p=Math.min(Math.max((now-start)/duration,0),1);
    const r=8+(maxR-8)*(1-Math.pow(1-p,2.4));
    const fade=1-p;
    [image,ring].forEach((el,i)=>{
      const set=(k,v)=>i ? el.style[k]=`${v}px` : el.setAttribute(k,v);
      set(i?"left":"x",x-r); set(i?"top":"y",y-r);
      set("width",r*2); set("height",r*2);
    });
    disp.setAttribute("scale",14*fade);
    ring.style.opacity=fade*.55;
    if(p<1) requestAnimationFrame(frame);
    else { layer.remove(); filter.remove(); }
  })(start);
}

navbarEl.addEventListener("pointerdown",e=>{
  if(reduceMotion) return;
  makeRipple(e.clientX,e.clientY);
  /* kaca ikut "membal" seperti permukaan air */
  navbarEl.animate(
    [{scale:"1"},{scale:".995 .98"},{scale:"1"}],
    {duration:280,easing:"ease-out"}
  );
});

/* ========================= MUAT FOTO LEBIH DULU ========================= */
window.addEventListener("load",()=>{
  const queue=[...members.map(m=>m.photo),...galleryItems.map(g=>g.src)];
  /* satu per satu, supaya tidak mengganggu halaman yang sedang dibuka */
  function next(){
    const src=queue.shift();
    if(!src) return;
    const img=new Image();
    img.onload=img.onerror=next;
    img.src=src;
  }
  setTimeout(()=>{ next(); next(); next(); },600);
});