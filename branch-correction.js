
"use strict";

window.BranchCorrection = {
  open(data, id) {
    if (!data?.persons ||
        !Object.prototype.hasOwnProperty.call(data.persons, id)) {
      return false;
    }

    const person = data.persons[id];
    const name = person.name?.ru || person.name?.en || id;

    const existing = document.getElementById("branchCorrectionOverlay");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "branchCorrectionOverlay";

    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "99999",
      background: "rgba(0,0,0,.65)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "12px",
      boxSizing: "border-box"
    });

    const panel = document.createElement("div");

    Object.assign(panel.style, {
      background: "#fff",
      color: "#222",
      width: "100%",
      maxWidth: "520px",
      maxHeight: "90vh",
      overflowY: "auto",
      padding: "20px",
      borderRadius: "12px",
      boxSizing: "border-box"
    });

    const heading = document.createElement("h2");
    heading.textContent = "✏️ Предложить исправление";

    const personLabel = document.createElement("p");
    personLabel.textContent = "Персона: " + name;

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "Закрыть";
    closeButton.onclick = () => overlay.remove();

    
const purposeHeading = document.createElement("p");
purposeHeading.textContent =
  "Что вы хотите сообщить? Можно выбрать несколько вариантов.";
purposeHeading.style.fontWeight = "bold";

const purposes = document.createElement("div");
purposes.id = "branchCorrectionPurposes";

const options = [
  ["correction", "Исправить неточность"],
  ["addition", "Добавить новые сведения"],
  ["media", "Передать фотографии или документы"],
  ["memory", "Поделиться семейными воспоминаниями"]
];

for (const [value, text] of options) {
  const label = document.createElement("label");

  Object.assign(label.style, {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    margin: "12px 0",
    cursor: "pointer"
  });

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.name = "correctionPurpose";
  checkbox.value = value;
  checkbox.checked = value === "addition";

  label.append(checkbox, document.createTextNode(text));
  purposes.append(label);
}
const targetSection = document.createElement("div");
targetSection.style.margin = "16px 0";

const targetLabel = document.createElement("label");
targetLabel.textContent = "К кому относятся сведения?";
targetLabel.style.display = "block";
targetLabel.style.fontWeight = "bold";
targetLabel.style.marginBottom = "6px";

const targetSelect = document.createElement("select");
targetSelect.id = "branchCorrectionTarget";

Object.assign(targetSelect.style, {
  width: "100%",
  padding: "10px",
  fontSize: "16px",
  border: "1px solid #aaa",
  borderRadius: "6px",
  boxSizing: "border-box"
});

const currentOption = document.createElement("option");
currentOption.value = "current";
currentOption.textContent = "К открытой персоне";

const otherOption = document.createElement("option");
otherOption.value = "other";
otherOption.textContent = "К другому родственнику";

targetSelect.append(currentOption, otherOption);
targetSection.append(targetLabel, targetSelect);
const otherPersonSection = document.createElement("div");
otherPersonSection.style.margin = "12px 0";

const otherPersonLabel = document.createElement("label");
otherPersonLabel.textContent = "Имя другого родственника";
otherPersonLabel.style.display = "block";
otherPersonLabel.style.marginBottom = "6px";

const otherPersonInput = document.createElement("input");
otherPersonInput.type = "text";
otherPersonInput.placeholder = "Укажите имя и фамилию";

Object.assign(otherPersonInput.style, {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "10px",
  fontSize: "16px",
  border: "1px solid #aaa",
  borderRadius: "6px"
});

otherPersonSection.append(otherPersonLabel, otherPersonInput);

const updateTarget = () => {
  const isOther = targetSelect.value === "other";
  otherPersonSection.hidden = !isOther;
  otherPersonInput.required = isOther;
};

targetSelect.addEventListener("change", updateTarget);
updateTarget();
const fieldsContainer = document.createElement("div");

const createField = (labelText, type = "textarea") => {
  const wrapper = document.createElement("div");
  wrapper.style.margin = "14px 0";

  const label = document.createElement("label");
  label.textContent = labelText;
  label.style.display = "block";
  label.style.marginBottom = "6px";

  const input = document.createElement(type);

  if (type === "textarea") {
    input.rows = 3;
  }

  Object.assign(input.style, {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    padding: "10px",
    fontSize: "16px",
    border: "1px solid #aaa",
    borderRadius: "6px"
  });

  wrapper.append(label, input);
  fieldsContainer.append(wrapper);

  return { wrapper, input };
};

const sender = createField("Ваше имя", "input");

const correctionDetails = createField("Что неверно?");
const correctionProposal = createField("Как правильно?");

