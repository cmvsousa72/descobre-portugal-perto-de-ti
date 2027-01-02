import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { PreviousPageLink } from "@/components/PreviousPageLink";
const state=vi.hoisted(()=>({canGoBack:true,back:vi.fn()}));
vi.mock("@tanstack/react-router",()=>({
 useCanGoBack:()=>state.canGoBack,
 useRouter:()=>({history:{back:state.back}}),
 Link:({to,children,className}:{to:string;children:ReactNode;className?:string})=><a href={to} className={className}>{children}</a>,
}));
vi.mock("@/lib/i18n",()=>({useLanguage:()=>({lang:"pt"})}));
afterEach(()=>{cleanup();state.back.mockClear();});
describe("Previous page control",()=>{
 it("goes to the preceding history entry instead of pushing a fresh home page",()=>{
  state.canGoBack=true;render(<PreviousPageLink />);
  fireEvent.click(screen.getByRole("button",{name:"Voltar"}));
  expect(state.back).toHaveBeenCalledTimes(1);
 });
 it("shows a safe fallback when opening a direct experience link",()=>{
  state.canGoBack=false;render(<PreviousPageLink fallback="/experiencias" />);
  expect(screen.getByRole("link",{name:"Todas as Experiências"})).toHaveAttribute("href","/experiencias");
  expect(state.back).not.toHaveBeenCalled();
 });
});
