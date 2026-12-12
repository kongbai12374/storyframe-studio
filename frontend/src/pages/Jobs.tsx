import { useDeletion } from "../deletion";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api, Page, Job, statuses } from "../api";
import { usePoll } from "../hooks";
import { Heading, ErrorBox, Empty, Pager } from "../components";
export default function Jobs() {
  const [filter, setFilter] = useState("全部");
  const [page, setPage] = useState(1),
    [tick, setTick] = useState(0);
  const { data, error } = usePoll(
    () => api<Page<Job>>(`jobs/?page=${page}`),
    [page, tick],
  );
  const rows = data?.results.filter(
    (j) =>
      filter === "全部" ||
      (filter === "进行中"
        ? ["queued", "running", "cancel_requested"].includes(j.status)
        : filter === "已完成"
          ? j.status === "succeeded"
          : ["failed", "interrupted", "cancelled"].includes(j.status)),
  );
  const deletion = useDeletion(
    "jobs",
    rows?.filter(
      (j) => !["queued", "running", "cancel_requested"].includes(j.status),
    ) || [],
    () => {
      setPage(1);
      setTick((x) => x + 1);
    },
    "任务记录与视频文件会删除，已生成的图片和剧本会保留。",
    page + "-" + filter,
  );
  return (
    <>
      <Heading
        title="任务中心"
        subtitle="关闭页面后任务仍会继续。打开详情可查看日志、恢复查询或下载成片。"
      />
      <ErrorBox error={error} />
      <div className="chips">
        <small>筛选本页</small>
        {["全部", "进行中", "已完成", "未完成"].map((t) => (
          <button
            key={t}
            aria-pressed={filter === t}
            onClick={() => setFilter(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {deletion.toolbar}
      {data?.results.length ? (
        <div className="job-list">
          {!rows?.length && (
            <p className="muted">本页没有匹配任务，试试其他筛选或翻页。</p>
          )}
          {rows?.map((j) => (
            <div className="job-row" key={j.id}>
              {!["queued", "running", "cancel_requested"].includes(j.status) &&
                deletion.checkbox(j.id)}
              <Link
                className="job-open"
                to={"/jobs/" + j.id}
                aria-label={`查看任务 #${j.id}`}
              >
                <div className="job-icon">
                  {j.kind === "canvas" ? "⌘" : j.kind === "llm" ? "▤" : "▶"}
                </div>
                <div className="job-description">
                  <strong>
                    #{j.id} ·{" "}
                    {j.kind === "image_api"
                      ? "AI 图片生成"
                      : j.kind === "canvas"
                        ? "画布流程"
                        : j.kind === "video_api"
                          ? "API 视频生成"
                          : j.kind === "llm"
                            ? "AI 剧本"
                            : j.kind === "stitch"
                              ? "视频拼接"
                              : "视频合成"}
                  </strong>
                  <p>{j.stage}</p>
                  <div className="progress-track">
                    <div style={{ width: j.progress + "%" }} />
                  </div>
                </div>
                <span className={"badge " + j.status}>
                  {j.status === "queued" && j.remote_status?.task_id
                    ? "供应商处理中"
                    : statuses[j.status]}
                </span>
                <span className="muted small">{j.progress}%</span>
                <span className="job-view">查看 →</span>
              </Link>
              {!["queued", "running", "cancel_requested"].includes(
                j.status,
              ) && (
                <button
                  className="text danger"
                  onClick={() => deletion.remove([j.id])}
                >
                  删除
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty text="创作任务会在这里相遇">
          <Link to="/compose">开始一次合成 →</Link>
        </Empty>
      )}
      {data && <Pager page={page} total={data.total} onChange={setPage} />}
    </>
  );
}
