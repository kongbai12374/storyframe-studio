import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, Job, key, Page } from "../api";
import { useLoad } from "../hooks";
import { ErrorBox, Heading } from "../components";

async function loadSources() {
  const endpoint = "jobs/?video_sources=1&limit=100";
  const first = await api<Page<Job>>(endpoint);
  const pages = await Promise.all(
    Array.from({ length: Math.ceil(first.total / first.limit) - (first.total > 0 ? 1 : 0) },
      (_, index) => api<Page<Job>>(endpoint + "&page=" + (index + 2))),
  );
  return [first, ...pages].flatMap((page) => page.results);
}

export default function VideoStitch() {
  const navigate = useNavigate();
  const sources = useLoad(loadSources);
  const [clips, setClips] = useState([{ id: "", seconds: "" }, { id: "", seconds: "" }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function update(index: number, patch: Partial<(typeof clips)[number]>) {
    setClips((previous) => previous.map((clip, position) =>
      position === index ? { ...clip, ...patch } : clip,
    ));
  }

  return (
    <>
      <Heading title="拼接已有视频" subtitle="按播放顺序选择两段原片，由镜序在本地拼接并保存 MP4。" />
      <ErrorBox error={error || sources.error} />
      <form className="panel compose-panel" onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        try {
          const job = await api<Job>("jobs/", "POST", {
            kind: "stitch",
            job_ids: clips.map((clip) => Number(clip.id)),
            seconds: clips.map((clip) => clip.seconds ? Number(clip.seconds) : null),
            idempotency_key: key(),
          });
          navigate("/jobs/" + job.id);
        } catch (failure) {
          setError((failure as Error).message);
        } finally {
          setBusy(false);
        }
      }}>
        {sources.data && sources.data.length < 2 && <p>需要至少两个已完成的视频任务。</p>}
        {clips.map((clip, index) => {
          const source = sources.data?.find((item) => item.id === Number(clip.id));
          const duration = Number(source?.result.duration);
          return (
            <fieldset key={index} disabled={busy}>
              <legend>{index === 0 ? "第一段" : "第二段"}</legend>
              <label>
                视频任务
                <select required value={clip.id} onChange={(event) =>
                  update(index, { id: event.target.value, seconds: "" })}>
                  <option value="">选择已完成的视频</option>
                  {sources.data?.map((item) => (
                    <option key={item.id} value={item.id} disabled={String(item.id) === clips[1 - index].id}>
                      #{item.id} · {Number(item.result.duration).toFixed(2)} 秒
                    </option>
                  ))}
                </select>
              </label>
              {source?.download_url && <video controls preload="none" src={source.download_url} style={{ maxWidth: 200, maxHeight: 190 }} />}
              <label>
                从开头保留几秒（留空用整段）
                <input type="number" min={1} max={Number.isFinite(duration) ? Math.min(60, Math.floor(duration + 0.05)) : 60}
                  step={1} value={clip.seconds} onChange={(event) => update(index, { seconds: event.target.value })} />
              </label>
            </fieldset>
          );
        })}
        <div className="toolbar">
          <button type="button" disabled={busy || !clips.every((clip) => clip.id)}
            onClick={() => setClips(([first, second]) => [second, first])}>交换顺序</button>
          <button type="submit" className="primary" disabled={busy || !clips.every((clip) => clip.id)}>
            {busy ? "正在提交…" : "开始拼接"}
          </button>
        </div>
      </form>
    </>
  );
}
