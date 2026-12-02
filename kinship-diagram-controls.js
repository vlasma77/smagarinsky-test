(function(){
    "use strict";

    const MIN_SCALE=0.10;
    const MAX_SCALE=2;
    const STEP=0.25;
    const SMALL_STEP=0.10;

    function clamp(value){
        return Math.max(
            MIN_SCALE,
            Math.min(MAX_SCALE,value)
        );
    }

    function attach(container,wrapper,svg,options={}){

        if(!container||!wrapper||!svg){
            return null;
        }

        const lang=options.lang||"ru";
        const en=lang==="en";

        const baseWidth=Number(
            svg.getAttribute("width")
        );

        const baseHeight=Number(
            svg.getAttribute("height")
        );

        if(!Number.isFinite(baseWidth)||
           !Number.isFinite(baseHeight)||
           baseWidth<=0||baseHeight<=0){
            return null;
        }

        let scale=1;
        let fullscreen=false;
        let fullscreenPlaceholder=null;
        let fullscreenLayer=null;
        let originalContainerStyle=null;
        let originalWrapperStyle=null;
        let originalToolbarStyle=null;
        let previousFocus=null;

        const toolbar=document.createElement("div");

        toolbar.className="kinship-diagram-toolbar";

        if(!document.getElementById("kinship-mobile-toolbar-css")){
            const style=document.createElement("style");
            style.id="kinship-mobile-toolbar-css";

            style.textContent=`
                @media (max-width:800px), (hover:none) and (pointer:coarse) {
                    .kinship-diagram-toolbar {
                        box-sizing:border-box;
                        display:grid!important;
                        grid-template-columns:repeat(6,minmax(0,1fr));
                        align-items:center;
                        gap:3px!important;
                        padding:4px!important;
                        margin-bottom:4px!important;
                        border-radius:6px!important;
                    }

                    .kinship-diagram-toolbar button {
                        box-sizing:border-box;
                        width:100%!important;
                        min-width:0!important;
                        min-height:44px!important;
                        padding:4px 2px!important;
                        margin:0!important;
                        white-space:nowrap;
                        font-size:13px!important;
                        line-height:1.2!important;
                    }

                    .kinship-diagram-toolbar
                    .kinship-zoom-indicator {
                        min-width:0!important;
                        width:100%;
                        font-size:13px!important;
                        white-space:nowrap;
                    }
                }
            `;

            document.head.appendChild(style);
        }


        toolbar.style.cssText=[
            "display:flex",
            "align-items:center",
            "justify-content:center",
            "flex-wrap:wrap",
            "gap:8px",
            "padding:10px 8px",
            "margin-bottom:8px",
            "border:1px solid #c9b99f",
            "border-radius:8px",
            "background:#f3eee5",
            "color:#57483b",
            "font-family:Arial,sans-serif"
        ].join(";");

        toolbar.setAttribute("role","group");

        toolbar.setAttribute(
            "aria-label",
            en?"Diagram controls":
            "\u0423\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u0438\u0435 \u0441\u0445\u0435\u043c\u043e\u0439"
        );

        function makeButton(text,title,handler){

            const button=document.createElement("button");

            button.type="button";
            button.textContent=text;
            button.title=title;

            button.setAttribute("aria-label",title);

            button.style.cssText=[
                "min-width:44px",
                "min-height:44px",
                "padding:8px 12px",
                "border:1px solid #b6a28b",
                "border-radius:6px",
                "background:#fffdf8",
                "color:#57483b",
                "font-size:15px",
                "font-weight:600",
                "cursor:pointer"
            ].join(";");

            button.addEventListener(
                "click",handler
            );

            return button;
        }

        const indicator=document.createElement("span");

        indicator.className="kinship-zoom-indicator";

        indicator.style.cssText=[
            "min-width:58px",
            "text-align:center",
            "font-size:15px",
            "font-weight:700",
            "font-variant-numeric:tabular-nums"
        ].join(";");

        indicator.setAttribute("aria-live","polite");

        function updateControls(){

            indicator.textContent=
                Math.round(scale*100)+"%";

            minus.disabled=scale<=MIN_SCALE;
            plus.disabled=scale>=MAX_SCALE;

            minus.style.opacity=
                minus.disabled?"0.45":"1";

            plus.style.opacity=
                plus.disabled?"0.45":"1";
        }

        function setScale(value,anchor=null){

            value=Number(value);

            if(!Number.isFinite(value)){
                return scale;
            }

            const next=clamp(value);

            const x=anchor?.x??
                wrapper.clientWidth/2;

            const y=anchor?.y??
                wrapper.clientHeight/2;

            const contentX=
                (wrapper.scrollLeft+x)/scale;

            const contentY=
                (wrapper.scrollTop+y)/scale;

            scale=next;

            const width=baseWidth*scale;
            const height=baseHeight*scale;

            svg.setAttribute("width",String(width));
            svg.setAttribute("height",String(height));

            svg.style.width=width+"px";
            svg.style.height=height+"px";
            svg.style.maxWidth="none";
            svg.style.maxHeight="none";
            svg.style.flexShrink="0";
            svg.style.display="block";

            wrapper.scrollLeft=contentX*scale-x;
            wrapper.scrollTop=contentY*scale-y;

            updateControls();

            if(typeof options.onScaleChange==="function"){
                options.onScaleChange(scale);
            }

            return scale;
        }

        function zoomIn(){
            return setScale(scale+(scale<0.5?SMALL_STEP:STEP));
        }

        function zoomOut(){
            return setScale(scale-(scale<0.5?SMALL_STEP:STEP));
        }

        function reset(){

            setScale(1);

            wrapper.scrollLeft=0;
            wrapper.scrollTop=0;

            return scale;
        }

        function fit(){

            const width=wrapper.clientWidth;

            const maxHeight=parseFloat(
                getComputedStyle(wrapper).maxHeight
            );

            const height=fullscreen
                ?wrapper.clientHeight
                :Number.isFinite(maxHeight)&&maxHeight>0
                    ?maxHeight
                    :wrapper.clientHeight;

            if(width<=0||height<=0){
                return scale;
            }

            const next=Math.min(
                (width-16)/baseWidth,
                (height-16)/baseHeight,
                1
            );

            setScale(next);

            wrapper.scrollLeft=0;
            wrapper.scrollTop=0;

            return scale;
        }

        const minus=makeButton(
            "\u2212",
            en?"Zoom out":
            "\u0423\u043c\u0435\u043d\u044c\u0448\u0438\u0442\u044c",
            zoomOut
        );

        const plus=makeButton(
            "+",
            en?"Zoom in":
            "\u0423\u0432\u0435\u043b\u0438\u0447\u0438\u0442\u044c",
            zoomIn
        );

        const fitButton=makeButton(
            en?"Fit":
            "\u0412\u043f\u0438\u0441\u0430\u0442\u044c",
            en?"Fit diagram":
            "\u0412\u043f\u0438\u0441\u0430\u0442\u044c \u0441\u0445\u0435\u043c\u0443",
            fit
        );

        const resetButton=makeButton(
            "100%",
            en?"Reset zoom":
            "\u0418\u0441\u0445\u043e\u0434\u043d\u044b\u0439 \u043c\u0430\u0441\u0448\u0442\u0430\u0431",
            reset
        );

        function updateFullscreenButton(){

            const title=fullscreen
                ?(en?"Exit full screen":
                  "\u0412\u044b\u0439\u0442\u0438 \u0438\u0437 \u043f\u043e\u043b\u043d\u043e\u044d\u043a\u0440\u0430\u043d\u043d\u043e\u0433\u043e \u0440\u0435\u0436\u0438\u043c\u0430")
                :(en?"Full screen":
                  "\u041f\u043e\u043b\u043d\u043e\u044d\u043a\u0440\u0430\u043d\u043d\u044b\u0439 \u0440\u0435\u0436\u0438\u043c");

            fullscreenButton.textContent=
                fullscreen?"\u2715":"\u26F6";

            fullscreenButton.title=title;

            fullscreenButton.setAttribute(
                "aria-label",title
            );

            fullscreenButton.setAttribute(
                "aria-pressed",String(fullscreen)
            );
        }

        function restoreStyle(element,value){

            if(value===null){
                element.removeAttribute("style");
            }else{
                element.setAttribute("style",value);
            }
        }

        function enterFullscreen(){

            if(fullscreen)return true;

            if(!container.parentNode)return false;

            cancelGestures();

            const left=wrapper.scrollLeft;
            const top=wrapper.scrollTop;

            previousFocus=document.activeElement;

            originalContainerStyle=
                container.getAttribute("style");

            originalWrapperStyle=
                wrapper.getAttribute("style");

            originalToolbarStyle=
                toolbar.getAttribute("style");

            fullscreenPlaceholder=
                document.createComment(
                    "kinship-fullscreen-placeholder"
                );

            container.parentNode.insertBefore(
                fullscreenPlaceholder,container
            );

            fullscreenLayer=
                document.createElement("div");

            fullscreenLayer.className=
                "kinship-fullscreen-layer";

            fullscreenLayer.style.cssText=[
                "position:fixed",
                "inset:0",
                "width:100%",
                "height:100%",
                "height:100dvh",
                "box-sizing:border-box",
                "padding:4px",
                "background:#1a273d",
                "z-index:10000",
                "display:flex",
                "flex-direction:column",
                "overflow:hidden"
            ].join(";");

            fullscreenLayer.setAttribute(
                "role","dialog"
            );

            fullscreenLayer.setAttribute(
                "aria-modal","true"
            );

            fullscreenLayer.setAttribute(
                "aria-label",
                en?"Full screen diagram":
                "\u041f\u043e\u043b\u043d\u043e\u044d\u043a\u0440\u0430\u043d\u043d\u0430\u044f \u0441\u0445\u0435\u043c\u0430"
            );

            document.body.appendChild(
                fullscreenLayer
            );

            fullscreenLayer.appendChild(
                container
            );

            container.style.setProperty(
                "display","flex","important"
            );

            container.style.setProperty(
                "flex-direction","column","important"
            );

            container.style.setProperty(
                "flex","1 1 0","important"
            );

            container.style.setProperty(
                "min-height","0","important"
            );

            container.style.setProperty(
                "width","100%","important"
            );

            container.style.setProperty(
                "max-width","100%","important"
            );

            container.style.setProperty(
                "overflow","hidden","important"
            );

            toolbar.style.flexShrink="0";

            wrapper.style.setProperty(
                "flex","1 1 0","important"
            );

            wrapper.style.setProperty(
                "height","auto","important"
            );

            wrapper.style.setProperty(
                "max-height","none","important"
            );

            wrapper.style.setProperty(
                "min-height","0","important"
            );

            wrapper.style.setProperty(
                "width","100%","important"
            );

            wrapper.style.setProperty(
                "box-sizing","border-box","important"
            );

            wrapper.style.setProperty(
                "overflow","auto","important"
            );

            fullscreen=true;

            wrapper.scrollLeft=left;
            wrapper.scrollTop=top;

            updateFullscreenButton();

            fullscreenButton.focus({
                preventScroll:true
            });

            return true;
        }

        function exitFullscreen(){

            if(!fullscreen)return false;

            cancelGestures();

            const left=wrapper.scrollLeft;
            const top=wrapper.scrollTop;

            fullscreen=false;

            if(fullscreenPlaceholder?.parentNode){
                fullscreenPlaceholder.replaceWith(
                    container
                );
            }

            restoreStyle(
                container,originalContainerStyle
            );

            restoreStyle(
                wrapper,originalWrapperStyle
            );

            restoreStyle(
                toolbar,originalToolbarStyle
            );

            fullscreenLayer?.remove();

            fullscreenPlaceholder=null;
            fullscreenLayer=null;

            wrapper.scrollLeft=left;
            wrapper.scrollTop=top;

            updateFullscreenButton();

            if(previousFocus?.isConnected){
                previousFocus.focus({
                    preventScroll:true
                });
            }

            previousFocus=null;

            return true;
        }

        function toggleFullscreen(){

            return fullscreen
                ?exitFullscreen()
                :enterFullscreen();
        }

        const fullscreenButton=makeButton(
            "\u26F6",
            en?"Full screen":
            "\u041f\u043e\u043b\u043d\u043e\u044d\u043a\u0440\u0430\u043d\u043d\u044b\u0439 \u0440\u0435\u0436\u0438\u043c",
            toggleFullscreen
        );

        fullscreenButton.className=
            "kinship-fullscreen-toggle";

        updateFullscreenButton();

        toolbar.append(
            minus,
            indicator,
            plus,
            fitButton,
            resetButton,
            fullscreenButton
        );

        const compactToolbarQuery=window.matchMedia(
            "(max-width:800px), (hover:none) and (pointer:coarse)"
        );

        const originalFitText=fitButton.textContent;

        function updateCompactToolbar(){
            fitButton.textContent=compactToolbarQuery.matches
                ?"\u2922"
                :originalFitText;
        }

        updateCompactToolbar();

        container.insertBefore(toolbar,wrapper);

        wrapper.style.overflow="auto";

        setScale(options.initialScale??1);

        const listeners=[];
        const pointers=new Map();

        let gesture=null;

        const originalTouchAction=wrapper.style.touchAction;
        const originalCursor=wrapper.style.cursor;
        const originalUserSelect=wrapper.style.userSelect;

        wrapper.style.touchAction="none";
        wrapper.style.cursor="grab";
        wrapper.style.userSelect="none";

        function listen(target,type,handler,settings){

            target.addEventListener(
                type,handler,settings
            );

            listeners.push(
                ()=>target.removeEventListener(
                    type,handler,settings
                )
            );
        }

        listen(
            compactToolbarQuery,"change",
            updateCompactToolbar
        );

        function localPoint(x,y){

            const rect=wrapper.getBoundingClientRect();

            return {
                x:x-rect.left-wrapper.clientLeft,
                y:y-rect.top-wrapper.clientTop
            };
        }

        function getPinch(){

            const points=[...pointers.values()];

            if(points.length<2)return null;

            const a=points[0];
            const b=points[1];

            return {
                distance:Math.hypot(
                    b.x-a.x,b.y-a.y
                ),
                center:localPoint(
                    (a.x+b.x)/2,
                    (a.y+b.y)/2
                )
            };
        }

        function startGesture(){

            if(pointers.size>=2){

                const pinch=getPinch();

                if(!pinch||pinch.distance<1){
                    gesture=null;
                    return;
                }

                gesture={
                    type:"pinch",
                    distance:pinch.distance,
                    scale,
                    contentX:
                        (wrapper.scrollLeft+
                         pinch.center.x)/scale,
                    contentY:
                        (wrapper.scrollTop+
                         pinch.center.y)/scale
                };

            }else if(pointers.size===1){

                const point=[...pointers.values()][0];

                gesture={
                    type:"pan",
                    x:point.x,
                    y:point.y,
                    scrollLeft:wrapper.scrollLeft,
                    scrollTop:wrapper.scrollTop
                };

            }else{

                gesture=null;
            }

            wrapper.style.cursor=
                pointers.size?"grabbing":"grab";
        }

        function onPointerDown(event){

            if(event.pointerType==="mouse"&&
               event.button!==0){
                return;
            }

            if(!svg.contains(event.target)){
                return;
            }

            if(event.target.closest?.(
                "button,a,input,select,textarea"
            )){
                return;
            }

            if(pointers.size>=2)return;

            pointers.set(event.pointerId,{
                x:event.clientX,
                y:event.clientY
            });

            try{
                wrapper.setPointerCapture(
                    event.pointerId
                );
            }catch(error){}

            startGesture();

            if(event.cancelable){
                event.preventDefault();
            }
        }

        function onPointerMove(event){

            if(!pointers.has(event.pointerId)){
                return;
            }

            pointers.set(event.pointerId,{
                x:event.clientX,
                y:event.clientY
            });

            if(!gesture)return;

            if(gesture.type==="pan"&&
               pointers.size===1){

                wrapper.scrollLeft=
                    gesture.scrollLeft-
                    (event.clientX-gesture.x);

                wrapper.scrollTop=
                    gesture.scrollTop-
                    (event.clientY-gesture.y);

            }else if(gesture.type==="pinch"&&
                     pointers.size>=2){

                const pinch=getPinch();

                if(!pinch)return;

                const next=clamp(
                    gesture.scale*
                    pinch.distance/
                    gesture.distance
                );

                setScale(next,pinch.center);

                wrapper.scrollLeft=
                    gesture.contentX*scale-
                    pinch.center.x;

                wrapper.scrollTop=
                    gesture.contentY*scale-
                    pinch.center.y;
            }

            if(event.cancelable){
                event.preventDefault();
            }
        }

        function onPointerEnd(event){

            if(!pointers.has(event.pointerId)){
                return;
            }

            pointers.delete(event.pointerId);

            try{
                if(wrapper.hasPointerCapture(
                    event.pointerId
                )){
                    wrapper.releasePointerCapture(
                        event.pointerId
                    );
                }
            }catch(error){}

            startGesture();
        }

        function onWheel(event){

            if(!event.ctrlKey)return;

            if(event.cancelable){
                event.preventDefault();
            }

            const unit=
                event.deltaMode===1?16:
                event.deltaMode===2?
                    wrapper.clientHeight:1;

            const delta=event.deltaY*unit;

            const factor=Math.exp(
                -delta*0.002
            );

            setScale(
                scale*factor,
                localPoint(
                    event.clientX,
                    event.clientY
                )
            );
        }

        function cancelGestures(){

            const ids=[...pointers.keys()];

            pointers.clear();

            for(const id of ids){

                try{
                    if(wrapper.hasPointerCapture(id)){
                        wrapper.releasePointerCapture(id);
                    }
                }catch(error){}
            }

            gesture=null;
            wrapper.style.cursor="grab";
        }

        listen(
            wrapper,"pointerdown",
            onPointerDown
        );

        listen(
            wrapper,"pointermove",
            onPointerMove
        );

        listen(
            wrapper,"pointerup",
            onPointerEnd
        );

        listen(
            wrapper,"pointercancel",
            onPointerEnd
        );

        listen(
            wrapper,"lostpointercapture",
            onPointerEnd
        );

        listen(
            wrapper,"wheel",
            onWheel,{passive:false}
        );

        listen(
            window,"blur",
            cancelGestures
        );

        function onFullscreenKeydown(event){

            if(!fullscreen)return;

            if(event.key==="Escape"){

                event.preventDefault();
                event.stopImmediatePropagation();

                exitFullscreen();

                return;
            }

            if(event.key==="Tab"){

                const controls=[
                    ...toolbar.querySelectorAll(
                        "button:not(:disabled)"
                    )
                ];

                if(!controls.length)return;

                const first=controls[0];
                const last=controls[controls.length-1];
                const active=document.activeElement;

                if(event.shiftKey&&
                   (active===first||
                    !toolbar.contains(active))){

                    event.preventDefault();
                    last.focus();

                }else if(!event.shiftKey&&
                         (active===last||
                          !toolbar.contains(active))){

                    event.preventDefault();
                    first.focus();
                }
            }
        }

        listen(
            document,"keydown",
            onFullscreenKeydown,true
        );

        const fullscreenObserver=
            new MutationObserver(function(){

                if(!fullscreen)return;

                const overlay=
                    document.getElementById(
                        "kinshipOverlay"
                    );

                if(overlay&&
                   fullscreenPlaceholder&&
                   overlay.contains(
                       fullscreenPlaceholder
                   )&&
                   !overlay.classList.contains("open")){

                    exitFullscreen();
                }
            });

        const observedOverlay=
            document.getElementById("kinshipOverlay");

        if(observedOverlay){

            fullscreenObserver.observe(
                observedOverlay,{
                    attributes:true,
                    attributeFilter:["class"]
                }
            );
        }

        function destroy(){

            exitFullscreen();

            fullscreenObserver.disconnect();

            cancelGestures();

            for(const remove of listeners){
                remove();
            }

            listeners.length=0;

            wrapper.style.touchAction=
                originalTouchAction;

            wrapper.style.cursor=
                originalCursor;

            wrapper.style.userSelect=
                originalUserSelect;

            toolbar.remove();
        }

        return {
            toolbar,
            wrapper,
            svg,
            setScale,
            zoomIn,
            zoomOut,
            fit,
            reset,
            destroy,
            getScale:()=>scale,
            enterFullscreen,
            exitFullscreen,
            toggleFullscreen,
            isFullscreen:()=>fullscreen,
            baseWidth,
            baseHeight
        };
    }

    window.KinshipDiagramControls={
        attach,
        clamp,
        MIN_SCALE,
        MAX_SCALE,
        STEP
    };

})();