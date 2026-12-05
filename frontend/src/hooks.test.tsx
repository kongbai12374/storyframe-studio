import { it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { usePoll, usePersistentToggle } from "./hooks";
it("clears polling timer when leaving page", async () => {
  vi.useFakeTimers();
  const loader = vi.fn().mockResolvedValue({ ok: true });
  const { unmount } = renderHook(() => usePoll(loader));
  await act(async () => {
    await Promise.resolve();
  });
  expect(loader).toHaveBeenCalledTimes(1);
  unmount();
  await act(async () => {
    vi.advanceTimersByTime(30000);
  });
  expect(loader).toHaveBeenCalledTimes(1);
  vi.useRealTimers();
});
it("remembers toggles and keeps hooks with the same key in sync", () => {
  localStorage.clear();
  const a = renderHook(() => usePersistentToggle("sf.test", false));
  const b = renderHook(() => usePersistentToggle("sf.test", false));
  expect(a.result.current[0]).toBe(false);
  act(() => a.result.current[1](true));
  expect(a.result.current[0]).toBe(true);
  expect(b.result.current[0]).toBe(true);
  expect(localStorage.getItem("sf.test")).toBe("1");
  const c = renderHook(() => usePersistentToggle("sf.test", false));
  expect(c.result.current[0]).toBe(true);
});
