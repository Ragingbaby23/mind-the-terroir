import { describe, expect, it } from "vitest";
import {
  buildDeepLinkPath,
  parseDeepLinkParams,
  serializeDeepLinkQuery,
  switchLocalePreservingQuery,
  type DeepLinkParams,
} from "@/domain/deepLink";

describe("M5.1 · Deep-Link URL Serialization & Locale Switching", () => {
  it("round-trips all valid DeepLinkParams through serialize and parse", () => {
    const original: DeepLinkParams = {
      a: "co-fermentation",
      b: "infused-coffee",
      mode: "lab",
      stage: 3,
      fromTerroir: "aceh-gayo",
    };

    const query = serializeDeepLinkQuery(original);
    expect(query).not.toMatch(/^\?/);
    expect(query).toBe(
      "a=co-fermentation&b=infused-coffee&mode=lab&stage=3&fromTerroir=aceh-gayo",
    );

    expect(parseDeepLinkParams(query)).toEqual(original);
    expect(parseDeepLinkParams(`?${query}`)).toEqual(original);
    expect(parseDeepLinkParams(new URLSearchParams(query))).toEqual(original);
  });

  it("builds locale-prefixed deep-link paths cleanly", () => {
    expect(
      buildDeepLinkPath("en", "/compare", {
        a: "co-fermentation",
        b: "infused-coffee",
        mode: "lab",
      }),
    ).toBe("/en/compare?a=co-fermentation&b=infused-coffee&mode=lab");

    expect(
      buildDeepLinkPath("id", "process/anoxic", {
        mode: "explorer",
        stage: 0,
        fromTerroir: "yirgacheffe",
      }),
    ).toBe("/id/process/anoxic?mode=explorer&stage=0&fromTerroir=yirgacheffe");

    expect(buildDeepLinkPath("en", "/", {})).toBe("/en");
    expect(buildDeepLinkPath("id", "", { a: "   " })).toBe("/id");
  });

  it("omits undefined and empty values when serializing", () => {
    expect(
      serializeDeepLinkQuery({
        a: "",
        b: "   ",
        mode: undefined,
        stage: undefined,
        fromTerroir: "",
      }),
    ).toBe("");
  });

  it("sanitizes invalid query parameters and clamps stage to 0..5", () => {
    const parsedHigh = parseDeepLinkParams(
      "?mode=invalid&stage=99&fromTerroir=%20%20&a=anoxic&b=",
    );
    expect(parsedHigh).toEqual({
      stage: 5,
      a: "anoxic",
    });

    const parsedLow = parseDeepLinkParams("stage=-4&mode=lab");
    expect(parsedLow).toEqual({
      mode: "lab",
      stage: 0,
    });

    const parsedNonNumeric = parseDeepLinkParams("stage=abc&mode=explorer");
    expect(parsedNonNumeric).toEqual({
      mode: "explorer",
    });

    const parsedEmptyStage = parseDeepLinkParams("stage=&stage=");
    expect(parsedEmptyStage).toEqual({});
  });

  it("switches locale prefix while preserving existing query strings intact", () => {
    expect(
      switchLocalePreservingQuery(
        "/en/compare",
        "?a=co-fermentation&b=infused-coffee&mode=lab",
        "id",
      ),
    ).toBe("/id/compare?a=co-fermentation&b=infused-coffee&mode=lab");

    expect(
      switchLocalePreservingQuery(
        "/id/process/thermal-shock",
        "mode=lab&stage=2&fromTerroir=huila",
        "en",
      ),
    ).toBe("/en/process/thermal-shock?mode=lab&stage=2&fromTerroir=huila");

    expect(switchLocalePreservingQuery("/en", "", "id")).toBe("/id");
    expect(switchLocalePreservingQuery("/id", "?", "en")).toBe("/en");
  });
});
