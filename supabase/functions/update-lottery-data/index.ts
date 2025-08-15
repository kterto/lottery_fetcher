// Follow this setup guide to integrate the Deno language server with your editor:
// https://deno.land/manual/getting_started/setup_your_environment
// This enables autocomplete, go to definition, etc.

// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

const _megaUrl =
  "https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena";
const _quinaUrl = "https://servicebus2.caixa.gov.br/portaldeloterias/api/quina";
const _duplaSenaUrl =
  "https://servicebus2.caixa.gov.br/portaldeloterias/api/duplasena";
const _lotofacilUrl =
  "https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil";
const _lotomaniaUrl =
  "https://servicebus2.caixa.gov.br/portaldeloterias/api/lotomania";
const _diaDeSorteUrl =
  "https://servicebus2.caixa.gov.br/portaldeloterias/api/diadesorte";
const _timeManiaUrl =
  "https://servicebus2.caixa.gov.br/portaldeloterias/api/timemania";
const _federalUrl =
  "https://servicebus2.caixa.gov.br/portaldeloterias/api/federal";
const _lotecaUrl =
  "https://servicebus2.caixa.gov.br/portaldeloterias/api/loteca";
const _superSeteUrl =
  "https://servicebus2.caixa.gov.br/portaldeloterias/api/supersete";

const prizes = {
  mega: { url: _megaUrl, name: "MEGA_SENA" },
  quina: { url: _quinaUrl, name: "QUINA" },
  duplaSena: { url: _duplaSenaUrl, name: "DUPLA_SENA" },
  lotofacil: { url: _lotofacilUrl, name: "LOTOFACIL" },
  lotomania: { url: _lotomaniaUrl, name: "LOTOMANIA" },
  diaDeSorte: { url: _diaDeSorteUrl, name: "DIA_DE_SORTE" },
  timeMania: { url: _timeManiaUrl, name: "TIME_MANIA" },
  federal: { url: _federalUrl, name: "FEDERAL" },
  loteca: { url: _lotecaUrl, name: "LOTECA" },
  superSete: { url: _superSeteUrl, name: "SUPER_SETE" },
};

const getPrizeDraw = async (number?: number, url = prizes.mega.url) => {
  try {
    let _url = url;
    if (number) _url = `${url}/${number}`;
    const response = await fetch(_url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (response.ok) {
      const data = await response.json();

      return data;
    } else {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
  } catch (error) {
    console.error(
      `Error fetching data for number ${number || "current"}:`,
      error
    );
    return null;
  }
};

const getLastPrize = async (
  name: string,
  supabase: SupabaseClient
): Promise<number> => {
  try {
    console.log("tipoJogo filter:", name);
    const { data, error } = await supabase
      .from("prize")
      .select("numero, tipoJogo")
      .eq("tipoJogo", name)
      .order("numero", { ascending: false })
      .limit(1);

    console.log("Last prize data:", data);
    if (error) {
      console.error(`Error fetching last prize for ${name}:`, error);
      return 0;
    }

    return data[0]?.numero || 0;
  } catch (error) {
    console.error(`Error fetching last prize for ${name}:`, error);
    return 0;
  }
};

const fetchAndInsertPrizeData = async (
  supabase: SupabaseClient,
  number: number,
  prize: {
    url: string;
    name: string;
  }
) => {
  const data = await getPrizeDraw(number, prize.url);

  delete data.listaResultadoEquipeEsportiva;
  delete data.nomeTimeCoracaoMesSorte;
  delete data.premiacaoContingencia;
  delete data.id;

  const {
    dataApuracao,
    dataProximoConcurso,
    listaMunicipioUFGanhadores,
    listaRateioPremio,
    ...rest
  } = data;

  const formatedDataApuracao = dataApuracao.split("/").reverse().join("/");
  const formatedDataProximoConcurso = dataProximoConcurso
    .split("/")
    .reverse()
    .join("/");

  const formatedData = {
    ...rest,
    dataApuracao: formatedDataApuracao,
    dataProximoConcurso: formatedDataProximoConcurso,
  };

  if (
    formatedData.dataApuracao === "" ||
    Date.parse(formatedData.dataApuracao).toString() === "NaN"
  ) {
    delete formatedData.dataApuracao;
  }

  if (
    formatedData.dataProximoConcurso === "" ||
    Date.parse(formatedData.dataProximoConcurso).toString() === "NaN"
  ) {
    delete formatedData.dataProximoConcurso;
  }

  await supabase.from("prize").upsert({
    ...formatedData,
  });

  if (listaMunicipioUFGanhadores) {
    for (const municipioUFGanhadores of listaMunicipioUFGanhadores) {
      await supabase.from("winner_state_city").upsert({
        ...municipioUFGanhadores,
        prize_id: 1,
      });
    }
  }

  if (listaRateioPremio) {
    for (const rateioPremio of listaRateioPremio) {
      await supabase.from("prize_split").upsert({
        ...rateioPremio,
        prize_id: 1,
      });
    }
  }
};

Deno.serve(async (req: Request) => {
  try {
    const supabase = createClient(
      Deno.env.get("URL") ?? "https://iwgojpqgvnhysrhioisq.supabase.co",
      Deno.env.get("ANON_KEY") ??
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml3Z29qcHFndm5oeXNyaGlvaXNxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUwOTQ2ODUsImV4cCI6MjA3MDY3MDY4NX0.ddA_fkCVuUHOpidEC09KjjWjjUesLg8dVbHOdJdgvkY",
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization")! },
        },
      }
    );

    for (const prize of Object.values(prizes)) {
      const lastPersistedPrizeNumber = await getLastPrize(prize.name, supabase);
      console.log(`Last prize for ${prize.name}:`, lastPersistedPrizeNumber);
      const lastPrizeDraw = await getPrizeDraw(undefined, prize.url);
      const lastPrizeDrawNumber = lastPrizeDraw.numero;
      console.log(`Last prize for ${prize.name}:`, lastPrizeDrawNumber);

      if (lastPrizeDrawNumber > lastPersistedPrizeNumber) {
        let index = lastPersistedPrizeNumber + 1;
        while (index <= lastPrizeDrawNumber) {
          await fetchAndInsertPrizeData(supabase, index, prize);
          index++;
        }
      }
    }

    return new Response(JSON.stringify("OK!"), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    console.log("Error fetching data:", error);
    return new Response(JSON.stringify({ error: "Failed to fetch data" }), {
      status: 500,
      headers: {
        "Content-Type": "application/json",
      },
    });
  }
});

/* To invoke locally:

  1. Run `supabase start` (see: https://supabase.com/docs/reference/cli/supabase-start)
  2. Make an HTTP request:

  curl -i --location --request POST 'http://127.0.0.1:54321/functions/v1/update-lottery-data' \
    --header 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0' \
    --header 'Content-Type: application/json' \
    --data '{"name":"Functions"}'

*/
