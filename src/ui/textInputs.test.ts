import { beforeEach, describe, expect, it, vi } from "vitest";
import { InlineTextEditor } from "../canvas/InlineTextEditor";
import { generateAltText } from "../export/altText";
import { TextField } from "../panels/fields";
import { createDesignSnapshot, designStateFromSnapshot } from "../project/schema";
import {
  createStarterState,
  resetEditorForTests,
  resumeHistory,
  useEditorStore,
} from "../state/store";
import { TEXT_LIMITS, type TextLayer } from "../state/types";

// There is no DOM here. The components run as plain functions so that their
// real event handlers can be called with a stand-in text box. A browser's own
// maxlength handling is not simulated.
type Handler = (event: unknown) => void;
const dom = vi.hoisted(() => ({ handlers: new Map<string, (event: unknown) => void>() }));

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useEffect: () => undefined,
  useRef: (current: unknown) => ({ current }),
  useState: (initial: unknown) => [initial, () => undefined],
}));
vi.mock("../hooks/useDomEvents", () => ({
  useDomEvents: (bindings: ReadonlyArray<readonly [string, Handler]>) => {
    for (const [name, handler] of bindings) dom.handlers.set(name, handler);
    return { current: null };
  },
}));
// Measuring text needs a real canvas.
vi.mock("../render/textFit", () => ({ fittedFontSize: () => 40 }));

type Role = keyof typeof TEXT_LIMITS;
type Path = "panel" | "canvas" | "inspector";

/** What the Design panel fields accept, which can be less than a layer holds. */
const PANEL_LIMITS: Record<Role, number> = { title: 80, subtitle: 120, kicker: 40 };
const FULL = `${"A".repeat(76)}TAIL`;
const store = () => useEditorStore.getState();
const steps = () => useEditorStore.temporal.getState().pastStates.length;

function layerFor(role: Role): TextLayer {
  const layer = store().layers.find((l) => l.role === role);
  if (layer?.type !== "text") throw new Error(`no ${role} layer`);
  return layer;
}

/** Opens one input on the current text and returns ways to act on it. */
function open(path: Path, role: Role = "title") {
  const layer = layerFor(role);
  const el = {
    value: layer.text,
    selectionStart: 0,
    selectionEnd: 0,
    setSelectionRange(start: number, end: number) {
      el.selectionStart = start;
      el.selectionEnd = end;
    },
  };
  const host = { value: el.value, shadowRoot: { querySelector: () => el } };
  dom.handlers.clear();
  const canvas = (
    path === "canvas" ? InlineTextEditor({ layer, scale: 1 }).props : {}
  ) as Record<string, Handler | undefined>;
  if (path !== "canvas") {
    const setters = { title: store().setTitle, subtitle: store().setSubtitle, kicker: store().setKicker };
    TextField({
      label: role,
      value: layer.text,
      maxLength: (path === "panel" ? PANEL_LIMITS : TEXT_LIMITS)[role],
      multiline: path === "inspector",
      onChange: (text) =>
        path === "inspector" ? store().updateLayer(layer.id, { text }) : setters[role](text),
    });
  }
  const names = {
    input: ["onChange", path === "panel" ? "calciteInputTextInput" : "calciteTextAreaInput"],
    compositionstart: ["onCompositionStart", "compositionstart"],
    compositionend: ["onCompositionEnd", "compositionend"],
    blur: ["onBlur", "focusout"],
  } as const;
  const fire = (kind: keyof typeof names): void => {
    const [canvasName, hostName] = names[kind];
    if (path === "canvas") {
      canvas[canvasName]?.({ target: el, currentTarget: el });
    } else {
      host.value = el.value;
      dom.handlers.get(hostName)?.({ target: host, currentTarget: host });
    }
  };
  return {
    el,
    host,
    fire,
    /** Replaces start..end with text, as typing, pasting or deleting does. */
    edit(start: number, end: number, text: string) {
      el.value = el.value.slice(0, start) + text + el.value.slice(end);
      el.setSelectionRange(start + text.length, start + text.length);
      fire("input");
    },
  };
}

beforeEach(() => {
  resetEditorForTests();
  useEditorStore.setState(createStarterState());
  store().setTitle(FULL);
  useEditorStore.temporal.getState().clear();
});

