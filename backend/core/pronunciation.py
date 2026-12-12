"""Literal, non-recursive substitutions for voice tracks only."""
import re
from rest_framework.exceptions import ValidationError


def apply_dictionary(scenes, text):
    if not isinstance(text, str) or len(text) > 1000:
        raise ValidationError("发音词典最多 1000 字符")
    entries = {}
    for line in text.splitlines():
        if not line.strip():
            continue
        key, _, value = line.partition("=")
        key, value = key.strip(), value.strip()
        if not (1 <= len(key) <= 40 and 1 <= len(value) <= 60) or key in entries:
            raise ValidationError("每行填写一个不重复的 原词=读音，原词最多40字，读音最多60字")
        entries[key] = value
    if not entries:
        return
    def token(key):
        return (r"(?<![a-zA-Z0-9])" if key[0].isascii() else "") + re.escape(key) + (
            r"(?![a-zA-Z0-9])" if key[-1].isascii() else "")
    pattern = re.compile("|".join(token(k) for k in sorted(entries, key=len, reverse=True)))
    for scene in scenes:
        if not scene.get("audio_id"):
            spoken = pattern.sub(lambda m: entries[m[0]], scene["dialogue"])
            if len(spoken) > 1000:
                raise ValidationError("替换后单镜配音超过1000字")
            scene["spoken"] = spoken
