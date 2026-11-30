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

function calculateConnectedBranches(model,db,birthOrder,autoLayout,options={}){
  const prepared=prepare(model,db,birthOrder);
  if(!autoLayout||typeof autoLayout.calculate!=="function")
    throw new Error("FamilyAutoLayout is required");

  const generationHeight=options.generationHeight||190;
  const spouseDistance=options.spouseDistance||216;
  const cardWidth=options.cardWidth||192;
  const componentGap=options.componentGap===undefined?24:options.componentGap;

  const topPeople=new Set([
    prepared.person,...prepared.groups.map(g=>g.partner)
  ]);

  if(model.families.some(f=>
    f.children.some(id=>topPeople.has(id))
  ))throw new Error("Top marriage participants cannot be children");

  const lowerFamilies=model.families.filter(f=>
    !f.parents.some(id=>topPeople.has(id))
  );

  const adjacency=new Map();
  function node(id){
    if(!adjacency.has(id))adjacency.set(id,new Set());
  }
  function link(a,b){
    node(a);node(b);
    adjacency.get(a).add(b);
    adjacency.get(b).add(a);
  }

  for(const family of lowerFamilies){
    const members=[...family.parents,...family.children];
    for(const id of members)node(id);
    for(let i=1;i<members.length;i++)
      link(members[0],members[i]);
  }

  const connected=new Set(adjacency.keys());
  const lowerPeople=model.people.filter(id=>
    !topPeople.has(id)
  );

  if(lowerPeople.some(id=>!connected.has(id)))
    throw new Error("Unconnected lower person");

  const lower=autoLayout.calculate({
    people:lowerPeople,
    families:lowerFamilies
  },db,birthOrder,options);

  const visited=new Set();
  const components=[];
  const membership=new Map();

  for(const start of adjacency.keys()){
    if(visited.has(start))continue;
    const stack=[start],members=new Set();
    visited.add(start);

    while(stack.length){
      const id=stack.pop();
      members.add(id);
      for(const next of adjacency.get(id)){
        if(visited.has(next))continue;
        visited.add(next);
        stack.push(next);
      }
    }

    const index=components.length;
    components.push({index,members});
    for(const id of members)
      membership.set(id,index);
  }

  if(membership.size!==lower.positions.size)
    throw new Error("Graph and layout membership mismatch");

  for(const component of components){
    const xs=[...component.members].map(id=>
      lower.positions.get(id)?.x
    );
    if(xs.some(x=>!Number.isFinite(x)))
      throw new Error("Missing component coordinate");
    component.left=Math.min(...xs)-cardWidth/2;
    component.right=Math.max(...xs)+cardWidth/2;
    component.width=component.right-component.left;
  }

  const orderedGroups=[...prepared.groups];
  const order=[],assigned=new Set();

  for(const group of orderedGroups){
    for(const child of group.children){
      const index=membership.get(child);
      if(index===undefined)
        throw new Error("Root child has no component");
      if(assigned.has(index))
        throw new Error("Shared root component");
      if(lower.positions.get(child)?.y!==0)
        throw new Error("Root child must be on first lower level");
      assigned.add(index);
      order.push(index);
    }
  }

  if(order.length!==components.length)
    throw new Error("Unassigned lower component");

  const offsets=new Map();
  let cursor=0;

  for(const index of order){
    const component=components[index];
    offsets.set(index,cursor-component.left);
    cursor+=component.width+componentGap;
  }

  const positions=new Map();

  for(const [id,p] of lower.positions){
    const index=membership.get(id);
    positions.set(id,{
      x:p.x+offsets.get(index),
      y:p.y+generationHeight
    });
  }

  const groupCenters=orderedGroups.map(g=>{
    const xs=g.children.map(id=>positions.get(id).x);
    return (Math.min(...xs)+Math.max(...xs))/2;
  });

  const personX=(groupCenters[0]+groupCenters[1])/2;

  positions.set(prepared.person,{x:personX,y:0});
  orderedGroups.forEach((group,i)=>{
    positions.set(group.partner,{
      x:personX+(i===0?-spouseDistance:spouseDistance),
      y:0
    });
  });

  if(positions.size!==model.people.length)
    throw new Error("Connected branch placement count mismatch");

  const entries=[...positions];
  for(let i=0;i<entries.length;i++)
    for(let j=i+1;j<entries.length;j++){
      const a=entries[i][1],b=entries[j][1];
      if(Math.abs(a.x-b.x)<cardWidth&&
         Math.abs(a.y-b.y)<68)
        throw new Error("Connected branch card overlap");
    }

  const xs=entries.map(([,p])=>p.x);

  return {
    algorithm:"TWO_CHILD_UNIONS_CONNECTED",
    positions,
    components:lower.components,
    width:Math.max(...xs)-Math.min(...xs)+cardWidth,
    multiMarriagePerson:prepared.person,
    partners:orderedGroups.map(g=>g.partner),
    groups:orderedGroups.map(g=>({
      partner:g.partner,
      children:[...g.children]
    })),
    componentOrder:order
  };
}


