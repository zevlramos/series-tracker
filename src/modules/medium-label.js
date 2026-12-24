// [one, many]
const MEDIUM_LABELS = {
  game: ['Game', 'Games'],
  novel: ['Novel', 'Novels'],
  comic: ['Comic', 'Comics'],
  film: ['Film', 'Films'],
  show: ['Show', 'Shows'],
  stagePlay: ['Stage play', 'Stage plays'],
  podcast: ['Podcast', 'Podcasts'],
  audio: ['Audio', 'Audio'],
  video: ['Video', 'Videos'],
};

export function mediumLabel(medium, count = 1) {
  const labels = MEDIUM_LABELS[medium] ?? [medium, medium];
  return labels[count === 1 ? 0 : 1];
}
