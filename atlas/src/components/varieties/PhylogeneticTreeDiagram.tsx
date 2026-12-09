"use client";

import { useMemo } from "react";
import { getAncestryLineageIds } from "@/domain/phylogeny";
import type { CoffeeSpeciesId, Locale, VarietyNode } from "@/domain/types";

interface PhylogeneticTreeDiagramProps {
  nodes: VarietyNode[];
  locale: Locale;
  selectedNodeId: string;
  activeSpeciesFilter: CoffeeSpeciesId | "all" | "controversial";
  onSelectNode: (node: VarietyNode) => void;
}

interface NodeCoord {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Hand-tuned editorial cladogram coordinates (viewBox 1120 x 1246)
// Column 0 (Root): Genus Coffea (x=76)
// Column 1 (Diploid Species): Racemosa, Canephora, Eugenioides, Liberica, Dewevrei/Excelsa (x=255)
// Column 2 (Pools & Allotetraploid Arabica): (x=510)
// Column 3 (Arabica Lineages & Interspecific Hybrids): (x=752)
// Column 4 (Key Arabica Cultivars incl. JARC, SL09, Pink Bourbon, Chiroso, Sidra): (x=996)
const NODE_LAYOUT: Record<string, NodeCoord> = {
  // C. racemosa branch (top)
  "sp-racemosa": { x: 255, y: 68, w: 186, h: 52 },
  "racemosa-inhambane": { x: 510, y: 68, w: 196, h: 50 },

  // C. canephora (Robusta) branch (upper-mid)
  "sp-canephora": { x: 255, y: 200, w: 192, h: 56 },
  "canephora-guinean-d": { x: 510, y: 138, w: 204, h: 48 },
  "canephora-congolese-sg1": { x: 510, y: 200, w: 204, h: 48 },
  "canephora-congolese-sg2": { x: 510, y: 262, w: 204, h: 48 },

  // C. eugenioides branch (mid)
  "sp-eugenioides": { x: 255, y: 544, w: 192, h: 56 },
  "eugenioides-rift-highland": { x: 510, y: 792, w: 204, h: 50 },

  // Allotetraploid C. arabica (born from ♀ C. eugenioides × ♂ C. canephora)
  "sp-arabica": { x: 510, y: 532, w: 206, h: 62 },

  // Arabica primary / secondary lineages & interspecific hybrids
  "timor-hybrid": { x: 752, y: 328, w: 192, h: 54 },
  "ethiopian-landraces": { x: 752, y: 486, w: 192, h: 52 },
  "yemen-clusters": { x: 752, y: 718, w: 192, h: 52 },
  "typica-lineage": { x: 752, y: 800, w: 174, h: 46 },
  "bourbon-lineage": { x: 752, y: 882, w: 174, h: 46 },
  "s795-jember": { x: 752, y: 970, w: 192, h: 54 },

  // Timor Hybrid / Catimor Indonesian Selections (Column 4 top)
  "sigarar-utang": { x: 996, y: 218, w: 196, h: 46 },
  "ateng-super": { x: 996, y: 274, w: 196, h: 46 },

  // Ethiopian Landraces, JARC & DNA-Reclassified / Controversial Cultivars (Column 4 mid)
  gesha: { x: 996, y: 334, w: 196, h: 44 },
  "jarc-74110-74158": { x: 996, y: 388, w: 196, h: 46 },
  "sl09-inca-gesha": { x: 996, y: 442, w: 196, h: 46 },
  "pink-bourbon": { x: 996, y: 496, w: 196, h: 46 },
  chiroso: { x: 996, y: 550, w: 196, h: 46 },
  sidra: { x: 996, y: 604, w: 196, h: 46 },
  "abyssinia-gayo": { x: 996, y: 658, w: 196, h: 44 },

  // Typica & Bourbon Classic Cultivars (Column 4 bottom)
  "blue-mountain": { x: 996, y: 716, w: 196, h: 44 },
  maragogipe: { x: 996, y: 768, w: 196, h: 44 },
  caturra: { x: 996, y: 820, w: 196, h: 44 },
  "sl28-sl34": { x: 996, y: 872, w: 196, h: 44 },
  pacamara: { x: 996, y: 922, w: 196, h: 42 },
  arusha: { x: 996, y: 976, w: 196, h: 46 },

  // Pachycoffea / Liberoid Clade: C. liberica, C. dewevrei (Excelsa) & Coffea × libex (bottom)
  "sp-liberica": { x: 255, y: 1044, w: 192, h: 56 },
  "liberica-tungkal-barako": { x: 510, y: 1044, w: 204, h: 50 },
  "coffea-libex": { x: 752, y: 1117, w: 196, h: 52 },
  "sp-dewevrei": { x: 255, y: 1190, w: 192, h: 56 },
  "excelsa-kisansa": { x: 510, y: 1190, w: 204, h: 50 },
};

const SPECIES_COLORS: Record<CoffeeSpeciesId, { fill: string; stroke: string; badge: string }> = {
  "coffea-arabica": { fill: "#f9ece6", stroke: "#9e4b2b", badge: "#9e4b2b" },
  "coffea-canephora": { fill: "#e4f0e9", stroke: "#2c5b46", badge: "#2c5b46" },
  "coffea-liberica": { fill: "#efe8f5", stroke: "#5c3d7a", badge: "#5c3d7a" },
  "coffea-dewevrei": { fill: "#e3f0f1", stroke: "#195b63", badge: "#195b63" },
  "coffea-eugenioides": { fill: "#f7efdf", stroke: "#b57c2e", badge: "#b57c2e" },
  "coffea-racemosa": { fill: "#f5e6ec", stroke: "#7a2944", badge: "#7a2944" },
};

function bezierCurve(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(36, Math.abs(x2 - x1) * 0.48);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

export function PhylogeneticTreeDiagram({
  nodes,
  locale,
  selectedNodeId,
  activeSpeciesFilter,
  onSelectNode,
}: PhylogeneticTreeDiagramProps) {
  const lineageIds = useMemo(
    () => getAncestryLineageIds(nodes, selectedNodeId),
    [nodes, selectedNodeId],
  );

  const nodesById = useMemo(() => {
    const map = new Map<string, VarietyNode>();
    for (const n of nodes) map.set(n.id, n);
    return map;
  }, [nodes]);

  const rootX = 76;
  const rootY = 580;

  // Build explicit primary + hybrid/introgression edges
  const edges = useMemo(() => {
    const list: Array<{
      key: string;
      d: string;
      fromId: string;
      toId: string;
      isHybridBridge: boolean;
      color: string;
      label?: string;
      labelPos?: [number, number];
    }> = [];

    // 1. Genus Coffea ancestor -> 5 diploid species clades
    const diploidRoots = [
      "sp-racemosa",
      "sp-canephora",
      "sp-eugenioides",
      "sp-liberica",
      "sp-dewevrei",
    ] as const;
    for (const rootSpeciesNodeId of diploidRoots) {
      const target = NODE_LAYOUT[rootSpeciesNodeId];
      const node = nodesById.get(rootSpeciesNodeId);
      if (!target || !node) continue;
      list.push({
        key: `genus->${rootSpeciesNodeId}`,
        d: bezierCurve(rootX + 52, rootY, target.x - target.w / 2, target.y),
        fromId: "genus-root",
        toId: rootSpeciesNodeId,
        isHybridBridge: false,
        color: SPECIES_COLORS[node.speciesId].stroke,
      });
    }

    // 2. Primary parent -> child & secondary hybrid bridges
    for (const node of nodes) {
      const childPos = NODE_LAYOUT[node.id];
      if (!childPos) continue;

      if (node.parentId && NODE_LAYOUT[node.parentId]) {
        const parentPos = NODE_LAYOUT[node.parentId];
        const isAllopolyploidEdge = node.id === "sp-arabica";
        // For vertical siblings (yemen -> typica/bourbon), anchor bottom-to-left cleanly
        const sameColumn = Math.abs(parentPos.x - childPos.x) < 40;
        const d = sameColumn
          ? `M ${parentPos.x - parentPos.w / 2 + 18} ${parentPos.y + parentPos.h / 2} C ${parentPos.x - parentPos.w / 2 - 22} ${(parentPos.y + childPos.y) / 2}, ${childPos.x - childPos.w / 2 - 22} ${childPos.y}, ${childPos.x - childPos.w / 2} ${childPos.y}`
          : node.id === "coffea-libex"
            ? `M ${parentPos.x + parentPos.w / 2} ${parentPos.y + 12} C ${parentPos.x + 175} ${parentPos.y + 66}, ${childPos.x - 190} ${childPos.y - 12}, ${childPos.x - childPos.w / 2} ${childPos.y - 8}`
            : bezierCurve(
                parentPos.x + parentPos.w / 2,
                parentPos.y,
                childPos.x - childPos.w / 2,
                childPos.y,
              );

        list.push({
          key: `${node.parentId}->${node.id}`,
          d,
          fromId: node.parentId,
          toId: node.id,
          isHybridBridge: isAllopolyploidEdge || node.id === "coffea-libex",
          color: isAllopolyploidEdge
            ? "#b57c2e"
            : SPECIES_COLORS[node.speciesId].stroke,
          label: isAllopolyploidEdge
            ? "♀ Maternal · 350–610 kya"
            : undefined,
          labelPos: isAllopolyploidEdge ? [372, 584] : undefined,
        });
      }

      if (node.secondaryParentId && NODE_LAYOUT[node.secondaryParentId]) {
        const secPos = NODE_LAYOUT[node.secondaryParentId];
        const d =
          node.id === "sp-arabica"
            ? `M ${secPos.x + secPos.w / 2} ${secPos.y + 16} C ${secPos.x + 170} ${secPos.y + 70}, ${childPos.x - 165} ${childPos.y - 60}, ${childPos.x - childPos.w / 2} ${childPos.y - 12}`
            : node.id === "timor-hybrid"
              ? `M ${secPos.x + secPos.w / 2} ${secPos.y + 8} C ${secPos.x + 275} ${secPos.y + 20}, ${childPos.x - 150} ${childPos.y - 54}, ${childPos.x - childPos.w / 2} ${childPos.y - 8}`
              : node.id === "s795-jember"
                ? `M ${secPos.x + secPos.w / 2} ${secPos.y - 16} C ${secPos.x + 190} ${secPos.y - 76}, ${childPos.x - 185} ${childPos.y + 6}, ${childPos.x - childPos.w / 2} ${childPos.y + 8}`
                : node.id === "coffea-libex"
                  ? `M ${secPos.x + secPos.w / 2} ${secPos.y - 12} C ${secPos.x + 175} ${secPos.y - 66}, ${childPos.x - 190} ${childPos.y + 14}, ${childPos.x - childPos.w / 2} ${childPos.y + 8}`
                  : `M ${secPos.x - secPos.w / 2} ${secPos.y + 10} C ${secPos.x - secPos.w / 2 - 42} ${(secPos.y + childPos.y) / 2}, ${childPos.x - childPos.w / 2 - 42} ${childPos.y}, ${childPos.x - childPos.w / 2} ${childPos.y - 4}`;

        const secColor =
          node.id === "pacamara"
            ? "#9e4b2b"
            : node.id === "s795-jember"
              ? "#5c3d7a"
              : node.id === "coffea-libex"
                ? "#195b63"
                : "#2c5b46";

        list.push({
          key: `sec:${node.secondaryParentId}->${node.id}`,
          d,
          fromId: node.secondaryParentId,
          toId: node.id,
          isHybridBridge: true,
          color: secColor,
          label:
            node.id === "sp-arabica"
              ? "♂ Paternal"
              : node.id === "timor-hybrid"
                ? locale === "id"
                  ? "Introgresi Robusta (Sh)"
                  : "Robusta Introgression (Sh)"
                : node.id === "s795-jember"
                  ? locale === "id"
                    ? "Introgresi Liberika (SH3)"
                    : "Liberica Introgression (SH3)"
                  : node.id === "coffea-libex"
                    ? "Liberica × Excelsa"
                    : undefined,
          labelPos:
            node.id === "sp-arabica"
              ? [390, 404]
              : node.id === "timor-hybrid"
                ? [628, 294]
                : node.id === "s795-jember"
                  ? [510, 976]
                  : node.id === "coffea-libex"
                    ? [510, 1117]
                    : undefined,
        });
      }
    }

    return list;
  }, [locale, nodes, nodesById]);

  return (
    <div className="rounded-2xl border border-[#d9cfc0] bg-[#fbf9f5]/94 p-4 shadow-sm backdrop-blur-md sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-[#9e4b2b]">
            {locale === "id"
              ? "Pohon Filogenetik & Silsilah Varietas Interaktif"
              : "Interactive Phylogenetic & Varietal Tree"}
          </p>
          <p className="mt-0.5 text-xs text-[#5a5046]">
            {locale === "id"
              ? "Klik node spesies atau kultivar untuk melacak jalur leluhur, genom, & sitasi jurnal internasional."
              : "Select any species or cultivar node to trace ancestral lineage, genomics, and international journal DOIs."}
          </p>
        </div>

        {/* Crisp Branch Legend */}
        <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-[#5a5046]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-[#9e4b2b]" aria-hidden="true" />
            {locale === "id" ? "Garis Keturunan" : "Lineage"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[#2c5b46]"
              aria-hidden="true"
            />
            {locale === "id" ? "Hibridisasi / Introgresi" : "Hybrid / Introgression"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full bg-[#c97b16]"
              aria-hidden="true"
            />
            {locale === "id" ? "Kontroversial / Reklasifikasi DNA" : "DNA Disputed / Reclassified"}
          </span>
        </div>
      </div>

      {/* Responsive horizontal scroll container on mobile so 390px screens never overflow */}
      <div className="overflow-x-auto pb-2">
        <p className="mb-1.5 font-mono text-[10px] text-[#766a5e] lg:hidden">
          {locale === "id"
            ? "← Geser horizontal untuk melihat seluruh cabang pohon →"
            : "← Scroll horizontally to explore the full phylogenetic tree →"}
        </p>

        <svg
          viewBox="0 0 1120 1246"
          className="h-auto min-w-[740px] w-full select-none lg:min-w-0"
          role="group"
          aria-label={
            locale === "id"
              ? "Diagram pohon filogenetik Coffea arabica, canephora, liberica, dewevrei (ekselsa), eugenioides, dan racemosa"
              : "Phylogenetic tree diagram of Coffea arabica, canephora, liberica, dewevrei (excelsa), eugenioides, and racemosa"
          }
        >
          {/* Subtle column headers for botanical scanning */}
          {[
            { x: 76, en: "GENUS", id: "GENUS" },
            { x: 255, en: "DIPLOID CLADES (2n=22)", id: "CLADE DIPLOID (2n=22)" },
            { x: 510, en: "POOLS & ALLOTETRAPLOID", id: "GRUP & ALOTETRAPLOID" },
            { x: 752, en: "LINEAGES & HYBRIDS", id: "GARIS & HIBRIDA" },
            { x: 996, en: "KEY CULTIVARS", id: "KULTIVAR UTAMA" },
          ].map((col) => (
            <text
              key={col.en}
              x={col.x}
              y={22}
              textAnchor="middle"
              fontSize="9.5"
              fill="#857566"
              className="font-mono font-semibold tracking-wider"
            >
              {col[locale]}
            </text>
          ))}

          {/* Phylogenetic & Hybridization Curves */}
          {edges.map((edge) => {
            const targetNode = nodesById.get(edge.toId);
            const inLineage =
              lineageIds.has(edge.toId) &&
              (edge.fromId === "genus-root" || lineageIds.has(edge.fromId));
            const passesFilter =
              activeSpeciesFilter === "all" ||
              (activeSpeciesFilter === "controversial"
                ? Boolean(targetNode?.isControversial) || inLineage
                : !targetNode ||
                  targetNode.speciesId === activeSpeciesFilter ||
                  inLineage);

            return (
              <g key={edge.key}>
                <path
                  d={edge.d}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth={inLineage ? 2.8 : 1.5}
                  strokeDasharray={edge.isHybridBridge ? "6 4" : undefined}
                  strokeOpacity={inLineage ? 0.95 : passesFilter ? 0.36 : 0.14}
                />
                {edge.label && edge.labelPos && (
                  <g>
                    <rect
                      x={edge.labelPos[0] - 66}
                      y={edge.labelPos[1] - 10}
                      width="132"
                      height="17"
                      rx="8.5"
                      fill="#fbf9f5"
                      fillOpacity={inLineage ? 0.96 : 0.78}
                      stroke={edge.color}
                      strokeOpacity={inLineage ? 0.65 : 0.25}
                      strokeWidth="1"
                    />
                    <text
                      x={edge.labelPos[0]}
                      y={edge.labelPos[1] + 2}
                      textAnchor="middle"
                      fontSize="8.5"
                      fill={edge.color}
                      className="font-mono font-semibold"
                    >
                      {edge.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Genus Coffea Ancestor Root Node */}
          <g>
            <rect
              x={rootX - 52}
              y={rootY - 26}
              width="104"
              height="52"
              rx="14"
              fill="#1c1815"
            />
            <text
              x={rootX}
              y={rootY - 4}
              textAnchor="middle"
              fontSize="11.5"
              fill="#fbf9f5"
              className="font-serif italic font-medium"
            >
              Genus Coffea
            </text>
            <text
              x={rootX}
              y={rootY + 12}
              textAnchor="middle"
              fontSize="8.5"
              fill="#cbbba8"
              className="font-mono"
            >
              Rubiaceae · 130+ sp.
            </text>
          </g>

          {/* Interactive Species, Genetic Group & Cultivar Nodes */}
          {nodes.map((node) => {
            const pos = NODE_LAYOUT[node.id];
            if (!pos) return null;
            const palette = SPECIES_COLORS[node.speciesId];
            const isSelected = node.id === selectedNodeId;
            const inLineage = lineageIds.has(node.id);
            const dimmed =
              activeSpeciesFilter === "controversial"
                ? !node.isControversial && !inLineage
                : activeSpeciesFilter !== "all" &&
                  node.speciesId !== activeSpeciesFilter &&
                  !inLineage;

            const left = pos.x - pos.w / 2;
            const top = pos.y - pos.h / 2;
            const titleText = node.name[locale];
            const maxTitleChars = node.isControversial ? 21 : 26;
            const clippedTitle =
              titleText.length > maxTitleChars
                ? `${titleText.slice(0, maxTitleChars - 2)}…`
                : titleText;
            const clippedSub =
              node.scientificLabel.length > 31
                ? `${node.scientificLabel.slice(0, 29)}…`
                : node.scientificLabel;

            return (
              <g
                key={node.id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={`${node.name[locale]} — ${node.scientificLabel}`}
                data-testid={`tree-node-${node.id}`}
                onClick={() => onSelectNode(node)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectNode(node);
                  }
                }}
                style={{ cursor: "pointer", opacity: dimmed ? 0.34 : 1 }}
                className="focus:outline-none"
              >
                {/* Selection glow outline */}
                {isSelected && (
                  <rect
                    x={left - 3.5}
                    y={top - 3.5}
                    width={pos.w + 7}
                    height={pos.h + 7}
                    rx="15"
                    fill="none"
                    stroke={palette.stroke}
                    strokeWidth="2.4"
                    strokeOpacity="0.45"
                  />
                )}
                <rect
                  x={left}
                  y={top}
                  width={pos.w}
                  height={pos.h}
                  rx="12"
                  fill={isSelected ? palette.stroke : palette.fill}
                  stroke={node.isControversial && !isSelected ? "#c97b16" : palette.stroke}
                  strokeWidth={isSelected || inLineage ? 2 : 1.2}
                  strokeDasharray={node.isControversial && !isSelected ? "4 2" : undefined}
                />
                {/* Species dot marker */}
                <circle
                  cx={left + 13}
                  cy={top + 17}
                  r="4"
                  fill={isSelected ? "#fbf9f5" : palette.badge}
                />
                <text
                  x={left + 23}
                  y={top + 20}
                  fontSize={node.kind === "species" ? "11.5" : "10.3"}
                  fontWeight={node.kind === "species" || isSelected ? 700 : 600}
                  fill={isSelected ? "#fbf9f5" : "#1c1815"}
                  className={node.kind === "species" ? "font-serif" : "font-sans"}
                >
                  {clippedTitle}
                </text>
                {/* Amber DNA-Disputed Badge on Controversial / Reclassified Cultivars */}
                {node.isControversial && (
                  <g>
                    <rect
                      x={left + pos.w - 38}
                      y={top + 7}
                      width="31"
                      height="15"
                      rx="7.5"
                      fill={isSelected ? "#f6d799" : "#c97b16"}
                    />
                    <text
                      x={left + pos.w - 22.5}
                      y={top + 17.5}
                      textAnchor="middle"
                      fontSize="7.5"
                      fontWeight="700"
                      fill={isSelected ? "#1c1815" : "#fbf9f5"}
                      className="font-mono"
                    >
                      DNA!
                    </text>
                  </g>
                )}
                <text
                  x={left + 13}
                  y={top + pos.h - 10}
                  fontSize="8.2"
                  fill={isSelected ? "#f5e7da" : "#5a5046"}
                  className="font-mono"
                >
                  {clippedSub}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
