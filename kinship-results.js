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

  let diagramControls=null;

  const dialog=document.getElementById("kinshipDialog");
  const overlay=document.getElementById("kinshipOverlay");

  const searchPanel=document.createElement("div");
  searchPanel.id="kinshipSearchPanel";

  const searchToggle=document.createElement("button");
  searchToggle.type="button";
  searchToggle.id="kinshipSearchToggle";
  searchToggle.hidden=true;

  searchToggle.style.cssText=
    "width:100%;min-height:44px;margin:0 0 4px;"+
    "padding:6px 10px;border:1px solid #8ba3c4;"+
    "border-radius:6px;background:#263954;color:#fff;"+
    "font-size:14px;cursor:pointer;";

  const searchNodes=[];
  let current=dialog.querySelector(
    'label[for="kinshipPerson1"]'
  );

  while(current && current!==results){
    searchNodes.push(current);
    current=current.nextElementSibling;
  }

  if(current!==results || searchNodes.length!==9){
    throw new Error("Unexpected kinship search structure");
  }

  dialog.insertBefore(searchToggle,searchNodes[0]);
  dialog.insertBefore(searchPanel,searchNodes[0]);

  for(const node of searchNodes){
    searchPanel.appendChild(node);
  }

  searchToggle.setAttribute(
    "aria-controls","kinshipSearchPanel"
  );

  const searchMobileQuery=window.matchMedia(
    "(max-width:800px), (hover:none) and (pointer:coarse)"
  );

  function setSearchCollapsed(collapsed){
    collapsed=Boolean(collapsed && searchMobileQuery.matches);

    searchPanel.style.display=collapsed?"none":"";
    searchToggle.hidden=!collapsed;

    searchToggle.setAttribute(
      "aria-expanded",String(!collapsed)
    );

    const en=document.getElementById("lang")?.value==="en";

    searchToggle.textContent=en
      ?"Edit search \u25be"
      :"\u0418\u0437\u043c\u0435\u043d\u0438\u0442\u044c \u043f\u043e\u0438\u0441\u043a \u25be";
  }

  searchToggle.addEventListener("click",function(){
    setSearchCollapsed(false);
  });

  const searchObserver=new MutationObserver(function(){
    if(!overlay.classList.contains("open")){
      setSearchCollapsed(false);
    }
  });

  searchObserver.observe(overlay,{
    attributes:true,
    attributeFilter:["class"]
  });

  searchMobileQuery.addEventListener("change",function(){
    if(!searchMobileQuery.matches){
      setSearchCollapsed(false);
    }
  });


  function clearDiagramControls(){
    if(diagramControls){
      diagramControls.destroy();
      diagramControls=null;
    }
  }

  document.getElementById("kinshipClose")?.addEventListener(
    "click",clearDiagramControls
  );

  button.addEventListener("click",function(){
    const lang=document.getElementById("lang")?.value==="en"?"en":"ru";
    const en=lang==="en";

    setSearchCollapsed(false);
    clearDiagramControls();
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

    if(includeMarriage){
      if(!window.KinshipFamilyDiagram ||
         !window.KinshipMixedRelationship ||
         !window.KinshipDiagramControls){
        results.textContent=en
          ?"Family relationship diagram is unavailable."
          :"\u0421\u0435\u043c\u0435\u0439\u043d\u0430\u044f \u0434\u0438\u0430\u0433\u0440\u0430\u043c\u043c\u0430 \u043d\u0435\u0434\u043e\u0441\u0442\u0443\u043f\u043d\u0430.";
        return;
      }

      let expanded=false;
      let savedScale=1;

      const options=document.createElement("div");
      options.className="kinship-family-options";
      options.style.cssText="display:flex;align-items:center;gap:8px;padding:12px 8px;flex-wrap:wrap;";

      const label=document.createElement("label");
      label.style.cssText="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:14px;line-height:1.4;";

      const toggle=document.createElement("input");
      toggle.type="checkbox";
      toggle.checked=false;
      toggle.className="kinship-expanded-toggle";
      toggle.style.cssText="width:20px;height:20px;flex-shrink:0;";

      const labelText=document.createElement("span");
      labelText.textContent=en
        ?"Show additional family members"
        :"\u041f\u043e\u043a\u0430\u0437\u0430\u0442\u044c \u0434\u043e\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u0441\u0435\u043c\u0435\u0439\u043d\u043e\u0435 \u043e\u043a\u0440\u0443\u0436\u0435\u043d\u0438\u0435";

      label.append(toggle,labelText);
      options.appendChild(label);

      const diagramHost=document.createElement("div");
      diagramHost.className="kinship-family-host";
      diagramHost.style.cssText="width:100%;min-width:0;max-width:100%;";

      const legend=document.createElement("div");
      legend.className="kinship-family-legend";
      legend.style.cssText="display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;padding:10px;margin:0 0 10px;border:1px solid #c9b99f;border-radius:8px;background:#faf7f0;color:#38291d;font-size:12px;line-height:1.4;";

      const legendTitle=document.createElement("strong");
      legendTitle.style.cssText="width:100%;font-size:13px;";
      legendTitle.textContent=en
        ?"Diagram legend"
        :"\u0423\u0441\u043b\u043e\u0432\u043d\u044b\u0435 \u043e\u0431\u043e\u0437\u043d\u0430\u0447\u0435\u043d\u0438\u044f";

      legend.appendChild(legendTitle);

      const legendItems=[
        {
          color:"#999999",
          type:"solid",
          text:en?"Parent-child":"\u0420\u043e\u0434\u0438\u0442\u0435\u043b\u0438 \u0438 \u0434\u0435\u0442\u0438"
        },
        {
          color:"#a67c52",
          type:"double",
          text:en?"Marriage":"\u0411\u0440\u0430\u043a"
        },
        {
          color:"#4285b8",
          type:"dashed",
          text:en?"Horizontal relationship":"\u0413\u043e\u0440\u0438\u0437\u043e\u043d\u0442\u0430\u043b\u044c\u043d\u043e\u0435 \u0440\u043e\u0434\u0441\u0442\u0432\u043e"
        },
        {
          color:"#e97828",
          type:"arrow",
          text:en?"Main route":"\u041e\u0441\u043d\u043e\u0432\u043d\u043e\u0439 \u043c\u0430\u0440\u0448\u0440\u0443\u0442"
        },
        {
          color:"#4285b8",
          type:"final",
          text:en?"Final relationship":"\u0418\u0442\u043e\u0433\u043e\u0432\u0430\u044f \u0441\u0432\u044f\u0437\u044c"
        },
        {
          color:"#fff5e5",
          type:"route-card",
          text:en?"Main route person":"\u041f\u0435\u0440\u0441\u043e\u043d\u0430 \u043e\u0441\u043d\u043e\u0432\u043d\u043e\u0433\u043e \u043c\u0430\u0440\u0448\u0440\u0443\u0442\u0430"
        },
        {
          color:"#e6e4df",
          type:"context-card",
          text:en?"Additional family member":"\u0414\u043e\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u0441\u0435\u043c\u0435\u0439\u043d\u043e\u0435 \u043e\u043a\u0440\u0443\u0436\u0435\u043d\u0438\u0435"
        }
      ];

      for(const item of legendItems){
        const entry=document.createElement("span");
        entry.style.cssText="display:inline-flex;align-items:center;gap:6px;max-width:100%;";

        const symbol=document.createElement("span");
        symbol.setAttribute("aria-hidden","true");
        symbol.style.cssText="display:inline-block;flex-shrink:0;position:relative;width:30px;";

        if(item.type==="route-card"||
           item.type==="context-card"){
          symbol.style.width="20px";
          symbol.style.height="15px";
          symbol.style.background=item.color;
          symbol.style.border="1px solid "+
            (item.type==="route-card"?"#c99560":"#a7a7a7");
          symbol.style.borderRadius="3px";
        }else{
          const style=item.type==="double"?"double":
            (item.type==="dashed"||item.type==="final")?
            "dashed":"solid";

          const thickness=item.type==="double"?5:
            item.type==="final"?3:2;

          symbol.style.borderTop=
            thickness+"px "+style+" "+item.color;

          if(item.type==="arrow"||item.type==="final"){
            const arrow=document.createElement("span");
            arrow.style.cssText="position:absolute;right:-1px;top:-5px;width:0;height:0;border-top:4px solid transparent;border-bottom:4px solid transparent;border-left:6px solid "+item.color+";";
            symbol.appendChild(arrow);
          }
        }

        const text=document.createElement("span");
        text.textContent=item.text;

        entry.append(symbol,text);
        legend.appendChild(entry);
      }

      const mobileQuery=window.matchMedia(
        "(max-width:800px), (hover:none) and (pointer:coarse)"
      );

      const legendButton=document.createElement("button");
      legendButton.type="button";
      legendButton.className="kinship-legend-toggle";
      legendButton.style.cssText="min-height:44px;padding:4px 10px;font-size:13px;border:1px solid #b9a58a;border-radius:6px;background:#fffaf1;color:#38291d;cursor:pointer;";

      const fullLabel=labelText.textContent;

      let legendOpen=!mobileQuery.matches;

      function updateLegend(){
        legend.style.display=legendOpen?"flex":"none";

        legendButton.setAttribute(
          "aria-expanded",String(legendOpen)
        );

        legendButton.textContent=
          (en?"Legend":"\u041b\u0435\u0433\u0435\u043d\u0434\u0430")+
          (legendOpen?" \u25b4":" \u25be");
      }

      legendButton.addEventListener("click",function(){
        legendOpen=!legendOpen;
        updateLegend();
      });

      if(mobileQuery.matches){
        options.style.padding="4px 0";
        options.style.gap="6px";
        options.style.justifyContent="space-between";

        label.style.margin="0";
        label.style.minHeight="44px";
        label.style.fontSize="13px";

        labelText.textContent=en
          ?"Family context"
          :"\u0421\u0435\u043c\u0435\u0439\u043d\u043e\u0435 \u043e\u043a\u0440\u0443\u0436\u0435\u043d\u0438\u0435";

        label.setAttribute("title",fullLabel);
        toggle.setAttribute("aria-label",fullLabel);

        options.appendChild(legendButton);
      }

      updateLegend();

      results.append(options,legend,diagramHost);

      function renderFamilyDiagram(){
        if(diagramControls){
          savedScale=diagramControls.getScale();
        }

        clearDiagramControls();
        diagramHost.replaceChildren();

        const diagram=window.KinshipFamilyDiagram.render(
          diagramHost,window.db,path,lang,expanded
        );

        if(!diagram){
          diagramHost.textContent=en
            ?"Unable to render the family diagram."
            :"\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u043f\u043e\u0441\u0442\u0440\u043e\u0438\u0442\u044c \u0441\u0435\u043c\u0435\u0439\u043d\u0443\u044e \u0434\u0438\u0430\u0433\u0440\u0430\u043c\u043c\u0443.";
          return;
        }

        diagramControls=window.KinshipDiagramControls.attach(
          diagramHost,
          diagram.wrapper,
          diagram.svg,
          {
            lang,
            initialScale:savedScale,
            onScaleChange:value=>{
              savedScale=value;
            }
          }
        );

        if(!diagramControls){
          console.error("Family diagram controls initialization failed");
        }
      }

      toggle.addEventListener("change",function(){
        expanded=toggle.checked;
        renderFamilyDiagram();
      });

      renderFamilyDiagram();

      if(diagramControls && searchMobileQuery.matches){
        setSearchCollapsed(true);
        dialog.scrollTop=0;
      }

      return;
    }


    const relationship=window.KinshipRelationship?.getRelationship(
      window.db,id1,id2,lang
    );

    if(relationship && !window.KinshipTreeDiagram){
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

      body.textContent=name1+" \u2194 "+name2;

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