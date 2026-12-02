(function () {
  "use strict";

  function prepare(db, path) {
    if (!db || !Array.isArray(path) || path.length === 0) {
      return null;
    }

    if (path.length === 1) {
      return {
        commonAncestors: [path[0]],
        commonAncestor: path[0],
        leftBranch: [path[0]],
        rightBranch: [path[0]]
      };
    }

    function isParent(parentId, childId) {
      const parents = db[childId]?.links?.parents;
      return Array.isArray(parents) && parents.includes(parentId);
    }

    let commonIndex = -1;

    for (let i = 0; i < path.length; i++) {
      const leftValid = i === 0 || isParent(path[i], path[i - 1]);
      const rightValid = i === path.length - 1 || isParent(path[i], path[i + 1]);

      if (leftValid && rightValid) {
        commonIndex = i;
        break;
      }
    }

    if (commonIndex < 0) {
      return null;
    }

    const commonAncestor = path[commonIndex];
    const leftChild = commonIndex > 0 ? path[commonIndex - 1] : null;
    const rightChild = commonIndex < path.length - 1 ? path[commonIndex + 1] : null;
    let commonAncestors = [commonAncestor];

    if (leftChild && rightChild) {
      const leftParents = db[leftChild]?.links?.parents || [];
      const rightParents = db[rightChild]?.links?.parents || [];
      commonAncestors = leftParents.filter(id => rightParents.includes(id) && db[id]);
      if (!commonAncestors.includes(commonAncestor)) {
        commonAncestors.unshift(commonAncestor);
      }
    }

    return {
      commonAncestors,
      commonAncestor: path[commonIndex],
      leftBranch: path.slice(0, commonIndex + 1).reverse(),
      rightBranch: path.slice(commonIndex)
    };
  }

  function findClosestCommonAncestor(db, firstId, secondId) {
    function collectAncestors(startId) {
      const distances = new Map();
      const queue = [{ id: startId, depth: 0 }];

      for (let i = 0; i < queue.length; i++) {
        const current = queue[i];
        const previous = distances.get(current.id);

        if (previous !== undefined && previous <= current.depth) {
          continue;
        }

        if (!db[current.id]) continue;

        distances.set(current.id, current.depth);

        const parents = db[current.id]?.links?.parents || [];
        if (!Array.isArray(parents)) continue;

        for (const parentId of parents) {
          if (typeof parentId === "string" && db[parentId]) {
            queue.push({ id: parentId, depth: current.depth + 1 });
          }
        }
      }

      return distances;
    }

    if (!db || !db[firstId] || !db[secondId]) return null;

    const firstAncestors = collectAncestors(firstId);
    const secondAncestors = collectAncestors(secondId);

    let best = null;

    for (const [ancestorId, firstDepth] of firstAncestors) {
      if (!secondAncestors.has(ancestorId)) continue;

      const secondDepth = secondAncestors.get(ancestorId);
      const total = firstDepth + secondDepth;
      const maximum = Math.max(firstDepth, secondDepth);

      if (
        !best ||
        total < best.total ||
        (total === best.total && maximum < best.maximum)
      ) {
        best = {
          ancestorId,
          firstDepth,
          secondDepth,
          total,
          maximum
        };
      }
    }

    return best;
  }
  function getCollateralRelationship(db, firstId, personId, lang = "ru") {
    const common = findClosestCommonAncestor(db, firstId, personId);

    if (!common) return null;

    const a = common.firstDepth;
    const b = common.secondDepth;

    // Direct ancestors and descendants are handled separately.
    if (a === 0 || b === 0) return null;

    const gender = db[personId]?.gender;
    const female = gender === "female";
    const male = gender === "male";

    // Do not assign a gender-specific title without known gender.
    if (!female && !male) return null;

    const en = lang === "en";

    if (a === 1 && b === 1) {
      return en
        ? (female ? "Sister" : "Brother")
        : (female ? "\u0421\u0435\u0441\u0442\u0440\u0430" : "\u0411\u0440\u0430\u0442");
    }

    if (a === 2 && b === 1) {
      return en
        ? (female ? "Aunt" : "Uncle")
        : (female ? "\u0422\u0451\u0442\u044f" : "\u0414\u044f\u0434\u044f");
    }

    if (a === 1 && b === 2) {
      return en
        ? (female ? "Niece" : "Nephew")
        : (female ? "\u041f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430" : "\u041f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a");
    }

    if (a === 2 && b === 2) {
      return en
        ? "First cousin"
        : (female ? "\u0414\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u0441\u0435\u0441\u0442\u0440\u0430" : "\u0414\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u0431\u0440\u0430\u0442");
    }

    if (a === 4 && b === 7) {
      return en
        ? "Third cousin three times removed (3 generations below)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0447\u0435\u0442\u0432\u0435\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0447\u0435\u0442\u0432\u0435\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a") +
          " (3 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u043d\u0438\u0436\u0435)";
    }
    if (a === 7 && b === 4) {
      return en
        ? "Third cousin three times removed (3 generations above)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0447\u0435\u0442\u0432\u0435\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u0431\u0430\u0431\u0443\u0448\u043a\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0447\u0435\u0442\u0432\u0435\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u0434\u0435\u0434") +
          " (3 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u0432\u044b\u0448\u0435)";
    }
    if (a === 4 && b === 6) {
      return en
        ? "Third cousin twice removed (2 generations below)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0447\u0435\u0442\u0432\u0435\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0447\u0435\u0442\u0432\u0435\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a") +
          " (2 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u043d\u0438\u0436\u0435)";
    }
    if (a === 6 && b === 4) {
      return en
        ? "Third cousin twice removed (2 generations above)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0447\u0435\u0442\u0432\u0435\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u0431\u0430\u0431\u0443\u0448\u043a\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0447\u0435\u0442\u0432\u0435\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u0434\u0435\u0434") +
          " (2 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u0432\u044b\u0448\u0435)";
    }
    if (a === 3 && b === 7) {
      return en
        ? "Second cousin four times removed (4 generations below)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a") +
          " (4 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u043d\u0438\u0436\u0435)";
    }
    if (a === 7 && b === 3) {
      return en
        ? "Second cousin four times removed (4 generations above)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u0431\u0430\u0431\u0443\u0448\u043a\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u0434\u0435\u0434") +
          " (4 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u0432\u044b\u0448\u0435)";
    }
    if (a === 3 && b === 6) {
      return en
        ? "Second cousin three times removed (3 generations below)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a") +
          " (3 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u043d\u0438\u0436\u0435)";
    }
    if (a === 6 && b === 3) {
      return en
        ? "Second cousin three times removed (3 generations above)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u0431\u0430\u0431\u0443\u0448\u043a\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u0434\u0435\u0434") +
          " (3 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u0432\u044b\u0448\u0435)";
    }
    if (a === 3 && b === 5) {
      return en
        ? "Second cousin twice removed (2 generations below)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a") +
          " (2 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u043d\u0438\u0436\u0435)";
    }
    if (a === 5 && b === 3) {
      return en
        ? "Second cousin twice removed (2 generations above)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u0431\u0430\u0431\u0443\u0448\u043a\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u0434\u0435\u0434") +
          " (2 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u0432\u044b\u0448\u0435)";
    }
    if (a === 3 && b === 3) {
      return en
        ? "Second cousin"
        : (female ? "\u0422\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u0441\u0435\u0441\u0442\u0440\u0430" : "\u0422\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u0431\u0440\u0430\u0442");
    }

    if (a === 3 && b === 2) {
      return en
        ? "First cousin once removed (older generation)"
        : (female ? "\u0414\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u0442\u0451\u0442\u044f" : "\u0414\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u0434\u044f\u0434\u044f");
    }

    if (a === 2 && b === 3) {
      return en
        ? "First cousin once removed (younger generation)"
        : (female ? "\u0414\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430" : "\u0414\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a");
    }

    if (a === 1 && b === 3) {
      return en
        ? (female ? "Great-niece" : "Great-nephew")
        : (female
            ? "\u0412\u043d\u0443\u0447\u0430\u0442\u0430\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u0412\u043d\u0443\u0447\u0430\u0442\u044b\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a");
    }
    if (a === 3 && b === 1) {
      return en
        ? (female ? "Great-aunt" : "Great-uncle")
        : (female ? "\u0414\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u0431\u0430\u0431\u0443\u0448\u043a\u0430" : "\u0414\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u0434\u0435\u0434");
    }

    if (a === b && a >= 4) {
      const russianDegrees = {
        4: "\u0427\u0435\u0442\u0432\u0435\u0440\u043e\u044e\u0440\u043e\u0434\u043d",
        5: "\u041f\u044f\u0442\u0438\u044e\u0440\u043e\u0434\u043d",
        6: "\u0428\u0435\u0441\u0442\u0438\u044e\u0440\u043e\u0434\u043d",
        7: "\u0421\u0435\u043c\u0438\u044e\u0440\u043e\u0434\u043d",
        8: "\u0412\u043e\u0441\u044c\u043c\u0438\u044e\u0440\u043e\u0434\u043d",
        9: "\u0414\u0435\u0432\u044f\u0442\u0438\u044e\u0440\u043e\u0434\u043d",
        10: "\u0414\u0435\u0441\u044f\u0442\u0438\u044e\u0440\u043e\u0434\u043d"
      };

      if (en) {
        const ordinals = {
          4: "Third",
          5: "Fourth",
          6: "Fifth",
          7: "Sixth",
          8: "Seventh",
          9: "Eighth",
          10: "Ninth"
        };

        return ordinals[a]
          ? ordinals[a] + " cousin"
          : "Distant cousin";
      }

      const prefix = russianDegrees[a];

      if (!prefix) {
        return "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0440\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a";
      }

      return prefix + (female
        ? "\u0430\u044f \u0441\u0435\u0441\u0442\u0440\u0430"
        : "\u044b\u0439 \u0431\u0440\u0430\u0442");
    }
    if (Math.abs(a - b) === 1 && Math.min(a, b) >= 3) {
      const degree = Math.min(a, b);
      const younger = b > a;

      const distantRemovedDegrees = {
        3: "\u0422\u0440\u043e\u044e\u0440\u043e\u0434\u043d",
        4: "\u0427\u0435\u0442\u0432\u0435\u0440\u043e\u044e\u0440\u043e\u0434\u043d",
        5: "\u041f\u044f\u0442\u0438\u044e\u0440\u043e\u0434\u043d",
        6: "\u0428\u0435\u0441\u0442\u0438\u044e\u0440\u043e\u0434\u043d",
        7: "\u0421\u0435\u043c\u0438\u044e\u0440\u043e\u0434\u043d",
        8: "\u0412\u043e\u0441\u044c\u043c\u0438\u044e\u0440\u043e\u0434\u043d",
        9: "\u0414\u0435\u0432\u044f\u0442\u0438\u044e\u0440\u043e\u0434\u043d",
        10: "\u0414\u0435\u0441\u044f\u0442\u0438\u044e\u0440\u043e\u0434\u043d"
      };

      if (en) {
        const ordinals = {
          3: "Second",
          4: "Third",
          5: "Fourth",
          6: "Fifth",
          7: "Sixth",
          8: "Seventh",
          9: "Eighth",
          10: "Ninth"
        };

        const ordinal = ordinals[degree];

        if (!ordinal) return "Distant cousin once removed";

        return ordinal + " cousin once removed (" +
          (younger ? "younger" : "older") + " generation)";
      }

      const prefix = distantRemovedDegrees[degree];

      if (!prefix) {
        return "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0440\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a";
      }

      if (younger) {
        return prefix + (female
          ? "\u0430\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
          : "\u044b\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a");
      }

      return prefix + (female
        ? "\u0430\u044f \u0442\u0451\u0442\u044f"
        : "\u044b\u0439 \u0434\u044f\u0434\u044f");
    }
    if (a === 2 && b === 7) {
      return en
        ? "First cousin five times removed (5 generations below)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a") +
          " (5 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u0439 \u043d\u0438\u0436\u0435)";
    }
    if (a === 7 && b === 2) {
      return en
        ? "First cousin five times removed (5 generations above)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0431\u0430\u0431\u0443\u0448\u043a\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0434\u0435\u0434") +
          " (5 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u0439 \u0432\u044b\u0448\u0435)";
    }
    if (a === 2 && b === 6) {
      return en
        ? "First cousin four times removed (4 generations below)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a") +
          " (4 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u043d\u0438\u0436\u0435)";
    }
    if (a === 6 && b === 2) {
      return en
        ? "First cousin four times removed (4 generations above)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0431\u0430\u0431\u0443\u0448\u043a\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0434\u0435\u0434") +
          " (4 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u0432\u044b\u0448\u0435)";
    }
    if (a === 2 && b === 5) {
      return en
        ? "First cousin three times removed (3 generations below)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a") +
          " (3 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u043d\u0438\u0436\u0435)";
    }
    if (a === 5 && b === 2) {
      return en
        ? "First cousin three times removed (3 generations above)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0431\u0430\u0431\u0443\u0448\u043a\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0434\u0435\u0434") +
          " (3 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u0432\u044b\u0448\u0435)";
    }
    if (a === 2 && b === 4) {
      return en
        ? "First cousin twice removed (2 generations below)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a") +
          " (2 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u043d\u0438\u0436\u0435)";
    }
    if (a === 4 && b === 2) {
      return en
        ? "First cousin twice removed (2 generations above)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0431\u0430\u0431\u0443\u0448\u043a\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0434\u0435\u0434") +
          " (2 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u044f \u0432\u044b\u0448\u0435)";
    }
    if (a === 1 && (b === 6 || b === 7)) {
      const gap = b - 1;
      return en
        ? (female ? "Distant niece" : "Distant nephew") +
          " (" + gap + " generations below)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a") +
          " (" + gap + " \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u0439 \u043d\u0438\u0436\u0435)";
    }
    if ((a === 6 || a === 7) && b === 1) {
      const gap = a - 1;
      return en
        ? (female ? "Distant aunt" : "Distant uncle") +
          " (" + gap + " generations above)"
        : (female
            ? "\u0414\u0430\u043b\u044c\u043d\u044f\u044f \u0442\u0451\u0442\u044f"
            : "\u0414\u0430\u043b\u044c\u043d\u0438\u0439 \u0434\u044f\u0434\u044f") +
          " (" + gap + " \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u0439 \u0432\u044b\u0448\u0435)";
    }
    if (a === 1 && b === 5) {
      return en
        ? (female ? "Great-great-great-niece" : "Great-great-great-nephew")
        : (female
            ? "\u041f\u0440\u0430\u043f\u0440\u0430\u0432\u043d\u0443\u0447\u0430\u0442\u0430\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u041f\u0440\u0430\u043f\u0440\u0430\u0432\u043d\u0443\u0447\u0430\u0442\u044b\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a");
    }
    if (a === 5 && b === 1) {
      return en
        ? (female ? "Great-great-great-aunt" : "Great-great-great-uncle")
        : (female
            ? "\u0414\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u043f\u0440\u0430\u043f\u0440\u0430\u0431\u0430\u0431\u0443\u0448\u043a\u0430"
            : "\u0414\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u043f\u0440\u0430\u043f\u0440\u0430\u0434\u0435\u0434");
    }
    if (a === 1 && b === 4) {
      return en
        ? (female ? "Great-great-niece" : "Great-great-nephew")
        : (female
            ? "\u041f\u0440\u0430\u0432\u043d\u0443\u0447\u0430\u0442\u0430\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430"
            : "\u041f\u0440\u0430\u0432\u043d\u0443\u0447\u0430\u0442\u044b\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a");
    }
    if (a === 4 && b === 1) {
      return en
        ? (female ? "Great-great-aunt" : "Great-great-uncle")
        : (female
            ? "\u0414\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u043f\u0440\u0430\u0431\u0430\u0431\u0443\u0448\u043a\u0430"
            : "\u0414\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u043f\u0440\u0430\u0434\u0435\u0434");
    }
    return null;
  }
  function getCardRelationship(db, personId, firstId, lang = "ru") {
    const en = lang === "en";

    if (personId === firstId) {
      return en ? "Reference person" : "Исходная персона";
    }

    function ancestorDistance(ancestorId, descendantId) {
      const queue = [{ id: descendantId, depth: 0 }];
      const visited = new Set();

      while (queue.length > 0) {
        const current = queue.shift();

        if (current.id === ancestorId) {
          return current.depth;
        }

        if (visited.has(current.id)) continue;
        visited.add(current.id);

        const parents = db[current.id]?.links?.parents || [];

        if (!Array.isArray(parents)) continue;

        for (const parentId of parents) {
          if (typeof parentId === "string" && db[parentId] && !visited.has(parentId)) {
            queue.push({ id: parentId, depth: current.depth + 1 });
          }
        }
      }

      return null;
    }

    const distance = ancestorDistance(personId, firstId);

    if (distance !== null && distance >= 4) {
      const gender = db[personId]?.gender;

      if ((gender === "male" || gender === "female")) {
        if (en) {
          const prefix = "Great-".repeat(distance - 2);
          return prefix + (gender === "female" ? "grandmother" : "grandfather");
        }

        const prefix = "Пра".repeat(distance - 2).toLowerCase();
        return prefix + (gender === "female" ? "бабушка" : "дед");
      }

      return en
        ? "Ancestor, generation " + distance
        : "Предок в " + distance + "-м поколении";
    }
    const descendantDistance = ancestorDistance(firstId, personId);

    if (descendantDistance !== null && descendantDistance >= 4) {
      const gender = db[personId]?.gender;

      if ((gender === "male" || gender === "female")) {
        if (en) {
          const prefix = "Great-".repeat(descendantDistance - 2);
          return prefix + (gender === "female" ? "granddaughter" : "grandson");
        }

        const prefix = "пра".repeat(descendantDistance - 2);
        return prefix + (gender === "female" ? "внучка" : "внук");
      }

      return en
        ? "Descendant, generation " + descendantDistance
        : "Потомок в " + descendantDistance + "-м поколении";
    }
    const relationship = window.KinshipRelationship?.getRelationship(
      db, personId, firstId, lang
    );

    if (relationship && relationship !== "Relative" && relationship !== "\u0420\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a") {
      return relationship;
    }

    const collateral = getCollateralRelationship(db, firstId, personId, lang);

    return collateral || relationship || (en ? "Relative" : "\u0420\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a");
  }
  function createCard(db, personId, lang = "ru", selected = false, firstId = null, onRelationshipClick = null) {
    const person = db[personId];
    if (!person) return null;

    const card = document.createElement("div");
    card.className = "kinship-tree-card";
    card.style.cssText = "box-sizing:border-box;width:220px;min-height:110px;padding:12px;border:2px solid " +
      (selected ? "#8b5a2b" : "#b9a58a") +
      ";border-radius:12px;background:#fffaf1;text-align:center;";

    const photo = document.createElement("div");
    photo.style.cssText = "width:54px;height:54px;margin:0 auto 8px;border-radius:50%;overflow:hidden;background:#e9dfd0;display:flex;align-items:center;justify-content:center;";

    if (person.mainPhoto) {
      const img = document.createElement("img");
      img.src = person.mainPhoto;
      img.alt = "";
      img.style.cssText = "width:100%;height:100%;object-fit:cover;";
      img.onerror = function () {
        photo.textContent = "●";
        img.remove();
      };
      photo.appendChild(img);
    } else {
      photo.textContent = "●";
    }

    const name = document.createElement("div");
    name.style.cssText = "font-weight:700;font-size:16px;line-height:1.4;color:#38291D;";
    name.textContent = person.name?.[lang] || person.name?.ru || personId;

    const years = document.createElement("div");
    years.style.cssText = "margin-top:5px;font-size:14px;color:#725b43;";
    years.textContent = person.years || "";

    const relationshipLabel = document.createElement("div");
    relationshipLabel.className = "kinship-tree-relationship-label";
    relationshipLabel.textContent = getCardRelationship(db, personId, firstId, lang);
    relationshipLabel.style.cssText =
      "font-size:12px;font-weight:700;line-height:1.4;" +
      "color:#8b5a2b;text-transform:uppercase;" +
      "letter-spacing:0.4px;margin-bottom:10px;";

    if (personId === firstId) {
      relationshipLabel.textContent = "★ " + relationshipLabel.textContent;
    }

    if (typeof onRelationshipClick === "function") {
      relationshipLabel.style.cursor = "pointer";
      relationshipLabel.setAttribute("role", "button");
      relationshipLabel.setAttribute("tabindex", "0");

      relationshipLabel.addEventListener("click", function () {
        onRelationshipClick(personId);
      });

      relationshipLabel.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onRelationshipClick(personId);
        }
      });
    }

    card.append(relationshipLabel, photo, name, years);
    return card;
  }
  function render(container, db, path, firstId, secondId, lang = "ru") {
    if (!container) return false;

    const data = prepare(db, path);
    if (!data) return false;

    const hint = document.createElement("div");
    hint.className = "kinship-tree-mobile-hint";
    hint.textContent = "↔ Проведите влево или вправо, чтобы увидеть всю схему";
    hint.style.cssText = "display:none;text-align:center;font-size:13px;color:#725b43;margin:12px 0 0;";
    container.appendChild(hint);

    const explanationPanel = document.createElement("div");
    explanationPanel.className = "kinship-tree-explanation";
    explanationPanel.hidden = true;
    explanationPanel.style.cssText =
      "display:none;position:relative;margin:16px 10px;" +
      "padding:16px 44px 16px 18px;border:1px solid #b9a58a;" +
      "border-radius:12px;background:#fffaf1;color:#38291d;" +
      "font-size:14px;line-height:1.6;text-align:left;";

    const explanationTitle = document.createElement("div");
    explanationTitle.className = "kinship-tree-explanation-title";
    explanationTitle.style.cssText =
      "font-size:16px;font-weight:700;color:#8b5a2b;" +
      "margin-bottom:10px;";

    const explanationClose = document.createElement("button");
    explanationClose.type = "button";
    explanationClose.textContent = "\u2715";
    explanationClose.setAttribute("aria-label",
      lang === "en" ? "Close explanation" : "\u0417\u0430\u043a\u0440\u044b\u0442\u044c \u043e\u0431\u044a\u044f\u0441\u043d\u0435\u043d\u0438\u0435");
    explanationClose.style.cssText =
      "position:absolute;top:10px;right:10px;" +
      "width:30px;height:30px;padding:0;" +
      "border:1px solid #b9a58a;border-radius:6px;" +
      "background:#fffaf1;color:#38291d;cursor:pointer;";

    explanationClose.addEventListener("click", function () {
      explanationPanel.hidden = true;
      explanationPanel.style.display = "none";
    });

    const explanationBody = document.createElement("div");
    explanationBody.className = "kinship-tree-explanation-body";
    explanationBody.style.cssText =
      "font-size:14px;line-height:1.7;color:#38291d;";

    explanationPanel.append(
      explanationTitle,
      explanationClose,
      explanationBody
    );
    container.appendChild(explanationPanel);

    function showRelationshipExplanation(personId) {
      const relationship = getCardRelationship(db, personId, firstId, lang);
      const common = findClosestCommonAncestor(db, firstId, personId);
      const en = lang === "en";

      explanationTitle.textContent = relationship;
      explanationBody.replaceChildren();

      if (common) {
        const ancestor = db[common.ancestorId];
        const ancestorName =
          ancestor?.name?.[lang] ||
          ancestor?.name?.ru ||
          common.ancestorId;

        const lines = [
          (en ? "Common ancestor: " : "\u041e\u0431\u0449\u0438\u0439 \u043f\u0440\u0435\u0434\u043e\u043a: ") + ancestorName,
          (en ? "Generations from the first person: " :
            "\u041f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u0439 \u043e\u0442 \u043f\u0435\u0440\u0432\u043e\u0439 \u043f\u0435\u0440\u0441\u043e\u043d\u044b: ") + common.firstDepth,
          (en ? "Generations from this relative: " :
            "\u041f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u0439 \u043e\u0442 \u044d\u0442\u043e\u0433\u043e \u0440\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a\u0430: ") + common.secondDepth
        ];

        if (common.firstDepth === 0 || common.secondDepth === 0) {
          const distance = Math.max(common.firstDepth, common.secondDepth);

          const firstPerson = db[firstId];
          const relative = db[personId];

          const getName = (person) =>
            person?.name?.[lang] || person?.name?.ru || "";

          const firstName = getName(firstPerson);
          const relativeName = getName(relative);

          const validGender = (person) =>
            person?.gender === "male" || person?.gender === "female";

          let explanation;

          if (
            distance === 1 &&
            firstName &&
            relativeName &&
            validGender(firstPerson) &&
            validGender(relative)
          ) {
            const firstIsParent = common.firstDepth === 0;
            const parent = firstIsParent ? firstPerson : relative;
            const child = firstIsParent ? relative : firstPerson;

            const parentName = getName(parent);
            const childName = getName(child);

            const parentIds = Array.isArray(child?.links?.parents)
              ? child.links.parents
              : [];

            if (parentIds.includes(firstIsParent ? firstId : personId)) {
              if (en) {
                const parentRole = parent.gender === "male" ? "father" : "mother";
                const childRole = child.gender === "male" ? "son" : "daughter";

                const possessive = firstIsParent
                  ? (parent.gender === "male" ? "His" : "Her")
                  : (child.gender === "male" ? "His" : "Her");

                explanation = firstIsParent
                  ? parentName + " is the " + parentRole +
                    ". " + possessive + " " + childRole + " is " + childName + "."
                  : childName + " is the " + childRole +
                    ". " + possessive + " " + parentRole + " is " + parentName + ".";
              } else {
                const parentRole = parent.gender === "male"
                  ? "\u043e\u0442\u0435\u0446"
                  : "\u043c\u0430\u0442\u044c";

                const childRole = child.gender === "male"
                  ? "\u0441\u044b\u043d"
                  : "\u0434\u043e\u0447\u044c";

                const possessive = parent.gender === "male"
                  ? "\u0415\u0433\u043e"
                  : "\u0415\u0451";

                explanation = firstIsParent
                  ? parentName + " \u2014 " + parentRole + ". " +
                    possessive + " " + childRole + " \u2014 " + childName + "."
                  : childName + " \u2014 " + childRole + ". " +
                    "\u0420\u043e\u0434\u0438\u0442\u0435\u043b\u044c: " +
                    parentName + " (" + parentRole + ").";
              }
            }
          }

          if (distance === 2 && !explanation) {
            const firstIsAncestor = common.firstDepth === 0;
            const ancestorId = firstIsAncestor ? firstId : personId;
            const descendantId = firstIsAncestor ? personId : firstId;

            const ancestorPerson = db[ancestorId];
            const descendantPerson = db[descendantId];

            const branch = [data.leftBranch, data.rightBranch].find(ids =>
              Array.isArray(ids) &&
              ids.length === 3 &&
              ids[0] === ancestorId &&
              ids[2] === descendantId
            );

            if (branch) {
              const middleId = branch[1];
              const middlePerson = db[middleId];

              const middleParents = middlePerson?.links?.parents;
              const descendantParents = descendantPerson?.links?.parents;

              if (
                middlePerson &&
                validGender(ancestorPerson) &&
                validGender(middlePerson) &&
                validGender(descendantPerson) &&
                Array.isArray(middleParents) &&
                middleParents.includes(ancestorId) &&
                Array.isArray(descendantParents) &&
                descendantParents.includes(middleId)
              ) {
                const ancestorName = getName(ancestorPerson);
                const middleName = getName(middlePerson);
                const descendantName = getName(descendantPerson);

                if (ancestorName && middleName && descendantName) {
                  if (en) {
                    const grandparentRole = ancestorPerson.gender === "male"
                      ? "grandfather" : "grandmother";
                    const parentRole = middlePerson.gender === "male"
                      ? "father" : "mother";
                    const grandchildRole = descendantPerson.gender === "male"
                      ? "grandson" : "granddaughter";

                    explanation = firstIsAncestor
                      ? ancestorName + " is the " + grandparentRole +
                        " of " + descendantName + ". " +
                        middleName + " is the " + parentRole +
                        " of " + descendantName + " and a child of " +
                        ancestorName + "."
                      : descendantName + " is the " + grandchildRole +
                        " of " + ancestorName + ". " +
                        middleName + " is the " + parentRole +
                        " of " + descendantName + " and a child of " +
                        ancestorName + ".";
                  } else {
                    const grandparentRole = ancestorPerson.gender === "male"
                      ? "\u0434\u0435\u0434"
                      : "\u0431\u0430\u0431\u0443\u0448\u043a\u0430";
                    const grandchildRole = descendantPerson.gender === "male"
                      ? "\u0432\u043d\u0443\u043a"
                      : "\u0432\u043d\u0443\u0447\u043a\u0430";
                    const parentRole = middlePerson.gender === "male"
                      ? "\u043e\u0442\u0435\u0446"
                      : "\u043c\u0430\u0442\u044c";

                    const middleRole = middlePerson.gender === "male"
                      ? "\u0441\u044b\u043d"
                      : "\u0434\u043e\u0447\u044c";

                    explanation = firstIsAncestor
                      ? ancestorName + " \u2014 " + grandparentRole + ". " +
                        middleName + " \u2014 " + middleRole + ". " +
                        descendantName + " \u2014 " + grandchildRole + "."
                      : descendantName + " \u2014 " + grandchildRole + ". " +
                        middleName + " \u2014 " + parentRole + ". " +
                        ancestorName + " \u2014 " + grandparentRole + ".";
                  }
                }
              }
            }
          }

          if (distance === 3 && !explanation) {
            const firstIsAncestor = common.firstDepth === 0;
            const ancestorId = firstIsAncestor ? firstId : personId;
            const descendantId = firstIsAncestor ? personId : firstId;

            const branch = [data.leftBranch, data.rightBranch].find(ids =>
              Array.isArray(ids) &&
              ids.length === 4 &&
              ids[0] === ancestorId &&
              ids[3] === descendantId
            );

            if (branch) {
              const people = branch.map(id => db[id]);

              const validChain = people.every(person =>
                person &&
                validGender(person) &&
                getName(person)
              ) && branch.slice(1).every((id, index) => {
                const parents = db[id]?.links?.parents;
                return Array.isArray(parents) &&
                  parents.includes(branch[index]);
              });

              if (validChain) {
                const names = people.map(getName);
                const ancestor = people[0];
                const descendant = people[3];

                if (en) {
                  const ancestorRole = ancestor.gender === "male"
                    ? "great-grandfather" : "great-grandmother";
                  const descendantRole = descendant.gender === "male"
                    ? "great-grandson" : "great-granddaughter";

                  const relation = firstIsAncestor
                    ? names[0] + " is the " + ancestorRole +
                      " of " + names[3] + "."
                    : names[3] + " is the " + descendantRole +
                      " of " + names[0] + ".";

                  const links = [1, 2, 3].map(index => {
                    const parentRole = people[index - 1].gender === "male"
                      ? "father" : "mother";

                    return names[index - 1] + " is the " +
                      parentRole + " of " + names[index] + ".";
                  });

                  explanation = relation + " " + links.join(" ");
                } else {
                  const ancestorRole = ancestor.gender === "male"
                    ? "\u043f\u0440\u0430\u0434\u0435\u0434"
                    : "\u043f\u0440\u0430\u0431\u0430\u0431\u0443\u0448\u043a\u0430";

                  const descendantRole = descendant.gender === "male"
                    ? "\u043f\u0440\u0430\u0432\u043d\u0443\u043a"
                    : "\u043f\u0440\u0430\u0432\u043d\u0443\u0447\u043a\u0430";

                  const childRole = person =>
                    person.gender === "male"
                      ? "\u0441\u044b\u043d"
                      : "\u0434\u043e\u0447\u044c";

                  const parentRole = person =>
                    person.gender === "male"
                      ? "\u043e\u0442\u0435\u0446"
                      : "\u043c\u0430\u0442\u044c";

                  const grandchildRole = people[2].gender === "male"
                    ? "\u0432\u043d\u0443\u043a"
                    : "\u0432\u043d\u0443\u0447\u043a\u0430";

                  const grandparentRole = people[1].gender === "male"
                    ? "\u0434\u0435\u0434"
                    : "\u0431\u0430\u0431\u0443\u0448\u043a\u0430";

                  explanation = firstIsAncestor
                    ? names[0] + " \u2014 " + ancestorRole + ". " +
                      names[1] + " \u2014 " + childRole(people[1]) + ". " +
                      names[2] + " \u2014 " + grandchildRole + ". " +
                      names[3] + " \u2014 " + descendantRole + "."
                    : names[3] + " \u2014 " + descendantRole + ". " +
                      names[2] + " \u2014 " + parentRole(people[2]) + ". " +
                      names[1] + " \u2014 " + grandparentRole + ". " +
                      names[0] + " \u2014 " + ancestorRole + ".";
                }
              }
            }
          }

          if (distance === 4 && !explanation) {
            const firstIsAncestor = common.firstDepth === 0;
            const ancestorId = firstIsAncestor ? firstId : personId;
            const descendantId = firstIsAncestor ? personId : firstId;

            const branch = [data.leftBranch, data.rightBranch].find(ids =>
              Array.isArray(ids) &&
              ids.length === 5 &&
              ids[0] === ancestorId &&
              ids[4] === descendantId
            );

            if (branch) {
              const people = branch.map(id => db[id]);

              const validChain = people.every(person =>
                person &&
                validGender(person) &&
                getName(person)
              ) && branch.slice(1).every((id, index) => {
                const parents = db[id]?.links?.parents;
                return Array.isArray(parents) &&
                  parents.includes(branch[index]);
              });

              if (validChain) {
                const names = people.map(getName);
                const ancestor = people[0];
                const descendant = people[4];

                if (en) {
                  const ancestorRole = ancestor.gender === "male"
                    ? "great-great-grandfather" : "great-great-grandmother";
                  const descendantRole = descendant.gender === "male"
                    ? "great-great-grandson" : "great-great-granddaughter";

                  const relation = firstIsAncestor
                    ? names[0] + " is the " + ancestorRole +
                      " of " + names[4] + "."
                    : names[4] + " is the " + descendantRole +
                      " of " + names[0] + ".";

                  const links = [1, 2, 3, 4].map(index => {
                    const parentRole = people[index - 1].gender === "male"
                      ? "father" : "mother";
                    return names[index - 1] + " is the " +
                      parentRole + " of " + names[index] + ".";
                  });

                  explanation = relation + " " + links.join(" ");
                } else {
                  const ancestorRole = ancestor.gender === "male"
                    ? "\u043f\u0440\u0430\u043f\u0440\u0430\u0434\u0435\u0434"
                    : "\u043f\u0440\u0430\u043f\u0440\u0430\u0431\u0430\u0431\u0443\u0448\u043a\u0430";

                  const descendantRole = descendant.gender === "male"
                    ? "\u043f\u0440\u0430\u043f\u0440\u0430\u0432\u043d\u0443\u043a"
                    : "\u043f\u0440\u0430\u043f\u0440\u0430\u0432\u043d\u0443\u0447\u043a\u0430";

                  const role = (person, male, female) =>
                    person.gender === "male" ? male : female;

                  explanation = firstIsAncestor
                    ? names[0] + " \u2014 " + ancestorRole + ". " +
                      names[1] + " \u2014 " + role(people[1], "\u0441\u044b\u043d", "\u0434\u043e\u0447\u044c") + ". " +
                      names[2] + " \u2014 " + role(people[2], "\u0432\u043d\u0443\u043a", "\u0432\u043d\u0443\u0447\u043a\u0430") + ". " +
                      names[3] + " \u2014 " + role(people[3], "\u043f\u0440\u0430\u0432\u043d\u0443\u043a", "\u043f\u0440\u0430\u0432\u043d\u0443\u0447\u043a\u0430") + ". " +
                      names[4] + " \u2014 " + descendantRole + "."
                    : names[4] + " \u2014 " + descendantRole + ". " +
                      names[3] + " \u2014 " + role(people[3], "\u043e\u0442\u0435\u0446", "\u043c\u0430\u0442\u044c") + ". " +
                      names[2] + " \u2014 " + role(people[2], "\u0434\u0435\u0434", "\u0431\u0430\u0431\u0443\u0448\u043a\u0430") + ". " +
                      names[1] + " \u2014 " + role(people[1], "\u043f\u0440\u0430\u0434\u0435\u0434", "\u043f\u0440\u0430\u0431\u0430\u0431\u0443\u0448\u043a\u0430") + ". " +
                      names[0] + " \u2014 " + ancestorRole + ".";
                }
              }
            }
          }

          if (distance === 5 && !explanation) {
            const firstIsAncestor = common.firstDepth === 0;
            const ancestorId = firstIsAncestor ? firstId : personId;
            const descendantId = firstIsAncestor ? personId : firstId;

            const branch = [data.leftBranch, data.rightBranch].find(ids =>
              Array.isArray(ids) &&
              ids.length === 6 &&
              ids[0] === ancestorId &&
              ids[5] === descendantId
            );

            if (branch) {
              const people = branch.map(id => db[id]);

              const validChain = people.every(person =>
                person &&
                validGender(person) &&
                getName(person)
              ) && branch.slice(1).every((id, index) => {
                const parents = db[id]?.links?.parents;
                return Array.isArray(parents) &&
                  parents.includes(branch[index]);
              });

              if (validChain) {
                const names = people.map(getName);
                const ancestor = people[0];
                const descendant = people[5];

                if (en) {
                  const ancestorRole = ancestor.gender === "male"
                    ? "great-great-great-grandfather"
                    : "great-great-great-grandmother";

                  const descendantRole = descendant.gender === "male"
                    ? "great-great-great-grandson"
                    : "great-great-great-granddaughter";

                  const relation = firstIsAncestor
                    ? names[0] + " is the " + ancestorRole +
                      " of " + names[5] + "."
                    : names[5] + " is the " + descendantRole +
                      " of " + names[0] + ".";

                  const links = [1, 2, 3, 4, 5].map(index => {
                    const parentRole = people[index - 1].gender === "male"
                      ? "father" : "mother";

                    return names[index - 1] + " is the " +
                      parentRole + " of " + names[index] + ".";
                  });

                  explanation = relation + " " + links.join(" ");
                } else {
                  const role = (person, male, female) =>
                    person.gender === "male" ? male : female;

                  const ancestorRole = role(
                    ancestor,
                    "\u043f\u0440\u0430\u043f\u0440\u0430\u043f\u0440\u0430\u0434\u0435\u0434",
                    "\u043f\u0440\u0430\u043f\u0440\u0430\u043f\u0440\u0430\u0431\u0430\u0431\u0443\u0448\u043a\u0430"
                  );

                  const descendantRole = role(
                    descendant,
                    "\u043f\u0440\u0430\u043f\u0440\u0430\u043f\u0440\u0430\u0432\u043d\u0443\u043a",
                    "\u043f\u0440\u0430\u043f\u0440\u0430\u043f\u0440\u0430\u0432\u043d\u0443\u0447\u043a\u0430"
                  );

                  const rolesDown = [
                    ancestorRole,
                    role(people[1], "\u0441\u044b\u043d", "\u0434\u043e\u0447\u044c"),
                    role(people[2], "\u0432\u043d\u0443\u043a", "\u0432\u043d\u0443\u0447\u043a\u0430"),
                    role(people[3], "\u043f\u0440\u0430\u0432\u043d\u0443\u043a", "\u043f\u0440\u0430\u0432\u043d\u0443\u0447\u043a\u0430"),
                    role(people[4], "\u043f\u0440\u0430\u043f\u0440\u0430\u0432\u043d\u0443\u043a", "\u043f\u0440\u0430\u043f\u0440\u0430\u0432\u043d\u0443\u0447\u043a\u0430"),
                    descendantRole
                  ];

                  const rolesUp = [
                    ancestorRole,
                    role(people[1], "\u043f\u0440\u0430\u043f\u0440\u0430\u0434\u0435\u0434", "\u043f\u0440\u0430\u043f\u0440\u0430\u0431\u0430\u0431\u0443\u0448\u043a\u0430"),
                    role(people[2], "\u043f\u0440\u0430\u0434\u0435\u0434", "\u043f\u0440\u0430\u0431\u0430\u0431\u0443\u0448\u043a\u0430"),
                    role(people[3], "\u0434\u0435\u0434", "\u0431\u0430\u0431\u0443\u0448\u043a\u0430"),
                    role(people[4], "\u043e\u0442\u0435\u0446", "\u043c\u0430\u0442\u044c"),
                    descendantRole
                  ];

                  const order = firstIsAncestor
                    ? [0, 1, 2, 3, 4, 5]
                    : [5, 4, 3, 2, 1, 0];

                  const roles = firstIsAncestor ? rolesDown : rolesUp;

                  explanation = order.map(index =>
                    names[index] + " \u2014 " + roles[index] + "."
                  ).join(" ");
                }
              }
            }
          }

          if (distance >= 6 && !explanation) {
            const firstIsAncestor = common.firstDepth === 0;
            const ancestorId = firstIsAncestor ? firstId : personId;
            const descendantId = firstIsAncestor ? personId : firstId;

            const branch = [data.leftBranch, data.rightBranch].find(ids =>
              Array.isArray(ids) &&
              ids.length === distance + 1 &&
              ids[0] === ancestorId &&
              ids[distance] === descendantId
            );

            if (branch) {
              const people = branch.map(id => db[id]);

              const validChain = people.every(person =>
                person && validGender(person) && getName(person)
              ) && branch.slice(1).every((id, index) => {
                const parents = db[id]?.links?.parents;
                return Array.isArray(parents) &&
                  parents.includes(branch[index]);
              });

              if (validChain) {
                const names = people.map(getName);
                const ancestor = people[0];
                const descendant = people[distance];

                const ancestorRole = (person, depth) => {
                  if (en) {
                    return "great-".repeat(depth - 2) +
                      (person.gender === "male" ? "grandfather" : "grandmother");
                  }

                  return "\u043f\u0440\u0430".repeat(depth - 2) +
                    (person.gender === "male" ? "\u0434\u0435\u0434" : "\u0431\u0430\u0431\u0443\u0448\u043a\u0430");
                };

                const descendantRole = (person, depth) => {
                  if (depth === 1) {
                    return en
                      ? (person.gender === "male" ? "son" : "daughter")
                      : (person.gender === "male" ? "\u0441\u044b\u043d" : "\u0434\u043e\u0447\u044c");
                  }

                  if (en) {
                    return "great-".repeat(depth - 2) +
                      (person.gender === "male" ? "grandson" : "granddaughter");
                  }

                  return "\u043f\u0440\u0430".repeat(depth - 2) +
                    (person.gender === "male" ? "\u0432\u043d\u0443\u043a" : "\u0432\u043d\u0443\u0447\u043a\u0430");
                };

                if (en) {
                  const relation = firstIsAncestor
                    ? names[0] + " is the " +
                      ancestorRole(ancestor, distance) + " of " +
                      names[distance] + "."
                    : names[distance] + " is the " +
                      descendantRole(descendant, distance) + " of " +
                      names[0] + ".";

                  const links = branch.slice(1).map((id, index) => {
                    const parentRole = people[index].gender === "male"
                      ? "father" : "mother";

                    return names[index] + " is the " + parentRole +
                      " of " + names[index + 1] + ".";
                  });

                  explanation = relation + " " + links.join(" ");
                } else {
                  const roles = people.map((person, index) => {
                    if (firstIsAncestor) {
                      return index === 0
                        ? ancestorRole(person, distance)
                        : descendantRole(person, index);
                    }

                    const depth = distance - index;

                    if (depth === 0) {
                      return descendantRole(person, distance);
                    }

                    if (depth === 1) {
                      return person.gender === "male"
                        ? "\u043e\u0442\u0435\u0446"
                        : "\u043c\u0430\u0442\u044c";
                    }

                    return ancestorRole(person, depth);
                  });

                  const order = firstIsAncestor
                    ? people.map((_, index) => index)
                    : people.map((_, index) => distance - index);

                  explanation = order.map(index =>
                    names[index] + " \u2014 " + roles[index] + "."
                  ).join(" ");
                }
              }
            }
          }

          if (!explanation) {
            explanation = en
              ? "These people are related through a direct ancestral line. Generations between them: " + distance + "."
              : "\u042d\u0442\u0438 \u043f\u0435\u0440\u0441\u043e\u043d\u044b \u0441\u0432\u044f\u0437\u0430\u043d\u044b \u043f\u0440\u044f\u043c\u043e\u0439 \u043b\u0438\u043d\u0438\u0435\u0439 \u0440\u043e\u0434\u0441\u0442\u0432\u0430. \u041c\u0435\u0436\u0434\u0443 \u043d\u0438\u043c\u0438 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u0439: " + distance + ".";
          }

          lines.push(explanation);
        } else if (common.firstDepth === 1 && common.secondDepth === 1) {
          const firstPerson = db[firstId];
          const relative = db[personId];

          const getName = (person) =>
            person?.name?.[lang] || person?.name?.ru || "";

          const firstName = getName(firstPerson);
          const relativeName = getName(relative);

          const firstParents = Array.isArray(firstPerson?.links?.parents)
            ? firstPerson.links.parents
            : [];

          const relativeParents = Array.isArray(relative?.links?.parents)
            ? relative.links.parents
            : [];

          const sharedParents = [...new Set(firstParents.filter(id =>
            relativeParents.includes(id) && db[id]
          ))];

          const sharedNames = sharedParents
            .map(id => getName(db[id]))
            .filter(Boolean);

          const firstGender = firstPerson?.gender;
          const relativeGender = relative?.gender;

          let explanation;

          if (
            firstName && relativeName && sharedNames.length &&
            (firstGender === "male" || firstGender === "female") &&
            (relativeGender === "male" || relativeGender === "female")
          ) {
            const bothMale = firstGender === "male" && relativeGender === "male";
            const bothFemale = firstGender === "female" && relativeGender === "female";

            if (en) {
              const relation = bothMale
                ? "brothers"
                : bothFemale
                  ? "sisters"
                  : "brother and sister";

              explanation =
                firstName + " and " + relativeName +
                " are " + relation + ". " +
                "Shared parent" + (sharedNames.length > 1 ? "s: " : ": ") +
                sharedNames.join(" and ") + ".";
            } else {
              const relation = bothMale
                ? "\u0431\u0440\u0430\u0442\u044c\u044f"
                : bothFemale
                  ? "\u0441\u0451\u0441\u0442\u0440\u044b"
                  : "\u0431\u0440\u0430\u0442 \u0438 \u0441\u0435\u0441\u0442\u0440\u0430";

              explanation =
                firstName + " \u0438 " + relativeName +
                " \u2014 " + relation + ". " +
                "\u041e\u0431\u0449\u0438\u0435 \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u0438: " +
                sharedNames.join(" \u0438 ") + ".";
            }

            if (sharedParents.length >= 2) {
              explanation += en
                ? " Both parents are shared."
                : " \u041e\u0431\u0430 \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u044f \u043e\u0431\u0449\u0438\u0435.";
            } else if (firstParents.length >= 2 && relativeParents.length >= 2) {
              explanation += en
                ? " Only one recorded parent is shared."
                : " \u0418\u0437 \u0437\u0430\u043f\u0438\u0441\u0430\u043d\u043d\u044b\u0445 \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u0435\u0439 \u043e\u0431\u0449\u0438\u0439 \u0442\u043e\u043b\u044c\u043a\u043e \u043e\u0434\u0438\u043d.";
            } else {
              explanation += en
                ? " Information about other parents may be incomplete."
                : " \u0421\u0432\u0435\u0434\u0435\u043d\u0438\u044f \u043e \u0434\u0440\u0443\u0433\u0438\u0445 \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u044f\u0445 \u043c\u043e\u0433\u0443\u0442 \u0431\u044b\u0442\u044c \u043d\u0435\u043f\u043e\u043b\u043d\u044b\u043c\u0438.";
            }
          } else {
            explanation = en
              ? "These people are siblings because they share at least one parent."
              : "\u042d\u0442\u0438 \u043f\u0435\u0440\u0441\u043e\u043d\u044b \u0438\u043c\u0435\u044e\u0442 \u0445\u043e\u0442\u044f \u0431\u044b \u043e\u0434\u043d\u043e\u0433\u043e \u043e\u0431\u0449\u0435\u0433\u043e \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u044f.";
          }

          lines.push(explanation);
        } else if (common.firstDepth === 1 && common.secondDepth === 2) {
          const firstPerson = db[firstId];
          const relative = db[personId];

          const getName = (person) =>
            person?.name?.[lang] || person?.name?.ru || "";

          const firstName = getName(firstPerson);
          const relativeName = getName(relative);

          const branch = [data.leftBranch, data.rightBranch].find(function(ids) {
            return ids.includes(personId);
          });

          const index = branch ? branch.indexOf(personId) : -1;
          const parentId = index > 0 ? branch[index - 1] : null;
          const parent = parentId ? db[parentId] : null;
          const parentName = getName(parent);

          const validParent =
            parentId &&
            Array.isArray(relative?.links?.parents) &&
            relative.links.parents.includes(parentId);

          const firstParents = Array.isArray(firstPerson?.links?.parents)
            ? firstPerson.links.parents
            : [];

          const parentParents = Array.isArray(parent?.links?.parents)
            ? parent.links.parents
            : [];

          const sharedParents = [...new Set(firstParents.filter(id =>
            parentParents.includes(id) && db[id]
          ))];

          const sharedNames = sharedParents
            .map(id => getName(db[id]))
            .filter(Boolean);

          let explanation;

          if (
            firstName && relativeName && parentName &&
            validParent && sharedNames.length &&
            (firstPerson?.gender === "male" || firstPerson?.gender === "female") &&
            (relative?.gender === "male" || relative?.gender === "female") &&
            (parent?.gender === "male" || parent?.gender === "female")
          ) {
            if (en) {
              explanation =
                relativeName + " is the " +
                (relative.gender === "male" ? "nephew" : "niece") +
                " of " + firstName + ". " +
                parentName + " is the " +
                (parent.gender === "male" ? "father" : "mother") +
                " of " + relativeName + ". " +
                firstName + " and " + parentName + " are siblings. " +
                "Their shared parent" +
                (sharedNames.length > 1 ? "s: " : ": ") +
                sharedNames.join(" and ") + ".";
            } else {
              const relation = relative.gender === "male"
                ? "\u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a"
                : "\u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430";

              const parentRole = parent.gender === "male"
                ? "\u043e\u0442\u0435\u0446"
                : "\u043c\u0430\u0442\u044c";

              const siblings = firstPerson.gender === parent.gender
                ? (firstPerson.gender === "male"
                    ? "\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442\u044c\u044f"
                    : "\u0440\u043e\u0434\u043d\u044b\u0435 \u0441\u0451\u0441\u0442\u0440\u044b")
                : "\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442 \u0438 \u0441\u0435\u0441\u0442\u0440\u0430";

              explanation =
                relativeName + " \u2014 " + relation + ". " +
                "\u041f\u0435\u0440\u0432\u0430\u044f \u043f\u0435\u0440\u0441\u043e\u043d\u0430: " +
                firstName + ". " +
                parentName + " \u2014 " + parentRole +
                " \u0432\u0442\u043e\u0440\u043e\u0439 \u043f\u0435\u0440\u0441\u043e\u043d\u044b. " +
                firstName + " \u0438 " + parentName +
                " \u2014 " + siblings + ". " +
                "\u0418\u0445 \u043e\u0431\u0449\u0438\u0435 \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u0438: " +
                sharedNames.join(" \u0438 ") + ".";
            }
          } else {
            explanation = en
              ? "This relative is a child of a sibling of the first person."
              : "\u042d\u0442\u043e\u0442 \u0440\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a \u2014 \u0440\u0435\u0431\u0451\u043d\u043e\u043a \u0431\u0440\u0430\u0442\u0430 \u0438\u043b\u0438 \u0441\u0435\u0441\u0442\u0440\u044b \u043f\u0435\u0440\u0432\u043e\u0439 \u043f\u0435\u0440\u0441\u043e\u043d\u044b.";
          }

          lines.push(explanation);
        } else if (common.firstDepth === 2 && common.secondDepth === 1) {
          const firstPerson = db[firstId];
          const relative = db[personId];

          const getName = (person) =>
            person?.name?.[lang] || person?.name?.ru || "";

          const firstName = getName(firstPerson);
          const relativeName = getName(relative);

          const branch = [data.leftBranch, data.rightBranch].find(function(ids) {
            return ids.includes(firstId);
          });

          const index = branch ? branch.indexOf(firstId) : -1;
          const parentId = index > 0 ? branch[index - 1] : null;
          const parent = parentId ? db[parentId] : null;
          const parentName = getName(parent);

          const validParent =
            parentId &&
            Array.isArray(firstPerson?.links?.parents) &&
            firstPerson.links.parents.includes(parentId);

          const relativeParents = Array.isArray(relative?.links?.parents)
            ? relative.links.parents
            : [];

          const parentParents = Array.isArray(parent?.links?.parents)
            ? parent.links.parents
            : [];

          const sharedParents = [...new Set(relativeParents.filter(id =>
            parentParents.includes(id) && db[id]
          ))];

          const sharedNames = sharedParents
            .map(id => getName(db[id]))
            .filter(Boolean);

          let explanation;

          if (
            firstName && relativeName && parentName &&
            validParent && sharedNames.length &&
            (firstPerson?.gender === "male" || firstPerson?.gender === "female") &&
            (relative?.gender === "male" || relative?.gender === "female") &&
            (parent?.gender === "male" || parent?.gender === "female")
          ) {
            if (en) {
              explanation =
                relativeName + " is the " +
                (relative.gender === "male" ? "uncle" : "aunt") +
                " of " + firstName + ". " +
                parentName + " is the " +
                (parent.gender === "male" ? "father" : "mother") +
                " of " + firstName + ". " +
                relativeName + " and " + parentName + " are siblings. " +
                "Their shared parent" +
                (sharedNames.length > 1 ? "s: " : ": ") +
                sharedNames.join(" and ") + ".";
            } else {
              const relation = relative.gender === "male"
                ? "\u0434\u044f\u0434\u044f"
                : "\u0442\u0451\u0442\u044f";

              const parentRole = parent.gender === "male"
                ? "\u043e\u0442\u0435\u0446"
                : "\u043c\u0430\u0442\u044c";

              const siblings = relative.gender === parent.gender
                ? (relative.gender === "male"
                    ? "\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442\u044c\u044f"
                    : "\u0440\u043e\u0434\u043d\u044b\u0435 \u0441\u0451\u0441\u0442\u0440\u044b")
                : "\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442 \u0438 \u0441\u0435\u0441\u0442\u0440\u0430";

              const youngerRelation = firstPerson.gender === "male"
                ? "\u041f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a"
                : "\u041f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430";

              explanation =
                relativeName + " \u2014 " + relation + ". " +
                youngerRelation + " \u2014 " + firstName + ". " +
                "\u0420\u043e\u0434\u0438\u0442\u0435\u043b\u044c: " + parentName + " (" +
                parentRole + "). " +
                relativeName + " \u0438 " + parentName +
                " \u2014 " + siblings + ". " +
                "\u0418\u0445 \u043e\u0431\u0449\u0438\u0435 \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u0438: " +
                sharedNames.join(" \u0438 ") + ".";
            }
          } else {
            explanation = en
              ? "This relative is a sibling of one of the first person's parents."
              : "\u042d\u0442\u043e\u0442 \u0440\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a \u2014 \u0431\u0440\u0430\u0442 \u0438\u043b\u0438 \u0441\u0435\u0441\u0442\u0440\u0430 \u043e\u0434\u043d\u043e\u0433\u043e \u0438\u0437 \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u0435\u0439 \u043f\u0435\u0440\u0432\u043e\u0439 \u043f\u0435\u0440\u0441\u043e\u043d\u044b.";
          }

          lines.push(explanation);
        } else if (common.firstDepth === 2 && common.secondDepth === 2) {
          const firstPerson = db[firstId];
          const relative = db[personId];

          const firstParentId = data.leftBranch[data.leftBranch.length - 2];
          const relativeBranch = data.rightBranch.includes(personId)
            ? data.rightBranch
            : data.leftBranch;
          const relativeParentId = relativeBranch[relativeBranch.length - 2];

          const firstParent = db[firstParentId];
          const relativeParent = db[relativeParentId];

          const getName = (person) =>
            person?.name?.[lang] || person?.name?.ru || "";

          const firstName = getName(firstPerson);
          const relativeName = getName(relative);
          const firstParentName = getName(firstParent);
          const relativeParentName = getName(relativeParent);
          const ancestorName = getName(db[common.ancestorId]);

          let explanation;

          if (
            firstName &&
            relativeName &&
            firstParentName &&
            relativeParentName &&
            ancestorName &&
            firstParent?.links?.parents?.includes(common.ancestorId) &&
            relativeParent?.links?.parents?.includes(common.ancestorId)
          ) {
            if (en) {
              explanation =
                firstName + " and " + relativeName +
                " are first cousins. Their parents, " +
                firstParentName + " and " + relativeParentName +
                ", are siblings. Their common ancestor is " +
                ancestorName + ".";
            } else {
              const bothMale =
                firstPerson?.gender === "male" &&
                relative?.gender === "male";

              const bothFemale =
                firstPerson?.gender === "female" &&
                relative?.gender === "female";

              const cousinLabel = bothMale
                ? "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442\u044c\u044f"
                : bothFemale
                  ? "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0441\u0451\u0441\u0442\u0440\u044b"
                  : "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442 \u0438 \u0441\u0435\u0441\u0442\u0440\u0430";

              const bothFathers =
                firstParent?.gender === "male" &&
                relativeParent?.gender === "male";

              const bothMothers =
                firstParent?.gender === "female" &&
                relativeParent?.gender === "female";

              const parentLabel = bothFathers
                ? "\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442\u044c\u044f"
                : bothMothers
                  ? "\u0440\u043e\u0434\u043d\u044b\u0435 \u0441\u0451\u0441\u0442\u0440\u044b"
                  : "\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442 \u0438 \u0441\u0435\u0441\u0442\u0440\u0430";

              explanation =
                firstName + " \u0438 " + relativeName +
                " \u2014 " + cousinLabel + ". " +
                "\u0418\u0445 \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u0438: " +
                firstParentName + " \u0438 " + relativeParentName +
                " \u2014 " + parentLabel + ". " +
                "\u041e\u0431\u0449\u0438\u0439 \u043f\u0440\u0435\u0434\u043e\u043a: " +
                ancestorName + ".";
            }
          } else {
            explanation = en
              ? "These people are first cousins. Their parents share at least one parent."
              : "\u042d\u0442\u0438 \u043f\u0435\u0440\u0441\u043e\u043d\u044b \u2014 \u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0440\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a\u0438. \u0418\u0445 \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u0438 \u0438\u043c\u0435\u044e\u0442 \u043e\u0431\u0449\u0435\u0433\u043e \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u044f.";
          }

          lines.push(explanation);
        } else if (common.firstDepth === 3 && common.secondDepth === 2) {
          const firstName = db[firstId]?.name?.[lang] || db[firstId]?.name?.ru;
          const relativeName = db[personId]?.name?.[lang] || db[personId]?.name?.ru;
          const relativeGender = db[personId]?.gender;

          const branch = [data.leftBranch, data.rightBranch].find(function(ids) {
            return ids.includes(firstId);
          });

          const firstIndex = branch ? branch.indexOf(firstId) : -1;
          const parentId = firstIndex > 0 ? branch[firstIndex - 1] : null;
          const parent = parentId ? db[parentId] : null;
          const parentName = parent?.name?.[lang] || parent?.name?.ru;

          const validParent =
            parentId &&
            Array.isArray(db[firstId]?.links?.parents) &&
            db[firstId].links.parents.includes(parentId);

          const validRelative =
            [data.leftBranch, data.rightBranch].some(function(ids) {
              return ids.includes(personId);
            });

          let explanation;

          if (
            firstName && relativeName && parentName &&
            validParent && validRelative &&
            (relativeGender === "male" || relativeGender === "female") &&
            (parent.gender === "male" || parent.gender === "female")
          ) {
            if (en) {
              explanation = relativeName + " is a first cousin of " +
                parentName + ", " +
                (parent.gender === "male" ? "the father" : "the mother") +
                " of " + firstName + ".";
            } else {
              const relation = relativeGender === "male"
                ? "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u0434\u044f\u0434\u044f"
                : "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u0442\u0451\u0442\u044f";

              const cousin = relativeGender === parent.gender
                ? (relativeGender === "male"
                    ? "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442\u044c\u044f"
                    : "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0441\u0451\u0441\u0442\u0440\u044b")
                : "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442 \u0438 \u0441\u0435\u0441\u0442\u0440\u0430";

              const parentRole = parent.gender === "male"
                ? "\u043e\u0442\u0435\u0446"
                : "\u043c\u0430\u0442\u044c";

              explanation =
                relativeName + " \u2014 " + relation + ". " +
                "\u041f\u0435\u0440\u0432\u0430\u044f \u043f\u0435\u0440\u0441\u043e\u043d\u0430: " + firstName + ". " +
                "\u0420\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0430\u044f \u0441\u0432\u044f\u0437\u044c: " +
                relativeName + " \u0438 " + parentName + " \u2014 " + cousin + ". " +
                parentName + " \u2014 " + parentRole +
                " \u043f\u0435\u0440\u0432\u043e\u0439 \u043f\u0435\u0440\u0441\u043e\u043d\u044b.";
            }
          } else {
            explanation = en
              ? "This relative is a first cousin of one of the first person's parents and belongs to the parents' generation."
              : "\u042d\u0442\u043e\u0442 \u0440\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a \u043f\u0440\u0438\u0445\u043e\u0434\u0438\u0442\u0441\u044f \u043f\u0435\u0440\u0432\u043e\u0439 \u043f\u0435\u0440\u0441\u043e\u043d\u0435 \u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u043c \u0434\u044f\u0434\u0435\u0439 \u0438\u043b\u0438 \u0442\u0451\u0442\u0435\u0439.";
          }

          lines.push(explanation);
        } else if (common.firstDepth === 2 && common.secondDepth === 3) {
          const firstPerson = db[firstId];
          const relative = db[personId];

          const getName = (person) =>
            person?.name?.[lang] || person?.name?.ru || "";

          const firstName = getName(firstPerson);
          const relativeName = getName(relative);

          const branch = [data.leftBranch, data.rightBranch].find(function(ids) {
            return ids.includes(personId);
          });

          const relativeIndex = branch ? branch.indexOf(personId) : -1;
          const parentId = relativeIndex > 0 ? branch[relativeIndex - 1] : null;
          const parent = parentId ? db[parentId] : null;
          const parentName = getName(parent);

          const validParent =
            parentId &&
            Array.isArray(relative?.links?.parents) &&
            relative.links.parents.includes(parentId);

          const validFirstPerson =
            [data.leftBranch, data.rightBranch].some(function(ids) {
              return ids.includes(firstId);
            });

          let explanation;

          if (
            firstName && relativeName && parentName &&
            validParent && validFirstPerson &&
            (relative?.gender === "male" || relative?.gender === "female") &&
            (firstPerson?.gender === "male" || firstPerson?.gender === "female") &&
            (parent?.gender === "male" || parent?.gender === "female")
          ) {
            if (en) {
              explanation =
                relativeName + " is a first cousin once removed of " +
                firstName + ". " +
                parentName + " is the " +
                (parent.gender === "male" ? "father" : "mother") +
                " of " + relativeName + ". " +
                firstName + " and " + parentName +
                " are first cousins.";
            } else {
              const relation = relative.gender === "male"
                ? "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0439 \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u043a"
                : "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u0430\u044f \u043f\u043b\u0435\u043c\u044f\u043d\u043d\u0438\u0446\u0430";

              const parentRole = parent.gender === "male"
                ? "\u043e\u0442\u0435\u0446"
                : "\u043c\u0430\u0442\u044c";

              const cousin = firstPerson.gender === parent.gender
                ? (firstPerson.gender === "male"
                    ? "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442\u044c\u044f"
                    : "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0441\u0451\u0441\u0442\u0440\u044b")
                : "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442 \u0438 \u0441\u0435\u0441\u0442\u0440\u0430";

              explanation =
                relativeName + " \u2014 " + relation + ". " +
                "\u041f\u0435\u0440\u0432\u0430\u044f \u043f\u0435\u0440\u0441\u043e\u043d\u0430: " +
                firstName + ". " +
                parentName + " \u2014 " + parentRole +
                " \u0432\u0442\u043e\u0440\u043e\u0439 \u043f\u0435\u0440\u0441\u043e\u043d\u044b. " +
                "\u0420\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0430\u044f \u0441\u0432\u044f\u0437\u044c: " +
                firstName + " \u0438 " + parentName +
                " \u2014 " + cousin + ".";
            }
          } else {
            explanation = en
              ? "This relative is the child of a first cousin of the first person."
              : "\u042d\u0442\u043e\u0442 \u0440\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a \u2014 \u0440\u0435\u0431\u0451\u043d\u043e\u043a \u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u043e\u0433\u043e \u0431\u0440\u0430\u0442\u0430 \u0438\u043b\u0438 \u0441\u0435\u0441\u0442\u0440\u044b \u043f\u0435\u0440\u0432\u043e\u0439 \u043f\u0435\u0440\u0441\u043e\u043d\u044b.";
          }

          lines.push(explanation);
        } else if (common.firstDepth === 3 && common.secondDepth === 3) {
          const firstName = db[firstId]?.name?.[lang] || db[firstId]?.name?.ru;
          const relativeName = db[personId]?.name?.[lang] || db[personId]?.name?.ru;
          const firstGender = db[firstId]?.gender;
          const relativeGender = db[personId]?.gender;

          function getBranchParent(childId) {
            const branch = [data.leftBranch, data.rightBranch].find(function(ids) {
              return ids.includes(childId);
            });
            if (!branch) return null;

            const index = branch.indexOf(childId);
            if (index < 1) return null;

            const parentId = branch[index - 1];
            const parents = db[childId]?.links?.parents;

            if (!Array.isArray(parents) || !parents.includes(parentId)) return null;
            return db[parentId] || null;
          }

          const firstParent = getBranchParent(firstId);
          const relativeParent = getBranchParent(personId);
          const firstParentName = firstParent?.name?.[lang] || firstParent?.name?.ru;
          const relativeParentName = relativeParent?.name?.[lang] || relativeParent?.name?.ru;

          let explanation;

          if (
            firstName && relativeName &&
            firstParentName && relativeParentName &&
            (firstGender === "male" || firstGender === "female") &&
            (relativeGender === "male" || relativeGender === "female") &&
            (firstParent.gender === "male" || firstParent.gender === "female") &&
            (relativeParent.gender === "male" || relativeParent.gender === "female")
          ) {
            if (en) {
              explanation =
                relativeName + " and " + firstName + " are second cousins. " +
                firstParentName + " and " + relativeParentName +
                " are first cousins. " +
                firstParentName + " is the " +
                (firstParent.gender === "male" ? "father" : "mother") +
                " of the first person. " +
                relativeParentName + " is the " +
                (relativeParent.gender === "male" ? "father" : "mother") +
                " of the second person.";
            } else {
              const relation = firstGender === relativeGender
                ? (firstGender === "male"
                    ? "\u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442\u044c\u044f"
                    : "\u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0441\u0451\u0441\u0442\u0440\u044b")
                : "\u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442 \u0438 \u0441\u0435\u0441\u0442\u0440\u0430";

              const parentsRelation = firstParent.gender === relativeParent.gender
                ? (firstParent.gender === "male"
                    ? "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442\u044c\u044f"
                    : "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0441\u0451\u0441\u0442\u0440\u044b")
                : "\u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u0435 \u0431\u0440\u0430\u0442 \u0438 \u0441\u0435\u0441\u0442\u0440\u0430";

              const firstParentRole = firstParent.gender === "male"
                ? "\u043e\u0442\u0435\u0446"
                : "\u043c\u0430\u0442\u044c";

              const relativeParentRole = relativeParent.gender === "male"
                ? "\u043e\u0442\u0435\u0446"
                : "\u043c\u0430\u0442\u044c";

              explanation =
                relativeName + " \u0438 " + firstName + " \u2014 " + relation + ". " +
                "\u0420\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0430\u044f \u0441\u0432\u044f\u0437\u044c: " +
                firstParentName + " \u0438 " + relativeParentName +
                " \u2014 " + parentsRelation + ". " +
                firstParentName + " \u2014 " + firstParentRole +
                " \u043f\u0435\u0440\u0432\u043e\u0439 \u043f\u0435\u0440\u0441\u043e\u043d\u044b. " +
                relativeParentName + " \u2014 " + relativeParentRole +
                " \u0432\u0442\u043e\u0440\u043e\u0439 \u043f\u0435\u0440\u0441\u043e\u043d\u044b.";
            }
          } else {
            explanation = en
              ? "These people are second cousins. Their parents are first cousins, and they share a great-grandparent."
              : "\u042d\u0442\u0438 \u043f\u0435\u0440\u0441\u043e\u043d\u044b \u044f\u0432\u043b\u044f\u044e\u0442\u0441\u044f \u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u043c\u0438 \u0440\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a\u0430\u043c\u0438. \u0418\u0445 \u0440\u043e\u0434\u0438\u0442\u0435\u043b\u0438 \u0441\u0432\u044f\u0437\u0430\u043d\u044b \u0434\u0432\u043e\u044e\u0440\u043e\u0434\u043d\u044b\u043c \u0440\u043e\u0434\u0441\u0442\u0432\u043e\u043c.";
          }

          lines.push(explanation);
        } else {
          const firstName = db[firstId]?.name?.[lang] ||
            db[firstId]?.name?.ru || firstId;
          const relativeName = db[personId]?.name?.[lang] ||
            db[personId]?.name?.ru || personId;

          const a = common.firstDepth;
          const b = common.secondDepth;
          const low = Math.min(a, b);
          const delta = Math.abs(a - b);

          const reverseRelationship =
            getCardRelationship(db, firstId, personId, lang);

          const ruDegrees = {
            3: "\u0442\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0443\u044e",
            4: "\u0447\u0435\u0442\u0432\u0435\u0440\u043e\u044e\u0440\u043e\u0434\u043d\u0443\u044e",
            5: "\u043f\u044f\u0442\u0438\u044e\u0440\u043e\u0434\u043d\u0443\u044e"
          };

          const enDegrees = {
            3: "second-cousin",
            4: "third-cousin",
            5: "fourth-cousin"
          };

          let explanation;

          if (low <= 2) {
            explanation = en
              ? "These are collateral family branches. Generation difference: " +
                delta + "."
              : "\u042d\u0442\u043e \u0431\u043e\u043a\u043e\u0432\u044b\u0435 \u0432\u0435\u0442\u0432\u0438 \u0440\u043e\u0434\u043e\u0441\u043b\u043e\u0432\u043d\u043e\u0439. \u0420\u0430\u0437\u043d\u0438\u0446\u0430 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u0439: " +
                delta + ".";
          } else if (a === b) {
            explanation = en
              ? "Both people belong to the same generation relative to their common ancestor. Their relationship is classified as a " +
                enDegrees[low] + " relationship."
              : "\u041e\u0431\u0435 \u043f\u0435\u0440\u0441\u043e\u043d\u044b \u043d\u0430\u0445\u043e\u0434\u044f\u0442\u0441\u044f \u0432 \u043e\u0434\u043d\u043e\u043c \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u0438 \u043e\u0442\u043d\u043e\u0441\u0438\u0442\u0435\u043b\u044c\u043d\u043e \u043e\u0431\u0449\u0435\u0433\u043e \u043f\u0440\u0435\u0434\u043a\u0430. \u0413\u043b\u0443\u0431\u0438\u043d\u0430 \u0432\u0435\u0442\u0432\u0435\u0439 \u043e\u043f\u0440\u0435\u0434\u0435\u043b\u044f\u0435\u0442 " +
                ruDegrees[low] + " \u0441\u0442\u0435\u043f\u0435\u043d\u044c \u0440\u043e\u0434\u0441\u0442\u0432\u0430.";
          } else {
            explanation = en
              ? "The shorter branch determines the " +
                enDegrees[low] + " relationship. The branches differ by " +
                delta + (delta === 1 ? " generation." : " generations.")
              : "\u0413\u043b\u0443\u0431\u0438\u043d\u0430 \u0431\u043b\u0438\u0436\u0430\u0439\u0448\u0435\u0439 \u0432\u0435\u0442\u0432\u0438 \u043e\u043f\u0440\u0435\u0434\u0435\u043b\u044f\u0435\u0442 " +
                ruDegrees[low] + " \u0441\u0442\u0435\u043f\u0435\u043d\u044c \u0440\u043e\u0434\u0441\u0442\u0432\u0430. \u0420\u0430\u0437\u043d\u0438\u0446\u0430 \u043f\u043e\u043a\u043e\u043b\u0435\u043d\u0438\u0439: " +
                delta + ".";
          }

          const forwardLabel = relationship.toLocaleLowerCase(lang === "en" ? "en" : "ru");
          const reverseLabel = reverseRelationship.toLocaleLowerCase(lang === "en" ? "en" : "ru");

          lines.push(explanation);

          if (en) {
            lines.push("Relative to " + firstName + ": " +
              relativeName + " is " + forwardLabel + ".");
            lines.push("Relative to " + relativeName + ": " +
              firstName + " is " + reverseLabel + ".");
          } else {
            lines.push("\u0418\u0441\u0445\u043e\u0434\u043d\u0430\u044f \u043f\u0435\u0440\u0441\u043e\u043d\u0430 \u2014 " +
              firstName + ". \u0420\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a \u2014 " + relativeName + ": " + forwardLabel + ".");
            lines.push("\u0418\u0441\u0445\u043e\u0434\u043d\u0430\u044f \u043f\u0435\u0440\u0441\u043e\u043d\u0430 \u2014 " +
              relativeName + ". \u0420\u043e\u0434\u0441\u0442\u0432\u0435\u043d\u043d\u0438\u043a \u2014 " + firstName + ": " + reverseLabel + ".");
          }
        }

        const isExtendedExplanation =
          lines.length === 6 &&
          lines[4].includes(
            en ? "Relative to " : "\u0418\u0441\u0445\u043e\u0434\u043d\u0430\u044f"
          ) &&
          lines[5].includes(
            en ? "Relative to " : "\u0418\u0441\u0445\u043e\u0434\u043d\u0430\u044f"
          );

        lines.forEach(function(text, index) {
          const line = document.createElement("div");
          line.textContent = text;

          if (isExtendedExplanation) {
            line.style.overflowWrap = "anywhere";

            if (index === 3) {
              line.style.cssText +=
                "margin-top:12px;padding-top:12px;" +
                "border-top:1px solid #d8c9b5;";
            }

            if (index >= 4) {
              line.style.cssText +=
                "margin-top:12px;padding:10px 12px;" +
                "border:1px solid #e2d5c3;" +
                "border-radius:8px;background:#fffdf8;" +
                "overflow-wrap:anywhere;";
            }
          }

          explanationBody.appendChild(line);
        });
      } else {
        explanationBody.textContent = en
          ? "No common ancestor found in the available data."
          : "\u0412 \u0438\u043c\u0435\u044e\u0449\u0438\u0445\u0441\u044f \u0434\u0430\u043d\u043d\u044b\u0445 \u043e\u0431\u0449\u0438\u0439 \u043f\u0440\u0435\u0434\u043e\u043a \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d.";
      }

      explanationPanel.hidden = false;
      explanationPanel.style.display = "block";
    }

    const diagram = document.createElement("div");
    requestAnimationFrame(function () {
      hint.style.display = diagram.scrollWidth > diagram.clientWidth + 1 ? "block" : "none";
    });
    diagram.className = "kinship-tree-diagram";
    diagram.style.cssText = "margin:24px 0;padding:20px 10px;overflow-x:auto;text-align:center;";

    if (path.length === 1) { const card = createCard(db, path[0], lang, true, firstId, showRelationshipExplanation); if (!card) return false; card.style.margin = "0 auto"; diagram.appendChild(card); container.appendChild(diagram); showRelationshipExplanation(secondId); return true; }

    if (data.leftBranch.length === 1 || data.rightBranch.length === 1) {
      const chain = document.createElement("div");
      chain.style.cssText = "display:flex;flex-direction:column;align-items:center;";
      const ids = data.leftBranch.length === 1 ? data.rightBranch : data.leftBranch;
      ids.forEach(function(id, index) {
        const card = createCard(db, id, lang, id === firstId || id === secondId, firstId, showRelationshipExplanation);
        if (!card) return;
        if (index > 0) {
          const connector = document.createElement("div");
          connector.style.cssText = "width:2px;height:30px;background:#b9a58a;";
          chain.appendChild(connector);
        }
        chain.appendChild(card);
      });
      diagram.appendChild(chain);
      container.appendChild(diagram);
      showRelationshipExplanation(secondId);
      return true;
    }
    const ancestors = document.createElement("div");
    ancestors.className = "kinship-tree-ancestors";
    ancestors.style.cssText = "display:flex;justify-content:center;gap:16px;margin-bottom:36px;width:510px;margin-left:auto;margin-right:auto;";

    data.commonAncestors.forEach(function(id) {
      const card = createCard(db, id, lang, id === firstId || id === secondId, firstId, showRelationshipExplanation);
      if (card) ancestors.appendChild(card);
    });

    diagram.appendChild(ancestors);
    const upperConnector = document.createElement("div");
    upperConnector.className = "kinship-tree-upper-connector";
    upperConnector.style.cssText = "position:relative;width:510px;height:36px;margin:-36px auto 0;";

    const horizontal = document.createElement("div");
    horizontal.style.cssText = "position:absolute;left:110px;right:110px;top:18px;height:2px;background:#b9a58a;";

    const centerStem = document.createElement("div");
    centerStem.style.cssText = data.commonAncestors.length === 1 ? "position:absolute;left:50%;top:0;width:2px;height:18px;background:#b9a58a;transform:translateX(-50%);" : "position:absolute;left:50%;top:-78px;width:2px;height:96px;background:#b9a58a;transform:translateX(-50%);";

    const leftStem = document.createElement("div");
    leftStem.style.cssText = "position:absolute;left:110px;top:18px;width:2px;height:18px;background:#b9a58a;";

    const rightStem = document.createElement("div");
    rightStem.style.cssText = "position:absolute;right:110px;top:18px;width:2px;height:18px;background:#b9a58a;";

    const coupleLine = document.createElement("div"); coupleLine.style.cssText = "position:absolute;left:247px;top:-78px;width:16px;height:2px;background:#b9a58a;"; upperConnector.append(horizontal, centerStem, leftStem, rightStem); if (data.commonAncestors.length > 1) upperConnector.appendChild(coupleLine);
    diagram.appendChild(upperConnector);


    const branches = document.createElement("div");
    branches.className = "kinship-tree-branches";
    branches.style.cssText = "display:grid;grid-template-columns:220px 220px;justify-content:center;gap:70px;min-width:510px;";

    [data.leftBranch, data.rightBranch].forEach(function(branch) {
      const column = document.createElement("div");
      column.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:0;";

      branch.slice(1).forEach(function(id) {
        const card = createCard(db, id, lang, id === firstId || id === secondId, firstId, showRelationshipExplanation);
        if (card) {
          if (column.children.length > 0) {
            const connector = document.createElement("div");
            connector.className = "kinship-tree-vertical-connector";
            connector.style.cssText = "width:2px;height:30px;background:#b9a58a;flex-shrink:0;";
            column.appendChild(connector);
          }
          column.appendChild(card);
        }
      });

      branches.appendChild(column);
    });

    diagram.appendChild(branches);
    container.appendChild(diagram);
    showRelationshipExplanation(secondId);
    return true;
  }
  window.KinshipTreeDiagram = { prepare, render, getCardRelationship };
})();


















