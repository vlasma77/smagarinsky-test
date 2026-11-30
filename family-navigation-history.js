(function(){
"use strict";

function capture(state){
 if(!state || typeof state!=="object") throw new Error("Navigation state required");
 const zoom=state.zoom||{};
 return {
  center:state.center,
  selected:state.selected,
  expanded:[...(state.expanded||[])],
  collapsed:[...(state.collapsed||[])],
  navigationPath:[...(state.navigationPath||[])],
  zoom:{x:zoom.x??0,y:zoom.y??0,k:zoom.k??1},
  panelOpen:!!state.panelOpen
 };
}

function createHistory(){
 const stack=[];
 return {
  push(state){stack.push(capture(state));return stack.length;},
  pop(){return stack.length?capture(stack.pop()):null;},
  peek(){return stack.length?capture(stack[stack.length-1]):null;},
  clear(){stack.length=0;},
  get length(){return stack.length;}
 };
}

window.FamilyNavigationHistory={capture,createHistory};
})();
