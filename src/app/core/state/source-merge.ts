import {
  ImportedSource,
  MergedSourcesResult,
  SourceMergeStats,
  TimesheetEntry,
} from '../models';

/**
 * Calcule la clé de tranche logique `(dpt, unite, annee, mois)` utilisée pour
 * le remplacement déterministe entre exports successifs.
 */
export function getPartitionKey(entry: TimesheetEntry): string {
  return `${entry.dpt}||${entry.unite}||${entry.annee}||${entry.mois}`;
}

function toTimestamp(iso: string): number {
  const ts = Date.parse(iso);
  return Number.isFinite(ts) ? ts : 0;
}

/**
 * Trie les sources par ordre chronologique croissant de date d'export,
 * avec `importedAt` puis `id` comme tie-breakers déterministes.
 */
export function sortSourcesChronologically(
  sources: readonly ImportedSource[]
): ImportedSource[] {
  return [...sources].sort((a, b) => {
    const expDiff = toTimestamp(a.exportDate) - toTimestamp(b.exportDate);
    if (expDiff !== 0) return expDiff;

    const impDiff = toTimestamp(a.importedAt) - toTimestamp(b.importedAt);
    if (impDiff !== 0) return impDiff;

    return a.id.localeCompare(b.id);
  });
}

/**
 * Fusionne plusieurs sources importées par remplacement complet de tranche
 * `(dpt, unite, annee, mois)` : l'export le plus récent l'emporte pour chaque
 * tranche qu'il couvre, éliminant les lignes fantômes en cas de suppression ou
 * de réaffectation de tâche entre deux exports.
 */
export function mergeSources(
  sources: readonly ImportedSource[]
): MergedSourcesResult {
  if (sources.length === 0) {
    return { entries: [], sourceStats: {} };
  }

  const ordered = sortSourcesChronologically(sources);
  const winningPartitions = new Map<
    string,
    { sourceId: string; entries: TimesheetEntry[] }
  >();
  const siteByResourceId = new Map<string, string>();
  const siteByResourceName = new Map<string, string>();

  for (const source of ordered) {
    const sourcePartitions = new Map<string, TimesheetEntry[]>();
    for (const entry of source.entries) {
      const site = entry.siteRessource.trim();
      if (site) {
        const idKey = entry.idRessource.trim();
        if (idKey) {
          siteByResourceId.set(idKey, site);
        }
        const nameKey = entry.ressource.trim().toLowerCase();
        if (nameKey) {
          siteByResourceName.set(nameKey, site);
        }
      }

      const key = getPartitionKey(entry);
      let bucket = sourcePartitions.get(key);
      if (!bucket) {
        bucket = [];
        sourcePartitions.set(key, bucket);
      }
      bucket.push(entry);
    }

    for (const [key, bucket] of sourcePartitions.entries()) {
      winningPartitions.set(key, {
        sourceId: source.id,
        entries: bucket,
      });
    }
  }

  const activeRowsBySource = new Map<string, number>();
  const mergedEntries: TimesheetEntry[] = [];

  for (const partition of winningPartitions.values()) {
    activeRowsBySource.set(
      partition.sourceId,
      (activeRowsBySource.get(partition.sourceId) ?? 0) + partition.entries.length
    );
    for (const entry of partition.entries) {
      if (entry.siteRessource.trim()) {
        mergedEntries.push(entry);
        continue;
      }
      const idKey = entry.idRessource.trim();
      const nameKey = entry.ressource.trim().toLowerCase();
      const resolvedSite =
        (idKey ? siteByResourceId.get(idKey) : undefined) ??
        (nameKey ? siteByResourceName.get(nameKey) : undefined);
      mergedEntries.push(
        resolvedSite ? { ...entry, siteRessource: resolvedSite } : entry
      );
    }
  }

  const sourceStats: Record<string, SourceMergeStats> = {};
  for (const source of sources) {
    const totalRows = source.entries.length;
    const activeRows = activeRowsBySource.get(source.id) ?? 0;
    const overriddenRows = Math.max(0, totalRows - activeRows);
    sourceStats[source.id] = {
      sourceId: source.id,
      totalRows,
      activeRows,
      overriddenRows,
      fullyOverridden: totalRows > 0 && activeRows === 0,
    };
  }

  return {
    entries: mergedEntries,
    sourceStats,
  };
}