const additionDetails = createField(
  "Какие сведения хотите добавить?"
);

const mediaDetails = createField(
  "Опишите фотографии или документы"
);

const memoryDetails = createField(
  "Поделитесь семейными воспоминаниями"
);

const contact = createField(
  "Контакт для связи (необязательно)",
  "input"
);

const purposeFields = {
  correction: [correctionDetails, correctionProposal],
  addition: [additionDetails],
  media: [mediaDetails],
  memory: [memoryDetails]
};

const updateFields = () => {
  const checked = Array.from(
    purposes.querySelectorAll("input:checked")
  ).map(input => input.value);

  for (const [type, fields] of Object.entries(purposeFields)) {
    const visible = checked.includes(type);

    for (const field of fields) {
      field.wrapper.hidden = !visible;
      field.input.required = visible;
    }
  }
};

purposes.addEventListener("change", updateFields);
updateFields();
const consentSection = document.createElement("div");
consentSection.style.margin = "18px 0";

const consentHeading = document.createElement("p");
consentHeading.textContent = "Разрешение на использование сведений";
consentHeading.style.fontWeight = "bold";

const consentOptions = document.createElement("div");

const consentChoices = [
  ["review", "Передаю сведения только для проверки, без разрешения на публикацию."],
  ["publish", "Даю согласие на публикацию предоставленных сведений в нашем семейном дереве."]
];

for (const [value, description] of consentChoices) {
  const label = document.createElement("label");
  Object.assign(label.style, {
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
    margin: "12px 0",
    cursor: "pointer"
  });

  const radio = document.createElement("input");
  radio.type = "radio";
  radio.name = "branchCorrectionConsent";
  radio.value = value;
  radio.checked = value === "review";

  label.append(radio, document.createTextNode(description));
  consentOptions.append(label);
}

consentSection.append(consentHeading, consentOptions);
const previewButton = document.createElement("button");
previewButton.type = "button";
previewButton.textContent = "Предварительный просмотр";

