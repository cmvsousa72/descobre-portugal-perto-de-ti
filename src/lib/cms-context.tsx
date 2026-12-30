import { createContext, useContext } from "react";
import { DEFAULT_HOME_CONTENT, type HomeContent } from "@/lib/cms-home";

export const CmsContentContext = createContext<HomeContent>(DEFAULT_HOME_CONTENT);
export function useCmsContent() {
  return useContext(CmsContentContext);
}
