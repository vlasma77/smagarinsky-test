(()=>{
"use strict";
const init=()=>{
 const header=document.querySelector("header");
 const toggle=document.getElementById("mobileMenuToggle");
 const menu=document.getElementById("mobileMenu");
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
 const close=()=>{
  menu.hidden=true;
  toggle.setAttribute("aria-expanded","false");
  toggle.setAttribute("aria-label","Открыть меню");
 };

 const sync=()=>{
  close();
  if(media.matches){
   buttons.forEach(b=>menu.appendChild(b));
   if(status)menu.appendChild(status);
  }else{
   buttons.forEach((b,i)=>markers[i].after(b));
   if(status)statusMarker.after(status);
  }
 };

 toggle.addEventListener("click",()=>{
  const opening=menu.hidden;
  menu.hidden=!opening;
  toggle.setAttribute("aria-expanded",String(opening));
  toggle.setAttribute("aria-label",opening?"Закрыть меню":"Открыть меню");
 });

 menu.addEventListener("click",e=>{
  if(e.target.closest("button"))close();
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
