import pytest
from rest_framework.exceptions import ValidationError
from core.pronunciation import apply_dictionary
from core.models import Job
from core.stitch import prepare_stitch


def test_spoken_text_does_not_overwrite_subtitles():
    scenes = [{"dialogue": "iM和IM在TIME，iM+"}, {"dialogue": "IM", "audio_id": 1}]
    apply_dictionary(scenes, "iM=一美\nIM=一美\niM+=特别版")
    assert scenes[0]["spoken"] == "一美和一美在TIME，特别版"
    assert scenes[0]["dialogue"] == "iM和IM在TIME，iM+"
    assert "spoken" not in scenes[1]
    with pytest.raises(ValidationError):
        apply_dictionary(scenes, "abc")


def test_stitch_ownership_and_length(context, settings):
    user, other, _ = context
    def source(owner, n):
        path = f"{n}.mp4"
        (settings.MEDIA_ROOT / path).write_bytes(b"fixture")
        return Job.objects.create(user=owner, status="succeeded", kind="video_api",
            result={"path":path, "duration":6}, idempotency_key=f"fixture-{n}").id
    a, b, c = source(user,1), source(user,2), source(other,3)
    assert prepare_stitch(user, {"job_ids":[b,a]})["job_ids"] == [b,a]
    for ids, duration in [([a,c],4),([a,b],8),([a,a],4)]:
        with pytest.raises(ValidationError):
            prepare_stitch(user, {"job_ids":ids, "seconds":[duration,None]})
