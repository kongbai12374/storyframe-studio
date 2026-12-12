import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, key, type Page, type Asset } from "./api";
import { sample, storyFlow } from "./workflow";
import { ErrorBox } from "./components";
type Provider = {
  id: number;
  service: string;
  active: boolean;
  name: string;
  model: string;
};
export default function FlowStart({
  before,
  label = "新建完整流程",
}: {
  before?: () => Promise<void>;
  label?: string;
}) {
  const modal = useRef<HTMLDialogElement>(null),
    navigate = useNavigate();
  const [options, setOptions] = useState<Provider[]>([]),
    [voices, setVoices] = useState<Asset[]>([]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [title, setTitle] = useState("晴天来信");
  const [setup, set] = useState({
    story: sample,
    image: 0,
    tts: 0,
    video: 0,
    voice: 0,
    vertical: false,
    seconds: 10,
  });
  const draft = useRef<{ id: number; revision: number } | null>(null);
  async function open() {
    modal.current?.showModal();
    setBusy(true);
    setError("");
    try {
      const [services, files] = await Promise.all([
        api<Provider[]>("providers/"),
        api<Page<Asset>>("assets/?kind=audio&limit=100"),
      ]);
      const list = services.filter((p) => p.active);
      setOptions(list);
      setVoices(files.results);
      const pick = (role: string) =>
        list.find((p) => p.service === role && !p.model.includes("no_pic"))
          ?.id || 0;
      set((s) => ({
        ...s,
        image: pick("image"),
        tts: pick("tts"),
        video: pick("video"),
        voice:
          files.results.find((a) => a.name.includes("官方公开示例音色"))?.id ||
          0,
      }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function create() {
    setBusy(true);
    setError("");
    try {
      await before?.();
      const document = storyFlow(setup, key);
      if (!draft.current)
        draft.current = await api<{ id: number; revision: number }>(
          "canvases/",
          "POST",
          { name: title.trim() },
        );
      const { id, revision } = draft.current;
      await api("canvases/" + id + "/", "PUT", {
        name: title.trim(),
        document,
        revision,
      });
      draft.current = null;
      modal.current?.close();
      navigate("/creator/canvas/" + id + "?fit=1");
    } catch (e) {
      setError(
        (e as Error).message +
          (draft.current ? " · 已保留空白画布 #" + draft.current.id : ""),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button className="primary" type="button" onClick={open}>
        ＋ {label}
      </button>
      <dialog
        className="flow-dialog"
        ref={modal}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <div className="section-title">
            <h2>从故事到成片</h2>
            <button
              type="button"
              aria-label="关闭"
              disabled={busy}
              onClick={() => modal.current?.close()}
            >
              ×
            </button>
          </div>
          <p className="muted">
            新建独立画布，自动连接剧本、首帧、视频、配音、合成和预览。创建时不调用生成服务。
          </p>
          <label>
            作品名
            <input
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            故事梗概
            <textarea
              required
              maxLength={3000}
              rows={3}
              value={setup.story}
              onChange={(e) => set({ ...setup, story: e.target.value })}
            />
          </label>
          <div className="flow-fields">
            {(["image", "video", "tts"] as const).map((role) => (
              <label key={role}>
                {
                  { image: "首帧模型", video: "图生视频模型", tts: "配音模型" }[
                    role
                  ]
                }
                <select
                  required
                  value={setup[role] || ""}
                  onChange={(e) =>
                    set({ ...setup, [role]: Number(e.target.value) })
                  }
                >
                  <option value="">选择服务</option>
                  {options
                    .filter(
                      (p) => p.service === role && !p.model.includes("no_pic"),
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.model}
                      </option>
                    ))}
                </select>
              </label>
            ))}
            <label>
              参考音色
              <select
                required
                value={setup.voice || ""}
                onChange={(e) =>
                  set({ ...setup, voice: Number(e.target.value) })
                }
              >
                <option value="">选择已授权音频</option>
                {voices.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              画幅
              <select
                value={Number(setup.vertical)}
                onChange={(e) =>
                  set({ ...setup, vertical: e.target.value === "1" })
                }
              >
                <option value={0}>横屏 16∶9</option>
                <option value={1}>竖屏 9∶16</option>
              </select>
            </label>
            <label>
              时长
              <select
                value={setup.seconds}
                onChange={(e) =>
                  set({ ...setup, seconds: Number(e.target.value) })
                }
              >
                {[6, 10, 15, 20, 30].map((n) => (
                  <option key={n} value={n}>
                    {n} 秒
                  </option>
                ))}
              </select>
            </label>
          </div>
          <ErrorBox error={error} />
          {!busy && !options.some((p) => p.service === "llm") && (
            <p className="error">请先在服务配置启用剧本模型。</p>
          )}
          <p className="muted small">
            剧本使用已启用的默认语言模型。缺少音色时请先在素材库上传。执行时预计调用
            4 次生成服务，费用以供应商为准。
          </p>
          <button
            className="primary"
            disabled={
              busy ||
              !options.some((p) => p.service === "llm") ||
              !title.trim() ||
              !setup.story.trim()
            }
          >
            {busy ? "处理中…" : "创建画布并查看流程 →"}
          </button>
        </form>
      </dialog>
    </>
  );
}
