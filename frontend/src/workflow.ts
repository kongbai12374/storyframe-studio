import type {
  Document,
  Data,
  StudioNode,
} from "./pages/Creator/Canvas/audioGraph";
export type Setup = {
  story: string;
  image: number;
  video: number;
  tts: number;
  voice: number;
  vertical: boolean;
  seconds: number;
};
export const sample =
  "雨后清晨，一辆送信的纸飞机从屋檐滑落，穿过薄雾，落在窗台上刚开花的茉莉旁。旁白写给多年后的自己。";
export function storyFlow(s: Setup, makeId: () => string): Document {
  const nodes: StudioNode[] = [];
  const add = (x: number, y: number, data: Data) => {
    const id = makeId();
    nodes.push({ id, type: "studio", position: { x, y }, data });
    return id;
  };
  const story = add(0, 236, {
    kind: "llm",
    label: "01 · 故事与旁白",
    text:
      s.story.trim() +
      "\n请只写一个连续镜头，时长" +
      s.seconds +
      "秒。画面描述包含开头、动作和结尾。dialogue 必须是一句自然中文旁白，不带角色名和括号，最多" +
      Math.floor(s.seconds * 2.5) +
      "个汉字。",
  });
  const frame = add(310, 0, {
    kind: "image_api",
    label: "02 · 首帧设计",
    provider_id: s.image,
    scene_index: 1,
    size: s.vertical ? "1024x1536" : "1536x1024",
    text: "绘制开场瞬间，电影静帧，自然光，主体轮廓清晰，保留运动空间，不要拼贴、文字或水印。",
  });
  const film = add(620, 220, {
    kind: "video_api",
    label: "03 · 镜头运动",
    provider_id: s.video,
    seconds: s.seconds,
    size: s.vertical ? "768p竖" : "768p横",
    text: "以参考图为首帧，保持环境和主体一致，按分镜推进，运镜平稳，末尾停留一秒。旁白后期加入，不要字幕、对白或文字。",
  });
  const voice = add(310, 465, {
    kind: "tts",
    label: "04 · 旁白配音",
    provider_id: s.tts,
    entity_id: s.voice,
    text: "",
  });
  const mix = add(930, 300, {
    kind: "voiceover",
    label: "05 · 声画合成",
    seconds: s.seconds,
  });
  const result = add(1240, 300, { kind: "result", label: "06 · 成片预览" });
  return {
    nodes,
    edges: [
      [story, frame],
      [story, film],
      [frame, film],
      [story, voice],
      [voice, mix],
      [film, mix],
      [mix, result],
    ].map(([source, target]) => ({ id: makeId(), source, target })),
    viewport: { x: 24, y: 58, zoom: 0.52 },
  };
}
export function arrange(doc: Document): Document {
  const levels = new Map<string, number>();
  for (let pass = 0; pass < doc.nodes.length; pass++) {
    for (const n of doc.nodes) {
      if (levels.has(n.id)) continue;
      const parents = doc.edges.filter((e) => e.target === n.id);
      if (parents.every((e) => levels.has(e.source)))
        levels.set(
          n.id,
          Math.max(0, ...parents.map((e) => levels.get(e.source)! + 1)),
        );
    }
  }
  if (levels.size !== doc.nodes.length) throw Error("请先检查循环连线");
  const rows = new Map<number, number>();
  return {
    ...doc,
    nodes: doc.nodes.map((n) => {
      const col = levels.get(n.id)!;
      const row = rows.get(col) || 0;
      rows.set(col, row + 1);
      return { ...n, position: { x: col * 315, y: row * 310 } };
    }),
  };
}
