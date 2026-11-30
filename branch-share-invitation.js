(function(){
"use strict";

const invitationText = [
  "Привет!",
  "",
  "Отправляю ссылку на нашу семейную летопись, где представлена ветвь родословного дерева, связанная с тобой и твоими родственниками.",
  "",
  "Буду благодарен, если проверишь информацию и поможешь сделать семейную историю более полной и достоверной.",
  "",
  "Если обнаружишь неточности в именах, датах, биографиях или родственных связях либо захочешь дополнить сведения, пожалуйста, напиши мне на электронную почту.",
  "",
  "Можно приложить семейные фотографии, документы, воспоминания и другие материалы.",
  "",
  "Если присылаешь фотографии, документы или сведения для размещения на сайте, пожалуйста, отдельно укажи, разрешаешь ли ты их публикацию в семейной летописи. Если разрешение касается только отдельных материалов, уточни каких именно.",
  "",
  "Спасибо за помощь в сохранении истории нашей семьи!"
].join("\n");

const invitationTextEn = [
  "Hi!",
  "",
  "I'm sending you a link to our family chronicle, where you can explore the branch of our family tree connected to you and your relatives.",
  "",
  "I would appreciate it if you could review the information and help make our family history more complete and accurate.",
  "",
  "If you notice any inaccuracies in names, dates, biographies, or family relationships, or if you would like to add information, please email me.",
  "",
  "You are welcome to attach family photographs, documents, memories, and other materials.",
  "",
  "If you send photographs, documents, or information for publication on the website, please explicitly state whether you give permission for them to be published in our family chronicle. If your permission applies only to specific materials, please indicate which ones.",
  "",
  "Thank you for helping preserve our family history!"
].join("\n");
function createInvitation(branchUrl,language="ru"){
  if(typeof branchUrl!=="string" || !branchUrl.trim()){
    throw new Error("Branch URL is required");
  }

  const url=new URL(branchUrl);

  if(!["http:","https:"].includes(url.protocol)){
    throw new Error("Only HTTP(S) links are supported");
  }

  if(language!=="ru" && language!=="en"){
    throw new Error("Unsupported invitation language");
  }

  const text=language==="en" ? invitationTextEn : invitationText;
  const linkLabel=language==="en"
    ? "Link to your family tree branch:"
    : "Ссылка на твою семейную ветвь:";

  return text+"\n\n"+linkLabel+"\n"+url.href;
}

window.BranchShareInvitation=Object.freeze({
  createInvitation:createInvitation
});

})();