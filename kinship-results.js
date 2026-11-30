(function(){
"use strict";

function init(){
  const button=document.getElementById("kinshipFind");
  const results=document.getElementById("kinshipResults");
  const first=document.getElementById("kinshipPerson1");
  const second=document.getElementById("kinshipPerson2");
  const mode=document.getElementById("kinshipMode");

  if(!button||!results||!first||!second||!mode){
    console.error("Kinship results elements not found");
    return;
  }

  button.addEventListener("click",function(){
    const lang=document.getElementById("lang")?.value==="en"?"en":"ru";
    const en=lang==="en";

    results.replaceChildren();

    const id1=first.dataset.personId;
    const id2=second.dataset.personId;

    if(!id1||!id2){
      results.textContent=en
        ?"Please select both people from the suggestions."
        :"Выберите обе персоны из списка подсказок.";
      return;
    }

    if(!window.Kinship||!window.db){
      results.textContent=en
        ?"Relationship search is unavailable."
        :"Поиск родственных связей недоступен.";
      return;
    }

    const includeMarriage=mode.value==="all";
    const path=window.Kinship.findPath(
      window.db,id1,id2,includeMarriage
    );

    if(!Array.isArray(path)||path.length===0){
      results.textContent=en
        ?"No relationship found in the available data."
        :"В имеющихся данных родственная связь не найдена.";
      return;
    }

    const relationship=window.KinshipRelationship?.getRelationship(
      window.db,id1,id2,lang
    );

    if(relationship && (includeMarriage || !window.KinshipTreeDiagram)){
      const panel=document.createElement("div");
      panel.className="kinship-tree-explanation";
      panel.style.cssText="position:relative;margin:16px 10px;padding:16px 44px 16px 18px;border:1px solid #b9a58a;border-radius:12px;background:#fffaf1;color:#38291d;font-size:14px;line-height:1.6;text-align:left;";

      const title=document.createElement("div");
      title.className="kinship-tree-explanation-title";
      title.style.cssText="font-size:16px;font-weight:700;color:#8b5a2b;margin-bottom:10px;";
      title.textContent=relationship;

      const close=document.createElement("button");
      close.type="button";
      close.textContent="\u2715";
      close.setAttribute("aria-label",en?"Close explanation":"Закрыть объяснение");
      close.style.cssText="position:absolute;top:10px;right:10px;width:30px;height:30px;padding:0;border:1px solid #b9a58a;border-radius:6px;background:#fffaf1;color:#38291d;cursor:pointer;";
      close.addEventListener("click",function(){
        panel.hidden=true;
      });

      const body=document.createElement("div");
      body.className="kinship-tree-explanation-body";
      body.style.cssText="font-size:14px;line-height:1.7;color:#38291d;";

      const name1=window.db[id1]?.name?.[lang]||window.db[id1]?.name?.ru||id1;
      const name2=window.db[id2]?.name?.[lang]||window.db[id2]?.name?.ru||id2;

      body.textContent=en ? name1+" and "+name2+" are married." : name1+" и "+name2+" состоят в браке.";

      panel.append(title,close,body);
      results.appendChild(panel);
    }

    if(!includeMarriage && window.KinshipTreeDiagram){
      window.KinshipTreeDiagram.render(results,window.db,path,id1,id2,lang);
    }else if(window.KinshipGraph){
      window.KinshipGraph.render(
        results,window.db,path,id2,lang
      );
    }
  });
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",init);
}else{
  init();
}

})();