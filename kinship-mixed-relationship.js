(function(){
    "use strict";

    const nounForms = new Map([
        ["отец","отца"],
        ["мать","матери"],
        ["сын","сына"],
        ["дочь","дочери"],
        ["брат","брата"],
        ["сестра","сестры"],
        ["муж","мужа"],
        ["жена","жены"],
        ["дядя","дяди"],
        ["тётя","тёти"],
        ["тетя","тети"],
        ["дед","деда"],
        ["бабушка","бабушки"],
        ["внук","внука"],
        ["внучка","внучки"],
        ["племянник","племянника"],
        ["племянница","племянницы"],
        ["предок","предка"],
        ["потомок","потомка"]
    ]);

    function splitLabel(label){
        if(typeof label!=="string")return null;

        const value=label.trim();

        if(!value)return null;

        const match=value.match(
            /^(.*?)\s*\(([^()]*)\)\s*$/u
        );

        return {
            original:value,
            base:match?match[1].trim():value,
            qualifier:match?match[2].trim():""
        };
    }

    function nounToGenitive(word){
        if(nounForms.has(word)){
            return nounForms.get(word);
        }

        const match=word.match(
            /^((?:пра)+)(дед|бабушка|внук|внучка)$/u
        );

        if(match){
            return match[1]+nounForms.get(match[2]);
        }

        return null;
    }

    function adjectiveToGenitive(word){
        if(word==="дальний")return "дальнего";
        if(word==="дальняя")return "дальней";

        if(!/^(?:(?:дв|тр|четвер|пят|шест|сем|восьм|девят|десят).*юродн|(?:пра)*внучат)/u.test(word)){
            return null;
        }

        if(/(?:ый|ой)$/u.test(word)){
            return word.slice(0,-2)+"ого";
        }

        if(/ий$/u.test(word)){
            return word.slice(0,-2)+"его";
        }

        if(/ая$/u.test(word)){
            return word.slice(0,-2)+"ой";
        }

        if(/яя$/u.test(word)){
            return word.slice(0,-2)+"ей";
        }

        return null;
    }

    function toGenitive(label){
        const parsed=splitLabel(label);

        if(!parsed)return null;

        const words=parsed.base
            .toLocaleLowerCase("ru")
            .split(/\s+/u);

        const noun=nounToGenitive(words.pop());

        if(!noun)return null;

        const adjectives=[];

        for(const word of words){
            const converted=adjectiveToGenitive(word);

            if(!converted)return null;

            adjectives.push(converted);
        }

        return {
            original:parsed.original,
            nominative:parsed.base,
            genitive:[...adjectives,noun].join(" "),
            qualifier:parsed.qualifier
        };
    }

    function getSegmentLabels(db,from,to,type){
        const api=window.KinshipTreeDiagram;

        if(!api||!db[from]||!db[to]||from===to){
            return null;
        }

        const edge=window.KinshipFamilyDiagram;

        if(!edge)return null;

        let ru;
        let en;

        if(type==="marriage"){
            const ruEdge=edge.getConnection(db,from,to,"ru");
            const enEdge=edge.getConnection(db,from,to,"en");

            if(ruEdge?.type!=="marriage"||
               enEdge?.type!=="marriage"){
                return null;
            }

            ru=ruEdge.label;
            en=enEdge.label;

        }else if(type==="blood"){

            const path=window.Kinship?.findPath(
                db,from,to,false
            );

            if(!path||path.length<2)return null;

            ru=api.getCardRelationship(db,to,from,"ru");
            en=api.getCardRelationship(db,to,from,"en");

            if(/^(Husband|Wife|Relative)$/i.test(en||"")){
                return null;
            }

        }else{
            return null;
        }

        const grammar=toGenitive(ru);

        if(!grammar||!en)return null;

        return {
            from,
            to,
            type,
            ru,
            en,
            grammar
        };
    }

    function compressBloodSection(db,ids){
        if(!Array.isArray(ids)||!ids.length)return null;

        if(ids.length===1)return [];

        const best=new Array(ids.length).fill(null);

        best[ids.length-1]=[];

        for(let i=ids.length-2;i>=0;i--){
            for(let j=ids.length-1;j>i;j--){

                if(best[j]===null)continue;

                const segment=getSegmentLabels(
                    db,ids[i],ids[j],"blood"
                );

                if(!segment)continue;

                const candidate=[
                    {
                        ...segment,
                        path:ids.slice(i,j+1)
                    },
                    ...best[j]
                ];

                if(best[i]===null||
                   candidate.length<best[i].length){
                    best[i]=candidate;
                }
            }
        }

        return best[0];
    }

    function buildSegments(db,path){
        if(!db||!Array.isArray(path)||path.length<2){
            return null;
        }

        if(path.some(id=>!db[id]))return null;

        if(new Set(path).size!==path.length)return null;

        const edge=window.KinshipFamilyDiagram;

        if(!edge)return null;

        const segments=[];

        let start=0;

        for(let i=1;i<path.length;i++){
            const a=path[i-1];
            const b=path[i];

            const connection=edge.getConnection(
                db,a,b,"en"
            );

            if(!connection)return null;

            if(connection.type==="marriage"){

                const blood=compressBloodSection(
                    db,path.slice(start,i)
                );

                if(blood===null)return null;

                segments.push(...blood);

                const marriage=getSegmentLabels(
                    db,a,b,"marriage"
                );

                if(!marriage)return null;

                segments.push({
                    ...marriage,
                    path:[a,b]
                });

                start=i;

            }else if(
                connection.type!=="parent"&&
                connection.type!=="child"
            ){
                return null;
            }
        }

        const tail=compressBloodSection(
            db,path.slice(start)
        );

        if(tail===null)return null;

        segments.push(...tail);

        return segments;
    }

    function capitalize(value,lang="ru"){
        if(typeof value!=="string"||!value){
            return "";
        }

        return value.charAt(0)
            .toLocaleUpperCase(lang)+value.slice(1);
    }

    function formatSegments(segments,lang="ru"){
        if(!Array.isArray(segments)||!segments.length){
            return null;
        }

        if(lang!=="ru"&&lang!=="en"){
            return null;
        }

        if(segments.some(s=>
            !s||!s.ru||!s.en||!s.grammar?.genitive
        )){
            return null;
        }

        const reversed=[...segments].reverse();

        if(lang==="en"){
            const text=reversed.map(s=>
                s.en.toLocaleLowerCase("en")
            ).join(" of the ");

            return capitalize(text,"en");
        }

        const text=reversed.map((s,i)=>{
            const form=s.grammar;

            const value=i===0
                ?form.nominative.toLocaleLowerCase("ru")
                :form.genitive;

            return value+
                (form.qualifier
                    ?" ("+form.qualifier+")"
                    :"");
        }).join(" ");

        return capitalize(text,"ru");
    }

    function describePath(db,path){
        const segments=buildSegments(db,path);

        if(!segments?.length)return null;

        const ru=formatSegments(segments,"ru");
        const en=formatSegments(segments,"en");

        if(!ru||!en)return null;

        const marriageCount=segments.filter(
            s=>s.type==="marriage"
        ).length;

        const originalConnections=path.length-1;
        const compactConnections=segments.length;

        return {
            referenceId:path[0],
            targetId:path[path.length-1],

            type:marriageCount===0
                ?"blood"
                :marriageCount===1&&
                 originalConnections===1
                    ?"marriage"
                    :"mixed",

            ru,
            en,
            marriageCount,
            originalConnections,
            compactConnections,

            savedConnections:
                originalConnections-compactConnections,

            compressionPercent:
                Math.round(
                    (1-compactConnections/
                        originalConnections)*1000
                )/10,

            path:[...path],
            segments
        };
    }

    window.KinshipMixedRelationship={
        splitLabel,
        nounToGenitive,
        adjectiveToGenitive,
        toGenitive,
        getSegmentLabels,
        compressBloodSection,
        buildSegments,
        capitalize,
        formatSegments,
        describePath
    };

})();