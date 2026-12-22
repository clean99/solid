// #5547: an action writes a signal beside a refresh() of an async memo. One
// render effect reads a memo over the written signal and a keyed projection of
// the refreshed answer, beside a sibling memo of that answer. The projection's
// pending reached the effect through the first memo; when the first memo
// re-derived to its new value while the refresh was still out it dropped its
// own pending, but the effect's propagated copy stayed, so the hold stayed
// blocked on a landed flight (F-1, F-2, F-9, D-31).
import { expect, test } from "vitest";
import {
  action,
  createMemo,
  createProjection,
  createRenderEffect,
  createRoot,
  createSignal,
  flush,
  refresh
} from "../src/index.js";

type List = { rows: { id: number }[]; total: number };

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>(r => (resolve = r));
  return { promise, resolve };
}

const tick = async () => {
  for (let i = 0; i < 4; i++) {
    flush();
    await new Promise(r => setTimeout(r, 0));
  }
};

test("#5547 an action write commits after refresh() when one effect reads a projection and a sibling memo", async () => {
  const asks: Array<{ resolve: (value: List) => void }> = [];
  const fetchList = () => new Promise<List>(resolve => asks.push({ resolve }));
  const gate = deferred<void>();
  const frames: string[] = [];
  let close!: () => Promise<unknown>;

  const dispose = createRoot(d => {
    const answer = createMemo(() => fetchList());
    const rows = createProjection(() => answer().rows, [], { key: "id" });
    const total = createMemo(() => answer().total);
    const [picked, setPicked] = createSignal([1]);
    const shown = createMemo(() => picked().filter(id => rows.some(r => r.id === id)));

    createRenderEffect(
      () => `picked=${shown().length} total=${total()}`,
      text => {
        frames.push(text);
      }
    );

    close = action(function* () {
      yield gate.promise;
      setPicked([]);
      refresh(answer);
    });

    return d;
  });

  flush();
  await tick();
  expect(asks.length).toBe(1);
  asks[0].resolve({ rows: [{ id: 1 }, { id: 2 }], total: 9 });
  await tick();
  expect(frames).toEqual(["picked=1 total=9"]);

  const done = close();
  await tick();
  gate.resolve();
  await tick();
  expect(asks.length).toBe(2);
  expect(frames).toEqual(["picked=1 total=9"]);

  asks[1].resolve({ rows: [{ id: 1 }, { id: 2 }], total: 9 });
  await tick();
  expect(frames.at(-1)).toBe("picked=0 total=9");
  for (const frame of frames) expect(["picked=1 total=9", "picked=0 total=9"]).toContain(frame);
  await done;
  expect(asks.length).toBe(2);
  dispose();
  flush();
});