function calculateAuto(model,db,birthOrder,autoLayout,options={}){
  const prepared=prepare(model,db,birthOrder);

  const topPeople=new Set([
    prepared.person,
    ...prepared.groups.map(g=>g.partner)
  ]);

  if(model.families.some(f=>
    f.children.some(id=>topPeople.has(id))
  ))throw new Error("Top marriage participants cannot be children");

  const lowerFamilies=model.families.filter(f=>
    !f.parents.some(id=>topPeople.has(id))
  );

  const connected=new Set();

  for(const family of lowerFamilies)
    for(const id of [...family.parents,...family.children])
      connected.add(id);

  const classified=prepared.groups.map(group=>{
    const placed=group.children.filter(id=>connected.has(id));
    const isolated=group.children.filter(id=>!connected.has(id));

    return {
      children:group.children.length,
      connected:placed.length,
      isolated:isolated.length
    };
  });

  const fullyIsolated=classified.every(g=>
    g.isolated===g.children&&g.connected===0
  );

  if(fullyIsolated)
    return calculateIsolatedChildren(
      model,db,birthOrder,autoLayout,options
    );

  const fullyConnected=classified.every(g=>
    g.connected===g.children&&g.isolated===0
  );

  if(fullyConnected)
    return calculateConnectedBranches(
      model,db,birthOrder,autoLayout,options
    );

  const isolatedGroups=classified.filter(g=>
    g.connected===0&&g.isolated===1&&g.children===1
  );

  const connectedGroups=classified.filter(g=>
    g.connected===g.children&&g.isolated===0
  );

  if(isolatedGroups.length===1&&connectedGroups.length===1)
    return calculate(
      model,db,birthOrder,autoLayout,options
    );

  const bothHaveConnected=classified.every(g=>
    g.connected>0
  );

  const hasMixedGroup=classified.some(g=>
    g.connected>0&&g.isolated>0
  );

  if(bothHaveConnected&&hasMixedGroup)
    return calculateMixedBranches(
      model,db,birthOrder,autoLayout,options
    );

  throw new Error("Unsupported two-child-union branch structure");
}


