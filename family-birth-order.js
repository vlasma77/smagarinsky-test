(function(){
"use strict";

function parseBirth(value){
  const original=String(value??"").trim();

  if(!original)
    return {kind:"EMPTY",year:null,month:null,day:null,precision:9};

  const normalized=original.replace(/^(?:~|\u043e\u043a\.)\s*/i,"");
  const approximate=normalized!==original;
  const boundary="(?=$|[\\s\\u2013\\u2014-])";

  const full=new RegExp(
    "^(\\d{1,2})\\.(\\d{1,2})\\.(\\d{4})(?:\\/(\\d{4}))?"+boundary
  ).exec(normalized);

  if(full){
    const day=Number(full[1]);
    const month=Number(full[2]);
    const year=Number(full[3]);
    const alternative=full[4]?Number(full[4]):null;

    const date=new Date(Date.UTC(year,month-1,day));

    if(date.getUTCFullYear()!==year||
       date.getUTCMonth()!==month-1||
       date.getUTCDate()!==day)
      return {kind:"INVALID",year:null,month:null,day:null,precision:9};

    return {
      kind:alternative?"ALTERNATIVE_FULL":
        approximate?"APPROX_FULL":"FULL",
      year,month,day,alternative,
      precision:alternative||approximate?2:0
    };
  }

  const monthYear=new RegExp(
    "^(\\d{1,2})\\.(\\d{4})"+boundary
  ).exec(normalized);

  if(monthYear){
    const month=Number(monthYear[1]);
    const year=Number(monthYear[2]);

    if(month<1||month>12)
      return {kind:"INVALID",year:null,month:null,day:null,precision:9};

    return {kind:"MONTH",year,month,day:null,precision:1};
  }

  const yearMatch=new RegExp(
    "^(\\d{4})(?:\\/(\\d{4}))?"+boundary
  ).exec(normalized);

  if(yearMatch){
    const year=Number(yearMatch[1]);
    const alternative=yearMatch[2]?Number(yearMatch[2]):null;

    return {
      kind:alternative?"ALTERNATIVE_YEAR":
        approximate?"APPROX_YEAR":"YEAR",
      year,month:null,day:null,alternative,
      precision:alternative||approximate?3:2
    };
  }

  return {
    kind:/^\?/.test(original)?"UNKNOWN":"OTHER",
    year:null,month:null,day:null,precision:9
  };
}

function compareIds(a,b){
  return a<b?-1:a>b?1:0;
}

function birthKey(id,db){
  const person=db[id];

  if(!person)
    throw new Error("Person not found: "+id);

  const birth=parseBirth(person.years);

  return {
    id,
    birth,
    key:birth.year===null?Infinity:
      birth.year*10000+(birth.month??1)*100+(birth.day??1)
  };
}

function sortChildren(ids,db){
  if(!Array.isArray(ids))
    throw new Error("Children must be an array");

  if(!db||typeof db!=="object")
    throw new Error("Database is required");

  if(new Set(ids).size!==ids.length)
    throw new Error("Duplicate child ID");

  return ids.map(id=>birthKey(id,db))
    .sort((a,b)=>{
      const aKnown=Number.isFinite(a.key);
      const bKnown=Number.isFinite(b.key);

      if(aKnown!==bKnown)return aKnown?-1:1;

      if(aKnown&&a.key!==b.key)return a.key-b.key;

      if(a.birth.precision!==b.birth.precision)
        return a.birth.precision-b.birth.precision;

      return compareIds(a.id,b.id);
    })
    .map(entry=>entry.id);
}

window.FamilyBirthOrder={
  parseBirth,
  sortChildren
};

})();