export function normalizeSearchText(text) {
  return text.normalize('NFD').replace(/\p{Mark}/gu, '')
    .toLowerCase().replace(/đ/g, 'd').trim().replace(/\s+/g, ' ');
}

/** One-, two- and three-character fragments preserve partial-name searches. */
export function buildSearchGrams(name) {
  const characters = Array.from(normalizeSearchText(name));
  const grams = new Set();
  for (let start = 0; start < characters.length; start++) {
    for (let size = 1; size <= 3 && start + size <= characters.length; size++) {
      grams.add(characters.slice(start, start + size).join(''));
    }
  }
  return [...grams].sort();
}

export function searchGram(normalizedText) {
  return Array.from(normalizedText).slice(0, 3).join('');
}
