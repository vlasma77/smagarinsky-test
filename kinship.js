(function () {
  "use strict";

  // Построение сети семейных связей
  function buildGraph(db, includeMarriage = false) {
    const graph = new Map();

    for (const id of Object.keys(db)) {
      graph.set(id, new Map());
    }

    function connect(a, b, type) {
      if (!a || !b || a === b || !db[a] || !db[b]) return;

      graph.get(a).set(b, type);
      graph.get(b).set(a, type);
    }

    for (const [id, person] of Object.entries(db)) {
      const links = person.links || {};

      // Родители и дети
      for (const parentId of links.parents || []) {
        connect(id, parentId, "blood");
      }

      // Супружеские связи
      if (includeMarriage) {
        const spouses = [
          links.spouse,
          ...(Array.isArray(links.spouses) ? links.spouses : [])
        ];

        for (const spouseId of spouses) {
          if (typeof spouseId === "string") {
            connect(id, spouseId, "marriage");
          }
        }
      }
    }

    return graph;
  }

  // Поиск кратчайшего пути в семейной сети
  function shortestPath(graph, startId, endId) {
    const queue = [startId];
    const previous = new Map([[startId, null]]);

    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];

      if (current === endId) break;

      for (const next of graph.get(current).keys()) {
        if (previous.has(next)) continue;

        previous.set(next, current);
        queue.push(next);
      }
    }

    if (!previous.has(endId)) return null;

    const path = [];
    let current = endId;

    while (current !== null) {
      path.push(current);
      current = previous.get(current);
    }

    return path.reverse();
  }

  // Поиск всех известных предков человека
  function findAncestors(db, personId) {
    const distances = new Map([[personId, 0]]);
    const queue = [personId];

    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      const parents = db[current]?.links?.parents || [];

      for (const parentId of parents) {
        if (!parentId || !db[parentId] || distances.has(parentId)) {
          continue;
        }

        distances.set(parentId, distances.get(current) + 1);
        queue.push(parentId);
      }
    }

    return distances;
  }

  // Построение пути от человека к его предку
  function pathToAncestor(db, personId, ancestorId) {
    if (personId === ancestorId) return [personId];

    const queue = [[personId]];
    const visited = new Set([personId]);

    for (let i = 0; i < queue.length; i++) {
      const path = queue[i];
      const current = path[path.length - 1];

      for (const parentId of db[current]?.links?.parents || []) {
        if (!parentId || !db[parentId] || visited.has(parentId)) {
          continue;
        }

        visited.add(parentId);

        const nextPath = [...path, parentId];

        if (parentId === ancestorId) return nextPath;

        queue.push(nextPath);
      }
    }

    return null;
  }

  // Поиск кровного родства через общего предка
  function findBloodPath(db, startId, endId) {
    const ancestorsA = findAncestors(db, startId);
    const ancestorsB = findAncestors(db, endId);

    let bestAncestor = null;
    let bestDistance = Infinity;

    for (const [id, distanceA] of ancestorsA) {
      if (!ancestorsB.has(id)) continue;

      const total = distanceA + ancestorsB.get(id);

      if (total < bestDistance) {
        bestDistance = total;
        bestAncestor = id;
      }
    }

    if (bestAncestor === null) return null;

    const pathA = pathToAncestor(db, startId, bestAncestor);
    const pathB = pathToAncestor(db, endId, bestAncestor);

    if (!pathA || !pathB) return null;

    return [...pathA, ...pathB.reverse().slice(1)];
  }

  // Основная функция поиска родственной связи
  function findPath(db, startId, endId, includeMarriage = false) {
    if (!db[startId] || !db[endId]) return null;

    if (!includeMarriage) {
      return findBloodPath(db, startId, endId);
    }

    return shortestPath(buildGraph(db, true), startId, endId);
  }

  // Функции, доступные другим компонентам сайта
  window.Kinship = {
    buildGraph,
    findPath,
    findBloodPath
  };
})();