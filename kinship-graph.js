(function(){
"use strict";

function render(container,db,path,referenceId,lang="ru"){
  if(!container||!window.KinshipStatus){
    return false;
  }

  const people=window.KinshipStatus.getStatuses(
    db,path,referenceId,lang
  );

  if(!people.length) return false;

  const graph=document.createElement("div");
  graph.className="kinship-graph";
  graph.style.cssText="display:flex;flex-direction:column;align-items:center;gap:0;margin:20px 0;";

  people.forEach(function(person,index){
    const card=document.createElement("div");
    card.className="kinship-graph-card";
    card.style.cssText="box-sizing:border-box;width:100%;max-width:340px;padding:14px 18px;border:1px solid #b9a58a;border-radius:12px;background:#fffaf1;text-align:center;";

    const name=document.createElement("div");
    name.style.cssText="font-weight:700;font-size:16px;line-height:1.4;color:#38291D;";
    name.textContent=person.name;

    const status=document.createElement("div");
    status.style.cssText="margin-top:6px;font-size:14px;color:#725b43;";
    status.textContent=person.status;

    card.append(name,status);
    graph.appendChild(card);

    if(index<people.length-1){
      const connector=document.createElement("div");
      connector.className="kinship-graph-connector";
      connector.style.cssText="width:2px;height:32px;background:#b9a58a;flex-shrink:0;";
      graph.appendChild(connector);
    }
  });

  container.appendChild(graph);
  return true;
}

window.KinshipGraph={render};

})();