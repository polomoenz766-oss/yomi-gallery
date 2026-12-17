'use strict';

function makeRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const TITLE_A = ['Lune', 'Ombre', 'Cerisier', 'Tempête', 'Écho', 'Aurore', 'Rivière', 'Braise', 'Verger', 'Brume', 'Étoile', 'Vitrail', 'Racine', 'Nénuphar', 'Orage', 'Papillon', 'Cristal', 'Cendre', 'Sillage', 'Prunier'];
const TITLE_B = ['Céleste', 'Silencieuse', 'Écarlate', 'Perdue', 'Dorée', 'Interdite', 'Bleue', 'Sauvage', 'Éternelle', 'Secrète', 'Renversée', 'Polaire', 'Fragile', 'Ardente', 'Oubliée'];

const ARTISTS = ['Aoi Mizuhara', 'Kenji Harada', 'Yuna Sakamoto', 'Rin Tachibana', 'Sora Kurosawa', 'Mei Amagai', 'Haruto Nishi', 'Kana Fujimoto', 'Leo Marchand', 'Nael Aubert', 'Yuki Onodera', 'Tsubaki Ito'];
const GROUPS = ['Studio Aurora', 'Cercle Hanami', 'Atelier Kaguya', 'Éditions Boréale', 'Team Komorebi', 'Cercle Indépendant'];
const PARODIES = ['Original', 'Contes du Levant', 'Néo-Tokyo Chronicles', 'Chroniques de Fer', 'Skybound Saga'];
const CHARACTERS = ['Hina', 'Akira', 'Mei', 'Sora', 'Ren', 'Yuki', 'Kaede', 'Taro'];
const TAGS = ['aventure', 'romance', 'comédie', 'drame', 'fantastique', 'mystère', 'tranche de vie', 'surnaturel', 'action', 'école', 'voyage', 'musique', 'sport', 'cuisine', 'mecha', 'science-fiction', 'historique', 'horreur'];
const LANGUAGES = ['Français', 'Anglais', 'Japonais', 'Espagnol'];
const PAGE_COUNTS = [8, 12, 16, 20, 24, 28, 32, 40, 48, 56, 64, 80, 96, 120, 144, 180, 220];

function buildLibrary() {
  const rng = makeRng(20240501);
  const total = 60;
  const combos = [];
  for (let i = 0; i < TITLE_A.length * TITLE_B.length; i++) combos.push(i);
  for (let i = combos.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = combos[i];
    combos[i] = combos[j];
    combos[j] = tmp;
  }
  const baseTime = Date.UTC(2025, 5, 1);
  const entries = [];
  for (let i = 0; i < total; i++) {
    const combo = combos[i];
    const title = TITLE_A[combo % TITLE_A.length] + ' ' + TITLE_B[Math.floor(combo / TITLE_A.length)];
    const tags = [];
    const tagCount = 3 + Math.floor(rng() * 3);
    while (tags.length < tagCount) {
      const t = TAGS[Math.floor(rng() * TAGS.length)];
      if (tags.indexOf(t) === -1) tags.push(t);
    }
    const chars = [];
    const charCount = Math.floor(rng() * 3);
    while (chars.length < charCount) {
      const c = CHARACTERS[Math.floor(rng() * CHARACTERS.length)];
      if (chars.indexOf(c) === -1) chars.push(c);
    }
    const pages = PAGE_COUNTS[Math.floor(rng() * PAGE_COUNTS.length)];
    const uploaded = new Date(baseTime - Math.floor(rng() * 540) * 86400000).toISOString();
    const id = 300001 + i * 23 + Math.floor(rng() * 9);
    const h1 = Math.floor(rng() * 360);
    const entry = {
      id: id,
      title: title,
      parody: rng() < 0.7 ? PARODIES[0] : PARODIES[1 + Math.floor(rng() * (PARODIES.length - 1))],
      group: rng() < 0.9 ? GROUPS[Math.floor(rng() * GROUPS.length)] : '',
      artist: ARTISTS[Math.floor(rng() * ARTISTS.length)],
      characters: chars,
      tags: tags,
      language: LANGUAGES[Math.floor(rng() * LANGUAGES.length)],
      pages: pages,
      favorites: 400 + Math.floor(rng() * 80000),
      uploaded: uploaded,
      palette: [h1, Math.floor((h1 + 40 + rng() * 280) % 360)]
    };
    entry.tagSet = new Set([entry.parody, entry.artist, entry.group, entry.language]
      .concat(tags)
      .concat(chars)
      .filter(Boolean)
      .map(function (t) { return String(t).toLowerCase(); }));
    entry.haystack = [title, entry.artist, entry.group, entry.parody, entry.language]
      .concat(tags)
      .concat(chars)
      .concat([String(id)])
      .join(' ')
      .toLowerCase();
    entries.push(entry);
  }
  return entries;
}

const LIBRARY = buildLibrary();
const LIBRARY_BY_ID = new Map(LIBRARY.map(function (e) { return [e.id, e]; }));
