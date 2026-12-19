// @vitest-environment happy-dom
import { describe, it, expect, vi } from "vitest";
import { choreography } from "../choreography";
import { classic, scale } from "../../lib/text-morph/plugins";
import type {
  MotionContext,
  RunContext,
  TorphPlugin,
} from "../../lib/text-morph/plugin";
import { wave } from "../wave";
import { blur } from "../blur";
import { mask } from "../mask";
import { rows } from "../rows";
import { squash } from "../squash";
import { dissolve } from "../dissolve";

const box = document.createElement("span");
const change = { from: "RED BLUE", to: "BLUE GREEN" };
const context = (fx: ReturnType<typeof choreography>) =>
  ({
    state: fx.read!(box, box.style, change),
  }) as MotionContext<NonNullable<typeof fx.idle>>;

describe("choreography", () => {
  it("defaults to Classic, including numeric slots and group claims", () => {
    const fx = choreography();
    expect(fx.claim).toBe(classic().claim);
    expect(fx.kinds?.digit?.slot).toBe(true);
    expect(fx.runs?.claim([], "exit")).toBe(false);
    expect(fx.animate?.text?.persist).toBeUndefined();
  });
  it("dispatches each phase only to its chosen plugin with private state", () => {
    const called: string[] = [];
    const make = (name: string): TorphPlugin<string> => {
      const record = (_: HTMLElement, ctx: MotionContext<string>) => {
        called.push(name + ctx.state);
      };
      return {
        name,
        read: () => name,
        animate: { text: { enter: record, persist: record, exit: record } },
      };
    };
    const fx = choreography({
      enter: make("a"),
      persist: make("b"),
      exit: make("c"),
    });
    const ctx = context(fx);
    for (const phase of ["enter", "persist", "exit"] as const)
      fx.animate!.text![phase]!(box, ctx);
    expect(called).toEqual(["aa", "bb", "cc"]);
  });
  it("keeps one segmentation and Torph timing even with several effects", () => {
    const owner = rows();
    const fx = choreography({
      enter: wave(),
      persist: owner,
      exit: dissolve(),
    });
    expect(fx.whole).toBe(owner.whole);
    expect(fx.kinds?.row?.persist).toBeTypeOf("function");
    expect(fx.ease).toBeUndefined();
    expect(fx.letters).toBe(true);
  });
  it("reads, prepares and releases a reused instance once per root", () => {
    const read = vi.fn(() => ({ token: 42 }));
    const prepare = vi.fn();
    const teardown = vi.fn();
    const p = { name: "p", read, prepare, teardown, css: ".p{}" };
    const fx = choreography({ enter: p, exit: p, decorate: [p, p] });
    const ctx = context(fx);
    fx.prepare!(box, ctx.state);
    fx.teardown!(box);
    expect(read).toHaveBeenCalledOnce();
    expect(prepare).toHaveBeenCalledExactlyOnceWith(box, { token: 42 });
    expect(teardown).toHaveBeenCalledOnce();
    expect(fx.css).toBe(".p{}");
    expect(context(fx).state.get(p)).not.toBe(ctx.state.get(p));
  });
  it("passes only the persist plugin's state to the path planner", () => {
    const plan = vi.fn();
    const moving = { name: "path", read: () => 27, plan, joinRuns: false };
    const entering = { name: "other", plan: vi.fn() };
    const fx = choreography({ enter: entering, persist: moving });
    const wrapped = fx as typeof fx & { plan: typeof plan; joinRuns: boolean };
    const include = vi.fn();
    wrapped.plan([box], { ...context(fx), include });
    expect(plan).toHaveBeenCalledWith([box], { state: 27, include });
    expect(entering.plan).not.toHaveBeenCalled();
    expect(wrapped.joinRuns).toBe(false);
  });
  it("dispatches run claims and hooks by side", () => {
    const enter = vi.fn(),
      exit = vi.fn();
    const fx = choreography({
      enter: { name: "a", idle: 3, runs: { claim: () => true, enter } },
      exit: { name: "b", idle: 8, runs: { claim: () => false, exit } },
    });
    const ctx = { state: context(fx).state } as RunContext<
      NonNullable<typeof fx.idle>
    >;
    expect(fx.runs!.claim([], "enter")).toBe(true);
    expect(fx.runs!.claim([], "exit")).toBe(false);
    fx.runs!.enter!([box], ctx);
    expect(enter).toHaveBeenCalledWith([box], { state: 3 });
    expect(exit).not.toHaveBeenCalled();
  });
  it("stacks decorations without running their own motion", async () => {
    const events: number[] = [];
    const motion = vi.fn();
    const make = (idle: number): TorphPlugin<number> => ({
      name: "d",
      idle,
      animate: { text: { enter: motion } },
      decorate: {
        text: {
          enter: (_, ctx) => {
            events.push(ctx.state);
            return Promise.resolve();
          },
        },
      },
    });
    const fx = choreography({ decorate: [make(1), make(2)] });
    await fx.decorate!.text!.enter!(box, context(fx));
    expect(events).toEqual([1, 2]);
    expect(motion).not.toHaveBeenCalled();
  });
  it("retains a text mask and a wildcard decorator", () => {
    const fx = choreography({
      enter: mask(),
      persist: squash(),
      decorate: [
        scale(),
        { name: "all", decorate: { "*": { exit: vi.fn() } } },
      ],
    });
    expect(fx.animate?.text?.slot).toBe(true);
    expect(fx.decorate?.["*"]?.exit).toBeTypeOf("function");
    expect(fx.decorate?.text?.enter).toBeTypeOf("function");
  });
  it("identifies phase and option changes in wrappers", () => {
    const key = choreography({ enter: blur() }).key;
    expect(key).toBe(choreography({ enter: blur() }).key);
    expect(key).not.toBe(choreography({ exit: blur() }).key);
    expect(key).not.toBe(choreography({ enter: blur({ amount: "1em" }) }).key);
  });
  it("preserves mask metadata without requiring an animation hook", () => {
    for (const phase of ["enter", "persist", "exit"]) {
      const fx = choreography({
        [phase]: {
          name: "window",
          animate: { text: { slot: true, ink: "Å" } },
        },
      });
      expect(fx.animate?.text).toMatchObject({ slot: true, ink: "Å" });
    }
  });
  it("distinguishes reused instances from identical independent instances", () => {
    const p = wave();
    expect(choreography({ enter: p, exit: p }).key).not.toBe(
      choreography({ enter: wave(), exit: wave() }).key,
    );
    const q = wave();
    expect(choreography({ enter: q, exit: q }).key).toBe(
      choreography({ enter: p, exit: p }).key,
    );
  });
  it("releases later plugins when teardown throws", () => {
    const report = vi.fn(),
      teardown = vi.fn();
    vi.stubGlobal("reportError", report);
    try {
      const error = Error("teardown");
      const fx = choreography({
        enter: {
          name: "bad",
          teardown() {
            throw error;
          },
        },
        exit: { name: "clean", teardown },
      });
      fx.teardown!(box);
      expect(teardown).toHaveBeenCalledOnce();
      expect(report).toHaveBeenCalledWith(error);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("waits for other decorations before reporting a failure", async () => {
    let release!: () => void;
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    const failed = vi.fn();
    const fx = choreography({
      decorate: [
        {
          name: "reject",
          decorate: { text: { enter: () => Promise.reject(Error("broken")) } },
        },
        { name: "delay", decorate: { text: { enter: () => slow } } },
      ],
    });
    const done = Promise.resolve(
      fx.decorate!.text!.enter!(box, context(fx)),
    ).catch(failed);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(failed).not.toHaveBeenCalled();
    release();
    await done;
    expect(failed).toHaveBeenCalledWith(Error("broken"));
  });
  it("keeps background animations out of the list of finite effects", () => {
    const animation = (endTime: number) =>
      ({ effect: { getComputedTiming: () => ({ endTime }) } }) as Animation;
    const finite = animation(10),
      loop = animation(Infinity);
    const ambient = {
      name: "ambient",
      decorate: { text: { enter: () => [loop] } },
    };
    const flash = {
      name: "flash",
      decorate: { text: { enter: () => [finite] } },
    };
    for (const decorate of [ambient, [ambient, flash]]) {
      const fx = choreography({ decorate });
      expect(fx.decorate!.text!.enter!(box, context(fx))).toEqual(
        Array.isArray(decorate) ? [finite] : [],
      );
    }
  });
});
