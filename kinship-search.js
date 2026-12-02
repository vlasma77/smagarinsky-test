(function(){
"use strict";

function normalize(value){
  return String(value||"")
    .normalize("NFC")
    .toLocaleLowerCase()
    .replace(/\u0451/g,"\u0435")
    .replace(/\s+/g," ")
    .trim();
}

function searchPeople(db,query,limit=10){
  if(!db || typeof db!=="object") return [];

  const q=normalize(query);
  if(!q) return [];

  const tokens=q.split(" ").filter(Boolean);
  const results=[];

  for(const [id,person] of Object.entries(db)){
    const ru=String(person.name?.ru||"");
    const en=String(person.name?.en||"");

    const normalizedRu=normalize(ru);
    const normalizedEn=normalize(en);

    const matchesRu=tokens.every(
      token=>normalizedRu.includes(token)
    );

    const matchesEn=tokens.every(
      token=>normalizedEn.includes(token)
    );

    if(matchesRu || matchesEn){
      results.push({id,ru,en});
    }
  }

  results.sort((a,b)=>a.ru.localeCompare(b.ru,"ru"));

  return limit===Infinity
    ? results
    : results.slice(0,limit);
}

window.KinshipSearch={searchPeople};
})();