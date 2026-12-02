(function(){
    "use strict";

    function getParents(db,id){
        return (db[id]?.links?.parents||[])
            .filter(parentId=>db[parentId]);
    }

    function getSpouses(db,id){
        const links=db[id]?.links||{};
        const spouses=[
            links.spouse,
            ...(Array.isArray(links.spouses)?links.spouses:[])
        ];
        return [...new Set(spouses.filter(
            spouseId=>spouseId&&db[spouseId]&&spouseId!==id
        ))];
    }

    function getConnection(db,fromId,toId,lang="ru"){
        if(!db[fromId]||!db[toId]||fromId===toId)return null;

        const en=lang==="en";
        const female=db[toId].gender==="female";
        let type=null;
        let label=null;
        let generationDelta=0;

        if(getParents(db,fromId).includes(toId)){
            type="parent";
            label=en?(female?"Mother":"Father"):(female?"\u041c\u0430\u0442\u044c":"\u041e\u0442\u0435\u0446");
            generationDelta=-1;
        }else if(getParents(db,toId).includes(fromId)){
            type="child";
            label=en?(female?"Daughter":"Son"):(female?"\u0414\u043e\u0447\u044c":"\u0421\u044b\u043d");
            generationDelta=1;
        }else if(getSpouses(db,fromId).includes(toId)||
                 getSpouses(db,toId).includes(fromId)){
            type="marriage";
            label=en?(female?"Wife":"Husband"):(female?"\u0416\u0435\u043d\u0430":"\u041c\u0443\u0436");
        }

        if(!type)return null;

        return {
            fromId,
            toId,
            type,
            label,
            generationDelta
        };
    }

    function getHorizontalLabel(db,fromId,toId,lang="ru"){
        if(!db[fromId]||!db[toId]||fromId===toId)return null;

        return window.KinshipRelationship?.getRelationship(
            db,toId,fromId,lang
        )||null;
    }

    function prepare(db,path,lang="ru",expanded=false){
        if(!db||!Array.isArray(path)||!path.length)return null;
        if(path.some(id=>!db[id]))return null;

        const nodes=new Map();
        const route=[];
        const conflicts=[];
        let generation=0;

        function addNode(id,level,onRoute){
            if(!db[id])return;
            if(nodes.has(id)){
                if(nodes.get(id).generation!==level){
                    conflicts.push({
                        id,
                        existing:nodes.get(id).generation,
                        proposed:level
                    });
                }
                return;
            }

            const p=db[id];

            nodes.set(id,{
                id,
                name:p.name?.[lang]||p.name?.ru||id,
                gender:p.gender||"",
                years:p.years||"",
                photo:p.mainPhoto||"",
                generation:level,
                onRoute
            });
        }

        addNode(path[0],0,true);

        for(let i=1;i<path.length;i++){
            const edge=getConnection(db,path[i-1],path[i],lang);
            if(!edge)return null;

            generation+=edge.generationDelta;
            addNode(path[i],generation,true);
            route.push(edge);
        }

        if(expanded) for(const id of path){
            const level=nodes.get(id).generation;

            for(const parentId of getParents(db,id)){
                addNode(parentId,level-1,false);
            }

            for(const spouseId of getSpouses(db,id)){
                addNode(spouseId,level,false);
            }
        }

        const generations=new Map();

        for(const node of nodes.values()){
            if(!generations.has(node.generation)){
                generations.set(node.generation,[]);
            }
            generations.get(node.generation).push(node.id);
        }

        return {
            referenceId:path[0],
            targetId:path[path.length-1],
            nodes:[...nodes.values()],
            route,
            generations:[...generations.entries()]
                .sort((a,b)=>a[0]-b[0])
                .map(([level,ids])=>({level,ids})),
            conflicts
        };
    }

    function buildFamilyGroups(db,data){
        if(!db||!data||!Array.isArray(data.nodes))return [];

        const visible=new Map(data.nodes.map(n=>[n.id,n]));
        const groups=new Map();

        function ensureGroup(parentIds){
            const ids=[...new Set(parentIds)].sort();
            const key=JSON.stringify(ids);

            if(!groups.has(key)){
                groups.set(key,{
                    key,
                    parentIds:ids,
                    childIds:[],
                    generation:visible.get(ids[0]).generation,
                    marriage:false
                });
            }

            return groups.get(key);
        }

        for(const node of data.nodes){
            const parents=getParents(db,node.id).filter(id=>
                visible.has(id)&&
                visible.get(id).generation===node.generation-1
            );

            if(!parents.length)continue;

            const group=ensureGroup(parents);

            if(!group.childIds.includes(node.id)){
                group.childIds.push(node.id);
            }
        }

        for(const node of data.nodes){
            for(const spouseId of getSpouses(db,node.id)){
                if(!visible.has(spouseId))continue;
                if(visible.get(spouseId).generation!==node.generation)continue;

                const group=ensureGroup([node.id,spouseId]);
                group.marriage=true;
            }
        }

        return [...groups.values()];
    }

    function optimizeFamilyBlocks(db,data,blocks,lang="ru"){
        if(!db||!data||blocks.length<2)return blocks;

        const nodes=new Map(data.nodes.map(n=>[n.id,n]));
        const result=blocks.map(block=>[...block]);
        const ids=result.flat();

        if(!ids.some(id=>!nodes.get(id)?.onRoute)){
            return result;
        }

        const routeIds=ids.filter(id=>nodes.get(id)?.onRoute);
        const relations=[];

        const allowed=label=>
            /^(Brother|Sister|Half-brother|Half-sister|(?:First|Second|Third|Fourth|Fifth|Sixth|Seventh|Eighth|Ninth|Tenth) cousin)$/i.test(label||"");

        for(let i=0;i<routeIds.length;i++){
            for(let j=i+1;j<routeIds.length;j++){
                const a=routeIds[i];
                const b=routeIds[j];

                if(getConnection(db,a,b,lang))continue;

                const ab=getHorizontalLabel(db,a,b,"en");
                const ba=getHorizontalLabel(db,b,a,"en");

                if(allowed(ab)&&allowed(ba)){
                    relations.push([a,b]);
                }
            }
        }

        if(!relations.length)return result;

        function score(candidate){
            const order=candidate.flat();
            const positions=new Map(
                order.map((id,i)=>[id,i])
            );

            let cost=0;

            for(const [a,b] of relations){
                const distance=Math.abs(
                    positions.get(a)-positions.get(b)
                );

                cost+=Math.max(0,distance-1)*100;
            }

            return cost;
        }

        let bestScore=score(result);
        let improved=true;

        while(improved){
            improved=false;

            for(let i=0;i<result.length;i++){
                if(result[i].length!==2)continue;

                const candidate=result.map(b=>[...b]);
                candidate[i].reverse();

                const candidateScore=score(candidate);

                if(candidateScore<bestScore){
                    result[i]=candidate[i];
                    bestScore=candidateScore;
                    improved=true;
                }
            }
        }

        return result;
    }

    function calculateLayout(data,groups,db=null){
        if(!data||!data.nodes?.length)return null;

        const config={
            cardWidth:240,
            cardHeight:120,
            spouseGap:40,
            familyGap:100,
            verticalGap:100,
            padding:40,
            photoSize:54
        };

        const nodes=new Map(data.nodes.map(n=>[n.id,n]));
        const positions=new Map();
        const rows=[];

        for(const row of data.generations){
            const remaining=new Set(row.ids);
            const blocks=[];

            for(const id of row.ids){
                if(!remaining.has(id))continue;

                const block=[id];
                remaining.delete(id);

                for(let i=0;i<block.length;i++){
                    for(const group of groups){
                        if(!group.marriage)continue;
                        if(group.generation!==row.level)continue;
                        if(!group.parentIds.includes(block[i]))continue;

                        for(const partnerId of group.parentIds){
                            if(remaining.has(partnerId)){
                                block.push(partnerId);
                                remaining.delete(partnerId);
                            }
                        }
                    }
                }

                blocks.push(block);
            }

            const optimized=optimizeFamilyBlocks(db,data,blocks);
            blocks.splice(0,blocks.length,...optimized);
            const width=blocks.reduce((sum,block)=>
                sum+block.length*config.cardWidth+
                Math.max(0,block.length-1)*config.spouseGap,0
            )+Math.max(0,blocks.length-1)*config.familyGap;

            rows.push({
                level:row.level,
                blocks,
                width
            });
        }

        const contentWidth=Math.max(...rows.map(r=>r.width));
        const width=contentWidth+config.padding*2;

        for(const [index,row] of rows.entries()){
            let x=config.padding+(contentWidth-row.width)/2;
            const y=config.padding+
                index*(config.cardHeight+config.verticalGap);

            for(const block of row.blocks){
                for(const id of block){
                    positions.set(id,{
                        ...nodes.get(id),
                        x,
                        y,
                        width:config.cardWidth,
                        height:config.cardHeight
                    });

                    x+=config.cardWidth+config.spouseGap;
                }

                x+=config.familyGap-config.spouseGap;
            }
        }

        const height=config.padding*2+
            rows.length*config.cardHeight+
            Math.max(0,rows.length-1)*config.verticalGap;

        return {
            config,
            width,
            height,
            rows,
            positions:[...positions.values()]
        };
    }

    function buildConnections(db,data,groups,layout,lang="ru"){
        if(!db||!data||!layout)return null;

        const positions=new Map(
            layout.positions.map(p=>[p.id,p])
        );

        const parentLinks=[];
        const marriageLinks=[];
        const horizontalLinks=[];
        const routeLinks=[];

        for(const group of groups){
            if(group.marriage&&group.parentIds.length===2){
                marriageLinks.push({
                    type:"marriage",
                    fromId:group.parentIds[0],
                    toId:group.parentIds[1],
                    groupKey:group.key
                });
            }

            for(const childId of group.childIds){
                for(const parentId of group.parentIds){
                    parentLinks.push({
                        type:"parent",
                        fromId:parentId,
                        toId:childId,
                        groupKey:group.key
                    });
                }
            }
        }

        for(const row of layout.rows){
            const ids=row.blocks.flat();

            for(let i=0;i<ids.length;i++){
                for(let j=i+1;j<ids.length;j++){
                    const a=ids[i];
                    const b=ids[j];

                    if(!positions.get(a).onRoute||
                       !positions.get(b).onRoute)continue;

                    if(getConnection(db,a,b,lang))continue;

                    const labelAB=getHorizontalLabel(db,a,b,lang);
                    const labelBA=getHorizontalLabel(db,b,a,lang);

                    const enAB=getHorizontalLabel(db,a,b,"en");
                    const enBA=getHorizontalLabel(db,b,a,"en");

                    const allowed=label=>
                        /^(Brother|Sister|Half-brother|Half-sister|(?:First|Second|Third|Fourth|Fifth|Sixth|Seventh|Eighth|Ninth|Tenth) cousin)$/i.test(label||"");

                    if(!labelAB||!labelBA)continue;
                    if(!allowed(enAB)||!allowed(enBA))continue;

                    horizontalLinks.push({
                        type:"horizontal",
                        fromId:a,
                        toId:b,
                        labelAB,
                        labelBA,
                        generation:row.level
                    });
                }
            }
        }

        for(const [index,edge] of data.route.entries()){
            routeLinks.push({
                ...edge,
                step:index+1
            });
        }

        return {
            parentLinks,
            marriageLinks,
            horizontalLinks,
            routeLinks
        };
    }

    function render(container,db,path,lang="ru",expanded=false){
        const data=prepare(db,path,lang,expanded);
        if(!container||!data)return null;

        const groups=buildFamilyGroups(db,data);
        const layout=calculateLayout(data,groups,db);
        const links=buildConnections(db,data,groups,layout,lang);
        const en=lang==="en";
        const positions=new Map(layout.positions.map(p=>[p.id,p]));
        const ns="http://www.w3.org/2000/svg";

        function svgElement(tag,attrs={},parent){
            const el=document.createElementNS(ns,tag);
            for(const [key,value] of Object.entries(attrs)){
                el.setAttribute(key,String(value));
            }
            if(parent)parent.appendChild(el);
            return el;
        }

        const wrapper=document.createElement("div");
        wrapper.className="kinship-family-diagram";
        wrapper.style.cssText=
            "width:100%;overflow:auto;max-height:75vh;"+
            "border:1px solid #c9b99f;border-radius:10px;"+
            "background:#faf7f0;touch-action:pan-x pan-y;";

        const svg=svgElement("svg",{
            width:layout.width,
            height:layout.height,
            viewBox:`0 0 ${layout.width} ${layout.height}`,
            role:"img",
            "aria-label":en?"Family relationship diagram":
                "\u0421\u0435\u043c\u0435\u0439\u043d\u0430\u044f \u0441\u0445\u0435\u043c\u0430"
        },wrapper);

        const arrowId="family-arrow-"+Math.random().toString(36).slice(2);
        const defs=svgElement("defs",{},svg);

        const marker=svgElement("marker",{
            id:arrowId,
            markerWidth:8,
            markerHeight:8,
            refX:7,
            refY:4,
            orient:"auto"
        },defs);

        svgElement("path",{
            d:"M0 0 L8 4 L0 8 Z",
            fill:"#e97828"
        },marker);

        const familyLayer=svgElement("g",{"data-layer":"family"},svg);
        const marriageLayer=svgElement("g",{"data-layer":"marriage"},svg);
        const horizontalLayer=svgElement("g",{"data-layer":"horizontal"},svg);
        const routeLayer=svgElement("g",{"data-layer":"route"},svg);
        const cardLayer=svgElement("g",{"data-layer":"cards"},svg);

        function line(layer,d,color,width=2,extra={}){
            return svgElement("path",{
                d,
                fill:"none",
                stroke:color,
                "stroke-width":width,
                "stroke-linejoin":"round",
                "stroke-linecap":"round",
                ...extra
            },layer);
        }

        function label(layer,x,y,value,color="#57483b",size=13){
            const t=svgElement("text",{
                x,y,
                fill:color,
                "font-size":size,
                "font-family":"Arial, sans-serif",
                "font-weight":"bold",
                "text-anchor":"middle",
                stroke:"#faf7f0",
                "stroke-width":5,
                "paint-order":"stroke"
            },layer);
            t.textContent=value;
            return t;
        }

        function cx(p){return p.x+p.width/2;}
        function cy(p){return p.y+p.height/2;}

        for(const group of groups){
            const parents=group.parentIds.map(id=>positions.get(id));
            const children=group.childIds.map(id=>positions.get(id));

            if(!parents.length||!children.length)continue;

            const bottom=parents[0].y+parents[0].height;
            const junction=bottom+layout.config.verticalGap/2;

            const xs=[
                ...parents.map(cx),
                ...children.map(cx)
            ];

            for(const p of parents){
                line(familyLayer,
                    `M${cx(p)} ${bottom} V${junction}`,
                    "#999999",1.8);
            }

            line(familyLayer,
                `M${Math.min(...xs)} ${junction} H${Math.max(...xs)}`,
                "#999999",1.8);

            for(const child of children){
                line(familyLayer,
                    `M${cx(child)} ${junction} V${child.y}`,
                    "#999999",1.8);
            }
        }

        for(const e of links.marriageLinks){
            const a=positions.get(e.fromId);
            const b=positions.get(e.toId);
            const left=a.x<b.x?a:b;
            const right=a.x<b.x?b:a;

            for(const offset of [-4,4]){
                line(marriageLayer,
                    `M${left.x+left.width} ${cy(left)+offset} H${right.x}`,
                    "#a67c52",2);
            }
        }

        for(const [i,e] of links.horizontalLinks.entries()){
            const a=positions.get(e.fromId);
            const b=positions.get(e.toId);

            const left=a.x<b.x?a:b;
            const right=a.x<b.x?b:a;

            const x1=left.x+left.width;
            const x2=right.x;

            const blocked=layout.positions.some(p=>
                p.id!==a.id&&
                p.id!==b.id&&
                p.y===a.y&&
                p.x<x2&&
                p.x+p.width>x1
            );

            const value=e.labelAB===e.labelBA?
                e.labelAB:
                (left.id===a.id?
                    e.labelBA+" / "+e.labelAB:
                    e.labelAB+" / "+e.labelBA);

            if(!blocked){
                const y=cy(left);

                line(horizontalLayer,
                    `M${x1} ${y} H${x2}`,
                    "#4285b8",2.3,
                    {"stroke-dasharray":"7 5"});

                const available=x2-x1;
                const fontSize=13;

                if(value.length*fontSize*0.65>available-8&&
                   value.includes(" ")){
                    const words=value.split(" ");
                    const split=Math.ceil(words.length/2);

                    label(horizontalLayer,
                        (x1+x2)/2,y-25,
                        words.slice(0,split).join(" "),
                        "#28638f",fontSize);

                    label(horizontalLayer,
                        (x1+x2)/2,y-10,
                        words.slice(split).join(" "),
                        "#28638f",fontSize);
                }else{
                    label(horizontalLayer,
                        (x1+x2)/2,y-9,
                        value,"#28638f",fontSize);
                }
            }else{
                const y=a.y-20-(i%3)*15;

                line(horizontalLayer,
                    `M${cx(a)} ${a.y} V${y} H${cx(b)} V${b.y}`,
                    "#4285b8",2.3,
                    {"stroke-dasharray":"7 5"});

                label(horizontalLayer,
                    (cx(a)+cx(b))/2,y-6,
                    value,"#28638f");
            }
        }

        for(const e of links.routeLinks){
            const a=positions.get(e.fromId);
            const b=positions.get(e.toId);

            let d;

            if(a.y===b.y){
                const forward=b.x>a.x;
                const x1=forward?a.x+a.width:a.x;
                const x2=forward?b.x:b.x+b.width;
                d=`M${x1} ${cy(a)} H${x2}`;
            }else{
                const down=b.y>a.y;
                const y1=down?a.y+a.height:a.y;
                const y2=down?b.y:b.y+b.height;
                const mid=(y1+y2)/2;
                d=`M${cx(a)} ${y1} V${mid} H${cx(b)} V${y2}`;
            }

            line(routeLayer,d,"#e97828",3.2,{
                "marker-end":`url(#${arrowId})`
            });
        }

        for(const p of layout.positions){
            const selected=p.id===data.referenceId||
                p.id===data.targetId;

            const card=svgElement("g",{
                transform:`translate(${p.x} ${p.y})`,
                "data-person-id":p.id
            },cardLayer);

            svgElement("rect",{
                width:p.width,
                height:p.height,
                rx:9,
                fill:p.onRoute?"#fffdf8":"#edf1f6",
                stroke:selected?"#e97828":
                    p.onRoute?"#a67c52":"#a4b0bf",
                "stroke-width":selected?3:1.5
            },card);

            const title=svgElement("title",{},card);
            title.textContent=p.name+" "+p.years;

            const fo=svgElement("foreignObject",{
                x:8,y:8,
                width:p.width-16,
                height:p.height-16
            },card);

            const body=document.createElement("div");
            body.style.cssText=
                "display:flex;align-items:center;gap:8px;"+
                "height:100%;font-family:Arial,sans-serif;"+
                "color:#38291d;box-sizing:border-box;";

            if(p.photo){
                const img=document.createElement("img");
                img.src=p.photo;
                img.alt="";
                img.style.cssText=
                    "width:54px;height:54px;border-radius:50%;"+
                    "object-fit:cover;flex-shrink:0;";
                img.onerror=()=>img.remove();
                body.appendChild(img);
            }

            const info=document.createElement("div");
            info.style.cssText="flex:1;min-width:0;";

            const name=document.createElement("div");
            name.textContent=p.name;
            name.style.cssText=
                "font-size:15px;font-weight:bold;"+
                "line-height:1.15;overflow-wrap:anywhere;";

            const years=document.createElement("div");
            years.textContent=p.years;
            years.style.cssText=
                "font-size:12px;margin-top:7px;color:#786d60;";

            info.append(name,years);

            if(selected){
                const badge=document.createElement("div");
                badge.textContent=p.id===data.referenceId?
                    (en?"REFERENCE":"\u0418\u0421\u0425\u041e\u0414\u041d\u0410\u042f"):
                    (en?"TARGET":"\u0412\u042b\u0411\u0420\u0410\u041d\u041d\u0410\u042f");
                badge.style.cssText=
                    "font-size:10px;font-weight:bold;"+
                    "color:#c76520;margin-top:6px;";
                info.appendChild(badge);
            }

            body.appendChild(info);
            fo.appendChild(body);
        }

        container.appendChild(wrapper);

        const finalConnection=renderFinalConnection(
            svg,layout,db,path,lang
        );

        return {
            wrapper,svg,data,groups,layout,links,
            finalConnection
        };
    }

    function calculateFinalConnection(
        layout,referenceId,targetId
    ){
        if(!layout?.positions?.length||
           referenceId===targetId){
            return null;
        }

        const a=layout.positions.find(
            p=>p.id===referenceId
        );

        const b=layout.positions.find(
            p=>p.id===targetId
        );

        if(!a||!b)return null;

        const positions=layout.positions;

        const bottom=Math.max(
            ...positions.map(p=>p.y+p.height)
        );

        const left=Math.min(
            ...positions.map(p=>p.x)
        );

        const right=Math.max(
            ...positions.map(p=>p.x+p.width)
        );

        const lineY=bottom+38;
        const labelY=lineY+22;

        const cx=p=>p.x+p.width/2;
        const cy=p=>p.y+p.height/2;

        function bottomClear(p){
            return !positions.some(q=>
                q.id!==p.id&&
                q.y>=p.y+p.height&&
                cx(p)>=q.x-6&&
                cx(p)<=q.x+q.width+6
            );
        }

        function sideClear(p,side){
            return !positions.some(q=>{
                if(q.id===p.id)return false;

                const vertical=
                    cy(p)>=q.y-6&&
                    cy(p)<=q.y+q.height+6;

                if(!vertical)return false;

                return side==="left"
                    ?q.x+q.width<=p.x
                    :q.x>=p.x+p.width;
            });
        }

        function makeLegs(p,preferredSide){

            const candidates=[];

            if(bottomClear(p)){
                candidates.push([
                    {x:cx(p),y:p.y+p.height},
                    {x:cx(p),y:lineY}
                ]);
            }

            const sides=[
                preferredSide,
                preferredSide==="left"
                    ?"right":"left"
            ];

            for(const side of sides){

                const x=side==="left"
                    ?left-24:right+24;

                if(sideClear(p,side)){
                    candidates.push([
                        {
                            x:side==="left"
                                ?p.x:p.x+p.width,
                            y:cy(p)
                        },
                        {x,y:cy(p)},
                        {x,y:lineY}
                    ]);
                }
            }

            const lowerRows=positions
                .filter(q=>q.y>=p.y+p.height)
                .map(q=>q.y);

            const nextY=lowerRows.length
                ?Math.min(...lowerRows)
                :lineY;

            const gap=nextY-(p.y+p.height);

            if(gap>=20){

                const corridorY=
                    p.y+p.height+
                    Math.min(24,gap/2);

                for(const side of sides){

                    const x=side==="left"
                        ?left-24:right+24;

                    candidates.push([
                        {
                            x:cx(p),
                            y:p.y+p.height
                        },
                        {
                            x:cx(p),
                            y:corridorY
                        },
                        {
                            x,
                            y:corridorY
                        },
                        {
                            x,
                            y:lineY
                        }
                    ]);
                }
            }

            return candidates;
        }

        function isValidRoute(points){

            for(let i=1;i<points.length;i++){

                const a=points[i-1];
                const b=points[i];

                if(a.x!==b.x&&a.y!==b.y){
                    return false;
                }

                for(const p of positions){

                    if(a.x===b.x){

                        if(a.x>p.x&&
                           a.x<p.x+p.width&&
                           Math.max(a.y,b.y)>p.y&&
                           Math.min(a.y,b.y)<p.y+p.height){
                            return false;
                        }

                    }else{

                        if(a.y>p.y&&
                           a.y<p.y+p.height&&
                           Math.max(a.x,b.x)>p.x&&
                           Math.min(a.x,b.x)<p.x+p.width){
                            return false;
                        }
                    }
                }

                for(let j=1;j<i;j++){

                    const c=points[j-1];
                    const d=points[j];

                    if(a.x===b.x&&
                       c.x===d.x&&
                       a.x===c.x){

                        if(Math.min(
                            Math.max(a.y,b.y),
                            Math.max(c.y,d.y)
                        )>Math.max(
                            Math.min(a.y,b.y),
                            Math.min(c.y,d.y)
                        )){
                            return false;
                        }
                    }

                    if(a.y===b.y&&
                       c.y===d.y&&
                       a.y===c.y){

                        if(Math.min(
                            Math.max(a.x,b.x),
                            Math.max(c.x,d.x)
                        )>Math.max(
                            Math.min(a.x,b.x),
                            Math.min(c.x,d.x)
                        )){
                            return false;
                        }
                    }

                    if(j<i-1){

                        const av=a.x===b.x;
                        const cv=c.x===d.x;

                        if(av!==cv){

                            const v1=av?a:c;
                            const v2=av?b:d;
                            const h1=av?c:a;
                            const h2=av?d:b;

                            if(v1.x>=Math.min(h1.x,h2.x)&&
                               v1.x<=Math.max(h1.x,h2.x)&&
                               h1.y>=Math.min(v1.y,v2.y)&&
                               h1.y<=Math.max(v1.y,v2.y)){
                                return false;
                            }
                        }
                    }
                }
            }

            return points.every(p=>
                p.x>=0&&
                p.x<=layout.width&&
                p.y>=0&&
                p.y<=lineY
            );
        }

        const aSide=cx(a)<=cx(b)
            ?"left":"right";

        const bSide=aSide==="left"
            ?"right":"left";

        const firstLegs=makeLegs(a,aSide);
        const secondLegs=makeLegs(b,bSide);

        let clean=null;
        let bestScore=Infinity;

        for(const first of firstLegs){

            for(const second of secondLegs){

                const points=[
                    ...first,
                    ...[...second].reverse()
                ];

                const candidate=points.filter((p,i)=>
                    i===0||
                    p.x!==points[i-1].x||
                    p.y!==points[i-1].y
                );

                if(!isValidRoute(candidate))continue;

                let length=0;

                for(let i=1;i<candidate.length;i++){

                    length+=Math.abs(
                        candidate[i].x-candidate[i-1].x
                    );

                    length+=Math.abs(
                        candidate[i].y-candidate[i-1].y
                    );
                }

                const score=length+
                    candidate.length*20;

                if(score<bestScore){
                    bestScore=score;
                    clean=candidate;
                }
            }
        }

        if(!clean)return null;

        const d=clean.map((p,i)=>
            (i===0?"M":"L")+p.x+" "+p.y
        ).join(" ");

        const labelWidth=Math.min(
            900,layout.width-40
        );

        return {
            referenceId,
            targetId,
            points:clean,
            d,
            lineY,
            labelX:layout.width/2,
            labelY,
            labelWidth,
            minimumHeight:labelY+100,
            width:layout.width,
            direction:"reference-to-target"
        };
    }

    function renderFinalConnection(
        svg,layout,db,path,lang="ru"
    ){
        if(!svg||!layout||!db||
           !Array.isArray(path)||path.length<2){
            return null;
        }

        const description=
            window.KinshipMixedRelationship
                ?.describePath(db,path);

        if(!description)return null;

        const geometry=calculateFinalConnection(
            layout,path[0],path[path.length-1]
        );

        if(!geometry)return null;

        const en=lang==="en";
        const value=en?description.en:description.ru;

        if(!value)return null;

        const ns="http://www.w3.org/2000/svg";
        const htmlNs="http://www.w3.org/1999/xhtml";

        function element(tag,attrs,parent){

            const node=document.createElementNS(ns,tag);

            for(const [key,val] of Object.entries(attrs)){
                node.setAttribute(key,String(val));
            }

            if(parent)parent.appendChild(node);

            return node;
        }

        const markerId="final-arrow-"+
            Math.random().toString(36).slice(2);

        const defs=element("defs",{},svg);

        const marker=element("marker",{
            id:markerId,
            markerWidth:8,
            markerHeight:8,
            refX:7,
            refY:4,
            orient:"auto",
            markerUnits:"userSpaceOnUse"
        },defs);

        element("path",{
            d:"M0 0 L8 4 L0 8 Z",
            fill:"#4285b8"
        },marker);

        const layer=element("g",{
            class:"kinship-final-connection",
            "data-reference-id":path[0],
            "data-target-id":path[path.length-1]
        },svg);

        element("path",{
            class:"kinship-final-line",
            d:geometry.d,
            fill:"none",
            stroke:"#4285b8",
            "stroke-width":3.2,
            "stroke-dasharray":"9 6",
            "stroke-linecap":"round",
            "stroke-linejoin":"round",
            "marker-end":"url(#"+markerId+")"
        },layer);

        const labelX=
            geometry.labelX-geometry.labelWidth/2;

        const foreign=element("foreignObject",{
            class:"kinship-final-label",
            x:labelX,
            y:geometry.labelY,
            width:geometry.labelWidth,
            height:100
        },layer);

        const panel=document.createElementNS(
            htmlNs,"div"
        );

        panel.style.cssText=[
            "box-sizing:border-box",
            "width:100%",
            "padding:12px 16px",
            "border:1.5px solid #4285b8",
            "border-radius:9px",
            "background:#eef5fb",
            "color:#28638f",
            "text-align:center",
            "font-family:Arial,sans-serif",
            "overflow-wrap:anywhere"
        ].join(";");

        const heading=document.createElementNS(
            htmlNs,"div"
        );

        heading.textContent=en
            ?"FINAL RELATIONSHIP"
            :"\u0418\u0422\u041e\u0413\u041e\u0412\u0410\u042f \u0421\u0412\u042f\u0417\u042c";

        heading.style.cssText=[
            "font-size:12px",
            "font-weight:700",
            "margin-bottom:7px",
            "letter-spacing:0.5px"
        ].join(";");

        const text=document.createElementNS(
            htmlNs,"div"
        );

        text.textContent=value;

        text.style.cssText=[
            "font-size:17px",
            "font-weight:700",
            "line-height:1.4",
            "white-space:normal"
        ].join(";");

        panel.append(heading,text);
        foreign.appendChild(panel);

        const labelHeight=Math.max(
            76,Math.ceil(panel.scrollHeight)+4
        );

        foreign.setAttribute(
            "height",String(labelHeight)
        );

        const height=Math.max(
            layout.height,
            geometry.minimumHeight,
            geometry.labelY+labelHeight+24
        );

        svg.setAttribute("height",String(height));

        svg.setAttribute(
            "viewBox",
            "0 0 "+layout.width+" "+height
        );

        return {
            layer,
            foreign,
            panel,
            geometry,
            description,
            labelHeight,
            height
        };
    }

    window.KinshipFamilyDiagram={
        optimizeFamilyBlocks,
        render,
        buildConnections,
        calculateLayout,
        buildFamilyGroups,
        prepare,
        getParents,
        getSpouses,
        getConnection,
        getHorizontalLabel, calculateFinalConnection, renderFinalConnection };

})();
