(()=>{
"use strict";

const init=()=>{
 const header=document.querySelector("header");
 const toggle=document.getElementById("mobileMenuToggle");
 const menu=document.getElementById("mobileMenu");
 const lang=document.getElementById("lang");

 if(!header||!toggle||!menu)return;

 const ids=["directory","kinshipButton","back","plus","minus","fit"];
 const buttons=ids.map(id=>document.getElementById(id));

 if(buttons.some(b=>!b))return;

 const markers=buttons.map(b=>{
  const marker=document.createComment("mobile-menu:"+b.id);
  b.parentNode.insertBefore(marker,b);
  return marker;
 });

 const status=document.getElementById("status");
 const statusMarker=document.createComment("mobile-menu:status");

 if(status)status.parentNode.insertBefore(statusMarker,status);

 const media=window.matchMedia("(max-width:800px)");

 const zoomGroup=document.createElement("div");
 zoomGroup.className="mobile-zoom-controls";
 zoomGroup.setAttribute("role","group");

 const originalZoom=buttons.slice(3).map(b=>({
  html:b.innerHTML,
  title:b.getAttribute("title"),
  aria:b.getAttribute("aria-label")
 }));

 const isEnglish=()=>lang?.value==="en";

 const updateToggle=()=>{
  const opening=!menu.hidden;
  const en=isEnglish();

  toggle.textContent=opening?"\u2715":"\u2630";
  toggle.setAttribute("aria-expanded",String(opening));

  toggle.setAttribute("aria-label",
   en
    ?(opening?"Close menu":"Open menu")
    :(opening
      ?"\u0417\u0430\u043a\u0440\u044b\u0442\u044c \u043c\u0435\u043d\u044e"
      :"\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u043c\u0435\u043d\u044e")
  );
 };

 const updateZoomLabels=()=>{
  if(!media.matches)return;

  const en=isEnglish();

  const labels=en
   ?["Zoom in","Zoom out","Fit tree"]
   :[
     "\u0423\u0432\u0435\u043b\u0438\u0447\u0438\u0442\u044c",
     "\u0423\u043c\u0435\u043d\u044c\u0448\u0438\u0442\u044c",
     "\u0412\u043f\u0438\u0441\u0430\u0442\u044c"
    ];

  const symbols=["\uFF0B","\uFF0D","\u2922"];

  zoomGroup.setAttribute("aria-label",
   en?"Tree zoom":"\u041c\u0430\u0441\u0448\u0442\u0430\u0431 \u0434\u0435\u0440\u0435\u0432\u0430"
  );

  buttons.slice(3).forEach((b,i)=>{
   const symbol=document.createElement("span");
   symbol.className="mobile-zoom-symbol";
   symbol.textContent=symbols[i];
   symbol.setAttribute("aria-hidden","true");

   const caption=document.createElement("span");
   caption.className="mobile-zoom-caption";
   caption.textContent=labels[i];

   b.replaceChildren(symbol,caption);
   b.setAttribute("title",labels[i]);
   b.setAttribute("aria-label",labels[i]);
  });
 };

 const restoreZoomLabels=()=>{
  buttons.slice(3).forEach((b,i)=>{
   const original=originalZoom[i];
   b.innerHTML=original.html;

   if(original.title===null)b.removeAttribute("title");
   else b.setAttribute("title",original.title);

   if(original.aria===null)b.removeAttribute("aria-label");
   else b.setAttribute("aria-label",original.aria);
  });
 };

 const close=()=>{
  menu.hidden=true;
  updateToggle();
 };

 const sync=()=>{
  close();

  if(media.matches){
   buttons.slice(0,3).forEach(b=>menu.appendChild(b));
   buttons.slice(3).forEach(b=>zoomGroup.appendChild(b));

   menu.appendChild(zoomGroup);

   if(status)menu.appendChild(status);

   updateZoomLabels();
  }else{
   buttons.forEach((b,i)=>markers[i].after(b));

   if(status)statusMarker.after(status);

   zoomGroup.remove();
   restoreZoomLabels();
  }
 };

 toggle.addEventListener("click",()=>{
  menu.hidden=!menu.hidden;
  updateToggle();
 });

 menu.addEventListener("click",e=>{
  const clicked=e.target.closest("button");

  if(!clicked)return;

  if(["directory","kinshipButton","back"].includes(clicked.id)){
   close();
  }
 });

 document.addEventListener("click",e=>{
  if(media.matches&&!menu.hidden&&
     !menu.contains(e.target)&&
     !toggle.contains(e.target)){
   close();
  }
 });

 document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!menu.hidden){
   close();
   toggle.focus();
  }
 });

 lang?.addEventListener("change",()=>{
  updateToggle();
  updateZoomLabels();
 });

 if(media.addEventListener)media.addEventListener("change",sync);
 else media.addListener(sync);

 sync();
};

if(document.readyState==="loading"){
 document.addEventListener("DOMContentLoaded",init,{once:true});
}else{
 init();
}
})();