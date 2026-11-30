(function(){
"use strict";

function buildUnions(people){
  const unions=new Map();

  for(const [id,person] of Object.entries(people)){
    const partners=[
      person.links?.spouse,
      ...(person.links?.spouses||[])
    ].filter(Boolean);

    for(const partner of partners){
      if(!people[partner]||partner===id)continue;
      const pair=[id,partner].sort();
      const key=pair.join("|");

      if(!unions.has(key)){
        unions.set(key,{
          key,
          parents:pair,
          children:[],
          married:true
        });
      }
    }
  }

  for(const [childId,person] of Object.entries(people)){
    const parents=[...new Set(
      (person.links?.parents||[]).filter(id=>people[id])
    )];

    if(parents.length!==2)continue;

    const pair=parents.sort();
    const key=pair.join("|");

    if(!unions.has(key)){
      unions.set(key,{
        key,
        parents:pair,
        children:[],
        married:false
      });
    }

    unions.get(key).children.push(childId);
  }

  return [...unions.values()];
}

function routeUnion(a,b,options={}){
  const halfW=options.halfW??96;
  const halfH=options.halfH??34;
  const laneOffset=options.laneOffset??36;

  if(!a||!b||!Number.isFinite(a.x)||!Number.isFinite(b.x)||
     !Number.isFinite(a.y)||!Number.isFinite(b.y)||
     a.y!==b.y)return null;

  const left=a.x<=b.x?a:b;
  const right=a.x<=b.x?b:a;
  const gap=right.x-left.x;

  if(gap>=2*halfW && gap<=2*halfW+64){
    return {
      type:"direct",
      d:`M${left.x+halfW},${left.y} H${right.x-halfW}`,
      anchor:{x:(left.x+right.x)/2,y:left.y}
    };
  }

  const laneY=left.y+halfH+laneOffset;

  return {
    type:"bypass",
    d:`M${left.x},${left.y+halfH} V${laneY} H${right.x} V${right.y+halfH}`,
    anchor:{x:(left.x+right.x)/2,y:laneY},
    partners:[{x:left.x,y:left.y},{x:right.x,y:right.y}]
  };
}
function routeChildren(unionRoute,childPositions,options={}){
  if(!unionRoute||!Array.isArray(childPositions)||!childPositions.length)
    return [];

  const halfH=options.halfH??34;
  const busOffset=options.busOffset??50;
  const children=childPositions.filter(p=>
    p&&Number.isFinite(p.x)&&Number.isFinite(p.y)
  );

  if(!children.length)return [];

  const anchor=unionRoute.anchor;
  let trunkX=options.trunkX;

  if(trunkX===undefined){
    trunkX=anchor.x;

    if(unionRoute.type==="bypass"&&
       Array.isArray(unionRoute.partners)&&
       unionRoute.partners.length===2){

      const [a,b]=unionRoute.partners;
      const center=children.reduce((sum,c)=>sum+c.x,0)/children.length;
      const da=Math.abs(a.x-center);
      const db=Math.abs(b.x-center);

      trunkX=da<db?a.x:db<da?b.x:Math.max(a.x,b.x);
    }
  }
  const busY=anchor.y+busOffset;
  const childTop=Math.min(...children.map(p=>p.y-halfH));

  if(busY>=childTop)return [];

  const xs=[trunkX,...children.map(p=>p.x)];
  const paths=[
    {type:"parent",d:`M${trunkX},${anchor.y} V${busY}`},
    {type:"parent",d:`M${Math.min(...xs)},${busY} H${Math.max(...xs)}`}
  ];

  for(const child of children){
    paths.push({
      type:"parent",
      d:`M${child.x},${busY} V${child.y-halfH}`
    });
  }

  return paths;
}
function routeMultipleUnions(person,partners,options={}){
  const halfW=options.halfW??96;
  const halfH=options.halfH??34;
  const firstLane=options.firstLane??36;
  const laneStep=options.laneStep??20;

  if(!person||!Array.isArray(partners))return null;

  const valid=partners.filter(p=>
    p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&
    p.y===person.y&&p.x!==person.x
  );

  const direct=[];
  const bypass=[];

  for(const partner of valid){
    const gap=Math.abs(partner.x-person.x);

    if(gap>=2*halfW&&gap<=2*halfW+64){
      direct.push({
        partner,
        route:routeUnion(person,partner,options)
      });
    }else{
      bypass.push(partner);
    }
  }

  bypass.sort((a,b)=>
    Math.abs(a.x-person.x)-Math.abs(b.x-person.x)
  );

  const routes=[];
  const paths=[];

  for(const item of direct){
    routes.push({
      partner:item.partner,
      type:"direct",
      laneY:person.y,
      anchor:item.route.anchor
    });
    paths.push({
      type:"marriage",
      d:item.route.d
    });
  }

  if(bypass.length){
    const maxLane=person.y+halfH+firstLane+
      (bypass.length-1)*laneStep;

    paths.push({
      type:"marriage",
      d:`M${person.x},${person.y+halfH} V${maxLane}`
    });

    bypass.forEach((partner,index)=>{
      const laneY=person.y+halfH+firstLane+
        index*laneStep;

      paths.push({
        type:"marriage",
        d:`M${person.x},${laneY} H${partner.x} V${partner.y+halfH}`
      });

      routes.push({
        partner,
        type:"bypass",
        laneY,
        anchor:{x:(person.x+partner.x)/2,y:laneY}
      });
    });
  }

  return {paths,routes};
}
window.FamilyUnionRouting={buildUnions,routeUnion,routeChildren,routeMultipleUnions};
})();