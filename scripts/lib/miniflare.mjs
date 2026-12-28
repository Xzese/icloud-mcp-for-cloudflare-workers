import { Miniflare, convertV4MiniflareOptions } from "miniflare";

// Keep fixture overrides and local persistence in one options format.
export function createMiniflare(options) {
  return new Miniflare(convertV4MiniflareOptions(options));
}

export function updateMiniflare(worker, options) {
  return worker.setOptions(convertV4MiniflareOptions(options));
}
