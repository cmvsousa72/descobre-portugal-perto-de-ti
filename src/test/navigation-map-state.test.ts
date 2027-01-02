import { describe, expect, it } from "vitest";
import { createPageHistory, historyEntryKey } from "@/lib/page-history";
import { renderMapBatches } from "@/lib/map-render";

describe("Back navigation state",()=>{
  it("restores only the actual history entry and does not carry old filters into a new visit",()=>{
    const history=createPageHistory(2);
    const first=historyEntryKey({href:"/",state:{__TSR_key:"first"}});
    const second=historyEntryKey({href:"/",state:{__TSR_key:"second"}});
    history.write(first,{data:{theme:"mobilidade",district:"faro",view:"map",pages:4},scrollY:870});
    expect(history.read(first)).toEqual({data:{theme:"mobilidade",district:"faro",view:"map",pages:4},scrollY:870});
    expect(history.read(second)).toBeUndefined();
    history.write(second,{data:"free",scrollY:0});
    history.write("third",{data:"new",scrollY:0});
    expect(history.read(first)).toBeUndefined();
    expect(history.read(second)?.data).toBe("free");
  });
});
describe("Map topic switching",()=>{
  it("cancels previous theme batches even if a queued callback is already scheduled",()=>{
    const queue:Array<()=>void>=[];
    const added:string[]=[];
    const schedule=(cb:()=>void)=>{queue.push(cb);return queue.length};
    const stop=renderMapBatches(["free1","free2","free3"],batch=>added.push(...batch),schedule,()=>{},1);
    queue.shift()?.();
    expect(added).toEqual(["free1"]);
    stop();
    added.length=0;
    renderMapBatches(["culture1","culture2"],batch=>added.push(...batch),schedule,()=>{},1);
    while(queue.length)queue.shift()?.();
    expect(added).toEqual(["culture1","culture2"]);
  });
});
