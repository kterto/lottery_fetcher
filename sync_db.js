import { createClient } from "@supabase/supabase-js";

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
  // diaDeSorte: { url: _diaDeSorteUrl, name: "DIA_DE_SORTE" },
  // timeMania: { url: _timeManiaUrl, name: "TIME_MANIA" },
  // federal: { url: _federalUrl, name: "FEDERAL" },
  // loteca: { url: _lotecaUrl, name: "LOTECA" },
  // superSete: { url: _superSeteUrl, name: "SUPER_SETE" },
};

const getPrizeDraw = async (number, url = prizes.mega.url) => {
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

const getLastPrize = async (name, supabase) => {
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

const fetchAndInsertPrizeData = async (supabase, number, prize) => {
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

const syncDb = async () => {
  try {
    console.log("Starting database synchronization...");
    console.log("Using Supabase URL:", process.env.SUPABASE_URL);
    console.log("Using Supabase Anon Key:", process.env.SUPABASE_ANON_KEY);
    const supabase = createClient(
      process.env.SUPABASE_URL ?? "",
      process.env.SUPABASE_ANON_KEY ?? ""
    );

    for (const prize of Object.values(prizes)) {
      const lastPersistedPrizeNumber = await getLastPrize(prize.name, supabase);
      console.log(
        `Last persisted prize for ${prize.name}:`,
        lastPersistedPrizeNumber
      );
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
  } catch (error) {
    console.error("Error during database synchronization:", error);
  }
};

export default syncDb;
