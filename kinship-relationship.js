(function(){
"use strict";

function getRelationship(db,id1,id2,lang="ru"){
  const en=lang==="en";

  if(!db||!db[id1]||!db[id2]) return null;

  if(id1===id2){
    return en?"Same person":"Один и тот же человек";
  }

  function ancestorDistance(ancestor,person){
    const queue=[[person,0]];
    const visited=new Set();
    let head=0;
    while(head<queue.length){
      const [id,depth]=queue[head++];
      if(id===ancestor)return depth;
      if(!id||visited.has(id)||!db[id])continue;
      visited.add(id);
      const parents=db[id].links?.parents||[];
      for(const parent of parents){
        if(parent&&db[parent]&&!visited.has(parent))queue.push([parent,depth+1]);
      }
    }
    return null;
  }

  const spouse1=db[id1].links?.spouse;
  const spouse2=db[id2].links?.spouse;

  const isSpouse =
    spouse1===id2 ||
    (Array.isArray(spouse1)&&spouse1.includes(id2)) ||
    spouse2===id1 ||
    (Array.isArray(spouse2)&&spouse2.includes(id1)) ||
    (Array.isArray(db[id1].links?.spouses)&&db[id1].links.spouses.includes(id2)) ||
    (Array.isArray(db[id2].links?.spouses)&&db[id2].links.spouses.includes(id1));

  if(isSpouse){
    if(db[id1].gender==="male") return en?"Husband":"Муж";
    if(db[id1].gender==="female") return en?"Wife":"Жена";
    return en?"Spouse":"Супруг(а)";
  }

  const gender1=db[id1].gender;
  const distanceDown=ancestorDistance(id1,id2);

  if(distanceDown!==null){
    if(distanceDown===1){
      return gender1==="female"
        ?(en?"Mother":"Мать")
        :(en?"Father":"Отец");
    }

    if(distanceDown===2){
      return gender1==="female"
        ?(en?"Grandmother":"Бабушка")
        :(en?"Grandfather":"Дед");
    }

    if(distanceDown===3){
      return gender1==="female"
        ?(en?"Great-grandmother":"Прабабушка")
        :(en?"Great-grandfather":"Прадед");
    }
  }

  if(distanceDown!==null&&distanceDown>=4){if(gender1==="male"||gender1==="female"){const prefix=(en?"Great-":"пра").repeat(distanceDown-2);return prefix+(en?(gender1==="female"?"grandmother":"grandfather"):(gender1==="female"?"бабушка":"дед"));}return en?"Ancestor, generation "+distanceDown:"Предок в "+distanceDown+"-м поколении";}
  const distanceUp=ancestorDistance(id2,id1);

  if(distanceUp!==null){
    if(distanceUp===1){
      return gender1==="female"
        ?(en?"Daughter":"Дочь")
        :(en?"Son":"Сын");
    }

    if(distanceUp===2){
      return gender1==="female"
        ?(en?"Granddaughter":"Внучка")
        :(en?"Grandson":"Внук");
    }

    if(distanceUp===3){
      return gender1==="female"
        ?(en?"Great-granddaughter":"Правнучка")
        :(en?"Great-grandson":"Правнук");
    }
  }

  if(distanceUp!==null&&distanceUp>=4){if(gender1==="male"||gender1==="female"){const prefix=(en?"Great-":"пра").repeat(distanceUp-2);return prefix+(en?(gender1==="female"?"granddaughter":"grandson"):(gender1==="female"?"внучка":"внук"));}return en?"Descendant, generation "+distanceUp:"Потомок в "+distanceUp+"-м поколении";}
  const parents1=db[id1].links?.parents||[];
  const parents2=db[id2].links?.parents||[];

  const sharedParents=parents1.filter(parent=>parent&&db[parent]&&parents2.includes(parent));

  if(sharedParents.length>0){
    if(gender1==="male") return en?"Brother":"Брат";
    if(gender1==="female") return en?"Sister":"Сестра";
  }

  function isSibling(a,b){
    if(a===b||!db[a]||!db[b]) return false;
    const pa=db[a].links?.parents||[];
    const pb=db[b].links?.parents||[];
    return pa.some(parent=>pb.includes(parent)&&db[parent]);
  }

  if(parents2.some(parent=>isSibling(id1,parent))){
    if(gender1==="male") return en?"Uncle":"Дядя";
    if(gender1==="female") return en?"Aunt":"Тётя";
  }

  if(parents1.some(parent=>isSibling(id2,parent))){
    if(gender1==="male") return en?"Nephew":"Племянник";
    if(gender1==="female") return en?"Niece":"Племянница";
  }
  const grandparents1=[...new Set(parents1.flatMap(parent=>db[parent]?.links?.parents||[]))];
  const grandparents2=[...new Set(parents2.flatMap(parent=>db[parent]?.links?.parents||[]))];

  const sharedGrandparents=grandparents1.filter(
    grandparent=>grandparents2.includes(grandparent)&&db[grandparent]
  );

  if(sharedParents.length===0&&sharedGrandparents.length>0){
    if(gender1==="male") return en?"First cousin":"Двоюродный брат";
    if(gender1==="female") return en?"First cousin":"Двоюродная сестра";
  }

  return null;
}

window.KinshipRelationship={getRelationship};

})();