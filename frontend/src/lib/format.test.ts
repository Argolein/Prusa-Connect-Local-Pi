import { describe, expect, it } from "vitest";
import {
  formatBytes,
  formatDuration,
  formatHeight,
  formatPercent,
  formatTemp,
} from "./format";

describe("formatDuration", () => {
  it("returns em dash for invalid input", () => {
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(undefined)).toBe("—");
    expect(formatDuration(-1)).toBe("—");
    expect(formatDuration(NaN)).toBe("—");
  });
  it("formats seconds", () => {
    expect(formatDuration(0)).toBe("0s");
    expect(formatDuration(45)).toBe("45s");
  });
  it("formats minutes and seconds", () => {
    expect(formatDuration(75)).toBe("1m 15s");
  });
  it("formats hours", () => {
    expect(formatDuration(3600 * 2 + 60 * 5)).toBe("2h 5m");
  });
  it("formats days", () => {
    expect(formatDuration(86400 + 3600 * 3 + 60 * 2)).toBe("1d 3h 2m");
  });
});

describe("formatBytes", () => {
  it("handles small numbers", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(999)).toBe("999 B");
  });
  it("formats kB and MB", () => {
    expect(formatBytes(1500)).toMatch(/kB$/);
    expect(formatBytes(2 * 1024 * 1024)).toMatch(/MB$/);
  });
  it("returns em dash for null", () => {
    expect(formatBytes(null)).toBe("—");
  });
});

describe("formatPercent", () => {
  it("formats with digits", () => {
    expect(formatPercent(50)).toBe("50.0%");
    expect(formatPercent(50, 0)).toBe("50%");
  });
  it("returns em dash for null", () => {
    expect(formatPercent(null)).toBe("—");
  });
});

describe("formatTemp", () => {
  it("formats with one decimal and unit", () => {
    expect(formatTemp(60.123)).toBe("60.1°C");
    expect(formatTemp(0)).toBe("0.0°C");
  });
  it("returns em dash for null", () => {
    expect(formatTemp(null)).toBe("—");
  });
});

describe("formatHeight", () => {
  it("formats with two decimals and unit", () => {
    expect(formatHeight(1.2345)).toBe("1.23 mm");
  });
});
