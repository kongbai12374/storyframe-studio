import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { api, key, scene } from "../api";
import DirectorAssistant from "./DirectorAssistant";
import ShotPlan from "./ShotPlan";

vi.mock("../api", async (original) => ({
  ...(await original<typeof import("../api")>()), api: vi.fn(), key: vi.fn(),
}));
afterEach(() => {cleanup(); vi.resetAllMocks()});
const script={id:9,title:"雨",style:"写实",synopsis:"",revision:2,
  scenes:[{...scene(),duration:16,image_id:11,audio_id:15,description:"推开门"}]};

it("previews a new draft and reuses the request key on a network error",async()=>{
  vi.mocked(key).mockReturnValue("00000000-0000-4000-8000-000000000001");
  vi.mocked(api).mockRejectedValue(new Error("网络异常"));
  render(<MemoryRouter><DirectorAssistant script={script} dirty={false}/></MemoryRouter>);
  fireEvent.click(screen.getByText(/AI 导演助手/));
  fireEvent.change(screen.getByLabelText("导演要求"),{target:{value:"改成夜晚"}});
  expect(api).not.toHaveBeenCalled();
  const submit=screen.getByText(/确认生成新稿/);
  fireEvent.click(submit);
  await screen.findByText("网络异常");
  fireEvent.click(submit);
  await screen.findByText("网络异常");
  expect(key).toHaveBeenCalledTimes(1);
  expect(api).toHaveBeenLastCalledWith("jobs/","POST",expect.objectContaining({
    kind:"llm",synopsis:expect.stringContaining("改成夜晚"),idempotency_key:"00000000-0000-4000-8000-000000000001"
  }));
});

it("never assigns full audio to split shots and leaves submission to the user",()=>{
  const apply=vi.fn();
  render(<ShotPlan script={script} apply={apply}/>);
  fireEvent.click(screen.getAllByText("套用此段")[1]);
  expect(apply).toHaveBeenCalledWith(expect.stringContaining("紧接上一段"),8,11,null);
  expect(api).not.toHaveBeenCalled();
});
