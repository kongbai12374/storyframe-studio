import FlowStart from "../FlowStart";
import type { Page, Job } from "../api";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useLoad } from "../hooks";
import { ErrorBox } from "../components";
type Dashboard = {
  scripts: number;
  assets: number;
  canvases: number;
  jobs: Record<string, number>;
  profile: {
    used_bytes: number;
    quota_bytes: number;
    api_calls_remaining: number;
  };
};
function formatBytes(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.ceil(bytes / 1024)} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
export default function Home({ displayName }: { displayName: string }) {
  const { data, error } = useLoad(() => api<Dashboard>("dashboard/"));
  const storagePercent = data?.profile.quota_bytes
    ? Math.min(
        100,
        Math.round((data.profile.used_bytes / data.profile.quota_bytes) * 100),
      )
    : 0;
  const recent = useLoad(() =>
    api<
      Page<{ id: number; name: string; updated_at: string; revision: number }>
    >("canvases/?limit=4"),
  );
  const jobs = useLoad(() => api<Page<Job>>("jobs/?limit=4"));
  const active = data
    ? (data.jobs.running || 0) +
      (data.jobs.queued || 0) +
      (data.jobs.cancel_requested || 0)
    : null;
  return (
    <div className="desk">
      <section className="studio-hero">
        <div className="landscape" aria-hidden="true">
          <i />
          <b />
          <em />
          <span />
        </div>
        <div className="hero-copy">
          <div className="overline">STORYFRAME　/　导演工作台</div>
          <h1>{displayName} 的工作室</h1>
          <p>写下一段故事，生成首帧、动态镜头和旁白，在画布里合成短片。</p>
          <div className="hero-links">
            <FlowStart />
            <Link className="button" to="/scripts/new">
              先写剧本
            </Link>
          </div>
        </div>
      </section>
      <ErrorBox error={error || recent.error || jobs.error} />
      <div className="desk-links">
        {[
          ["剧本与分镜", "从梗概开始", "/scripts", data?.scripts],
          ["图像工作室", "绘制角色与场景", "/images", null],
          ["视频工作室", "生成、配音与拼接", "/compose", null],
          ["素材库", "管理图片与音色", "/assets", data?.assets],
        ].map(([title, hint, path, count], i) => (
          <Link key={i} to={String(path)}>
            <small>
              0{i + 1}　/　{count != null ? count + " 项" : "AI"}
            </small>
            <strong>{title} ↗</strong>
            <span>{hint}</span>
          </Link>
        ))}
      </div>
      <div className="desk-columns">
        <section>
          <div className="section-title">
            <h2>继续创作</h2>
            <Link to="/canvases">全部画布 {data?.canvases} →</Link>
          </div>
          {recent.data?.results.map((c) => (
            <Link
              key={c.id}
              className="desk-row"
              to={"/creator/canvas/" + c.id}
            >
              <i>◇</i>
              <strong>{c.name}</strong>
              <small>
                v{c.revision} · {new Date(c.updated_at).toLocaleDateString()}
              </small>
            </Link>
          ))}
          {recent.data?.total === 0 && (
            <Link className="desk-row" to="/canvases">
              打开画布库，创建首个项目 →
            </Link>
          )}
        </section>
        <section>
          <div className="section-title">
            <h2>最近任务</h2>
            <Link to="/jobs">{active ?? "—"} 项处理中 →</Link>
          </div>
          {jobs.data?.results.map((j) => (
            <Link className="desk-row" key={j.id} to={"/jobs/" + j.id}>
              <small>#{j.id}</small>
              <strong>{j.stage}</strong>
              <small>{j.progress}%</small>
            </Link>
          ))}
          {jobs.data?.total === 0 && (
            <p className="muted">执行后在这里查看进度和成片。</p>
          )}
        </section>
      </div>
      <div className="info-strip">
        <strong>存储空间</strong>
        <span>
          {data
            ? formatBytes(data.profile.used_bytes) +
              " / " +
              formatBytes(data.profile.quota_bytes)
            : "—"}
        </span>
        <div
          className="storage-track"
          role="progressbar"
          aria-label="素材存储用量"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={storagePercent}
        >
          <span style={{ width: storagePercent + "%" }} />
        </div>
        <span>剩余调用 {data?.profile.api_calls_remaining ?? "—"} 次</span>
        <Link to="/settings">服务配置 →</Link>
      </div>
    </div>
  );
}
