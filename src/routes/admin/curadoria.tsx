  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !supabase) return;
    const cleanUrl = newUrl.trim();
    const proto = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47);
    if (!cleanUrl.startsWith(proto)) {
      setError("O endereço da foto tem de começar por " + proto);
      return;
    }

    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const tryTables: Array<"recursos_turisticos" | "monumentos" | "miradouros"> = [
        selected.tabela,
        ...(["recursos_turisticos", "monumentos", "miradouros"] as const).filter((t) => t !== selected.tabela),
      ];

      const cleanId = selected.id.includes(":") ? selected.id.split(":")[1] ?? selected.id : selected.id;
      let savedOk = false;
      let lastErrMsg = "";

      for (const table of tryTables) {
        const { data: byId, error: idErr } = await supabase
          .from(table)
          .update({ imagem_url: cleanUrl })
          .eq("id", cleanId)
          .select("id");

        if (idErr) lastErrMsg = idErr.message;
        if (!idErr && byId && byId.length > 0) {
          savedOk = true;
          break;
        }

        const { data: byName, error: nameErr } = await supabase
          .from(table)
          .update({ imagem_url: cleanUrl })
          .eq("nome", selected.nome)
          .eq("concelho", selected.concelho)
          .select("id");

        if (nameErr) lastErrMsg = nameErr.message;
        if (!nameErr && byName && byName.length > 0) {
          savedOk = true;
          break;
        }
      }

      if (!savedOk) {
        throw new Error(lastErrMsg ? `Erro Supabase: ${lastErrMsg}` : "Nenhuma ficha encontrada para atualizar.");
      }

      const updatedItem: CuradoriaItem = { ...selected, fotoAtual: cleanUrl };
      setSelected(updatedItem);
      setResults((prev) => prev.map((it) => (it.slug === updatedItem.slug ? updatedItem : it)));
      setSuccess("Foto atualizada com sucesso na base de dados!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao guardar a foto.");
    } finally {
      setSaving(false);
    }
  };
