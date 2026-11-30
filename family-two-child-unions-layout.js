(function(){
"use strict";

function prepare(model,db,birthOrder){
  if(!model||!Array.isArray(model.people)||
     !Array.isArray(model.families))
    throw new Error("Invalid family model");

  if(!birthOrder||
     typeof birthOrder.sortChildren!=="function")
    throw new Error("FamilyBirthOrder is required");

  const counts=new Map();

  for(const family of model.families){
    if(!Array.isArray(family.parents)||
       !Array.isArray(family.children))
      throw new Error("Invalid family record");

    if(!family.married||family.parents.length!==2)
      continue;

    for(const id of family.parents)
      counts.set(id,(counts.get(id)||0)+1);
  }

  const multiple=[...counts]
    .filter(([,count])=>count>1);

  if(multiple.length!==1||multiple[0][1]!==2)
    throw new Error("Exactly one person with two marriages required");

  const person=multiple[0][0];

  const unions=model.families.filter(f=>
    f.married&&f.parents.length===2&&
    f.parents.includes(person)
  );

  if(unions.length!==2||
     unions.some(f=>f.children.length===0))
    throw new Error("Two child-bearing marriages required");

  const groups=unions.map(f=>({
    partner:f.parents.find(id=>id!==person),
    parents:[...f.parents],
    children:birthOrder.sortChildren(f.children,db)
  })).sort((a,b)=>a.partner.localeCompare(b.partner));

  if(groups[0].partner===groups[1].partner)
    throw new Error("Duplicate marriage partner");

  const allChildren=groups.flatMap(g=>g.children);

  if(new Set(allChildren).size!==allChildren.length)
    throw new Error("Child assigned to multiple marriages");

  for(const child of allChildren){
    if(!model.people.includes(child))
      throw new Error("Child missing from family model");
  }

  return {
    algorithm:"TWO_CHILD_UNIONS_PREPARE",
    person,
    groups,
    childrenCount:allChildren.length
  };
}

function calculate(model,db,birthOrder,autoLayout,options={}){
  const prepared=prepare(model,db,birthOrder);
  if(!autoLayout||typeof autoLayout.calculate!=="function")
    throw new Error("FamilyAutoLayout is required");

  const generationHeight=options.generationHeight||190;
  const spouseDistance=options.spouseDistance||216;
  const cardWidth=options.cardWidth||192;
  const pitch=Math.max(spouseDistance,cardWidth+24);

  const person=prepared.person;
  const groups=prepared.groups;
  const partners=groups.map(g=>g.partner);
  const topPeople=new Set([person,...partners]);

  if(model.families.some(f=>
    f.children.some(id=>topPeople.has(id))
  ))throw new Error("Top marriage participants cannot be children");

  const lowerFamilies=model.families.filter(f=>
    !f.parents.some(id=>topPeople.has(id))
  );

  const connected=new Set();
  for(const f of lowerFamilies)
    for(const id of [...f.parents,...f.children])
      connected.add(id);

  const lowerPeople=model.people.filter(id=>
    !topPeople.has(id)
  );

  const lowerModel={
    people:lowerPeople.filter(id=>connected.has(id)),
    families:lowerFamilies
  };

  const lower=autoLayout.calculate(
    lowerModel,db,birthOrder,options
  );

  const classified=groups.map(g=>{
    const placed=g.children.filter(id=>lower.positions.has(id));
    const isolated=g.children.filter(id=>!lower.positions.has(id));
    return {...g,placed,isolated};
  });

  const isolatedGroup=classified.find(g=>
    g.placed.length===0&&g.isolated.length===g.children.length
  );
  const connectedGroup=classified.find(g=>
    g.placed.length===g.children.length&&g.isolated.length===0
  );

  if(!isolatedGroup||!connectedGroup||
     isolatedGroup===connectedGroup||
     isolatedGroup.children.length!==1)
    throw new Error("Unsupported two-child-union branch structure");

  const allRootChildren=new Set(
    groups.flatMap(g=>g.children)
  );

  if(lowerPeople.some(id=>
    !connected.has(id)&&!allRootChildren.has(id)
  ))throw new Error("Unconnected lower person");

  const rootPositions=connectedGroup.children.map(id=>
    lower.positions.get(id)
  );

  if(rootPositions.some(p=>!p||p.y!==0))
    throw new Error("Connected children must be on first lower level");

  const allLowerXs=[...lower.positions.values()].map(p=>p.x);
  if(!allLowerXs.length)
    throw new Error("Empty connected lower layout");

  const isolatedChild=isolatedGroup.children[0];
  const isolatedX=Math.min(...allLowerXs)-pitch;
  const connectedCenter=(
    Math.min(...rootPositions.map(p=>p.x))+
    Math.max(...rootPositions.map(p=>p.x))
  )/2;

  const personX=(isolatedX+connectedCenter)/2;
  const positions=new Map();

  for(const [id,p] of lower.positions)
    positions.set(id,{
      x:p.x,
      y:p.y+generationHeight
    });

  positions.set(isolatedChild,{
    x:isolatedX,
    y:generationHeight
  });

  positions.set(person,{x:personX,y:0});

  const orderedGroups=[
    isolatedGroup,connectedGroup
  ];

  orderedGroups.forEach((g,i)=>{
    positions.set(g.partner,{
      x:personX+(i===0?-spouseDistance:spouseDistance),
      y:0
    });
  });

  if(positions.size!==model.people.length)
    throw new Error("Two-union placement count mismatch");

  const entries=[...positions];
  for(let i=0;i<entries.length;i++)
    for(let j=i+1;j<entries.length;j++){
      const a=entries[i][1],b=entries[j][1];
      if(Math.abs(a.x-b.x)<cardWidth&&
         Math.abs(a.y-b.y)<68)
        throw new Error("Two-union card overlap");
    }

  const xs=entries.map(([,p])=>p.x);
  const minX=Math.min(...xs)-cardWidth/2;
  const maxX=Math.max(...xs)+cardWidth/2;

  return {
    algorithm:"TWO_CHILD_UNIONS",
    positions,
    components:lower.components,
    width:maxX-minX,
    multiMarriagePerson:person,
    partners:orderedGroups.map(g=>g.partner),
    groups:orderedGroups.map(g=>({
      partner:g.partner,
      children:[...g.children]
    }))
  };
}
window.FamilyTwoChildUnionsLayout={prepare,calculate};

})();