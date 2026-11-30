(function(){
"use strict";

function calculate(model,db,birthOrder,autoLayout,options={}){
  if(!model||!Array.isArray(model.people)||!Array.isArray(model.families))
    throw new Error("Invalid family model");

  if(!autoLayout||typeof autoLayout.calculate!=="function")
    throw new Error("FamilyAutoLayout is required");

  const generationHeight=options.generationHeight??190;
  const spouseDistance=options.spouseDistance??216;

  if(!Number.isFinite(generationHeight)||generationHeight<=0||
     !Number.isFinite(spouseDistance)||spouseDistance<192)
    throw new Error("Invalid combined layout dimensions");

  const seenParentPairs=new Set();

  for(const family of model.families){
    if(!Array.isArray(family.parents)||!Array.isArray(family.children))
      throw new Error("Invalid family record");

    if(family.parents.length===2){
      const [a,b]=[...family.parents].sort();
      const key=JSON.stringify([a,b]);

      if(seenParentPairs.has(key))
        throw new Error("Duplicate marriage partner");

      seenParentPairs.add(key);
    }
  }
  const marriageCount=new Map();

  for(const family of model.families){
    if(!Array.isArray(family.parents)||!Array.isArray(family.children))
      throw new Error("Invalid family record");

    if(!family.married||family.parents.length!==2)continue;

    for(const id of family.parents)
      marriageCount.set(id,(marriageCount.get(id)||0)+1);
  }

  const multiple=[...marriageCount]
    .filter(([,count])=>count>1);

  if(!multiple.length){
    const result=autoLayout.calculate(
      model,db,birthOrder,options
    );

    return {
      algorithm:"AUTO",
      positions:result.positions,
      components:result.components,
      width:result.width
    };
  }

  if(multiple.length!==1||multiple[0][1]!==2)
    throw new Error("Unsupported multiple-marriage structure");

  const person=multiple[0][0];

  const unions=model.families.filter(f=>
    f.married&&f.parents.includes(person)
  );

  if(unions.length!==2)
    throw new Error("Exactly two marriages required");

  const childUnions=unions.filter(f=>f.children.length>0);

  if(childUnions.length!==1)
    throw new Error("Exactly one marriage with children required");

  const partners=unions
    .map(f=>f.parents.find(id=>id!==person))
    .sort();

  if(new Set(partners).size!==2)
    throw new Error("Duplicate marriage partner");

  const rootChildren=childUnions[0].children;

  if(rootChildren.length<1)
    throw new Error("At least one root child required");

  const topPeople=new Set([person,...partners]);

  for(const family of model.families){
    if(family.parents.some(id=>topPeople.has(id))&&
       !unions.includes(family))
      throw new Error("Unsupported additional top-level family");

    if(family.children.some(id=>topPeople.has(id)))
      throw new Error("Top-level person cannot be a child");
  }

  const lowerPeople=model.people.filter(id=>!topPeople.has(id));

  const lowerFamilies=model.families.filter(f=>
    !f.parents.some(id=>topPeople.has(id))
  );

  const connectedLowerPeople=new Set();

  for(const family of lowerFamilies){
    for(const id of [...family.parents,...family.children])
      connectedLowerPeople.add(id);
  }

  const isolatedLowerPeople=lowerPeople.filter(
    id=>!connectedLowerPeople.has(id)
  );

  const lowerModel={
    people:lowerPeople.filter(id=>connectedLowerPeople.has(id)),
    families:lowerFamilies
  };

  const lower=autoLayout.calculate(
    lowerModel,db,birthOrder,options
  );

  const sortedChildren=birthOrder.sortChildren(rootChildren,db);

  const missingChildren=sortedChildren.filter(
    id=>!lower.positions.has(id)
  );

  if(missingChildren.some(id=>!isolatedLowerPeople.includes(id)))
    throw new Error("Unplaced connected root child");

  if(missingChildren.length){
    const occupied=[...lower.positions.values()]
      .filter(p=>p.y===0).map(p=>p.x);

    const fixedChildren=sortedChildren.filter(
      id=>lower.positions.has(id)
    );

    const placements=new Map();
    const pitch=216;

    for(const id of missingChildren){
      const index=sortedChildren.indexOf(id);

      const before=sortedChildren.slice(0,index)
        .filter(child=>lower.positions.has(child)||placements.has(child))
        .map(child=>
          lower.positions.has(child)?
            lower.positions.get(child).x:placements.get(child)
        );

      const after=sortedChildren.slice(index+1)
        .filter(child=>lower.positions.has(child))
        .map(child=>lower.positions.get(child).x);

      const minX=before.length?Math.max(...before)+pitch:-Infinity;
      const maxX=after.length?Math.min(...after)-pitch:Infinity;

      const candidates=[];

      for(let x=-2160;x<=4320;x+=24){
        if(x<minX||x>maxX)continue;
        if(occupied.every(v=>Math.abs(v-x)>=pitch)&&
           [...placements.values()].every(v=>Math.abs(v-x)>=pitch))
          candidates.push(x);
      }

      if(!candidates.length)
        throw new Error("No chronological slot for isolated child");

      const target=before.length?
        Math.max(...before)+pitch:
        after.length?Math.min(...after)-pitch:0;

      candidates.sort((a,b)=>
        Math.abs(a-target)-Math.abs(b-target)||a-b
      );

      placements.set(id,candidates[0]);
    }

    for(const [id,x] of placements)
      lower.positions.set(id,{x,y:0});
  }

  const childPositions=sortedChildren.map(id=>lower.positions.get(id));

  if(childPositions.some(p=>!p))
    throw new Error("Root children missing from lower layout");

  if(childPositions.some(p=>p.y!==childPositions[0].y))
    throw new Error("Root children must share generation");

  if(childPositions[0].y!==0)
    throw new Error("Root children must be lower-layout roots");

  const xs=childPositions.map(p=>p.x);
  const center=(Math.min(...xs)+Math.max(...xs))/2;

  const positions=new Map();

  for(const [id,p] of lower.positions)
    positions.set(id,{x:p.x,y:p.y+generationHeight});

  positions.set(person,{x:center,y:0});

  const partnerPositions=[
    {x:center-spouseDistance,y:0},
    {x:center+spouseDistance,y:0}
  ];

  partners.forEach((id,i)=>
    positions.set(id,partnerPositions[i])
  );

  if(positions.size!==model.people.length)
    throw new Error("Combined placement count mismatch");

  const entries=[...positions];

  for(let i=0;i<entries.length;i++){
    for(let j=i+1;j<entries.length;j++){
      const [a,pa]=entries[i];
      const [b,pb]=entries[j];

      if(Math.abs(pa.x-pb.x)<192&&
         Math.abs(pa.y-pb.y)<68)
        throw new Error("Card overlap: "+a+" / "+b);
    }
  }

  const actualWidth=Math.max(
    lower.width,
    ...[...positions.values()].map(p=>p.x+96)
  );

  return {
    algorithm:"COMBINED_TWO_MARRIAGES",
    positions,
    components:lower.components,
    width:actualWidth,
    multiMarriagePerson:person,
    partners,
    rootChildren:sortedChildren
  };
}

window.FamilyCombinedLayout={calculate};

})();