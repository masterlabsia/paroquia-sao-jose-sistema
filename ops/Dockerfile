# Serviço de backup e restauração (plano §7.4).
#
# Resolve uma pendência da §6, que previa `docker run --rm postgres:17 pg_dump`
# solto dentro do shell script. Como serviço com imagem própria, a versão do
# pg_dump fica pinada num artefato versionado em vez de numa string no meio de
# um script — e o mesmo serviço atende local e CI, que só troca o PGURI.
#
# TAG FIXA, NUNCA `latest`. Não há pg_dump na máquina, e `latest` faria o
# formato do backup mudar sozinho no dia em que o Docker Hub publicar o PG18.
FROM postgres:17.6-bookworm

# Versão da CLI também pinada: `supabase db dump` é o que exclui os schemas
# internos que não restauram, e essa lista muda entre versões.
ARG SUPABASE_CLI_VERSION=2.115.0

RUN apt-get update \
 && apt-get install -y --no-install-recommends gnupg ca-certificates curl unzip coreutils jq \
 && curl -fsSL https://rclone.org/install.sh | bash \
 && curl -fsSL -o /tmp/supabase.deb \
      "https://github.com/supabase/cli/releases/download/v${SUPABASE_CLI_VERSION}/supabase_${SUPABASE_CLI_VERSION}_linux_amd64.deb" \
 && dpkg -i /tmp/supabase.deb \
 && rm -f /tmp/supabase.deb \
 && apt-get purge -y unzip \
 && apt-get autoremove -y \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /ops
COPY ops/ /ops/
RUN chmod +x /ops/*.sh

# Sem CMD próprio: o compose decide se é backup ou restauração.
