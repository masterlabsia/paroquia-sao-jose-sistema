-- =====================================================================
-- 0022 — O resumo do Conselho soma pela data do lote (DIZ-002-R06)
-- =====================================================================
-- Exige revisão dedicada: dá leitura nova ao caminho B.
--
-- `adminQuery_resumoDizimo` somava por competência, e o Pároco vê o mês pela data do
-- lote. Para os dois totais serem o mesmo, `app_admin` precisa da data. Só dela e do
-- id: quem abriu, quem recebeu e o contado continuam fora do alcance dele.

create policy lote_leitura_app_admin
  on public.lote_lancamento for select to app_admin using (true);

grant select (id, data) on public.lote_lancamento to app_admin;
