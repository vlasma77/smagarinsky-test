(function(){
"use strict";

function buildFamilyModel(db, visibleIds){
  const visible=new Set(visibleIds);
  const people=[...visible].filter(id=>db[id]);
  const personSet=new Set(people);
  const families=new Map();
  const assignedChildren=new Set();

  const parents=id=>
    [...new Set(db[id]?.links?.parents||[])]
      .filter(p=>personSet.has(p));

  const spouses=id=>{
    const found=new Set();
    const links=db[id]?.links||{};
    for(const p of [links.spouse,...(Array.isArray(links.spouses)?links.spouses:[])])
      if(p&&p!==id&&personSet.has(p))found.add(p);
    for(const other of people){
      const l=db[other]?.links||{};
      if(l.spouse===id||(Array.isArray(l.spouses)&&l.spouses.includes(id)))
        found.add(other);
    }
    return [...found];
  };

  function ensureFamily(parentIds){
    const ids=[...new Set(parentIds)].sort();
    const key=ids.join("|");
    if(!families.has(key))
      families.set(key,{id:key,parents:ids,children:[],married:false});
    return families.get(key);
  }

  for(const id of people){
    for(const partner of spouses(id)){
      const family=ensureFamily([id,partner]);
      family.married=true;
    }
  }

  for(const id of people){
    const pp=parents(id);
    if(!pp.length)continue;
    if(pp.length>2)throw new Error("More than two visible parents: "+id);
    if(assignedChildren.has(id))throw new Error("Duplicate child: "+id);
    ensureFamily(pp).children.push(id);
    assignedChildren.add(id);
  }

  return {
    people,
    families:[...families.values()],
    assignedChildren:[...assignedChildren],
    isolatedPeople:people.filter(id=>
      ![...families.values()].some(f=>
        f.parents.includes(id)||f.children.includes(id)))
  };
}

window.FamilyLayout={buildFamilyModel};

})();