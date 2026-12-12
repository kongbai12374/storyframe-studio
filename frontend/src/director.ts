import type { Script } from "./api";

export function planShots(script: Script, limit:number) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 30) throw new Error("单段上限为 1 到 30 秒");
  return script.scenes.flatMap((scene, index) => {
    const total = Math.ceil(scene.duration);
    const count = Math.ceil(total / limit);
    const words = Array.from(scene.dialogue);
    let start = 0;
    return Array.from({length: count}, (_, part) => {
      const end = Math.round((part + 1) * total / count);
      const dialogue = words.slice(Math.round(start * words.length / total), Math.round(end * words.length / total)).join("");
      const seconds = end - start;
      start = end;
      return { ...scene, dialogue, seconds, index, part, count };
    });
  });
}

export function shotPrompt(script: Script, shot: ReturnType<typeof planShots>[number], h3:boolean, continuity:string) {
  const previous = script.scenes[shot.index - 1];
  return [
    script.title + " · " + script.style + " · 第" + (shot.index+1) + "镜 " + shot.seconds + "秒",
    continuity && "连续性要求：" + continuity,
    previous && !shot.part && "前镜背景（不要重演）：" + previous.description.slice(-160),
    shot.part > 0 && "紧接上一段的动作与视线，保持同一空间轴线。",
    h3 && "单个连续镜头，开场稳定建立构图，中段完成动作，结尾保留清晰可续拍姿态。参考图中的人物身份、服装、光向保持一致。不要额外添加字幕或画面文字。",
    "画面：" + shot.description,
    shot.dialogue ? "对白（按原文，口型同步）：" + shot.dialogue : "无对白，保留自然环境声。",
  ].filter(Boolean).join("\n");
}
