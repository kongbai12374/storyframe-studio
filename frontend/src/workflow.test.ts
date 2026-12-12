import { it, expect } from "vitest";
import { arrange, storyFlow, sample } from "./workflow";
const setup = {
  story: sample,
  image: 23,
  video: 21,
  tts: 19,
  voice: 4,
  vertical: false,
  seconds: 10,
};
function flow() {
  let id = 0;
  return storyFlow(setup, () => String(++id));
}
it("connects all six nodes to the result and keeps audio and video in sync", () => {
  const d = flow();
  expect(d.nodes).toHaveLength(6);
  expect(d.edges).toHaveLength(7);
  const seen = new Set([d.nodes[5].id]);
  for (const e of d.edges.slice().reverse())
    if (seen.has(e.target)) seen.add(e.source);
  expect(seen.size).toBe(6);
  expect(d.nodes[2].data.seconds).toBe(d.nodes[4].data.seconds);
  expect(d.nodes[3].data.entity_id).toBe(4);
  expect(d.nodes[3].data.text).toBe("");
});
it("arranges without changing node data or edges", () => {
  const a = flow(),
    b = arrange(a);
  expect(a.edges).toEqual(b.edges);
  expect(a.nodes.map((n) => n.data)).toEqual(b.nodes.map((n) => n.data));
  for (const e of b.edges)
    expect(b.nodes.find((n) => n.id === e.source)!.position.x).toBeLessThan(
      b.nodes.find((n) => n.id === e.target)!.position.x,
    );
  a.edges.push({ id: "bad", source: "6", target: "1" });
  expect(() => arrange(a)).toThrow();
});
