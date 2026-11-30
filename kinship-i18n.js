(function(){
"use strict";

const translations={
  ru:{
    button:"🔗 Родственные связи",
    title:"Родственные связи",
    close:"✕",
    person1:"Первая персона",
    person2:"Вторая персона",
    placeholder:"Начните вводить имя",
    mode:"Режим поиска",
    blood:"Только кровное родство",
    all:"Все связи, включая браки",
    find:"Найти связь"
  },
  en:{
    button:"🔗 Family Relationships",
    title:"Family Relationships",
    close:"✕",
    person1:"First person",
    person2:"Second person",
    placeholder:"Start typing a name",
    mode:"Search mode",
    blood:"Blood relatives only",
    all:"All relationships, including marriage",
    find:"Find relationship"
  }
};

function apply(){
  const lang=document.getElementById("lang")?.value==="en"?"en":"ru";
  const t=translations[lang];

  const setText=(id,value)=>{
    const el=document.getElementById(id);
    if(el) el.textContent=value;
  };

  setText("kinshipButton",t.button);
  setText("kinshipTitle",t.title);
  setText("kinshipClose",t.close);
  setText("kinshipFind",t.find);

  const p1=document.getElementById("kinshipPerson1");
  const p2=document.getElementById("kinshipPerson2");

  if(p1) p1.placeholder=t.placeholder;
  if(p2) p2.placeholder=t.placeholder;

  const setLabel=(id,value)=>{
    const label=document.querySelector('label[for="'+id+'"]');
    if(label) label.textContent=value;
  };

  setLabel("kinshipPerson1",t.person1);
  setLabel("kinshipPerson2",t.person2);
  setLabel("kinshipMode",t.mode);

  const mode=document.getElementById("kinshipMode");
  if(mode){
    const blood=mode.querySelector('option[value="blood"]');
    const all=mode.querySelector('option[value="all"]');
    if(blood) blood.textContent=t.blood;
    if(all) all.textContent=t.all;
  }
}

window.KinshipI18n={apply,translations};

function init(){
  apply();

  const selector=document.getElementById("lang");
  if(selector){
    selector.addEventListener("change",apply);
  }
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",init);
}else{
  init();
}

})();