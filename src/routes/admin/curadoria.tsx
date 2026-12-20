import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, ImagePlus, Loader2, Lock, LogOut, Save, Search, Upload } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PONTOS_VIEW } from "@/lib/pontos-interesse";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/admin/curadoria")({
  head: () => ({
    meta: [
      { title: "Curadoria de Fotos — Portugal365" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CuradoriaAdminPage,
});