describe.each<Path>(["panel", "canvas", "inspector"])("typing at the limit in the %s", (path) => {
  it("rejects an insertion and leaves the text and history alone", () => {
    const { doc, layers } = store();
    const input = open(path);
    input.edit(40, 40, "X");
    resumeHistory();
    expect(store().doc.title).toBe(FULL);
    expect(layerFor("title").text).toBe(FULL);
    expect(store().doc).toBe(doc);
    expect(store().layers).toBe(layers);
    expect(steps()).toBe(0);
    expect(input.el.value).toBe(FULL);
    if (path !== "canvas") expect(input.host.value).toBe(FULL);
    expect(input.el.selectionEnd).toBe(40);
  });

  it("replaces one selected character", () => {
    open(path).edit(40, 41, "X");
    expect(store().doc.title).toBe(`${"A".repeat(40)}X${"A".repeat(35)}TAIL`);
  });

  it("keeps the unselected suffix of an oversized paste", () => {
    open(path).edit(40, 45, "0123456789");
    expect(store().doc.title).toBe(`${"A".repeat(40)}01234${"A".repeat(31)}TAIL`);
  });

  it("deletes, and rejects a paste at the end", () => {
    open(path).edit(80, 80, "more");
    expect(store().doc.title).toBe(FULL);
    open(path).edit(39, 40, "");
    expect(store().doc.title).toBe(`${"A".repeat(75)}TAIL`);
  });

  it("never splits a character", () => {
    store().setTitle(FULL.slice(1));
    open(path).edit(40, 40, "😀");
    expect(store().doc.title).toBe(FULL.slice(1));
    store().setTitle(FULL.slice(3));
    open(path).edit(40, 40, "😀😀");
    expect(store().doc.title).toBe(`${"A".repeat(40)}😀${"A".repeat(33)}TAIL`);
  });

  it("waits for composed text to finish, then keeps the suffix", () => {
    store().setTitle(FULL.slice(1));
    const input = open(path);
    input.fire("compositionstart");
    input.edit(40, 40, "に");
    input.edit(40, 41, "にほん");
    // Changing the box at this point would cancel the composition.
    expect(input.el.value).toHaveLength(82);
    expect(store().doc.title).toMatch(/TAIL$/);
    input.fire("compositionend");
    expect(store().doc.title).toBe(`${"A".repeat(40)}に${"A".repeat(35)}TAIL`);
    expect(input.el.value).toBe(store().doc.title);
  });

  it("undoes and redoes an edit made at the limit", () => {
    open(path).edit(40, 41, "X");
    resumeHistory();
    const edited = store().doc.title;
    expect(edited).toMatch(/TAIL$/);
    expect(steps()).toBe(1);
    useEditorStore.temporal.getState().undo();
    expect(store().doc.title).toBe(FULL);
    useEditorStore.temporal.getState().redo();
    expect(store().doc.title).toBe(edited);
  });
});

describe.each([
  ["subtitle", 200],
  ["kicker", 80],
] as const)("a %s of %i units, longer than its panel field accepts", (role, length) => {
  const textOf = (size: number) => `${"b".repeat(size - 4)}TAIL`;
  const full = textOf(length);
  const load = (text: string): void => {
    store()[role === "subtitle" ? "setSubtitle" : "setKicker"](text);
    store().applyTemplate("footer-dark");
  };
  beforeEach(() => load(full));

  it("takes a composed replacement of the same length", () => {
    const input = open("panel", role);
    input.fire("compositionstart");
    input.edit(10, 11, "に");
    input.fire("compositionend");
    expect(store().doc[role]).toBe(`${full.slice(0, 10)}に${full.slice(11)}`);
    expect(input.el.value).toBe(store().doc[role]);
  });

  it("takes deletions and shorter replacements", () => {
    open("panel", role).edit(10, 14, "XY");
    expect(store().doc[role]).toBe(`${full.slice(0, 10)}XY${full.slice(14)}`);
    open("panel", role).edit(10, 12, "");
    expect(store().doc[role]).toBe(`${full.slice(0, 10)}${full.slice(14)}`);
  });

  it("never grows, and keeps the text around the edit", () => {
    open("panel", role).edit(10, 10, "X");
    expect(store().doc[role]).toBe(full);
    open("panel", role).edit(10, 12, "😀😀");
    expect(store().doc[role]).toBe(`${full.slice(0, 10)}😀${full.slice(12)}`);
  });

  it("measures composed text against where it started", () => {
    const over = textOf(PANEL_LIMITS[role] + 1);
    load(over);
    const input = open("panel", role);
    input.fire("compositionstart");
    // This step alone is within the limit; committing it would lower the cap.
    input.edit(10, 13, "に");
    expect(store().doc[role]).toBe(over);
    input.edit(10, 11, "にほん");
    input.fire("compositionend");
    expect(store().doc[role]).toBe(`${over.slice(0, 10)}にほん${over.slice(13)}`);
  });
});

describe("linked text", () => {
  it.each(["subtitle", "kicker"] as const)("keeps the end of a full %s", (role) => {
    const full = `${"b".repeat(TEXT_LIMITS[role] - 4)}TAIL`;
    store()[role === "subtitle" ? "setSubtitle" : "setKicker"](full);
    store().applyTemplate("footer-dark");
    for (const path of ["canvas", "inspector"] as const) {
      open(path, role).edit(10, 10, "X");
      expect(store().doc[role]).toBe(full);
      expect(layerFor(role).text).toBe(full);
    }
  });

  it("carries the whole title through a layout change, a saved project and alt text", () => {
    open("canvas").edit(40, 40, "X");
    store().applyTemplate("browser");
    expect(layerFor("title").text).toBe(FULL);
    const reopened = designStateFromSnapshot(createDesignSnapshot(store()));
    expect(reopened.doc.title).toBe(FULL);
    expect(generateAltText(reopened.doc, reopened.layers)).toContain(`"${FULL}"`);
  });

  it("closes the undo step on leaving a field whose last keystroke was rejected", () => {
    const input = open("panel");
    input.edit(40, 41, "X");
    input.edit(40, 40, "Y");
    input.fire("blur");
    expect(steps()).toBe(1);
    store().setBackgroundColor("#123456");
    expect(steps()).toBe(2);
  });
});