Object.assign(previewButton.style, {
  display: "block",
  width: "100%",
  padding: "12px",
  margin: "16px 0 10px",
  fontSize: "16px",
  fontWeight: "bold",
  cursor: "pointer",
  border: "1px solid #8b5a2b",
  borderRadius: "6px",
  background: "#f5e9d8",
  color: "#493017"
});
previewButton.addEventListener("click", () => {
  const selectedPurposes = Array.from(
    purposes.querySelectorAll('input[type="checkbox"]:checked')
  ).map(input => input.value);

  if (selectedPurposes.length === 0) {
    alert("Выберите хотя бы одну категорию сообщения.");
    return;
  }

  if (!sender.input.value.trim()) {
    alert("Укажите ваше имя.");
    sender.input.focus();
    return;
  }

  if (
    targetSelect.value === "other" &&
    !otherPersonInput.value.trim()
  ) {
    alert("Укажите имя другого родственника.");
    otherPersonInput.focus();
    return;
  }

  for (const purpose of selectedPurposes) {
    for (const field of purposeFields[purpose]) {
      if (!field.input.value.trim()) {
        alert("Заполните поле: " +
          field.wrapper.querySelector("label").textContent);
        field.input.focus();
        return;
      }
    }
  }

  const purposeNames = {
  correction: "Исправление неточности",
  addition: "Новые сведения",
  media: "Фотографии или документы",
  memory: "Семейные воспоминания"
};

const currentPersonName = personLabel.textContent.replace(/^Персона:\s*/, "");

const targetName = targetSelect.value === "other"
  ? otherPersonInput.value.trim()
  : currentPersonName;

const consent = consentOptions.querySelector(
  'input[name="branchCorrectionConsent"]:checked'
);

const consentText = consent && consent.value === "publish"
  ? "Даю согласие на публикацию предоставленных сведений в нашем семейном дереве."
  : "Передаю сведения только для проверки, без разрешения на публикацию.";
const personUrl = new URL(window.location.href);
personUrl.searchParams.set("person", id);
personUrl.hash = "";
const message = [
  "ПРЕДЛОЖЕНИЕ ПО СЕМЕЙНОМУ ДЕРЕВУ",
  "",
  "Персона: " + targetName,
  "Ссылка на открытую карточку (" + name + "):",
  personUrl.toString(),
  "",
  "Отправитель: " + sender.input.value.trim(),
  "",
  "Категории:",
  ...selectedPurposes.map(value => "- " + purposeNames[value]),
  ""
];

for (const purpose of selectedPurposes) {
  for (const field of purposeFields[purpose]) {
    const label = field.wrapper.querySelector("label").textContent;
    message.push(label);
    message.push(field.input.value.trim());
    message.push("");
  }
}

message.push(
  "Контакт: " + (contact.input.value.trim() || "Не указан"),
  "",
  "РАЗРЕШЕНИЕ:",
  consentText
);

const previewOverlay = document.createElement("div");

Object.assign(previewOverlay.style, {
  position: "fixed",
  inset: "0",
  background: "rgba(0,0,0,0.65)",
  zIndex: "100000",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "12px",
  boxSizing: "border-box"
});

const previewPanel = document.createElement("div");

Object.assign(previewPanel.style, {
  background: "#fff",
  color: "#222",
  width: "100%",
  maxWidth: "650px",
  maxHeight: "90vh",
  overflowY: "auto",
  padding: "20px",
  borderRadius: "10px",
  boxSizing: "border-box"
});

const previewHeading = document.createElement("h2");
previewHeading.textContent = "Предварительный просмотр";

const previewText = document.createElement("pre");
previewText.textContent = message.join("\n");

Object.assign(previewText.style, {
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
  fontFamily: "inherit",
  fontSize: "15px",
  lineHeight: "1.6",
  background: "#f8f5f0",
  padding: "14px",
  borderRadius: "6px"
});

const editButton = document.createElement("button");
editButton.type = "button";
editButton.textContent = "Вернуться к редактированию";

Object.assign(editButton.style, {
  width: "100%",
  padding: "12px",
  marginTop: "14px",
  fontSize: "16px",
  cursor: "pointer"
});

editButton.addEventListener("click", () => {
  previewOverlay.remove();
  previewButton.focus();
});
const copyButton = document.createElement("button");
copyButton.type = "button";
copyButton.textContent = "Скопировать сообщение";

Object.assign(copyButton.style, {
  width: "100%",
  padding: "12px",
  marginTop: "14px",
  fontSize: "16px",
  fontWeight: "bold",
  cursor: "pointer",
  border: "1px solid #8b5a2b",
  borderRadius: "6px",
  background: "#f5e9d8",
  color: "#493017"
});

copyButton.addEventListener("click", async () => {
  const text = message.join("\n");

  function fallbackCopy() {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");

    Object.assign(field.style, {
      position: "fixed",
      top: "0",
      left: "0",
      width: "1px",
      height: "1px",
      opacity: "0"
    });

    document.body.append(field);
    field.focus();
    field.select();
    field.setSelectionRange(0, field.value.length);

    let success = false;
    try {
      success = document.execCommand("copy");
    } finally {
      field.remove();
    }

    return success;
  }

  let copied = false;

  // На HTTP сначала используем резервный механизм.
  if (!window.isSecureContext || !navigator.clipboard?.writeText) {
    copied = fallbackCopy();
  } else {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch (error) {
      copied = fallbackCopy();
    }
  }

  if (copied) {
    copyButton.textContent = "Скопировано!";
  } else {
    previewText.focus();
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(previewText);
    selection.removeAllRanges();
    selection.addRange(range);
    alert("Автоматическое копирование недоступно. Текст выделен — выберите «Копировать» в меню браузера.");
  }
});
const sendInstructions = document.createElement("div");

Object.assign(sendInstructions.style, {
  marginTop: "14px",
  padding: "14px",
  background: "#f8f5f0",
  border: "1px solid #ddd",
  borderRadius: "8px",
  fontSize: "15px",
  lineHeight: "1.6"
});

const instructionsTitle = document.createElement("strong");
instructionsTitle.textContent = "Как отправить сообщение";

const instructionsText = document.createElement("p");
instructionsText.textContent =
  "1. Нажмите «Скопировать сообщение».\n" +
  "2. Откройте письмо, в котором получили ссылку на семейную ветвь.\n" +
  "3. Нажмите «Ответить», вставьте текст и отправьте письмо.\n" +
  "Если ссылку вам переслал другой родственник, отправьте сообщение непосредственно на smag48@gmail.com.";

instructionsText.style.whiteSpace = "pre-line";
instructionsText.style.marginBottom = "0";

sendInstructions.append(instructionsTitle, instructionsText);
previewPanel.append(
  previewHeading,
  previewText,
  copyButton,
  sendInstructions,
  editButton
);

previewOverlay.append(previewPanel);
document.body.append(previewOverlay);

editButton.focus();
});
panel.append(
  heading,
  personLabel,
  purposeHeading,
  purposes,
  targetSection,
  otherPersonSection,
  fieldsContainer,
  consentSection,
  previewButton,
  closeButton
);

    overlay.append(panel);
    document.body.append(overlay);

    closeButton.focus();

    return true;
  }
};
