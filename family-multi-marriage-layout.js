(function(){
"use strict";

function calculateTwoMarriages(model,personId,depth,spacingModule,options={}){
  const cardWidth=options.cardWidth??192;
  const cardHeight=options.cardHeight??80;
  const minGap=options.minGap??24;
  const siblingSpacing=options.siblingSpacing??248;
  const generationHeight=options.generationHeight??190;
  const busY=options.busY??100;

  if(!model||!Array.isArray(model.people)||!Array.isArray(model.families))
    throw new Error("Invalid family model");

  if(!model.people.includes(personId))
    throw new Error("Shared person is not visible");

  if(!spacingModule||typeof spacingModule.requiredDistance!=="function")
    throw new Error("FamilyBranchSpacing is required");

  if(!depth||typeof depth.get!=="function")
    throw new Error("Generation map is required");

  if(![cardWidth,cardHeight,siblingSpacing,generationHeight,busY].every(
    n=>Number.isFinite(n)&&n>0
  )||!Number.isFinite(minGap)||minGap<0||
    siblingSpacing<cardWidth+minGap||
    busY<=cardHeight/2||
    busY>=generationHeight-cardHeight/2)
    throw new Error("Invalid layout dimensions");

  const unions=model.families.filter(f=>
    f.married&&f.parents.length===2&&f.parents.includes(personId)
  ).sort((a,b)=>{
    const partnerA=a.parents.find(id=>id!==personId);
    const partnerB=b.parents.find(id=>id!==personId);
    return partnerA<partnerB?-1:partnerA>partnerB?1:0;
  });

  if(unions.length!==2)
    throw new Error("Exactly two marriages required");

  const partners=unions.map(f=>
    f.parents.find(id=>id!==personId)
  );

  if(new Set(partners).size!==2)
    throw new Error("Duplicate spouse");

  const level=depth.get(personId);

  if(!Number.isFinite(level)||
     partners.some(id=>depth.get(id)!==level))
    throw new Error("Spouses must share one generation");

  const birthOrder=options.birthOrder;
  const db=options.db;

  if((birthOrder&&!db)||(!birthOrder&&db))
    throw new Error("Birth order module and database must be provided together");

  if(birthOrder&&typeof birthOrder.sortChildren!=="function")
    throw new Error("Invalid birth order module");

  const childGroups=unions.map(f=>
    birthOrder
      ? birthOrder.sortChildren(f.children,db)
      : [...f.children]
  );

  const allChildren=childGroups.flat();

  if(new Set(allChildren).size!==allChildren.length)
    throw new Error("Child assigned to multiple unions");

  if(allChildren.some(id=>
    !model.people.includes(id)||depth.get(id)!==level+1
  ))
    throw new Error("Invalid child generation");

  const relativeChildren=childGroups.map((ids,index)=>
    ids.map((id,i)=>({
      id,
      x:(i-(ids.length-1)/2)*siblingSpacing,
      level:level+1
    }))
  );

  const spacing=spacingModule.requiredDistance(
    relativeChildren[0],relativeChildren[1],
    {cardWidth,minGap}
  );

  const distance=Math.max(cardWidth+minGap,spacing.minimum);

  const positions=new Map();
  const parentY=level*generationHeight;
  const childY=(level+1)*generationHeight;

  positions.set(personId,{x:0,y:parentY});
  positions.set(partners[0],{x:-distance,y:parentY});
  positions.set(partners[1],{x:distance,y:parentY});

  for(let side=0;side<2;side++){
    const center=(side===0?-distance:distance)/2;

    for(const child of relativeChildren[side]){
      positions.set(child.id,{
        x:child.x+center,
        y:childY
      });
    }
  }

  const segments=[];

  for(let side=0;side<2;side++){
    const family=unions[side];
    const orderedChildren=childGroups[side];
    const spouseX=side===0?-distance:distance;
    const center=spouseX/2;
    const start=Math.min(0,spouseX)+cardWidth/2;
    const end=Math.max(0,spouseX)-cardWidth/2;

    segments.push({
      family:family.id,type:"marriage",
      x1:start,y1:parentY,x2:end,y2:parentY
    });

    if(!orderedChildren.length)continue;

    const yBus=parentY+busY;
    const childXs=orderedChildren.map(id=>positions.get(id).x);

    segments.push({
      family:family.id,type:"trunk",
      x1:center,y1:parentY,x2:center,y2:yBus
    });

    const busLeft=Math.min(center,...childXs);
    const busRight=Math.max(center,...childXs);

    if(busRight>busLeft){
      segments.push({
        family:family.id,type:"bus",
        x1:busLeft,y1:yBus,
        x2:busRight,y2:yBus
      });
    }

    for(const id of orderedChildren){
      const x=positions.get(id).x;
      segments.push({
        family:family.id,type:"child",child:id,
        x1:x,y1:yBus,
        x2:x,y2:childY-cardHeight/2
      });
    }
  }

  return {
    positions,
    segments,
    distance,
    unions:unions.map(f=>f.id),
    limiting:spacing.limiting
  };
}

window.FamilyMultiMarriageLayout={calculateTwoMarriages};

})();