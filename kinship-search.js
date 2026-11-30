(function(){
"use strict";

function searchPeople(db,query,limit=10){
  if(!db || typeof db!=="object") return [];

  const q=String(query||"").trim().toLocaleLowerCase();
  if(!q) return [];

  const results=[];

  for(const [id,person] of Object.entries(db)){
    const ru=String(person.name?.ru||"");
    const en=String(person.name?.en||"");

    if(ru.toLocaleLowerCase().includes(q) ||
       en.toLocaleLowerCase().includes(q)){
      results.push({id,ru,en});
    }
  }

  results.sort((a,b)=>a.ru.localeCompare(b.ru,"ru"));

  return results.slice(0,limit);
}

window.KinshipSearch={searchPeople};
})();