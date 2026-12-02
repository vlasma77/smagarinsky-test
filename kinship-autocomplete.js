(function(){
"use strict";

function initAutocomplete(inputId,suggestionsId){
  const input=document.getElementById(inputId);
  const box=document.getElementById(suggestionsId);

  if(!input || !box) return;

  input.dataset.personId="";

  box.style.maxHeight="min(240px,30vh)";
  box.style.overflowY="auto";
  box.style.overscrollBehavior="contain";

  function clearSuggestions(){
    box.replaceChildren();
    box.scrollTop=0;
  }

  function getLang(){
    return document.getElementById("lang")?.value==="en"
      ? "en" : "ru";
  }

  function displayName(person){
    if(typeof window.KinshipDirectoryName==="function"){
      return window.KinshipDirectoryName(person.id);
    }

    return getLang()==="en"
      ? (person.en || person.ru || person.id)
      : (person.ru || person.en || person.id);
  }

  input.addEventListener("input",function(){
    input.dataset.personId="";
    clearSuggestions();

    const query=input.value.trim();
    if(query.length<2) return;

    if(!window.KinshipSearch || !window.db) return;

    const matches=window.KinshipSearch.searchPeople(
      window.db,query,Infinity
    );

    matches.sort((a,b)=>
      displayName(a).localeCompare(displayName(b),getLang())
    );

    const fragment=document.createDocumentFragment();

    for(const person of matches){
      const item=document.createElement("button");
      item.type="button";
      item.className="kinship-suggestion";
      item.textContent=displayName(person);

      item.addEventListener("click",function(){
        input.value=displayName(person);
        input.dataset.personId=person.id;
        clearSuggestions();
      });

      fragment.appendChild(item);
    }

    box.appendChild(fragment);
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