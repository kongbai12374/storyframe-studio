"""Join two completed, user-owned video results without an AI call."""

import math
import shutil
import uuid

from django.conf import settings
from rest_framework.exceptions import ValidationError

from .models import Job, Profile
from .queue import update_job
from .storage import probe, safe_path, used_bytes
from .video import check, run_process


def source_jobs(user):
    return Job.objects.filter(user=user, status="succeeded", result__path__endswith=".mp4")


def prepare_stitch(user, data):
    ids = data.get("job_ids")
    if (
        not isinstance(ids, list)
        or len(ids) != 2
        or any(type(ident) is not int or ident < 1 for ident in ids)
        or ids[0] == ids[1]
    ):
        raise ValidationError("请选择两个不同的已完成视频")

    seconds = data.get("seconds", [None, None])
    if (
        not isinstance(seconds, list)
        or len(seconds) != 2
        or any(value is not None and (type(value) is not int or not 1 <= value <= 60) for value in seconds)
    ):
        raise ValidationError("保留时长须为 1–60 整秒，留空使用整段")

    sources = source_jobs(user).in_bulk(ids)
    for index, ident in enumerate(ids):
        source = sources.get(ident)
        if not source or not safe_path(source.result["path"]).is_file():
            raise ValidationError("视频不存在、未完成或无权限")
        duration = source.result.get("duration")
        if isinstance(duration, (int, float)) and seconds[index] is not None and seconds[index] > duration + 0.05:
            raise ValidationError("保留时长不能超过原片时长")
    return {"job_ids": ids, "seconds": seconds}


def stitch(job, snapshot):
    inputs = prepare_stitch(job.user, snapshot)
    sources = source_jobs(job.user).in_bulk(inputs["job_ids"])
    folder = settings.MEDIA_ROOT / "tmp" / str(job.id)
    folder.mkdir(parents=True, exist_ok=True)
    output_dir = settings.MEDIA_ROOT / "outputs"
    output_dir.mkdir(exist_ok=True)
    final = output_dir / (uuid.uuid4().hex + ".mp4")
    durations = []
    try:
        for index, ident in enumerate(inputs["job_ids"]):
            check(job)
            update_job(job, stage=f"处理视频片段 {index + 1}/2", progress=10 + index * 35)
            path = safe_path(sources[ident].result["path"])
            info = probe(path)
            streams = info.get("streams", [])
            video = next((s for s in streams if s["codec_type"] == "video"), None)
            duration = float(info["format"].get("duration", 0))
            if not video or not math.isfinite(duration) or duration <= 0:
                raise ValueError("原片没有有效视频")
            keep = inputs["seconds"][index] or duration
            if keep > duration + 0.05 or sum(durations) + keep > 120.05:
                raise ValueError("请检查保留时长，成片最长 120 秒")
            durations.append(keep)
            if index == 0:
                rotated = any(abs(int(item.get("rotation", 0))) % 180 == 90 for item in video.get("side_data_list", []))
                width, height = video["width"], video["height"]
                if rotated:
                    width, height = height, width
                scale = min(1, 1920 / max(width, height))
                width, height = max(2, int(width * scale) // 2 * 2), max(2, int(height * scale) // 2 * 2)

            args = [
                "ffmpeg", "-nostdin", "-y", "-v", "error", "-filter_threads", "1",
                "-protocol_whitelist", "file,pipe", "-threads", "1", "-i", str(path),
            ]
            if any(s["codec_type"] == "audio" for s in streams):
                args += ["-map", "0:v:0", "-map", "0:a:0", "-af", "apad"]
            else:
                args += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-map", "0:v:0", "-map", "1:a:0"]
            args += [
                "-vf",
                f"scale={width}:{height}:force_original_aspect_ratio=decrease:force_divisible_by=2,"
                f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=24,"
                "tpad=stop_mode=clone:stop_duration=0.25",
                "-t", f"{keep:.6f}", "-c:v", "libx264", "-threads", "1", "-preset", "veryfast",
                "-pix_fmt", "yuv420p", "-c:a", "aac", "-ar", "48000", "-ac", "2",
                str(folder / f"clip{index}.mp4"),
            ]
            run_process(job, args, folder)

        update_job(job, stage="正在拼接并保存视频", progress=85)
        playlist = folder / "clips.txt"
        playlist.write_text("file clip0.mp4\nfile clip1.mp4\n")
        pending = folder / "joined.mp4"
        run_process(job, [
            "ffmpeg", "-nostdin", "-y", "-v", "error", "-f", "concat", "-safe", "1",
            "-i", str(playlist), "-c", "copy", "-movflags", "+faststart", str(pending),
        ], folder)
        actual = float(probe(pending)["format"]["duration"])
        if abs(actual - sum(durations)) > 0.2:
            raise ValueError("成片时长与预期不符")
        size = pending.stat().st_size
        profile, _ = Profile.objects.get_or_create(user=job.user)
        if size + used_bytes(job.user) > profile.quota_bytes:
            raise ValueError("成片超过剩余存储配额")
        check(job)
        pending.replace(final)
        return {"path": str(final.relative_to(settings.MEDIA_ROOT)), "size": size, "duration": actual}
    finally:
        shutil.rmtree(folder, ignore_errors=True)
