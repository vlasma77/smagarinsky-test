(function(){
"use strict";

function calculateIndependentBlocks(model,depth,options={}){
  const spacing=options.spacing??248;
  const cardWidth=options.cardWidth??192;
  const height=options.height??190;
  if(!(spacing>=cardWidth&&cardWidth>0&&height>0))
    throw new Error("Invalid layout dimensions");

  const positions=new Map();
  const occupied=new Set();
  const blocks=[];

  for(const family of model.families){
    for(const id of family.parents){
      if(occupied.has(id))
        throw new Error("Shared parent requires multi-family layout: "+id);
      occupied.add(id);
    }
    for(const id of family.children){
      if(occupied.has(id))
        throw new Error("Person belongs to multiple blocks: "+id);
      occupied.add(id);
    }
  }

  let cursor=0;

  for(const family of model.families){
    const parentLevels=family.parents.map(id=>depth.get(id));
    const childLevels=family.children.map(id=>depth.get(id));

    if([...parentLevels,...childLevels].some(x=>!Number.isFinite(x)))
      throw new Error("Missing generation: "+family.id);

    if(parentLevels.some(x=>x!==parentLevels[0]))
      throw new Error("Parents on different generations: "+family.id);

    if(childLevels.some(x=>x!==parentLevels[0]+1))
      throw new Error("Invalid child generation: "+family.id);

    const parentSpan=Math.max(0,family.parents.length-1)*spacing+cardWidth;
    const childSpan=Math.max(0,family.children.length-1)*spacing+cardWidth;
    const width=Math.max(parentSpan,childSpan);
    const center=cursor+width/2;

    for(const [i,id] of family.parents.entries())
      positions.set(id,{
        x:center+(i-(family.parents.length-1)/2)*spacing,
        y:parentLevels[0]*height
      });

    for(const [i,id] of family.children.entries())
      positions.set(id,{
        x:center+(i-(family.children.length-1)/2)*spacing,
        y:childLevels[i]*height
      });

    blocks.push({id:family.id,left:cursor,right:cursor+width,center,width});
    cursor+=width+(spacing-cardWidth);
  }

  // Isolated people are deliberately unsupported in this first prototype.
  if(positions.size!==model.people.length)
    throw new Error("Unplaced or isolated people");

  return {positions,blocks};
}

window.FamilyBlockLayout={calculateIndependentBlocks};

})();
