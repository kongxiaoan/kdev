import * as fs from "node:fs";
import * as path from "node:path";
import { isMap, isSeq, parseDocument } from "yaml";

/** A declarative change to a platform's build files (docs/TEMPLATES.md §8.1). */
export type Edit =
  | { file: string; type: "line"; line: string; after?: string; keep?: boolean }
  | { file: string; type: "yaml"; set: string[]; value: unknown; keep?: boolean }
  | { file: string; type: "yaml"; append: string[]; value: unknown; keep?: boolean }
  | { file: string; type: "json"; set: string[]; value: unknown; keep?: boolean };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function read(base: string, e: Edit): string {
  const file = path.join(base, e.file);
  if (!fs.existsSync(file)) throw new Error(`${e.file} not found in ${base}`);
  return fs.readFileSync(file, "utf8");
}

/** Throws if an edit can't be applied, without changing anything. */
export function checkEdit(base: string, e: Edit): void {
  const text = read(base, e);
  if (e.type === "line" && e.after && !text.split("\n").some((l) => l.includes(e.after!)) && !hasLine(text, e.line)) {
    throw new Error(`${e.file}: can't find "${e.after}" to add "${e.line.trim()}" after it. Add the line by hand, then run the command again.`);
  }
  if (e.type === "json") JSON.parse(text);
  if (e.type === "yaml") {
    const doc = parseDocument(text);
    if (doc.errors.length) throw new Error(`${e.file}: ${doc.errors[0].message}`);
  }
}

const hasLine = (text: string, line: string) => text.split("\n").some((l) => l.trim() === line.trim());

/** Applies an edit; does nothing if it's already applied. */
export function applyEdit(base: string, e: Edit): void {
  const file = path.join(base, e.file);
  const text = read(base, e);
  if (e.type === "line") {
    if (hasLine(text, e.line)) return;
    const lines = text.split("\n");
    if (e.after) {
      const i = lines.findIndex((l) => l.includes(e.after!));
      if (i < 0) throw new Error(`${e.file}: can't find "${e.after}"`);
      lines.splice(i + 1, 0, e.line);
    } else {
      if (lines[lines.length - 1] === "") lines.splice(lines.length - 1, 0, e.line);
      else lines.push(e.line);
    }
    fs.writeFileSync(file, lines.join("\n"));
    return;
  }
  if (e.type === "json") {
    const json = JSON.parse(text);
    let node = json;
    for (const key of e.set.slice(0, -1)) node = node[key] ??= {};
    node[e.set[e.set.length - 1]] = e.value;
    fs.writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
    return;
  }
  const doc = parseDocument(text);
  if ("set" in e) {
    doc.setIn(e.set, doc.createNode(e.value));
  } else {
    const seq = doc.getIn(e.append, true);
    if (isSeq(seq)) {
      if (!seq.items.some((item) => same(toJS(item), e.value))) seq.add(doc.createNode(e.value));
    } else {
      doc.setIn(e.append, doc.createNode([e.value]));
    }
  }
  fs.writeFileSync(file, String(doc));
}

/** Undoes an edit made by applyEdit. Edits marked keep are left alone. */
export function revertEdit(base: string, e: Edit): void {
  if (e.keep) return;
  const file = path.join(base, e.file);
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, "utf8");
  if (e.type === "line") {
    fs.writeFileSync(file, text.split("\n").filter((l) => l.trim() !== e.line.trim()).join("\n"));
    return;
  }
  if (e.type === "json") {
    const json = JSON.parse(text);
    let node = json;
    for (const key of e.set.slice(0, -1)) node = node?.[key];
    if (node && typeof node === "object") delete node[e.set[e.set.length - 1]];
    fs.writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
    return;
  }
  const doc = parseDocument(text);
  if ("set" in e) {
    doc.deleteIn(e.set);
    // Drop a parent map the edit left empty (e.g. `packages:` with no packages).
    const parent = e.set.slice(0, -1);
    const node = parent.length ? doc.getIn(parent, true) : undefined;
    if (isMap(node) && node.items.length === 0) doc.deleteIn(parent);
  } else {
    const seq = doc.getIn(e.append, true);
    if (isSeq(seq)) {
      const i = seq.items.findIndex((item) => same(toJS(item), e.value));
      if (i >= 0) seq.delete(i);
    }
  }
  fs.writeFileSync(file, String(doc));
}

function toJS(item: unknown): unknown {
  return item && typeof item === "object" && "toJSON" in item ? (item as { toJSON(): unknown }).toJSON() : item;
}
