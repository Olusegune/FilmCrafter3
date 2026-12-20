// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AnimationBoards } from "../../AnimationBoards";
import { ledger } from "../../GenerationLedger";
import { api, type ActionPlan, type Job } from "../../api";

afterEach(()=>{ cleanup(); vi.restoreAllMocks(); });
function setup(applied=false) {
  const plan = {id:"ch-123",revision:2,animation:"cartoon",status:applied?"applied":"draft",applied:applied?["s1"]:[],
    beats:[{n:1,text:"Wait",sound:"",frames:24,exposure:2,drawings:["saved.webp"],movement:"locked off",framing:"wide"}]} as ActionPlan;
  const change=vi.fn();
  render(<AnimationBoards plan={plan} dir="film" busy={false} change={change} working={vi.fn()} report={vi.fn()}/>);
  return {change,plan};
}
test("keeps each cost currency distinct and counts unknowns",()=>{
  const result=ledger([{provider:"kie",cost:2,cost_unit:"credits"},{provider:"fal",cost:3,cost_unit:"credits"},
    {cost:0,cost_unit:"usd"},{cost:null},{cost:1}] as Job[]);
  expect([...result.amounts]).toEqual([["kie · credits",2],["fal · credits",3],["USD",0]]);
  expect(result.unknown).toBe(2);
});
test("restores drawings and saves performance cues against the current revision",async()=>{
  const {change,plan}=setup();
  const call=vi.spyOn(api,"filmChoreography").mockResolvedValue(plan);
  expect(screen.getByText("Choose drawings · 1")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Key pose"),{target:{value:"Wind up"}});
  expect((screen.getByText(/Export boards/) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByText("Save beat"));
  await waitFor(()=>expect(change).toHaveBeenCalled());
  expect(call).toHaveBeenCalledWith("update","film",expect.objectContaining({revision:2,beats:[expect.objectContaining({pose:"Wind up"})]}));
});
test("requires a separate action after the timeline preview",async()=>{
  setup(true);
  const call=vi.spyOn(api,"filmChoreography").mockResolvedValue({token:"reviewed",shortened:48,clips:[]});
  fireEvent.click(screen.getByText("Preview timeline trims"));
  const apply=await screen.findByText("Apply trims to master edit");
  expect(call).toHaveBeenCalledTimes(1);
  fireEvent.click(apply);
  expect(call).toHaveBeenLastCalledWith("conform","film",{id:"ch-123",revision:2,token:"reviewed"});
});
