const fs = require("fs").promises;

const _megaUrl =
  "https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena";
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

const getPrizeDraw = async (number) => {
  try {
    let url = _megaUrl;
    if (number) url = `${_megaUrl}/${number}`;
    const response = await fetch(url, {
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

const fetchAllDraws = async () => {
  try {
    const currentData = await getPrizeDraw();
    if (!currentData) {
      throw new Error("Failed to get current draw number");
    }

    const currentNumber = currentData.numero;

    const allDraws = [];

    for (let i = 1; i <= currentNumber; i++) {
      console.log(`Fetching draw ${i} of ${currentNumber}`);
      const drawData = await getPrizeDraw(i);
      if (drawData) {
        allDraws.push(drawData);
      }
    }

    const filename = `mega_1_to_${currentNumber}.json`;

    await fs.writeFile(filename, JSON.stringify(allDraws, null, 2));
    console.log(`Successfully saved ${allDraws.length} draws to ${filename}`);

    return allDraws;
  } catch (error) {
    console.error("Error in fetchAllDraws:", error);
  }
};

fetchAllDraws();
