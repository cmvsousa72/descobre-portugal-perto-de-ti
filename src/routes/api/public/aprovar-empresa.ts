import { createFileRoute } from "@tanstack/react-router";

// Preserve old links without allowing public activation or retaining the approval token.
export const Route = createFileRoute("/api/public/aprovar-empresa")({
  server:{handlers:{ GET:()=>new Response(null,{status:303,headers:{Location:"/admin/curadoria?tab=empresas","Cache-Control":"no-store","Referrer-Policy":"no-referrer"}}) }},
});
