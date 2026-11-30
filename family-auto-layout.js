(function(){
"use strict";

function calculate(model,db,birthOrder,options={}){
  if(!model||!Array.isArray(model.people)||!Array.isArray(model.families))
    throw new Error("Invalid family model");
  if(!db||typeof db!=="object")
    throw new Error("Database is required");
  if(!birthOrder||typeof birthOrder.sortChildren!=="function")
    throw new Error("Birth order module is required");

  const cardWidth=options.cardWidth??192;
  const minGap=options.minGap??24;
  const generationHeight=options.generationHeight??190;
  const pitch=cardWidth+minGap;

  if(![cardWidth,generationHeight].every(n=>Number.isFinite(n)&&n>0)||
     !Number.isFinite(minGap)||minGap<0)
    throw new Error("Invalid layout dimensions");

  const people=[...model.people];
  if(new Set(people).size!==people.length)
    throw new Error("Duplicate people in model");

  const graph=new Map(people.map(id=>[id,[]]));

  function connect(a,b,delta){
    if(!graph.has(a)||!graph.has(b))
      throw new Error("Family references invisible person");
    graph.get(a).push({id:b,delta});
    graph.get(b).push({id:a,delta:-delta});
  }

  for(const family of model.families){
    if(family.parents.length===2)
      connect(family.parents[0],family.parents[1],0);
    for(const parent of family.parents)
      for(const child of family.children)
        connect(parent,child,1);
  }

  const visited=new Set();
  const components=[];

  for(const start of [...people].sort()){
    if(visited.has(start))continue;

    const depth=new Map([[start,0]]);
    const queue=[start];
    visited.add(start);

    for(let i=0;i<queue.length;i++){
      const id=queue[i];
      for(const edge of graph.get(id)){
        const expected=depth.get(id)+edge.delta;
        if(!depth.has(edge.id)){
          depth.set(edge.id,expected);
          visited.add(edge.id);
          queue.push(edge.id);
        }else if(depth.get(edge.id)!==expected){
          throw new Error("Generation conflict: "+id+" -> "+edge.id);
        }
      }
    }

    const minimum=Math.min(...depth.values());
    for(const id of depth.keys())
      depth.set(id,depth.get(id)-minimum);

    const families=model.families.filter(f=>
      f.parents.some(id=>depth.has(id))
    );

    if(families.some(f=>f.parents.length!==2))
      throw new Error("Single-parent families are not supported yet");

    const roots=families.filter(f=>
      f.parents.every(id=>depth.get(id)===0)&&
      f.children.length>0
    );

    if(roots.length!==1)
      throw new Error("Exactly one root family required per component");

    const root=roots[0];
    const childSet=new Set(families.flatMap(f=>f.children));

    const rootParents=[...root.parents].sort((a,b)=>{
      const aChild=childSet.has(a);
      const bChild=childSet.has(b);
      if(aChild!==bChild)return aChild?1:-1;
      return a<b?-1:a>b?1:0;
    });

    const levels=[rootParents];
    let current=birthOrder.sortChildren(root.children,db);

    while(current.length){
      const row=[];

      for(const id of current){
        row.push(id);

        const spouseFamilies=families.filter(f=>
          f.parents.includes(id)
        );

        if(spouseFamilies.length>1)
          throw new Error("Multiple marriages require separate layout: "+id);

        if(spouseFamilies.length===1){
          const spouse=spouseFamilies[0].parents.find(p=>p!==id);
          if(spouse)row.push(spouse);
        }
      }

      levels.push(row);

      current=current.flatMap(id=>{
        const family=families.find(f=>
          f.parents.includes(id)&&f.children.length
        );
        return family?birthOrder.sortChildren(family.children,db):[];
      });
    }

    const placed=levels.flat();

    if(new Set(placed).size!==placed.length)
      throw new Error("Duplicate placement inside component");

    if(placed.length!==depth.size)
      throw new Error("Unplaced people inside component");

    for(let level=0;level<levels.length;level++){
      for(const id of levels[level]){
        if(depth.get(id)!==level)
          throw new Error("Incorrect generation placement: "+id);
      }
    }

    const maxCards=Math.max(...levels.map(row=>row.length));
    const width=maxCards*cardWidth+(maxCards-1)*minGap;

    components.push({
      root:root.id,
      people:placed.length,
      levels,
      width
    });
  }

  components.sort((a,b)=>
    b.width-a.width||
    (a.root<b.root?-1:a.root>b.root?1:0)
  );

  const positions=new Map();
  let cursor=0;

  for(const component of components){
    const center=cursor+component.width/2;

    component.levels.forEach((row,level)=>{
      row.forEach((id,index)=>{
        if(positions.has(id))
          throw new Error("Duplicate person placement: "+id);

        positions.set(id,{
          x:center+(index-(row.length-1)/2)*pitch,
          y:level*generationHeight
        });
      });
    });

    component.left=cursor;
    component.right=cursor+component.width;
    cursor+=component.width+minGap;
  }

  if(positions.size!==people.length)
    throw new Error("Final placement count mismatch");

  return {
    positions,
    components,
    width:components.length?cursor-minGap:0
  };
}

window.FamilyAutoLayout={calculate};

})();
