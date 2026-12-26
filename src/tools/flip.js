// A PDF as a book whose pages really turn. One web page that holds everything, so it also works as a file of its own.
import { drawPage, openPdf } from "./pdf.js";
import { asData, toBlob } from "./use.js";

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const CSS = `*{box-sizing:border-box;margin:0}html,body{height:100%;overflow:hidden;background:var(--desk);color:var(--ink);font:500 13px/1.4 system-ui,sans-serif;user-select:none;-webkit-user-select:none}
#room{position:fixed;inset:0 0 46px;display:grid;place-items:center;perspective:2600px;touch-action:pan-y;cursor:grab}#book{position:relative;transform-style:preserve-3d;transition:transform .55s cubic-bezier(.3,.7,.2,1)}
.leaf{position:absolute;top:0;transform-style:preserve-3d;transform-origin:left center;transition:transform .72s cubic-bezier(.35,.05,.2,1)}.leaf.pull{transition:none}
.side{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;background:#fff;overflow:hidden;box-shadow:0 1px 10px #0003}.side img{width:100%;height:100%;display:block;object-fit:contain;pointer-events:none}
.side.b{transform:rotateY(180deg)}.side:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,#0004,#0001 5%,#0000 14%)}.side.b:after{background:linear-gradient(270deg,#0004,#0001 5%,#0000 14%)}
.one .side:after{background:linear-gradient(90deg,#0002,#0000 6%)}
#bar{position:fixed;inset:auto 0 0;height:46px;display:flex;align-items:center;justify-content:center;gap:8px;padding:0 12px}#bar button{width:32px;height:32px;border:0;border-radius:50%;background:var(--btn);color:inherit;font:600 15px system-ui;cursor:pointer}#bar button:disabled{opacity:.35}#bar input{width:min(38vw,260px);accent-color:var(--ink)}#at{min-width:62px;text-align:center;font-variant-numeric:tabular-nums}`;
const JS = `const P=JSON.parse(document.getElementById("p").textContent),R=P.r,n=P.l.length,book=document.getElementById("book"),room=document.getElementById("room"),bar=document.getElementById("go"),at=document.getElementById("at"),prev=document.getElementById("a"),next=document.getElementById("b");let two,W,H,leaves=[],k=0,page=0,drag=null;
const side=(i,c)=>{const s=document.createElement("div");s.className="side "+c;if(P.l[i]){const m=new Image();m.src=P.l[i];m.alt="Page "+(i+1);s.append(m)}return s};
function build(){const w=room.clientWidth-24,h=room.clientHeight-24;two=w>h*R*1.35&&n>1;H=Math.min(h,(two?w/2:w)/R);W=H*R;book.className=two?"":"one";book.style.width=(two?W*2:W)+"px";book.style.height=H+"px";book.replaceChildren();leaves=[];const m=two?Math.ceil(n/2):n;for(let i=0;i<m;i++){const l=document.createElement("div");l.className="leaf";l.style.cssText="width:"+W+"px;height:"+H+"px;left:"+(two?W:0)+"px";l.append(side(two?i*2:i,"f"),side(two?i*2+1:-1,"b"));book.append(l);leaves.push(l)}k=two?Math.floor((page+1)/2):page;lay()}
const most=()=>two?leaves.length:leaves.length-1;
function lay(){leaves.forEach((l,i)=>{const o=i<k;l.style.transform="rotateY("+(o?-180:0)+"deg)";l.style.zIndex=o?i+1:leaves.length-i;l.style.visibility=Math.abs(i-k)>3?"hidden":"visible"});page=two?Math.min(n-1,Math.max(0,k*2-1)):k;const last=two&&k===leaves.length&&n%2===0,shut=two&&(k===0||last);book.style.transform=shut?"translateX("+(k===0?-W/2:W/2)+"px)":"none";at.textContent=two&&!shut&&page+1<n?(page+1)+"–"+(page+2)+" / "+n:(page+1)+" / "+n;bar.max=most();bar.value=k;prev.disabled=k===0;next.disabled=k>=most()}
function to(x){x=Math.max(0,Math.min(most(),x));if(x===k)return lay();const l=leaves[Math.min(x,k)];k=x;lay();if(l){l.style.zIndex=9999;setTimeout(lay,740)}}
const pos=(e)=>e.clientX;room.addEventListener("pointerdown",(e)=>{const r=book.getBoundingClientRect(),right=pos(e)>r.left+r.width/2;drag={x:pos(e),y:e.clientY,right,moved:false}});
room.addEventListener("pointermove",(e)=>{if(!drag)return;const d=pos(e)-drag.x;if(!drag.moved&&Math.abs(d)<8)return;drag.moved=true;const fw=d<0,l=leaves[fw?k:k-1];if(!l||(fw&&k>=most()))return;if(drag.l&&drag.l!==l){drag.l.classList.remove("pull");lay()}drag.l=l;drag.fw=fw;const q=Math.min(1,Math.abs(d)/(W*(two?1.6:.9)));drag.q=q;l.classList.add("pull");l.style.zIndex=9999;l.style.transform="rotateY("+(fw?-180*q:-180*(1-q))+"deg)"});
const up=(e)=>{const d=drag;drag=null;if(!d)return;if(d.l){d.l.classList.remove("pull");void d.l.offsetWidth;if(d.q>.18)to(k+(d.fw?1:-1));else lay();return}if(!d.moved&&e.type==="pointerup")to(k+(d.right?1:-1))};room.addEventListener("pointerup",up);room.addEventListener("pointercancel",up);room.addEventListener("pointerleave",up);
prev.onclick=()=>to(k-1);next.onclick=()=>to(k+1);bar.oninput=()=>to(+bar.value);addEventListener("keydown",(e)=>{if(/^(ArrowRight|PageDown| )$/.test(e.key))to(k+1);else if(/^(ArrowLeft|PageUp)$/.test(e.key))to(k-1);else if(e.key==="Home")to(0);else if(e.key==="End")to(most());else if(e.key==="Escape")parent.postMessage("flip-close","*")});let t;addEventListener("resize",()=>{clearTimeout(t);t=setTimeout(build,120)});build();window.focus();`;
/** pics: pictures as data addresses. tone: "light", "dark" or "wood" */
export function flipHtml(pics, ratio, title, tone = "light") {
  const [desk, ink, btn] = { light: ["#dfe3d6", "#14170f", "#fff"], dark: ["#15170f", "#f3f5ec", "#ffffff22"], wood: ["repeating-linear-gradient(92deg,#8a5a34 0 34px,#835330 34px 36px,#92613a 36px 80px,#87572f 80px 82px)", "#fff", "#0005"] }[tone];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>:root{--desk:${desk};--ink:${ink};--btn:${btn}}${CSS}</style></head><body><div id="room"><div id="book"></div></div><div id="bar"><button id="a" aria-label="Page before">‹</button><input id="go" type="range" min="0" aria-label="Page"><button id="b" aria-label="Next page">›</button><span id="at"></span></div><script id="p" type="application/json">${JSON.stringify({ r: ratio, l: pics }).replace(/</g, "\\u003c")}</script><script>${JS}</script></body></html>`;
}
export const MOST = 80;
/** A PDF file → { pics, ratio, cut } */
export async function flipPics(file, { step, signal }) {
  const pdf = await openPdf(file), doc = pdf.doc, n = Math.min(MOST, doc.numPages), pics = []; let ratio = 0.707; const wide = n > 40 ? 900 : 1150;
  for (let i = 1; i <= n; i++) { await step((i - 1) / n, `Page ${i} of ${n}`); const { canvas: c, view } = await drawPage(doc, i, wide, { signal }); if (i === 1) ratio = view.width / view.height; pics.push(await asData(await toBlob(c, "image/jpeg", 0.8))); c.width = 0; }
  const all = doc.numPages; pdf.close(); return { pics, ratio, cut: all > n ? all : 0 };
}
