import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, Asset, Page, Script, key } from "../api";
import { useLoad } from "../hooks";
import { Heading, ErrorBox } from "../components";
import LocalCompose from "./LocalCompose";
import ShotPlan from "./ShotPlan";
import VideoStitch from "./VideoStitch";
type Provider = {
  id: number;
  name: string;
  model: string;
  service: string;
  active: boolean;
};
export default function ApiVideoForm() {
  const [mode, setMode] = useState("api"),
    [selectedScript, setSelectedScript] = useState(""),
    [prompt, setPrompt] = useState(""),
    [provider, setProvider] = useState(""),
    [images, setImages] = useState<number[]>([]),
    [audios, setAudios] = useState<number[]>([]),
    [seconds, setSeconds] = useState(5),
    [size, setSize] = useState("768p竖"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const nav = useNavigate(),
    [params] = useSearchParams();
  const providers = useLoad(() => api<Provider[]>("providers/"));
  const scripts = useLoad(() => api<Page<Script>>("scripts/?limit=100"));
  const assets = useLoad(() =>
    api<Page<Asset>>("assets/?kind=image&limit=100"),
  );
  const audioAssets = useLoad(() => api<Page<Asset>>("assets/?kind=audio&limit=100"));
  const choices =
    providers.data?.filter((p) => p.service === "video" && p.active) || [];
  const tail = Number(params.get("tail"));
  const selected = scripts.data?.results.find(s => s.id === Number(selectedScript));
  useEffect(() => {
    if (Number.isSafeInteger(tail) && tail > 0) {
      setImages([tail]);
      setPrompt("从参考图 1 的姿态和构图自然续拍，保持人物外貌、光线和动作方向一致。");
    }
  }, [tail]);
  function useScript(id: string) {
    setSelectedScript(id);
    const s = scripts.data?.results.find((s) => s.id === Number(id));
    if (s)
      setPrompt(
        (
          s.title +
          "\n" +
          s.synopsis +
          "\n" +
          s.scenes.map((x) => x.description + " " + x.dialogue).join("\n")
        ).slice(0, 4000),
      );
  }
  useEffect(() => {
    if (scripts.data && params.get("script")) useScript(params.get("script")!);
  }, [scripts.data]);
  return (
    <>
      <div className="studio-tabs" aria-label="视频制作模式">
        <button
          className={mode === "api" ? "primary" : ""}
          onClick={() => setMode("api")}
        >
          AI 视频
        </button>
        <button
          className={mode === "local" ? "primary" : ""}
          onClick={() => setMode("local")}
        >
          图片与字幕合成
        </button>
        <button className={mode === "stitch" ? "primary" : ""} onClick={() => setMode("stitch")}>
          视频拼接
        </button>
      </div>
      {mode === "stitch" ? (
        <VideoStitch />
      ) : mode === "local" ? (
        <LocalCompose />
      ) : (
        <>
          <Heading
            title="视频工作室"
            subtitle="从剧本选取分镜，或直接输入画面描述。支持参考图片和音频。"
          />
          <ErrorBox
            error={error || providers.error || scripts.error || assets.error}
          />
          <div className="panel compose-panel">
            <h2>镜头设置</h2>
            {!choices.length && (
              <p className="error">
                尚未配置视频生成API。
                <Link to="/settings">前往个人与API配置添加 →</Link>
              </p>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError("");
                try {
                  const j = await api<{ id: number }>("jobs/", "POST", {
                    kind: "video_api",
                    provider_id: Number(provider),
                    prompt,
                    seconds,
                    size,
                    image_ids: images,
                    audio_ids: audios,
                    idempotency_key: key(),
                  });
                  nav("/jobs/" + j.id);
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                视频 API 服务
                <select
                  required
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                >
                  <option value="">请选择自己的供应商配置</option>
                  {choices.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.model}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                从剧本提取提示词（可选）
                <select
                  value={selectedScript}
                  onChange={(e) => useScript(e.target.value)}
                >
                  <option value="">手动输入提示词</option>
                  {scripts.data?.results.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>
              {selected && <ShotPlan script={selected} apply={(text,duration,image,audio)=>{
                setPrompt(text);
                setSeconds(duration);
                setImages(Array.from(new Set([...(tail>0 && images.includes(tail)?[tail]:[]), ...(image?[image]:[])])));
                setAudios(audio?[audio]:[]);
              }} />}
              <label>
                视频提示词
                <textarea
                  required
                  maxLength={4000}
                  rows={7}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="描述人物、场景、动作、镜头运动和画面风格…"
                />
              </label>
              <div className="chips">
                <small>{prompt.length} / 4000 字</small>
                <small>参考图 {images.length} / 9</small>
                <small>音频 {audios.length} / 3</small>
              </div>
              <div className="form-row">
                <label>
                  生成时长（秒）
                  <input
                    type="number"
                    min={1}
                    max={30}
                    required
                    value={seconds}
                    onChange={(e) => setSeconds(Number(e.target.value))}
                  />
                </label>
                <label>
                  画面方向
                  <select
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                  >
                    <option value="480p竖">480p 竖屏</option>
                    <option value="480p横">480p 横屏</option>
                    <option value="768p竖">768p 竖屏</option>
                    <option value="768p横">768p 横屏</option>
                    <option value="1080p竖">1080p 竖屏</option>
                    <option value="1080p横">1080p 横屏</option>
                    <option value="480p(1:1)">480p 正方形</option>
                    <option value="768p(1:1)">768p 正方形</option>
                  </select>
                </label>
              </div>
              <fieldset className="reference-picker">
                <legend>参考图片（可选，最多9张）</legend>
                <p className="muted small">
                  按勾选顺序发送。单图模板使用第一张，多图模板需使用
                  images_base64 或 images_data_urls
                  数组。供应商必须实际支持多图输入。
                </p>
                <div className="reference-grid">
                  {assets.data?.results.map((a) => (
                    <label
                      key={a.id}
                      className={
                        images.includes(a.id)
                          ? "reference-card chosen"
                          : "reference-card"
                      }
                    >
                      <img src={a.thumbnail_url} alt="" loading="lazy" />
                      <span>
                        <input
                          type="checkbox"
                          checked={images.includes(a.id)}
                          disabled={
                            !images.includes(a.id) && images.length >= 9
                          }
                          onChange={(e) =>
                            setImages(
                              e.target.checked
                                ? [...images, a.id]
                                : images.filter((id) => id !== a.id),
                            )
                          }
                        />
                        {a.name}
                      </span>
                    </label>
                  ))}
                </div>
                <ol className="reference-order">
                  {images.map((id, i) => (
                    <li key={id}>
                      {assets.data?.results.find((a) => a.id === id)?.name || "素材 #" + id}
                      <button
                        type="button"
                        aria-label={`参考图${i + 1}前移`}
                        disabled={i === 0}
                        onClick={() => {
                          const next = [...images];
                          [next[i - 1], next[i]] = [next[i], next[i - 1]];
                          setImages(next);
                        }}
                      >
                        前移
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setImages(images.filter((x) => x !== id))
                        }
                      >
                        移除
                      </button>
                    </li>
                  ))}
                </ol>
                <Link to="/images">先生成参考图片 →</Link>
              </fieldset>
              <fieldset className="reference-picker">
                <legend>参考音频（可选，最多3段）</legend>
                <div className="reference-grid">
                  {audioAssets.data?.results.map((a) => (
                    <label key={a.id} className={audios.includes(a.id) ? "reference-card chosen" : "reference-card"}>
                      <span><input type="checkbox" checked={audios.includes(a.id)} disabled={!audios.includes(a.id) && audios.length >= 3} onChange={(e) => setAudios(e.target.checked ? [...audios, a.id] : audios.filter((id) => id !== a.id))} />{a.name}</span>
                    </label>
                  ))}
                </div>
                <Link to="/assets">管理音频素材 →</Link>
              </fieldset>
              <p className="muted small">
                系统不会自动重复提交付费生成请求。取消本地等待不保证供应商停止生成或退费；超时后可查询原任务。
              </p>
              <button
                className="primary"
                disabled={busy || !provider || !prompt.trim()}
              >
                {busy ? "提交中…" : "提交至我的视频 API →"}
              </button>
            </form>
          </div>
        </>
      )}
    </>
  );
}
