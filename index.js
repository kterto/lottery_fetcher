const { default: syncDb } = require("./sync_db");

const fs = require("fs").promises;

// const _initialPrizeDrawNumber = 282;
// https://servicebus2.caixa.gov.br/portaldeloterias/api/quina
// https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena
// https://servicebus2.caixa.gov.br/portaldeloterias/api/duplasena
// https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil
// https://servicebus2.caixa.gov.br/portaldeloterias/api/lotomania
// https://servicebus2.caixa.gov.br/portaldeloterias/api/diadesorte
// https://servicebus2.caixa.gov.br/portaldeloterias/api/timemania
// https://servicebus2.caixa.gov.br/portaldeloterias/api/federal
// https://servicebus2.caixa.gov.br/portaldeloterias/api/loteca
// https://servicebus2.caixa.gov.br/portaldeloterias/api/supersete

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
  mega: { url: _megaUrl, name: "mega" },
  quina: { url: _quinaUrl, name: "quina" },
  duplaSena: { url: _duplaSenaUrl, name: "duplaSena" },
  lotofacil: { url: _lotofacilUrl, name: "lotofacil" },
  lotomania: { url: _lotomaniaUrl, name: "lotomania" },
  diaDeSorte: { url: _diaDeSorteUrl, name: "diaDeSorte" },
  timeMania: { url: _timeManiaUrl, name: "timeMania" },
  federal: { url: _federalUrl, name: "federal" },
  loteca: { url: _lotecaUrl, name: "loteca" },
  superSete: { url: _superSeteUrl, name: "superSete" },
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

const nameFile = (prize, currentNumber, initialNumber) => {
  if (!prize) {
    return `mega_1_to_${currentNumber}.json`;
  }

  return initialNumber
    ? `${prize.name}_${initialNumber}_to_${currentNumber}.json`
    : `${prize.name}_1_to_${currentNumber}.json`;
};

const fetchAllDraws = async (prize, initialNumber) => {
  try {
    const currentData = await getPrizeDraw(null, prize.url);
    if (!currentData) {
      throw new Error("Failed to get current draw number");
    }

    const currentNumber = currentData.numero;

    const allDraws = [];

    const filename = nameFile(
      prize || prizes.mega,
      currentNumber,
      initialNumber
    );

    console.log(
      `Fetching draws for ${prize.name} from ${
        initialNumber ?? 1
      } to ${currentNumber} and saving to ${filename}`
    );

    for (let i = initialNumber ?? 1; i <= currentNumber; i++) {
      console.log(`Fetching ${prize.name}, draw ${i} of ${currentNumber}`);
      const drawData = await getPrizeDraw(i, prize.url);
      if (drawData) {
        allDraws.push(drawData);
      }
    }

    await fs.writeFile(
      `outputs/${filename}`,
      JSON.stringify(allDraws, null, 2)
    );
    console.log(`Successfully saved ${allDraws.length} draws to ${filename}`);

    return allDraws;
  } catch (error) {
    console.error("Error in fetchAllDraws:", error);
  }
};

// fetchAllDraws(prizes.lotofacil, 3463);
syncDb()
  .then(() => console.log("Database sync completed successfully"))
  .catch((error) => console.error("Error in syncDb:", error));
