(function(){
"use strict";

function calculatePositions(model,depth,options={}){
  const spacing=options.spacing??248;
  const height=options.height??190;
  const levels=new Map();
  const positions=new Map();
  const adjacency=new Map();

  for(const id of model.people){
    const level=depth.get(id);
    if(!Number.isFinite(level))
      throw new Error("Missing generation: "+id);
    if(!levels.has(level))levels.set(level,[]);
    levels.get(level).push(id);
    adjacency.set(id,new Set());
  }

  for(const family of model.families){
    if(!family.married||family.parents.length!==2)continue;
    const [a,b]=family.parents;
    if(depth.get(a)!==depth.get(b))continue;
    adjacency.get(a)?.add(b);
    adjacency.get(b)?.add(a);
  }

  for(const level of [...levels.keys()].sort((a,b)=>a-b)){
    const remaining=new Set(levels.get(level));
    const groups=[];

    for(const id of levels.get(level)){
      if(!remaining.has(id))continue;
      const group=[];
      const queue=[id];
      remaining.delete(id);

      while(queue.length){
        const current=queue.shift();
        group.push(current);
        for(const partner of adjacency.get(current)||[]){
          if(!remaining.has(partner))continue;
          remaining.delete(partner);
          queue.push(partner);
        }
      }

      groups.push(group);
    }

    let index=0;
    for(const group of groups){
      for(const id of group){
        positions.set(id,{x:index*spacing,y:level*height});
        index++;
      }
    }
  }

  // Experimental alignment of children with their actual visible parents.
  for(const family of model.families){
    if(!family.parents.length||!family.children.length)continue;
    const parentXs=family.parents.map(id=>positions.get(id)?.x);
    const childXs=family.children.map(id=>positions.get(id)?.x);
    if([...parentXs,...childXs].some(x=>!Number.isFinite(x)))continue;
    const parentCenter=(Math.min(...parentXs)+Math.max(...parentXs))/2;
    const childCenter=(Math.min(...childXs)+Math.max(...childXs))/2;
    const shift=parentCenter-childCenter;
    for(const id of family.children)positions.get(id).x+=shift;
  }
  if(positions.size!==model.people.length)
    throw new Error("Person placement count mismatch");

  return positions;
}

window.FamilyLayoutPositions={calculatePositions};

})();

