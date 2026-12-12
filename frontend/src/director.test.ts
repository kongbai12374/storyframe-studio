import {describe,expect,it} from "vitest";
import {planShots,shotPrompt} from "./director";
import {scene} from "./api";
const script={id:1,revision:1,title:"回家",style:"写实",synopsis:"",scenes:[
  {...scene(),duration:21,description:"走近车站",dialogue:"出发🚂回家"},
  {...scene(),duration:6,description:"挥手"}
]};
describe("分镜导演",()=>{
  it("按上限均匀拆段，保留全部对白和总时长",()=>{
    for(const n of [5,6,8,10,12,15,20,30]){
      const shots=planShots(script,n);
      expect(shots.every(s=>s.seconds>0 && s.seconds<=n)).toBe(true);
      expect(shots.reduce((a,b)=>a+b.seconds,0)).toBe(27);
      expect(shots.map(s=>s.dialogue).join("")).toBe("出发🚂回家");
    }
    expect(()=>planShots(script,0)).toThrow();
  });
  it("续拍保留前镜线索和统一要求",()=>{
    const shots=planShots(script,10);
    expect(shotPrompt(script,shots[1],true,"雨天")).toContain("紧接上一段");
    expect(shotPrompt(script,shots[3],false,"雨天")).toContain("走近车站");
    expect(shotPrompt(script,shots[3],true,"雨天")).toContain("雨天");
  });
});
