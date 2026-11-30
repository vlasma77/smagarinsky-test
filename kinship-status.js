(function(){
"use strict";

function getStatuses(db,path,referenceId,lang="ru"){
  const en=lang==="en";

  if(!db||!Array.isArray(path)||!db[referenceId]){
    return [];
  }

  return path.map(function(id){
    let status;

    if(id===referenceId){
      status=en?"Reference person":"Исходная персона";
    }else{
      status=window.KinshipRelationship?.getRelationship(
        db,id,referenceId,lang
      );

      if(!status){
        status=en?"Relationship not specified":"Родство не уточнено";
      }
    }

    return {
      id:id,
      name:db[id]?.name?.[lang]||db[id]?.name?.ru||id,
      status:status
    };
  });
}

window.KinshipStatus={getStatuses};

})();