function calculateIsolatedChildren(model,db,birthOrder,autoLayout,options={}){
  const prepared=prepare(model,db,birthOrder);
  const top=new Set([prepared.person,...prepared.groups.map(g=>g.partner)]);

  if(model.families.some(f=>f.children.some(id=>top.has(id))))
    throw new Error("Top marriage participants cannot be children");

  const lowerFamilies=model.families.filter(f=>
    !f.parents.some(id=>top.has(id))
  );

  if(lowerFamilies.length!==0)
    throw new Error("Isolated children layout requires no lower families");

  const expected=new Set([
    prepared.person,
    ...prepared.groups.map(g=>g.partner),
    ...prepared.groups.flatMap(g=>g.children)
  ]);

  if(model.people.length!==expected.size||
     model.people.some(id=>!expected.has(id)))
    throw new Error("Unconnected or duplicate lower person");

  const cardWidth=options.cardWidth??192;
  const generationHeight=options.generationHeight??190;
  const spouseDistance=options.spouseDistance??216;
  const pitch=Math.max(spouseDistance,cardWidth+24);
  const groupGap=Math.max(240,cardWidth+24);

  if(![cardWidth,generationHeight,spouseDistance,groupGap,pitch]
      .every(v=>Number.isFinite(v)&&v>0))
    throw new Error("Invalid layout dimensions");

  if(generationHeight<=68)
    throw new Error("Generation spacing too small");

  const groups=prepared.groups;
  const first=groups[0].children;
  const second=groups[1].children;

  const firstX=first.map((_,i)=>i*pitch);
  const secondStart=(first.length-1)*pitch+pitch+groupGap;
  const secondX=second.map((_,i)=>secondStart+i*pitch);

  const firstCenter=(firstX[0]+firstX[firstX.length-1])/2;
  const secondCenter=(secondX[0]+secondX[secondX.length-1])/2;
  const personX=(firstCenter+secondCenter)/2;

  const positions=new Map([
    [prepared.person,{x:personX,y:0}],
    [groups[0].partner,{x:personX-spouseDistance,y:0}],
    [groups[1].partner,{x:personX+spouseDistance,y:0}]
  ]);

  first.forEach((id,i)=>positions.set(id,{x:firstX[i],y:generationHeight}));
  second.forEach((id,i)=>positions.set(id,{x:secondX[i],y:generationHeight}));

  const entries=[...positions.values()];
  for(let i=0;i<entries.length;i++)
    for(let j=i+1;j<entries.length;j++)
      if(Math.abs(entries[i].x-entries[j].x)<cardWidth&&
         Math.abs(entries[i].y-entries[j].y)<68)
        throw new Error("Isolated children card overlap");

  if(positions.size!==model.people.length)
    throw new Error("Isolated children card count mismatch");

  const xs=entries.map(p=>p.x);
  const minX=Math.min(...xs)-cardWidth/2;
  const maxX=Math.max(...xs)+cardWidth/2;

  return {
    algorithm:"TWO_CHILD_UNIONS_ISOLATED",
    positions,
    components:[],
    width:maxX-minX,
    multiMarriagePerson:prepared.person,
    partners:groups.map(g=>g.partner),
    groups
  };
}


