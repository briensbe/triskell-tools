## Context

La vue **Synthèse Feuille de Temps** (`src/app/features/synthese-feuille-temps/`) affiche une arborescence à 6 niveaux (`Unité`, `Activité racine`, `Parent direct`, `Contribution`, `Tâche`, `Ressource`) construite par `buildFeuilleTemps()` où chaque `FeuilleTempsTreeNode` expose déjà son `id` déterministe, son `level` et sa profondeur numérique `depth` (`0` à `5`).

Actuellement, le composant stocke un simple `expandedIds = signal<Set<string>>(new Set())` piloté par deux boutons `Tout déplier` et `Tout replier` dans la barre de filtres, ainsi que par les clics individuels sur chaque ligne. Ce modèle ne conserve pas d'intention de profondeur : lors d'un changement de filtre (`Statut`, `Mois`, `Recherche`), les nouveaux nœuds apparaissent repliés même si l'utilisateur avait demandé à tout déplier.

Aucun ADR actif dans `adr/` (`0001` à `0003`) n'est impacté par cette évolution purement locale à l'état d'affichage du composant.

## Goals / Non-Goals

**Goals:**
- Permettre de déplier ou replier l'arborescence jusqu'à n'importe quel niveau (`0` à `5`) en un clic directement depuis le fil d'Ariane de l'en-tête du tableau.
- Garantir la cohérence du niveau choisi lors des changements de filtres (`Statut`, `Mois`, `Recherche`).
- Permettre les ajustements manuels par ligne tout en signalant clairement l'état `Personnalisé` et en offrant un réalignement immédiat au clic sur n'importe quel niveau.
- Alléger la barre de filtres en supprimant les boutons `Tout déplier` et `Tout replier` devenus redondants.

**Non-Goals:**
- Modifier l'agrégateur `buildFeuilleTemps` ou la structure des nœuds `FeuilleTempsTreeNode`.
- Persister le niveau de dépliement dans `localStorage` ou IndexedDB entre sessions.
- Étendre ce mécanisme aux autres vues de synthèse (qui sont des tableaux plats et non des arbres).

## Decisions

### 1. Modèle d'état : `targetDepth` + `manualOverrides`
- **Décision** : Remplacer `expandedIds: Set<string>` par deux signaux Angular :
  - `targetDepth = signal<number>(0)` (de `0` pour `Unité` à `5` pour `Ressource`).
  - `manualOverrides = signal<Map<string, boolean>>(new Map())` associant un `nodeId` à son état forcé (`true` = déplié, `false` = replié).
- **Évaluation d'un nœud** :
  - `isExpanded = hasChildren && (overrides.has(node.id) ? overrides.get(node.id)! : node.depth < targetDepth)`
- **Bascule manuelle (`toggleNode(node)`)** :
  - Calcule l'état par défaut `defaultExpanded = node.depth < targetDepth`.
  - Calcule le nouvel état `nextExpanded = !currentExpanded`.
  - Si `nextExpanded === defaultExpanded`, supprime `node.id` de `manualOverrides` ; sinon enregistre `node.id -> nextExpanded`.
- **Sélection d'un niveau (`setTargetDepth(depth)`)** :
  - Met à jour `targetDepth.set(depth)` et vide `manualOverrides.set(new Map())`.
- **Indicateur `isCustomExpanded`** :
  - `computed(() => this.manualOverrides().size > 0)` (uniquement vrai si au moins une surcharge est active ; en pratique, on vérifie même que la surcharge concerne un nœud ou simplement que la map est non vide — la map vide est suffisante et déterministe, et un clic sur un niveau la nettoie toujours).
- **Alternatives considérées** :
  - *Recalculer un `Set<string>` d'IDs à chaque clic de niveau* : rejeté car les nœuds nouvellement révélés par un changement de filtre ne seraient pas dépliés au niveau cible.

### 2. Interface : Fil d'Ariane interactif dans le `<th>` et suppression de `.tree-actions`
- **Décision** : Remplacer le texte statique du `<th>` de la colonne libellé par une liste ordonnée de 6 boutons accessibles (`type="button"`, `[attr.aria-pressed]`) séparés par `›`, suivie d'un badge discret `Personnalisé` lorsque `isCustomExpanded()` est vrai. Supprimer les boutons `Tout déplier` / `Tout replier` de la barre de filtres.
- **Style** : Les segments de profondeur `<= targetDepth` (lorsque non personnalisé) sont mis en évidence (couleur primaire / fond léger) pour rendre la découvrabilité et l'état actif évidents. En état `Personnalisé`, les segments restent cliquables avec un style neutre et le badge `Personnalisé` signale la divergence.
- **Alternatives considérées** :
  - *Segmented control séparé dans `.filters-bar`* : plus encombrant horizontalement.
  - *`<select>` dans `.filters-bar`* : nécessite 2 clics au lieu d'1.

### 3. Testabilité de la logique d'arbre
- **Décision** : Extraire ou exposer des helpers purs (ou tester directement `SyntheseFeuilleTempsComponent` via `TestBed` + Vitest) afin de vérifier de manière déterministe :
  - l'état initial (`depth === 0`),
  - le dépliement jusqu'à un niveau intermédiaire,
  - la persistance de `targetDepth` après changement de filtre,
  - le passage en état `Personnalisé` puis le retour à l'état nominal (par annulation manuelle ou par clic sur un niveau).

## Risks / Trade-offs

- **Découvrabilité dans l'en-tête du tableau** → Atténué par un style explicite de boutons/pilules avec bordure légère, curseur `pointer`, effet au survol (`:hover`) et infobulle (`title="Afficher jusqu'au niveau ..."`) sur chaque segment.
- **Largeur de la colonne sticky (`.sticky-col-label`)** → Le `min-width: 360px` / `max-width: 460px` existant doit accueillir les 6 segments + le badge `Personnalisé` sans casser l'alignement du sticky `left: 360px` de `.sticky-col-total` ; autoriser le retour à la ligne (`flex-wrap: wrap`) dans l'en-tête du fil d'Ariane garantit l'absence de débordement.
- **Surcharges manuelles orphelines après filtrage** → Si un nœud surchargé manuellement disparaît suite à un filtre, sa clé reste dans `manualOverrides` jusqu'à réinitialisation d'un niveau. Pour éviter que le badge `Personnalisé` ne reste affiché alors qu'aucun nœud visible ne diverge, `isCustomExpanded` peut vérifier si au moins un ID de `manualOverrides` est présent dans l'arbre filtré courant (ou simplement vérifier si une surcharge a effectivement été appliquée durant le parcours de `visibleRows`).
