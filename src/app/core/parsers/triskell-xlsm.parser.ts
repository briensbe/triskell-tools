import { unzipSync } from 'fflate';
import {
  ExportDateOrigin,
  TimesheetDataset,
  TimesheetEntry,
  buildDatasetMetadata,
  roundDays,
} from '../models';

export const PRIMARY_SHEET_NAME = '$$trk_Temps Passés V2023';
export const FALLBACK_SHEET_PREFIX = '$$trk_Temps Passés';

export const REQUIRED_COLUMNS = [
  'id_ressource',
  'Type de ressource',
  'Ressource',
  'id tâche',
  'Tâche',
  'tri',
  'Mois',
  'Temps saisi (jour)',
  'Statut feuille de temps',
  'Unité',
  'Dpt',
  'Code contribution',
  'Libellé contribution',
  'Chantier',
  'Code parent direct',
  'Libellé parent direct',
  'Type parent direct',
  'Code activité racine',
  'Activité racine',
  'Année',
  'Date début conso',
  'Date fin conso',
  'Périod',
] as const;

export const OPTIONAL_COLUMNS = ['Site de la ressource'] as const;

export class TriskellParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TriskellParseError';
  }
}

const textDecoder = new TextDecoder('utf-8');

function decodeXmlEntities(str: string): string {
  if (!str.includes('&')) return str;
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(parseInt(dec, 10))
    );
}

function normalizeHeader(header: string): string {
  return header.trim().replace(/\s+/g, ' ');
}

function columnLettersToIndex(letters: string): number {
  let index = 0;
  for (let i = 0; i < letters.length; i++) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return index - 1;
}

function parseXmlDocument(xmlText: string): Document {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new TriskellParseError(
      'Le contenu XML interne du classeur Excel est invalide ou corrompu.'
    );
  }
  return doc;
}

function findTargetSheet(
  workbookXml: string,
  relsXml: string
): { sheetName: string; targetPath: string } {
  const relsDoc = parseXmlDocument(relsXml);
  const relMap = new Map<string, string>();
  const relationships = relsDoc.getElementsByTagName('Relationship');
  for (let i = 0; i < relationships.length; i++) {
    const rel = relationships[i];
    const id = rel.getAttribute('Id');
    const target = rel.getAttribute('Target');
    if (id && target) {
      relMap.set(id, target);
    }
  }

  const wbDoc = parseXmlDocument(workbookXml);
  const sheetElements = wbDoc.getElementsByTagName('sheet');
  let exactMatch: { sheetName: string; rId: string } | null = null;
  let prefixMatch: { sheetName: string; rId: string } | null = null;

  for (let i = 0; i < sheetElements.length; i++) {
    const el = sheetElements[i];
    const name = el.getAttribute('name') ?? '';
    const rId =
      el.getAttribute('r:id') ??
      el.getAttributeNS(
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
        'id'
      ) ??
      '';
    if (name === PRIMARY_SHEET_NAME) {
      exactMatch = { sheetName: name, rId };
      break;
    }
    if (!prefixMatch && name.startsWith(FALLBACK_SHEET_PREFIX)) {
      prefixMatch = { sheetName: name, rId };
    }
  }

  const chosen = exactMatch ?? prefixMatch;
  if (!chosen) {
    throw new TriskellParseError(
      `Feuille source "${PRIMARY_SHEET_NAME}" introuvable dans le classeur.`
    );
  }

  const rawTarget = relMap.get(chosen.rId);
  if (!rawTarget) {
    throw new TriskellParseError(
      `Relation interne introuvable pour la feuille "${chosen.sheetName}".`
    );
  }

  const targetPath = rawTarget.startsWith('/xl/')
    ? rawTarget.slice(1)
    : rawTarget.startsWith('xl/')
      ? rawTarget
      : `xl/${rawTarget.replace(/^\/+/, '')}`;

  return { sheetName: chosen.sheetName, targetPath };
}

function parseSharedStrings(sharedStringsXml: string | null): string[] {
  if (!sharedStringsXml) return [];
  const doc = parseXmlDocument(sharedStringsXml);
  const siNodes = doc.getElementsByTagName('si');
  const result: string[] = new Array(siNodes.length);

  for (let i = 0; i < siNodes.length; i++) {
    const tNodes = siNodes[i].getElementsByTagName('t');
    let text = '';
    for (let j = 0; j < tNodes.length; j++) {
      text += tNodes[j].textContent ?? '';
    }
    result[i] = text;
  }

  return result;
}

