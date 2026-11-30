(function(){
"use strict";

function requiredDistance(left,right,options={}){
  if(!Array.isArray(left)||!Array.isArray(right))
    throw new Error("Branches must be arrays");

  const cardWidth=options.cardWidth??192;
  const minGap=options.minGap??24;

  if(!Number.isFinite(cardWidth)||cardWidth<=0||
     !Number.isFinite(minGap)||minGap<0)
    throw new Error("Invalid spacing options");

  for(const a of left){
    if(!a||!Number.isFinite(a.x)||!Number.isFinite(a.level))
      throw new Error("Invalid left branch position");
  }

  for(const b of right){
    if(!b||!Number.isFinite(b.x)||!Number.isFinite(b.level))
      throw new Error("Invalid right branch position");
  }

  const constraints=[];

  for(const a of left){
    for(const b of right){
      if(a.level!==b.level)continue;

      constraints.push({
        left:a.id,
        right:b.id,
        level:a.level,
        required:a.x-b.x+cardWidth+minGap
      });
    }
  }

  const minimum=Math.max(
    cardWidth+minGap,
    ...constraints.map(c=>c.required)
  );

  const limiting=constraints.filter(
    c=>c.required===minimum
  );

  return {
    minimum,
    limiting,
    constraints
  };
}

window.FamilyBranchSpacing={
  requiredDistance
};

})();