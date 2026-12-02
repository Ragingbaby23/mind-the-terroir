import type { DepthMode, Locale } from "./types";

export type StageIndex = 0 | 1 | 2 | 3 | 4 | 5;

export interface DeepLinkParams {
  mode?: DepthMode;
  stage?: StageIndex;
  fromTerroir?: string;
  a?: string;
  b?: string;
}

function clampStage(value: number): StageIndex {
  const truncated = Math.trunc(value);
  if (truncated <= 0) return 0;
  if (truncated >= 5) return 5;
  return truncated as StageIndex;
}

function normalizeNonEmpty(value: string | null | undefined): string | undefined {
  if (value === null || value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function serializeDeepLinkQuery(params: DeepLinkParams): string {
  const searchParams = new URLSearchParams();

  const a = normalizeNonEmpty(params.a);
  if (a !== undefined) {
    searchParams.set("a", a);
  }

  const b = normalizeNonEmpty(params.b);
  if (b !== undefined) {
    searchParams.set("b", b);
  }

  if (params.mode === "explorer" || params.mode === "lab") {
    searchParams.set("mode", params.mode);
  }

  if (params.stage !== undefined && Number.isFinite(params.stage)) {
    searchParams.set("stage", String(clampStage(params.stage)));
  }

  const fromTerroir = normalizeNonEmpty(params.fromTerroir);
  if (fromTerroir !== undefined) {
    searchParams.set("fromTerroir", fromTerroir);
  }

  return searchParams.toString();
}

export function buildDeepLinkPath(
  locale: Locale,
  routePath: string,
  params: DeepLinkParams = {},
): string {
  const cleanedRoute = routePath.trim().replace(/^\/+/, "");
  const basePath = cleanedRoute.length > 0 ? `/${locale}/${cleanedRoute}` : `/${locale}`;
  const query = serializeDeepLinkQuery(params);
  return query.length > 0 ? `${basePath}?${query}` : basePath;
}

export function parseDeepLinkParams(
  search: string | URLSearchParams,
): DeepLinkParams {
  const searchParams =
    typeof search === "string"
      ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
      : search;

  const result: DeepLinkParams = {};

  const rawMode = searchParams.get("mode");
  if (rawMode === "explorer" || rawMode === "lab") {
    result.mode = rawMode;
  }

  const rawStage = searchParams.get("stage");
  if (rawStage !== null && rawStage.trim().length > 0) {
    const parsedStage = Number(rawStage.trim());
    if (Number.isFinite(parsedStage)) {
      result.stage = clampStage(parsedStage);
    }
  }

  const fromTerroir = normalizeNonEmpty(searchParams.get("fromTerroir"));
  if (fromTerroir !== undefined) {
    result.fromTerroir = fromTerroir;
  }

  const a = normalizeNonEmpty(searchParams.get("a"));
  if (a !== undefined) {
    result.a = a;
  }

  const b = normalizeNonEmpty(searchParams.get("b"));
  if (b !== undefined) {
    result.b = b;
  }

  return result;
}

export function switchLocalePreservingQuery(
  pathname: string,
  search: string,
  targetLocale: Locale,
): string {
  const trimmedPath = pathname.trim();
  const localePrefixRegex = /^\/(?:en|id)(?=\/|$)/;

  let nextPath: string;
  if (localePrefixRegex.test(trimmedPath)) {
    nextPath = trimmedPath.replace(localePrefixRegex, `/${targetLocale}`);
  } else if (trimmedPath === "" || trimmedPath === "/") {
    nextPath = `/${targetLocale}`;
  } else {
    const normalized = trimmedPath.startsWith("/") ? trimmedPath : `/${trimmedPath}`;
    nextPath = `/${targetLocale}${normalized}`;
  }

  const cleanSearch = search.startsWith("?") ? search.slice(1) : search;
  return cleanSearch.length > 0 ? `${nextPath}?${cleanSearch}` : nextPath;
}
