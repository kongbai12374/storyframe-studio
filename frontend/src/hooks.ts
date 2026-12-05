import { useCallback, useEffect, useState } from "react";
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setError("");
    loader()
      .then((v) => {
        if (live) setData(v);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [...deps, tick]);
  return { data, error, reload: () => setTick((x) => x + 1), setData };
}
export function usePoll<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true,
      timer: ReturnType<typeof setTimeout>,
      failures = 0;
    async function run() {
      try {
        const d = await loader();
        if (live) {
          setData(d);
          setError("");
          failures = 0;
        }
      } catch (e) {
        if (live) {
          setError((e as Error).message);
          failures++;
        }
      } finally {
        if (live)
          timer = setTimeout(
            run,
            document.hidden ? 15000 : Math.min(3000 * 2 ** failures, 30000),
          );
      }
    }
    run();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, deps);
  return { data, error };
}
export const NAV_COLLAPSED_KEY = "sf.nav.collapsed";
export const PALETTE_COLLAPSED_KEY = "sf.canvas.palette.collapsed";
export const PROPS_COLLAPSED_KEY = "sf.canvas.props.collapsed";
const TOGGLE_EVENT = "sf:toggle";
function readToggle(key: string, fallback: boolean) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === "1";
  } catch {
    return fallback;
  }
}
/** 记住在本机的开关状态；同一个 key 的所有组件保持同步。 */
export function usePersistentToggle(key: string, fallback = false) {
  const [value, setValue] = useState(() => readToggle(key, fallback));
  useEffect(() => {
    const sync = (e: Event) => {
      const detail = (e as CustomEvent<{ key: string; value: boolean }>).detail;
      if (detail?.key === key) setValue(detail.value);
    };
    const storage = (e: StorageEvent) => {
      if (e.key === key) setValue(readToggle(key, fallback));
    };
    window.addEventListener(TOGGLE_EVENT, sync);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener(TOGGLE_EVENT, sync);
      window.removeEventListener("storage", storage);
    };
  }, [key, fallback]);
  const set = useCallback(
    (next: boolean) => {
      try {
        localStorage.setItem(key, next ? "1" : "0");
      } catch {
        /* 隐私模式下不保存，仅本次生效 */
      }
      setValue(next);
      window.dispatchEvent(
        new CustomEvent(TOGGLE_EVENT, { detail: { key, value: next } }),
      );
    },
    [key],
  );
  return [value, set] as const;
}