function extractSheetRows(
  sheetXml: string,
  sharedStrings: string[]
): { headers: string[]; rows: string[][] } {
  const rowRegex = /<row\s+[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g;
  const cellRegex = /<c\s+([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g;

  let headers: string[] = [];
  const rows: string[][] = [];
  let maxCol = 0;

  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowNumber = parseInt(rowMatch[1], 10);
    const rowBody = rowMatch[2];
    const rowValues: string[] = [];

    cellRegex.lastIndex = 0;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(rowBody)) !== null) {
      const attrs = cellMatch[1];
      const body = cellMatch[2] ?? '';

      const refMatch = /r="([A-Z]+)\d+"/.exec(attrs);
      if (!refMatch) continue;
      const colIndex = columnLettersToIndex(refMatch[1]);
      if (colIndex > maxCol) maxCol = colIndex;

      const typeMatch = /t="([^"]+)"/.exec(attrs);
      const cellType = typeMatch ? typeMatch[1] : '';

      let value = '';
      if (cellType === 'inlineStr') {
        const isMatch = /<is>([\s\S]*?)<\/is>/.exec(body);
        if (isMatch) {
          value = decodeXmlEntities(isMatch[1].replace(/<[^>]+>/g, ''));
        }
      } else {
        const vMatch = /<v>([\s\S]*?)<\/v>/.exec(body);
        if (vMatch) {
          if (cellType === 's') {
            const ssIndex = parseInt(vMatch[1], 10);
            value = sharedStrings[ssIndex] ?? '';
          } else {
            value = decodeXmlEntities(vMatch[1]);
          }
        }
      }

      rowValues[colIndex] = value;
    }

    if (rowNumber === 1) {
      headers = rowValues.map((h) => normalizeHeader(h ?? ''));
    } else if (rowValues.some((v) => v !== undefined && v !== '')) {
      rows.push(rowValues);
    }
  }

  return { headers, rows };
}

function toNumber(raw: string | undefined, fallback = 0): number {
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number(raw.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Une cellule numérique peut être sérialisée en "2.0260101E7" ou "20260101.0" : on revient à "yyyyMMdd". */
function normalizeTri(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (/^\d{8}$/.test(trimmed) || !/^\d+(\.\d+)?([eE][+-]?\d+)?$/.test(trimmed)) {
    return trimmed;
  }
  return String(Math.round(Number(trimmed)));
}

function parseIsoDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const ts = Date.parse(trimmed);
  return Number.isFinite(ts) ? new Date(ts).toISOString() : null;
}

function readCoreXmlDate(doc: Document, localName: 'modified' | 'created'): string | null {
  const byNs = doc.getElementsByTagNameNS('http://purl.org/dc/terms/', localName);
  if (byNs.length > 0) {
    const parsed = parseIsoDate(byNs[0].textContent);
    if (parsed) return parsed;
  }
  const byPrefixed = doc.getElementsByTagName(`dcterms:${localName}`);
  if (byPrefixed.length > 0) {
    const parsed = parseIsoDate(byPrefixed[0].textContent);
    if (parsed) return parsed;
  }
  const byLocal = doc.getElementsByTagName(localName);
  if (byLocal.length > 0) {
    const parsed = parseIsoDate(byLocal[0].textContent);
    if (parsed) return parsed;
  }
  return null;
}

export function extractExportDate(
  coreXml: string | null,
  fileLastModified?: number
): { exportDate: string; dateOrigin: ExportDateOrigin } {
  if (coreXml) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(coreXml, 'application/xml');
      if (doc.getElementsByTagName('parsererror').length === 0) {
        const modified = readCoreXmlDate(doc, 'modified');
        if (modified) {
          return { exportDate: modified, dateOrigin: 'excel' };
        }
        const created = readCoreXmlDate(doc, 'created');
        if (created) {
          return { exportDate: created, dateOrigin: 'excel' };
        }
      }
    } catch {
      // Fallback silencieux sur file.lastModified si core.xml est malformé
    }
  }

  if (
    typeof fileLastModified === 'number' &&
    Number.isFinite(fileLastModified) &&
    fileLastModified > 0
  ) {
    return {
      exportDate: new Date(fileLastModified).toISOString(),
      dateOrigin: 'file',
    };
  }

  return {
    exportDate: new Date().toISOString(),
    dateOrigin: 'import',
  };
}

export function validateFileExtension(fileName: string): void {
  const lower = fileName.toLowerCase();
  if (!lower.endsWith('.xlsm') && !lower.endsWith('.xlsx')) {
    throw new TriskellParseError(
      `Format de fichier non supporté ("${fileName}"). Veuillez sélectionner un fichier .xlsm ou .xlsx.`
    );
  }
}

