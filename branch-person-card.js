
"use strict";

window.BranchPersonCard = {
  show(data, id) {
    if (!data?.persons ||
        !Object.prototype.hasOwnProperty.call(data.persons, id)) {
      return false;
    }

    const person = data.persons[id];
    const card = document.getElementById("personCard");
    if (!card) return false;

    const localized = value => {
      if (typeof value === "string") return value;
      if (value && typeof value === "object" && !Array.isArray(value)) {
        return value.ru || value.en || "";
      }
      return "";
    };

    const name = localized(person.name) || id;

    const setText = (elementId, value) => {
      document.getElementById(elementId).textContent = value || "";
    };

    const fillLines = (elementId, lines) => {
      const target = document.getElementById(elementId);
      target.replaceChildren();

      for (const line of lines) {
        const p = document.createElement("p");
        p.textContent = line;
        target.append(p);
      }

      return lines.length > 0;
    };

    setText("cardName", name);
    setText("cardYears", person.years || "Даты не указаны");

    const photo = document.getElementById("cardPhoto");
    photo.hidden = true;
    photo.removeAttribute("src");
    photo.alt = "";

    if (typeof person.mainPhoto === "string" &&
        /^photos\/[a-zA-Z0-9_.-]+\.(png|jpg|jpeg|webp)$/i.test(person.mainPhoto)) {
      photo.src = person.mainPhoto;
      photo.alt = "Фотография: " + name;
      photo.hidden = false;
    }

    const bio = localized(person.bio);
    setText("cardBio", bio);
    document.getElementById("cardBioSection").hidden = !bio;

    const labels = {
      birthPlace: "Место рождения",
      marriage: "Брак",
      occupation: "Профессия",
      burial: "Место захоронения"
    };

    const milestones = [];

    for (const [key, label] of Object.entries(labels)) {
      const value = localized(person.milestones?.[key]);
      if (value) milestones.push(label + ": " + value);
    }

    document.getElementById("cardMilestonesSection").hidden =
      !fillLines("cardMilestones", milestones);

    const familyValue = person.familyText?.ru || person.familyText?.en;
    const familyLines = Array.isArray(familyValue)
      ? familyValue.map(localized).filter(Boolean)
      : (typeof familyValue === "string" ? [familyValue] : []);

    document.getElementById("cardFamilySection").hidden =
      !fillLines("cardFamily", familyLines);

    const links = [];

    for (const parentId of (Array.isArray(person.links?.parents)
      ? person.links.parents : [])) {
      const relativeName = localized(data.persons[parentId]?.name);
      links.push("Родитель: " +
        (relativeName || "За пределами переданной ветви"));
    }

    const spouseId = person.links?.spouse;

    if (typeof spouseId === "string" && spouseId) {
      const relativeName = localized(data.persons[spouseId]?.name);
      links.push("Супруг(а): " +
        (relativeName || "За пределами переданной ветви"));
    }

    const spouseNote = localized(person.links?.spouseNote);
    if (spouseNote) links.push("Семейное положение: " + spouseNote);

    document.getElementById("cardLinksSection").hidden =
      !fillLines("cardLinks", links);

    card.hidden = false;
    return true;
  }
};
