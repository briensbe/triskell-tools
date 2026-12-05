import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  PRIMARY_SHEET_NAME,
  REQUIRED_COLUMNS,
  TriskellParseError,
  parseTriskellBuffer,
} from './triskell-xlsm.parser';

function colName(index: number): string {
  let n = index + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildMockWorkbook(options: {
  sheetName?: string;
  headers?: readonly string[];
  rows?: (string | number | undefined)[][];
}): Uint8Array {
  const sheetName = options.sheetName ?? PRIMARY_SHEET_NAME;
  const headers = options.headers ?? REQUIRED_COLUMNS;
  const rows = options.rows ?? [];

  const sharedStrings: string[] = [];
  const ssIndex = new Map<string, number>();
  const intern = (val: string): number => {
    const existing = ssIndex.get(val);
    if (existing !== undefined) return existing;
    const idx = sharedStrings.length;
    sharedStrings.push(val);
    ssIndex.set(val, idx);
    return idx;
  };

  const renderRow = (
    rowNumber: number,
    values: readonly (string | number | undefined)[]
  ): string => {
    const cells = values
      .map((val, colIdx) => {
        if (val === undefined || val === '') return '';
        const ref = `${colName(colIdx)}${rowNumber}`;
        if (typeof val === 'number') {
          return `<c r="${ref}"><v>${val}</v></c>`;
        }
        return `<c r="${ref}" t="s"><v>${intern(val)}</v></c>`;
      })
      .join('');
    return `<row r="${rowNumber}">${cells}</row>`;
  };

  const sheetRowsXml = [
    renderRow(1, headers),
    ...rows.map((r, i) => renderRow(i + 2, r)),
  ].join('');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;

  const ssXml = `<?xml version="1.0" encoding="UTF-8"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${sharedStrings.map((s) => `<si><t>${escapeXml(s)}</t></si>`).join('')}
</sst>`;

  const sheetXml = `<?xml version="1.0" encoding="UTF-8"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetRowsXml}</sheetData>
</worksheet>`;

  return zipSync({
    'xl/workbook.xml': strToU8(workbookXml),
    'xl/_rels/workbook.xml.rels': strToU8(relsXml),
    'xl/sharedStrings.xml': strToU8(ssXml),
    'xl/worksheets/sheet1.xml': strToU8(sheetXml),
  });
}

describe('parseTriskellBuffer', () => {
  it('parse un fichier .xlsm valide et normalise les 24 colonnes', () => {
    const buffer = buildMockWorkbook({
      rows: [
        [
          143,
          'Interne',
          'Julien BREDA',
          'Annecy',
          7277,
          'DED-REUNIONS DE SERVICE',
          '20260102',
          1,
          0.125,
          'Submitted',
          'SIDI-Développements Distribution',
          'SI Distribution',
          'Cn202008-0604',
          'DED - Réunions',
          undefined, // Chantier vide optionnel
          'Réunions',
          'Réunions hors projet',
          'Activité Récurrente',
          'STRT_REN',
          'Réunions hors projet',
          2026,
          '02/01/2026',
          '02/01/2026',
          '1 / 2026',
        ],
      ],
    });

    const dataset = parseTriskellBuffer(buffer, 'export-2026.xlsm');

    expect(dataset.metadata.fileName).toBe('export-2026.xlsm');
    expect(dataset.metadata.sheetName).toBe(PRIMARY_SHEET_NAME);
    expect(dataset.metadata.rowCount).toBe(1);
    expect(dataset.metadata.resourceCount).toBe(1);
    expect(dataset.metadata.years).toEqual([2026]);
    expect(dataset.metadata.months).toEqual([1]);
    expect(dataset.metadata.minDate).toBe('02/01/2026');
    expect(dataset.metadata.maxDate).toBe('02/01/2026');

    expect(dataset.entries[0]).toEqual({
      idRessource: '143',
      typeRessource: 'Interne',
      ressource: 'Julien BREDA',
      siteRessource: 'Annecy',
      idTache: '7277',
      tache: 'DED-REUNIONS DE SERVICE',
      tri: '20260102',
      mois: 1,
      tempsSaisi: 0.125,
      statutFeuilleTemps: 'Submitted',
      unite: 'SIDI-Développements Distribution',
      dpt: 'SI Distribution',
      codeContribution: 'Cn202008-0604',
      libelleContribution: 'DED - Réunions',
      chantier: '',
      codeParentDirect: 'Réunions',
      libelleParentDirect: 'Réunions hors projet',
      typeParentDirect: 'Activité Récurrente',
      codeActiviteRacine: 'STRT_REN',
      activiteRacine: 'Réunions hors projet',
      annee: 2026,
      dateDebutConso: '02/01/2026',
      dateFinConso: '02/01/2026',
      periode: '1 / 2026',
    });
  });

  it('rejette une extension non supportée', () => {
    const dummy = new Uint8Array([1, 2, 3]);
    expect(() => parseTriskellBuffer(dummy, 'data.csv')).toThrowError(
      TriskellParseError
    );
  });

  it('rejette une archive ZIP invalide ou corrompue', () => {
    const dummy = strToU8('not-a-zip-file');
    expect(() => parseTriskellBuffer(dummy, 'corrupt.xlsx')).toThrowError(
      /invalide ou corrompue/i
    );
  });

  it('rejette un classeur sans la feuille source Triskell', () => {
    const buffer = buildMockWorkbook({ sheetName: 'Feuil1' });
    expect(() => parseTriskellBuffer(buffer, 'wrong-sheet.xlsm')).toThrowError(
      /introuvable/i
    );
  });

  it('rejette un classeur avec des colonnes obligatoires manquantes', () => {
    const partialHeaders = REQUIRED_COLUMNS.filter(
      (c) => c !== 'Temps saisi (jour)' && c !== 'Statut feuille de temps'
    );
    const buffer = buildMockWorkbook({ headers: partialHeaders });
    expect(() => parseTriskellBuffer(buffer, 'missing-cols.xlsx')).toThrowError(
      /Temps saisi \(jour\).*Statut feuille de temps/
    );
  });
});
