import { describe, expect, it } from "vitest";
import { contrastRatio, formatColor, parseColor, rgbToHsl, wcagRating } from "@/features/tools/transformations/color";
import {
  decodeBase64,
  decodeJwt,
  decodeUrl,
  encodeBase64,
  encodeUrl,
  formatXml,
  hashBytes,
  isoWeek,
  md5,
  minifyXml,
  parseTimestamp,
  parseUrl,
  uuidV4,
  uuidV7,
  uuidVersion,
  validateXml,
  zonedTimeToUtc,
} from "@/features/tools/transformations/dev";
import { boxShadowCss, convertCssUnit, gradientCss, minifyCss, minifyHtml } from "@/features/tools/transformations/web";

const utf8 = (s: string) => new TextEncoder().encode(s);

describe("Base64", () => {
  it("is UTF-8 safe and round-trips", () => {
    const text = "Zoë ✓ 日本 😀";
    expect(decodeBase64(encodeBase64(text)).text).toBe(text);
    expect(encodeBase64("hello")).toBe("aGVsbG8=");
  });
  it("supports URL-safe variants without padding", () => {
    const enc = encodeBase64("??>>", true);
    expect(enc).not.toMatch(/[+/=]/);
    expect(decodeBase64(enc).text).toBe("??>>");
  });
  it("rejects invalid input and flags binary data", () => {
    expect(() => decodeBase64("not base64!!")).toThrow();
    expect(decodeBase64("AAEC").isText).toBe(false);
  });
});

describe("URL encoding", () => {
  it("encodes components, URIs and form data", () => {
    expect(encodeUrl("a b&c/é", "component")).toBe("a%20b%26c%2F%C3%A9");
    expect(encodeUrl("https://x.com/a b", "uri")).toBe("https://x.com/a%20b");
    expect(encodeUrl("a b", "form")).toBe("a+b");
    expect(decodeUrl("a+b%26", "form")).toBe("a b&");
  });
  it("throws on malformed sequences", () => {
    expect(() => decodeUrl("%E0%A4%A", "component")).toThrow();
  });
  it("parses URL parts", () => {
    expect(parseUrl("https://user@example.com:8080/p/a?x=1&y=two#top")).toMatchObject({ host: "example.com", port: "8080", pathname: "/p/a", hash: "#top", params: [["x", "1"], ["y", "two"]] });
    expect(parseUrl("not a url")).toBeNull();
  });
});

describe("JWT decoding", () => {
  const header = encodeBase64(JSON.stringify({ alg: "HS256", typ: "JWT" }), true);
  const payload = encodeBase64(JSON.stringify({ sub: "123", name: "Zoë", exp: 1_000, iat: 500 }), true);
  const token = `${header}.${payload}.c2lnbmF0dXJl`;
  it("decodes header, payload and claims without verifying", () => {
    const d = decodeJwt(`Bearer ${token}`, 2_000_000);
    expect(d.header.alg).toBe("HS256");
    expect(d.payload.name).toBe("Zoë");
    expect(d.claims.find((c) => c.claim === "exp")?.status).toBe("expired");
  });
  it("explains malformed tokens", () => {
    expect(() => decodeJwt("abc")).toThrow(/three parts/);
    expect(() => decodeJwt("a.b.c.d.e")).toThrow(/JWE/);
    expect(() => decodeJwt(`${header}.bm90LWpzb24.sig`)).toThrow(/payload/);
  });
});

describe("UUIDs", () => {
  it("generates valid v4 and v7", () => {
    expect(uuidVersion(uuidV4())).toBe(4);
    expect(uuidVersion(uuidV7())).toBe(7);
  });
  it("v7 sorts by time", () => {
    const a = uuidV7(1_700_000_000_000);
    const b = uuidV7(1_700_000_000_001);
    expect(a < b).toBe(true);
    expect(a.startsWith("018bcfe5-6800")).toBe(true);
  });
});

