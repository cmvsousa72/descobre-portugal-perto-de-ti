import { Link, useCanGoBack, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
export function PreviousPageLink({ fallback = "/", className = "" }: { fallback?: "/" | "/experiencias"; className?: string }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const { lang } = useLanguage();
  const pt = lang === "pt";
  const style = "inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring rounded " + className;
  const icon = <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />;
  if (canGoBack) return <button type="button" className={style} onClick={() => router.history.back()}>{icon}{pt ? "Voltar" : "Back"}</button>;
  return <Link to={fallback} className={style}>{icon}{fallback === "/experiencias" ? (pt ? "Todas as Experiências" : "All experiences") : (pt ? "Voltar ao guia" : "Back to the guide")}</Link>;
}
