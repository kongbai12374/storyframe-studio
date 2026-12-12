import { it, expect, vi, afterEach } from "vitest";
import {
  fireEvent,
  render,
  screen,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import FlowStart from "./FlowStart";
import { api } from "./api";
vi.mock("./api", async (original) => ({
  ...(await original<typeof import("./api")>()),
  api: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it("creates a separate graph without enqueueing or replacing the source canvas", async () => {
  const dialog = HTMLDialogElement.prototype;
  Object.defineProperty(dialog, "showModal", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = true;
    },
  });
  Object.defineProperty(dialog, "close", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = false;
    },
  });
  const save = vi.fn().mockResolvedValue(undefined);
  vi.mocked(api)
    .mockResolvedValueOnce(
      ["image", "tts", "video", "llm"].map((service, i) => ({
        service,
        id: i + 1,
        model: "model",
        name: service,
        active: true,
      })),
    )
    .mockResolvedValueOnce({
      results: [{ name: "官方公开示例音色.wav", id: 5 }],
    })
    .mockResolvedValueOnce({ id: 77, revision: 1 })
    .mockResolvedValueOnce({});
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<FlowStart before={save} />} />
        <Route path="/creator/canvas/77" element={<h1>进入新项目</h1>} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText(/新建完整流程/));
  const submit = await screen.findByText(/创建画布并查看流程/);
  await waitFor(() => expect(submit.hasAttribute("disabled")).toBe(false));
  fireEvent.click(submit);
  await screen.findByText("进入新项目");
  expect(save).toHaveBeenCalledTimes(1);
  expect(vi.mocked(api).mock.calls.map((call) => call[0])).toEqual([
    "providers/",
    "assets/?kind=audio&limit=100",
    "canvases/",
    "canvases/77/",
  ]);
  expect(vi.mocked(api).mock.calls[3][2]).toMatchObject({
    revision: 1,
    document: { nodes: expect.any(Array), edges: expect.any(Array) },
  });
});
