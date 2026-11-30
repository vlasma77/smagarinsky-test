(function(){
"use strict";

function initAutocomplete(inputId,suggestionsId){
  const input=document.getElementById(inputId);
  const box=document.getElementById(suggestionsId);

  if(!input || !box) return;

  input.dataset.personId="";

  function clearSuggestions(){
    box.replaceChildren();
  }

  input.addEventListener("input",function(){
    input.dataset.personId="";
    clearSuggestions();

    const query=input.value.trim();
    if(query.length<2) return;

    if(!window.KinshipSearch || !window.db) return;

    const matches=window.KinshipSearch.searchPeople(window.db,query,10);

    for(const person of matches){
      const item=document.createElement("button");
      item.type="button";
      item.className="kinship-suggestion";
      item.textContent=(document.getElementById("lang")?.value==="en" ? (person.en || person.ru || person.id) : (person.ru || person.en || person.id));

      item.addEventListener("click",function(){
        input.value=(document.getElementById("lang")?.value==="en" ? (person.en || person.ru || person.id) : (person.ru || person.en || person.id));
        input.dataset.personId=person.id;
        clearSuggestions();
      });

      box.appendChild(item);
    }
  });

  input.addEventListener("keydown",function(event){
    if(event.key==="Escape"){
      clearSuggestions();
    }
  });
}

function init(){
  initAutocomplete("kinshipPerson1","kinshipSuggestions1");
  initAutocomplete("kinshipPerson2","kinshipSuggestions2");
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",init);
}else{
  init();
}

})();