function calculateMixedBranches(model,db,birthOrder,autoLayout,options={}){
  const prepared=prepare(model,db,birthOrder);

  if(!autoLayout||typeof autoLayout.calculate!=="function")
    throw new Error("FamilyAutoLayout is required");

  const cardWidth=options.cardWidth??192;
  const generationHeight=options.generationHeight??190;
  const spouseDistance=options.spouseDistance??216;
  const componentGap=options.componentGap??24;
  const isolatedGap=options.isolatedGap??24;
  const cardHeight=options.cardHeight??68;

  if(![cardWidth,generationHeight,spouseDistance,cardHeight]
      .every(v=>Number.isFinite(v)&&v>0)||
     ![componentGap,isolatedGap]
      .every(v=>Number.isFinite(v)&&v>=0))
    throw new Error("Invalid mixed layout dimensions");

  if(generationHeight<=cardHeight)
    throw new Error("Generation spacing too small");

  const top=new Set([
    prepared.person,
    ...prepared.groups.map(g=>g.partner)
  ]);

  if(model.families.some(f=>
    f.children.some(id=>top.has(id))
  ))throw new Error("Top marriage participants cannot be children");

  const lowerFamilies=model.families.filter(f=>
    !f.parents.some(id=>top.has(id))
  );

  const adjacency=new Map();

  function node(id){
    if(!adjacency.has(id))adjacency.set(id,new Set());
  }

  function link(a,b){
    node(a);
    node(b);
    adjacency.get(a).add(b);
    adjacency.get(b).add(a);
  }

  for(const family of lowerFamilies){
    const members=[...family.parents,...family.children];
    for(const id of members)node(id);
    for(let i=1;i<members.length;i++)
      link(members[0],members[i]);
  }

  const connected=new Set(adjacency.keys());
  const isolated=prepared.groups.flatMap(g=>
    g.children.filter(id=>!connected.has(id))
  );

  const classified=prepared.groups.map(g=>({
    connected:g.children.filter(id=>connected.has(id)),
    isolated:g.children.filter(id=>!connected.has(id))
  }));

  if(!classified.some(g=>
    g.connected.length>0&&g.isolated.length>0
  ))throw new Error("Mixed child group required");

  if(classified.some(g=>g.connected.length===0))
    throw new Error("Both marriages require connected branches");

  const expectedPeople=new Set([
    ...top,...connected,...isolated
  ]);

  if(expectedPeople.size!==model.people.length||
     model.people.some(id=>!expectedPeople.has(id)))
    throw new Error("Unconnected or duplicate lower person");

  const lower=autoLayout.calculate({
    people:model.people.filter(id=>connected.has(id)),
    families:lowerFamilies
  },db,birthOrder,options);

  const components=[];
  const membership=new Map();
  const visited=new Set();

  for(const start of adjacency.keys()){
    if(visited.has(start))continue;

    const stack=[start],members=new Set();
    visited.add(start);

    while(stack.length){
      const id=stack.pop();
      members.add(id);

      for(const next of adjacency.get(id)){
        if(visited.has(next))continue;
        visited.add(next);
        stack.push(next);
      }
    }

    const xs=[...members].map(id=>{
      const p=lower.positions.get(id);
      if(!p)throw new Error("Missing lower position");
      return p.x;
    });

    const component={
      members,
      left:Math.min(...xs)-cardWidth/2,
      right:Math.max(...xs)+cardWidth/2
    };

    components.push(component);
    for(const id of members)membership.set(id,component);
  }

  const ordered=[];
  const used=new Set();

  for(const group of prepared.groups){
    for(const child of group.children){
      if(!connected.has(child))continue;

      const component=membership.get(child);
      if(!component)throw new Error("Missing child component");

      if(used.has(component))continue;

      if([...component.members].some(id=>
        prepared.groups.some(other=>
          other!==group&&other.children.includes(id)
        )
      ))throw new Error("Component spans both marriages");

      used.add(component);
      ordered.push({component,group});
    }
  }

  if(used.size!==components.length)
    throw new Error("Unassigned lower component");

  const positions=new Map();
  let cursor=0;
  const placedComponents=new Set();

  for(const group of prepared.groups){
    for(const child of group.children){
      if(connected.has(child)){
        const c=membership.get(child);

        if(!c)
          throw new Error("Missing child component");

        if(placedComponents.has(c))
          continue;

        const shift=cursor-c.left;

        for(const id of c.members){
          const p=lower.positions.get(id);

          positions.set(id,{
            x:p.x+shift,
            y:p.y+generationHeight
          });
        }

        placedComponents.add(c);
        cursor+=c.right-c.left+componentGap;
      }else{
        positions.set(child,{
          x:cursor+cardWidth/2,
          y:generationHeight
        });

        cursor+=cardWidth+isolatedGap;
      }
    }
  }

  if(placedComponents.size!==components.length)
    throw new Error("Mixed component placement mismatch");

  const centers=prepared.groups.map(group=>{
    const xs=group.children.map(id=>positions.get(id).x);
    return (Math.min(...xs)+Math.max(...xs))/2;
  });

  const personX=(centers[0]+centers[1])/2;

  positions.set(prepared.person,{x:personX,y:0});
  prepared.groups.forEach((group,i)=>{
    positions.set(group.partner,{
      x:personX+(i===0?-spouseDistance:spouseDistance),
      y:0
    });
  });

  if(positions.size!==model.people.length)
    throw new Error("Mixed branch placement count mismatch");

  const entries=[...positions];

  for(let i=0;i<entries.length;i++)
    for(let j=i+1;j<entries.length;j++){
      const a=entries[i][1],b=entries[j][1];

      if(Math.abs(a.x-b.x)<cardWidth&&
         Math.abs(a.y-b.y)<cardHeight)
        throw new Error("Mixed branch card overlap");
    }

  const xs=entries.map(([,p])=>p.x);

  return {
    algorithm:"TWO_CHILD_UNIONS_MIXED",
    positions,
    components:lower.components,
    width:Math.max(...xs)-Math.min(...xs)+cardWidth,
    multiMarriagePerson:prepared.person,
    partners:prepared.groups.map(g=>g.partner),
    groups:prepared.groups.map(g=>({
      partner:g.partner,
      children:[...g.children]
    })),
    componentOrder:ordered.map(x=>components.indexOf(x.component))
  };
}

window.FamilyTwoChildUnionsLayout={prepare,calculate,calculateConnectedBranches,calculateAuto,calculateIsolatedChildren,calculateMixedBranches};

})();