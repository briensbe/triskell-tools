export const EMAIL_DOMAIN = 'ca-titres.fr';

/** Retire les suffixes entre parenthèses et réduit les espaces. */
export function normalizeResourceLabel(label: string): string {
  return label
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isUpperWord(word: string): boolean {
  return word === word.toUpperCase() && word !== word.toLowerCase();
}

/**
 * Sépare `Prénom NOM` : le nom commence au premier mot (hors tout premier) entièrement en
 * majuscules, à défaut au dernier mot.
 */
export function splitResourceName(label: string): { firstName: string; lastName: string } {
  const words = normalizeResourceLabel(label).split(' ').filter(Boolean);
  if (words.length <= 1) return { firstName: words[0] ?? '', lastName: '' };

  let nameStart = words.findIndex((word, index) => index > 0 && isUpperWord(word));
  if (nameStart === -1) nameStart = words.length - 1;
  return {
    firstName: words.slice(0, nameStart).join('-'),
    lastName: words.slice(nameStart).join('-'),
  };
}

function slug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');
}

/** Adresse déduite par convention : prenom.nom@ca-titres.fr, avec `-ext` pour les non-internes. */
export function deriveEmail(label: string, resourceType: string): string {
  const { firstName, lastName } = splitResourceName(label);
  const parts = [slug(firstName), slug(lastName)].filter(Boolean);
  const local = parts.join('.');
  const suffix = resourceType.trim().toLowerCase() === 'interne' ? '' : '-ext';
  return `${local}${suffix}@${EMAIL_DOMAIN}`;
}

/** Clé de recherche dans le fichier d'exceptions. */
export function overrideKey(label: string): string {
  return normalizeResourceLabel(label).toLowerCase();
}