export function parseTriskellBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string,
  fileLastModified?: number
): TimesheetDataset {
  validateFileExtension(fileName);

  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new TriskellParseError(
      `Impossible de lire le fichier "${fileName}" : l'archive Excel est invalide ou corrompue.`
    );
  }

  const wbBytes = files['xl/workbook.xml'];
  const relsBytes = files['xl/_rels/workbook.xml.rels'];
  if (!wbBytes || !relsBytes) {
    throw new TriskellParseError(
      `Structure OpenXML incomplète dans "${fileName}" (workbook.xml manquant).`
    );
  }

  const { sheetName, targetPath } = findTargetSheet(
    textDecoder.decode(wbBytes),
    textDecoder.decode(relsBytes)
  );

  const sheetBytes = files[targetPath];
  if (!sheetBytes) {
    throw new TriskellParseError(
      `Fichier XML de la feuille "${sheetName}" introuvable (${targetPath}).`
    );
  }

  const ssBytes = files['xl/sharedStrings.xml'];
  const sharedStrings = parseSharedStrings(
    ssBytes ? textDecoder.decode(ssBytes) : null
  );

  const { headers, rows } = extractSheetRows(
    textDecoder.decode(sheetBytes),
    sharedStrings
  );

  const headerIndexMap = new Map<string, number>();
  headers.forEach((h, idx) => {
    if (h) headerIndexMap.set(h, idx);
  });

  const missingColumns = REQUIRED_COLUMNS.filter(
    (col) => !headerIndexMap.has(normalizeHeader(col))
  );
  if (missingColumns.length > 0) {
    throw new TriskellParseError(
      `Colonnes obligatoires manquantes dans "${sheetName}" : ${missingColumns.join(', ')}.`
    );
  }

  const idx = (col: (typeof REQUIRED_COLUMNS)[number]): number =>
    headerIndexMap.get(normalizeHeader(col))!;
  const optionalIdx = (
    col: (typeof OPTIONAL_COLUMNS)[number]
  ): number | undefined => headerIndexMap.get(normalizeHeader(col));

  const iIdRessource = idx('id_ressource');
  const iTypeRessource = idx('Type de ressource');
  const iRessource = idx('Ressource');
  const iSiteRessource = optionalIdx('Site de la ressource');
  const iIdTache = idx('id tâche');
  const iTache = idx('Tâche');
  const iTri = idx('tri');
  const iMois = idx('Mois');
  const iTempsSaisi = idx('Temps saisi (jour)');
  const iStatut = idx('Statut feuille de temps');
  const iUnite = idx('Unité');
  const iDpt = idx('Dpt');
  const iCodeContrib = idx('Code contribution');
  const iLibContrib = idx('Libellé contribution');
  const iChantier = idx('Chantier');
  const iCodeParent = idx('Code parent direct');
  const iLibParent = idx('Libellé parent direct');
  const iTypeParent = idx('Type parent direct');
  const iCodeRacine = idx('Code activité racine');
  const iActiviteRacine = idx('Activité racine');
  const iAnnee = idx('Année');
  const iDateDebut = idx('Date début conso');
  const iDateFin = idx('Date fin conso');
  const iPeriode = idx('Périod');

  const entries: TimesheetEntry[] = rows.map((row) => ({
    idRessource: (row[iIdRessource] ?? '').trim(),
    typeRessource: (row[iTypeRessource] ?? '').trim(),
    ressource: (row[iRessource] ?? '').trim(),
    siteRessource:
      iSiteRessource !== undefined ? (row[iSiteRessource] ?? '').trim() : '',
    idTache: (row[iIdTache] ?? '').trim(),
    tache: (row[iTache] ?? '').trim(),
    tri: normalizeTri(row[iTri]),
    mois: Math.trunc(toNumber(row[iMois], 0)),
    tempsSaisi: roundDays(toNumber(row[iTempsSaisi], 0)),
    statutFeuilleTemps: (row[iStatut] ?? '').trim(),
    unite: (row[iUnite] ?? '').trim(),
    dpt: (row[iDpt] ?? '').trim(),
    codeContribution: (row[iCodeContrib] ?? '').trim(),
    libelleContribution: (row[iLibContrib] ?? '').trim(),
    chantier: (row[iChantier] ?? '').trim(),
    codeParentDirect: (row[iCodeParent] ?? '').trim(),
    libelleParentDirect: (row[iLibParent] ?? '').trim(),
    typeParentDirect: (row[iTypeParent] ?? '').trim(),
    codeActiviteRacine: (row[iCodeRacine] ?? '').trim(),
    activiteRacine: (row[iActiviteRacine] ?? '').trim(),
    annee: Math.trunc(toNumber(row[iAnnee], 0)),
    dateDebutConso: (row[iDateDebut] ?? '').trim(),
    dateFinConso: (row[iDateFin] ?? '').trim(),
    periode: (row[iPeriode] ?? '').trim(),
  }));

  const coreBytes = files['docProps/core.xml'];
  const { exportDate, dateOrigin } = extractExportDate(
    coreBytes ? textDecoder.decode(coreBytes) : null,
    fileLastModified
  );

  const metadata = buildDatasetMetadata(fileName, sheetName, entries, {
    exportDate,
    dateOrigin,
  });
  return { metadata, entries };
}

export async function parseTriskellFile(file: File): Promise<TimesheetDataset> {
  validateFileExtension(file.name);
  const buffer = await file.arrayBuffer();
  return parseTriskellBuffer(buffer, file.name, file.lastModified);
}
