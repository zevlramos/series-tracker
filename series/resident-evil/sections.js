// Splits an ordered list of entries into the named areas of the map.

// Recommended order is hand-made, so its areas are too: each starts at an entry
// and runs to the next one. An id that no longer exists is skipped, and its
// entries join the area before it.
export const RECOMMENDED = [
  ['resident-evil-zero-hd-remaster-2016', 'Raccoon City, 1998'],
  ['resident-evil-code-veronica-x-2001', 'Rockfort Island and after'],
  ['resident-evil-4-2023', 'The war on bioterror'],
  ['resident-evil-7-biohazard-2017', 'The Winters family and Requiem'],
  ['biohazard-to-the-liberty', 'Side files, up to 1998'],
  ['resident-evil-2002-film', 'Side files, 2002 onward'],
  ['bio-hazard-hokkai-no-yoju-the-wicked-north-sea', 'Side files, undated']
];

// In-universe areas start at a lore date.
const CHRONOLOGICAL = [
  ['', 'Before the mansion'],
  ['1998-07', 'Arklay Mountains, July 1998'],
  ['1998-08', 'Raccoon City, autumn 1998'],
  ['1998-11', 'Rockfort Island, winter 1998'],
  ['1999', 'The fall of Umbrella, 2001 to 2008'],
  ['2009', 'The war on bioterror, 2009 to 2015'],
  ['2016', 'The Winters family and after']
];

const RELEASE_STARTS = ['', '2002', '2008', '2013', '2018'];

export function sectionsFor(entries, order) {
  if (order === 'chronological') return byLoreDate(entries);
  if (order === 'release') return byRelease(entries);
  return byAnchor(entries);
}

function byAnchor(entries) {
  const names = new Map(RECOMMENDED);
  return collect(entries, (entry, current) => names.get(entry.id) ?? current ?? RECOMMENDED[0][1]);
}

function byLoreDate(entries) {
  let reached = 0;
  return collect(entries, (entry) => {
    if (!entry.loreDate) return 'Undated';
    // A vague date ("1998") can sit after a precise one, so areas only advance.
    reached = Math.max(reached, lastStart(CHRONOLOGICAL.map(([from]) => from), entry.loreDate));
    return CHRONOLOGICAL[reached][1];
  });
}

function byRelease(entries) {
  const sections = collect(entries, entry => lastStart(RELEASE_STARTS, entry.releaseDate));
  for (const s of sections) {
    const first = s.entries[0].releaseDate.slice(0, 4);
    const last = s.entries.at(-1).releaseDate.slice(0, 4);
    s.name = first === last ? first : `${first} to ${last}`;
  }
  return sections;
}

function lastStart(starts, date) {
  let i = 0;
  while (i + 1 < starts.length && date >= starts[i + 1]) i++;
  return i;
}

function collect(entries, nameOf) {
  const sections = [];
  for (const entry of entries) {
    const current = sections.at(-1);
    const name = nameOf(entry, current?.name);
    if (current && current.name === name) current.entries.push(entry);
    else sections.push({ name, entries: [entry] });
  }
  return sections;
}