describe("hashing", () => {
  it("matches known MD5 vectors", () => {
    expect(md5(utf8(""))).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(md5(utf8("The quick brown fox jumps over the lazy dog"))).toBe("9e107d9d372bb6826bd81d3542a419d6");
    expect(md5(utf8("a".repeat(1000)))).toBe("cabe45dcc9ae5b66ba86600cca6b8ba8");
  });
  it("matches known SHA vectors", async () => {
    expect(await hashBytes(utf8("abc"), "SHA-256")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(await hashBytes(utf8("abc"), "SHA-1")).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
  });
});

describe("time", () => {
  it("detects timestamp units by magnitude", () => {
    expect(parseTimestamp("1700000000")).toMatchObject({ unit: "seconds" });
    expect(parseTimestamp("1700000000000")?.unit).toBe("milliseconds");
    expect(parseTimestamp("1700000000000")?.date.toISOString()).toBe("2023-11-14T22:13:20.000Z");
    expect(parseTimestamp("abc")).toBeNull();
  });
  it("converts wall-clock time in a zone to UTC, including DST", () => {
    expect(zonedTimeToUtc("2024-07-01T12:00", "Europe/London").toISOString()).toBe("2024-07-01T11:00:00.000Z");
    expect(zonedTimeToUtc("2024-01-01T12:00", "Asia/Kolkata").toISOString()).toBe("2024-01-01T06:30:00.000Z");
  });
  it("computes ISO weeks", () => {
    expect(isoWeek(new Date("2021-01-03T00:00:00Z"))).toBe(53);
    expect(isoWeek(new Date("2024-12-30T00:00:00Z"))).toBe(1);
  });
});

describe("XML", () => {
  it("validates and formats XML", () => {
    expect(validateXml("<a><b></a>").ok).toBe(false);
    expect(formatXml('<?xml version="1.0"?><root a="1"><item>x &amp; y</item><empty/></root>').output).toBe('<?xml version="1.0"?>\n<root a="1">\n  <item>x &amp; y</item>\n  <empty/>\n</root>');
    expect(minifyXml("<a>\n  <b>1</b>\n</a>").output).toBe("<a><b>1</b></a>");
  });
});

describe("HTML & CSS minification", () => {
  it("minifies HTML but keeps <pre> and <script> intact", () => {
    const html = "<div>\n  <!-- note -->\n  <p>  Hi  </p>\n  <pre>  keep\n  this </pre>\n</div>";
    expect(minifyHtml(html, { removeComments: true, collapseWhitespace: true })).toBe("<div><p>Hi</p><pre>  keep\n  this </pre></div>");
  });
  it("keeps significant spaces between inline elements", () => {
    expect(minifyHtml("<p><b>a</b>  \n <i>b</i></p>", { removeComments: false, collapseWhitespace: true })).toBe("<p><b>a</b> <i>b</i></p>");
  });
  it("minifies CSS without breaking strings, urls or selectors", () => {
    const css = `/* c */\n.a  >  .b ,  .c:hover {\n  color : red ;\n  content: "a  ;  b";\n  background: url( "x y.png" );\n}\n@media (min-width: 600px) and (max-width: 900px) { .d { margin: 0 auto } }\n/*! license */`;
    expect(minifyCss(css)).toBe('.a>.b,.c:hover{color:red;content:"a  ;  b";background:url("x y.png")}@media (min-width:600px) and (max-width:900px){.d{margin:0 auto}}/*! license */');
  });
});

describe("CSS units & generators", () => {
  const ctx = { rootFontSize: 16, parentFontSize: 20, viewportWidth: 1440, viewportHeight: 900, percentBase: 400 };
  it("converts between units", () => {
    expect(convertCssUnit(24, "px", "rem", ctx)).toBe(1.5);
    expect(convertCssUnit(1, "in", "px", ctx)).toBe(96);
    expect(convertCssUnit(12, "pt", "px", ctx)).toBe(16);
    expect(convertCssUnit(2, "em", "px", ctx)).toBe(40);
    expect(convertCssUnit(50, "%", "px", ctx)).toBe(200);
    expect(convertCssUnit(144, "px", "vw", ctx)).toBe(10);
  });
  it("builds gradient and shadow CSS", () => {
    expect(gradientCss("linear", 90, [{ id: "b", color: "#000", position: 100 }, { id: "a", color: "#fff", position: 0 }])).toBe("linear-gradient(90deg, #fff 0%, #000 100%)");
    expect(boxShadowCss([{ id: "1", x: 0, y: 4, blur: 12, spread: 0, color: "#000000", opacity: 0.25, inset: false }])).toBe("0px 4px 12px 0px rgb(0 0 0 / 0.25)");
  });
});

describe("colour conversion", () => {
  it("parses many formats to the same colour", () => {
    const expected = { r: 255, g: 99, b: 71, a: 1 };
    expect(parseColor("#ff6347")).toEqual(expected);
    expect(parseColor("tomato")).toEqual(expected);
    expect(parseColor("rgb(255, 99, 71)")).toEqual(expected);
    expect(parseColor("rgb(255 99 71)")).toEqual(expected);
    expect(parseColor("hsl(9.1, 100%, 63.9%)")).toEqual(expected);
  });
  it("handles alpha and short hex", () => {
    expect(parseColor("#f008")).toEqual({ r: 255, g: 0, b: 0, a: 0.533 });
    expect(parseColor("rgba(0,0,0,50%)")?.a).toBe(0.5);
    expect(formatColor({ r: 0, g: 0, b: 0, a: 0.5 }).hex).toBe("#00000080");
  });
  it("converts to HSL and CMYK", () => {
    expect(rgbToHsl({ r: 0, g: 128, b: 128, a: 1 })).toEqual({ h: 180, s: 100, l: 25.1 });
    expect(formatColor(parseColor("#ffffff")!).cmyk).toBe("cmyk(0%, 0%, 0%, 0%)");
    expect(formatColor(parseColor("black")!).cmyk).toBe("cmyk(0%, 0%, 0%, 100%)");
  });
  it("rejects invalid colours", () => {
    expect(parseColor("#12")).toBeNull();
    expect(parseColor("rgb(1,2)")).toBeNull();
    expect(parseColor("notacolor")).toBeNull();
  });
  it("computes WCAG contrast", () => {
    expect(contrastRatio(parseColor("#000")!, parseColor("#fff")!)).toBe(21);
    expect(wcagRating(4.6)).toEqual({ aaNormal: true, aaLarge: true, aaaNormal: false, aaaLarge: true });
  });
});
