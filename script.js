
"use strict";

// =========================================
// 01. CONFIGURAÇÕES
// =========================================

const $ = id => document.getElementById(id);

const SVG_NS = "http://www.w3.org/2000/svg";

const KEY = "ester-sorteio-v1";


// TEMPOS DAS ANIMAÇÕES

const DRAW_DURATION = 3200;
const GROW_DURATION = 2400;
const HARVEST_DURATION = 5200;
const TRUCK_ENTRY_DURATION = 800;
const TRUCK_LOADING_DURATION = 1800;
const TRUCK_EXIT_DURATION = 1000;
const EXTRACTION_DURATION = 5300;
const EVAPORATION_DURATION = 5300;
const CRYSTALLIZATION_DURATION = 5300;
const DRYING_DURATION = 5300;
const ETHANOL_DURATION = 5300;
const COGENERATION_DURATION = 5300;


// PESAGEM E COLETA DE AMOSTRA

const SCALE_ENTRY_DURATION = 1200;

const SCALE_WEIGHT_DURATION = 800;

const SAMPLE_DURATION = 2200;

const SCALE_EXIT_DURATION = 1100;


// CONFIGURAÇÕES DO CENÁRIO

const CANES_PER_SIDE = 7;

const MACHINE_Y = 228;

const TRUCK_Y = 236;

const SCALE_X = 270;

// DESCARREGAR CAMINHAO
const UNLOAD_ENTRY_DURATION = 1100;
const UNLOAD_LOWER_DURATION = 600;
const UNLOAD_LIFT_DURATION = 600;
const UNLOAD_TRANSFER_DURATION = 700;
const UNLOAD_DROP_DURATION = 600;
const UNLOAD_RETURN_DURATION = 600;
const UNLOAD_EXIT_DURATION = 1100;

// const UNLOAD_DURATION =
//     UNLOAD_ENTRY_DURATION +
//     UNLOAD_LOWER_DURATION +
//     UNLOAD_LIFT_DURATION +
//     UNLOAD_TRANSFER_DURATION +
//     UNLOAD_DROP_DURATION +
//     UNLOAD_RETURN_DURATION +
//     UNLOAD_EXIT_DURATION;

// DESCARGA LATERAL DA CANA - HILO
const UNLOAD_DURATION = 5300;

// CONTROLE DO SISTEMA

let busy = false;

let activeDrawQuantity = 1;

let batchView = null;

let batchPlayback = null;

let batchAnimationSignal = null;

const BATCH_FADE_MS = 350;

let presentationMode = false;

let presentationChanging = false;

let enteredFullscreen = false;


// DADOS DO SISTEMA

let state = {
    people: [],
    winners: [],
    prizes: [],
    rounds: 0
};

let plants = [];

let lastDust = 0;


// =========================================
// 02. FUNÇÕES AUXILIARES
// =========================================

const sleep = ms =>
    new Promise(resolve => setTimeout(resolve, ms));


const reducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;


function pause(ms) {

    const duration =
        reducedMotion() ? 0 : ms;

    const signal = batchAnimationSignal;

    if (!signal) return sleep(duration);

    return new Promise((resolve, reject) => {

        if (signal.aborted) {

            reject(signal.reason);

            return;
        }

        const timer = setTimeout(() => {

            signal.removeEventListener(
                "abort",
                onAbort
            );

            resolve();

        }, duration);


        function onAbort() {

            clearTimeout(timer);

            reject(signal.reason);
        }


        signal.addEventListener(
            "abort",
            onAbort,
            { once: true }
        );
    });
}


function createSVGElement(tag, attrs = {}) {

    const el = document.createElementNS(SVG_NS, tag);

    for (const [key, value] of Object.entries(attrs)) {

        el.setAttribute(key, value);

    }

    return el;

}


function tween(duration, update) {

    const signal = batchAnimationSignal;

    return new Promise((resolve, reject) => {

        if (reducedMotion()) duration = 0;

        if (signal?.aborted) {

            reject(signal.reason);

            return;
        }

        let start;

        let frameId;


        function cleanup() {

            signal?.removeEventListener(
                "abort",
                onAbort
            );
        }


        function onAbort() {

            cancelAnimationFrame(frameId);

            cleanup();

            reject(signal.reason);
        }


        signal?.addEventListener(
            "abort",
            onAbort,
            { once: true }
        );


        function frame(time) {

            try {

                if (start === undefined) {

                    start = time;
                }

                const p = duration === 0

                    ? 1

                    : Math.min(
                        (time - start) / duration,
                        1
                    );

                update(p);

                if (p < 1) {

                    frameId =
                        requestAnimationFrame(frame);

                } else {

                    cleanup();

                    resolve();
                }

            } catch (error) {

                cleanup();

                reject(error);
            }
        }

        frameId =
            requestAnimationFrame(frame);
    });
}


const ease = p => p * p * (3 - 2 * p);


// =========================================
// 03. ARMAZENAMENTO E PARTICIPANTES
// =========================================

function load() {

    try {

        const saved = JSON.parse(
            localStorage.getItem(KEY)
        );

        if (
            saved &&
            Array.isArray(saved.people) &&
            Array.isArray(saved.winners)
        ) {

            state.people = saved.people;

            // Recuperar os ganhadores existentes.
// Resultados antigos serão considerados rodadas individuais.

state.winners = saved.winners.map((person, index) => ({
    ...person,

    round:
        Number.isSafeInteger(person.round) &&
        person.round > 0

            ? person.round

            : index + 1
}));

// Recuperar os prêmios cadastrados.

state.prizes = Array.isArray(saved.prizes)
    ? saved.prizes
    : [];

// Identificar a última rodada registrada.

state.rounds = state.winners.reduce(
    (maximum, person) =>
        Math.max(maximum, person.round),
    0
);

        }

    } catch (error) {

        console.error(
            "Erro ao recuperar os dados:",
            error
        );

    }

}


function save() {

    try {

        localStorage.setItem(
            KEY,
            JSON.stringify(state)
        );

        return true;

    } catch (error) {

        $("notice").textContent =

            "Não foi possível salvar os dados. " +

            "Exporte os resultados antes de fechar.";

        console.error(error);

        return false;

    }

}


function available() {

    const used = new Set(
        state.winners.map(p => p.id)
    );

    return state.people.filter(
        p => !used.has(p.id)
    );

}


// =========================================
// CRIAR REGISTROS VISUAIS
// =========================================

function entry(person, index) {

    const element = document.createElement("div");

    element.className = "entry";


    const number = document.createElement("span");

    number.className = "num";

    number.textContent = index;


    const details = document.createElement("div");

    details.className = "entry-details";


    const name = document.createElement("strong");

    name.textContent = person.name;


    const registration = document.createElement("small");

    registration.textContent =
        "Matrícula: " + person.id;


    details.append(name, registration);

    if (person.sector) {

    const sector =
        document.createElement("small");

    sector.className = "entry-sector";

    sector.textContent =
        "Setor: " + person.sector;

    details.appendChild(sector);
}

    if (person.prizeName) {

    const prize = document.createElement("small");

    prize.className = "entry-prize";

    prize.textContent =
        "Prêmio: " + person.prizeName;

    details.appendChild(prize);
}

    element.append(number, details);

    return element;

}


function emptyMessage(text) {

    const element = document.createElement("div");

    element.className = "empty-message";

    element.textContent = text;

    return element;

}


// =========================================
// ATUALIZAR INTERFACE
// =========================================

function render() {

    $("stage").classList.toggle("sorteio-em-andamento", busy);

    const people = available();


    // INDICADORES

    $("total").textContent =
        state.people.length;

    $("remaining").textContent =
        people.length;

    $("count").textContent =
        state.winners.length;


    // BOTÃO DO SORTEIO

    $("draw").disabled =
        busy || people.length === 0;


    $("draw").textContent = busy

        ? "Sorteando..."

        : (
            !people.length && state.people.length

                ? "Sorteio concluído"

                : state.winners.length

                    ? "Sortear próximo participante"

                    : "Sortear participante"
        );


    // BLOQUEAR COMANDOS DURANTE O SORTEIO

    for (const id of [
        "add",
        "import",
        "reset",
        "clear"
    ]) {

        $(id).disabled = busy;

    }


    $("export").disabled =
        busy || !state.winners.length;
        renderPrizes();

    // HISTÓRICO

    const history = $("history");

    history.replaceChildren();


    if (!state.winners.length) {

        history.append(
            emptyMessage("Nenhum ganhador ainda.")
        );

    } else {

        state.winners
            .slice()
            .reverse()
            .forEach((p, i) => {

                history.append(
                    entry(p, state.winners.length - i)
                );

            });

    }


    // PESQUISA

    const query = $("search")
        .value
        .trim()
        .toLocaleLowerCase("pt-BR");


    const filtered = people.filter(p =>

        (p.name + " " + p.id + " " + (p.sector || ""))

            .toLocaleLowerCase("pt-BR")

            .includes(query)

    );


    const list = $("list");

    list.replaceChildren();


    if (!filtered.length) {

        list.append(
            emptyMessage("Nenhum participante disponível.")
        );

    } else {

        filtered.slice(0, 150).forEach((p, i) => {

            list.append(entry(p, i + 1));

        });

    }


    if (filtered.length > 150) {

        list.append(

            emptyMessage(

                `Exibindo 150 de ${filtered.length} ` +

                "participantes. Utilize a busca."

            )

        );

    }


    if (!busy && !state.winners.length) {

        $("hint").textContent = people.length

            ? "Tudo pronto. Boa sorte a todos!"

            : "Cadastre os participantes para começar.";

    }

}


// =========================================
// 04. IMPORTAÇÃO CSV / TXT / EXCEL
// =========================================

function parseLine(line, separator) {

    const result = [];

    let value = "";

    let quoted = false;


    for (let i = 0; i < line.length; i++) {

        const char = line[i];


        if (char === '"') {

            if (quoted && line[i + 1] === '"') {

                value += '"';

                i++;

            } else {

                quoted = !quoted;

            }

        } else if (
            char === separator &&
            !quoted
        ) {

            result.push(value.trim());

            value = "";

        } else {

            value += char;

        }

    }


    if (quoted) return [];


    result.push(value.trim());

    return result;

}


function add(text) {

    if (busy) return;

    const people = state.people.map(
        person => ({ ...person })
    );

    const existing = new Map(
        people.map(person => [person.id, person])
    );

    let added = 0;

    let updated = 0;

    let duplicates = 0;

    let invalid = 0;


    for (const line of text
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)) {

        if (!line.trim()) continue;


        // IDENTIFICAR O SEPARADOR

        const candidates = ["\t", ";", ","].map(
            separator => parseLine(line, separator)
        );

        const parts = candidates.find(
            fields => fields.length > 1
        ) || [];


        // MATRÍCULA, NOME E SETOR

        const [id, name, sector = ""] = parts;


        // IGNORAR CABEÇALHO

        const header = (id || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[.\s]/g, "")
            .toLowerCase();

        if (

            /^(matricula|registro|codigo|cod|id)$/.test(header) &&

            /^nome\b/i.test(name || "")

        ) {

            continue;
        }


        // VALIDAR DADOS

        if (

            !id ||

            !name ||

            (parts.length !== 2 &&
             parts.length !== 3)

        ) {

            invalid++;

            continue;
        }


        // ATUALIZAR PARTICIPANTES EXISTENTES

        if (existing.has(id)) {

            const person = existing.get(id);

            if (
                sector &&
                person.sector !== sector
            ) {

                person.sector = sector;

                updated++;

            } else {

                duplicates++;
            }

            continue;
        }


        // CADASTRAR NOVO PARTICIPANTE

        const person = {

            id,

            name,

            sector
        };

        people.push(person);

        existing.set(id, person);

        added++;
    }


    // COMPLETAR SETOR DOS GANHADORES ANTIGOS

    let completed = 0;

    const winners = state.winners.map(person => {

        const sector =
            existing.get(person.id)?.sector;

        if (!person.sector && sector) {

            completed++;

            return {

                ...person,

                sector
            };
        }

        return person;
    });


    // SALVAR SEM PERDER OS DADOS EXISTENTES

    if (added || updated || completed) {

        const saved = commitState({

            ...state,

            people,

            winners
        });

        if (!saved) {

            $("notice").textContent =
                "Não foi possível salvar os participantes.";

            return;
        }

        if (completed) restoreScene();

        $("source").value = "";
    }


    // RESULTADO DA IMPORTAÇÃO

    $("notice").textContent =

        `${added} adicionado(s) • ` +

        `${updated} setor(es) atualizado(s) • ` +

        `${completed} ganhador(es) complementado(s) • ` +

        `${duplicates} repetido(s) • ` +

        `${invalid} inválido(s).`;

    render();
}


async function importFile(event) {

    const file = event.target.files[0];

    if (!file) return;


    try {

        let text = await file.text();


        if (text.includes("\uFFFD")) {

            text = new TextDecoder(

                "windows-1252"

            ).decode(

                await file.arrayBuffer()

            );

        }


        add(text);

    } catch (error) {

        $("notice").textContent =

            "Não foi possível importar o arquivo.";

        console.error(error);

    } finally {

        event.target.value = "";

    }

}


// =========================================
// SORTEIO ALEATÓRIO
// =========================================

function random(maximum) {

    if (

        !Number.isSafeInteger(maximum) ||

        maximum < 1 ||

        maximum > 4294967296

    ) {

        throw new Error(
            "Quantidade de participantes inválida."
        );

    }


    const limit =

        4294967296 - (4294967296 % maximum);


    const array = new Uint32Array(1);


    do {

        crypto.getRandomValues(array);

    } while (array[0] >= limit);


    return array[0] % maximum;

}

// Embaralha os números utilizando Fisher-Yates
function shuffleNumbers(numbers) {
    for (let i = numbers.length - 1; i > 0; i--) {
        const j = random(i + 1);

        [numbers[i], numbers[j]] = [
            numbers[j],
            numbers[i]
        ];
    }

    return numbers;
}

// Distribui os números entre os participantes
function assignDrawNumbers() {
    const total = state.people.length;

    // Cria os números de 1 até o total de participantes
    const numbers = Array.from(
        { length: total },
        (_, index) => index + 1
    );

    const used = new Set();

    // Verifica os números já atribuídos
    const valid = state.people.every(person => {
        const number = person.drawNumber;

        if (number === undefined) return true;

        if (
            !Number.isInteger(number) ||
            number < 1 ||
            number > total ||
            used.has(number)
        ) {
            return false;
        }

        used.add(number);
        return true;
    });

    // Identifica participantes sem número
    const missing = state.people.filter(
        person => person.drawNumber === undefined
    );

    if (!valid || (!state.winners.length && missing.length)) {
        // Nova distribuição completa
        shuffleNumbers(numbers);

        state.people.forEach((person, index) => {
            person.drawNumber = numbers[index];
        });

    } else if (missing.length) {
        // Distribui números para novos participantes
        const remaining = shuffleNumbers(
            numbers.filter(number => !used.has(number))
        );

        missing.forEach((person, index) => {
            person.drawNumber = remaining[index];
        });

    } else {
        return;
    }

    save();
}

// Sorteia um número e identifica o participante
function drawByNumber(people) {
    assignDrawNumbers();

    const availableNumbers = people
        .map(person => person.drawNumber)
        .sort((a, b) => a - b);

    const selectedNumber =
        availableNumbers[random(availableNumbers.length)];

    const winner = people.find(
        person => person.drawNumber === selectedNumber
    );

    console.log("Número sorteado:", selectedNumber);
    console.log("Participante sorteado:", winner);

    return winner;
}

// =========================================
// 05. DESENHAR O CANAVIAL
// =========================================

function createCane(index) {

    const stalks = [

        "#91B65D",

        "#A4BF70",

        "#7E9F4D",

        "#B0C77A",

        "#88AA57"

    ];


    const leaves = [

        "#638A48",

        "#719B46",

        "#8CAF58",

        "#A4C46D"

    ];


    const stalk =
        stalks[index % stalks.length];

    const leaf =
        leaves[index % leaves.length];

    const light =
        leaves[(index + 2) % leaves.length];


    return `

        <!-- CAULE -->

        <path
            d="M-6 0 Q-7 -100 -4 -200
               L-1 -295 H11 L8 -200
               Q5 -100 6 0 Z"
            fill="${stalk}"
        />

        <path
            d="M-6 0 Q-7 -100 -4 -200
               L-1 -295 H3 L0 -200
               Q-3 -100 -2 0 Z"
            fill="#456C35"
            opacity=".55"
        />

        <path
            d="M-5 -32 H6
               M-5 -72 H6
               M-4 -112 H7
               M-4 -152 H7
               M-3 -192 H8
               M-2 -232 H9
               M-1 -272 H10"
            stroke="#D2DE9A"
            stroke-width="3"
        />


        <!-- FOLHAS ESQUERDAS -->

        <g class="cane-leaves">

            <path
                d="M5 -275
                   Q-32 -325 -60 -304
                   Q-30 -298 5 -254 Z"
                fill="${leaf}"
            />

            <path
                d="M3 -220
                   Q-40 -278 -62 -252
                   Q-30 -243 3 -200 Z"
                fill="#719B46"
            />

            <path
                d="M2 -158
                   Q-42 -212 -61 -189
                   Q-28 -179 2 -140 Z"
                fill="${leaf}"
            />

            <path
                d="M1 -100
                   Q-46 -151 -57 -126
                   Q-31 -119 1 -82 Z"
                fill="#62873E"
            />

            <path
                d="M5 -268 Q-32 -296 -52 -302
                   M3 -212 Q-30 -239 -55 -249
                   M2 -150 Q-29 -177 -54 -186"
                fill="none"
                stroke="#D5E4A0"
                stroke-width="1"
                opacity=".55"
            />

        </g>


        <!-- FOLHAS DIREITAS -->

        <g class="cane-leaves">

            <path
                d="M7 -260
                   Q40 -318 62 -296
                   Q36 -282 7 -239 Z"
                fill="${light}"
            />

            <path
                d="M5 -200
                   Q48 -259 62 -232
                   Q30 -219 5 -181 Z"
                fill="#8CAF58"
            />

            <path
                d="M4 -140
                   Q44 -197 61 -173
                   Q31 -163 4 -120 Z"
                fill="${light}"
            />

            <path
                d="M3 -78
                   Q37 -130 59 -109
                   Q31 -97 3 -60 Z"
                fill="#719B46"
            />

            <path
                d="M7 -252 Q36 -282 57 -294
                   M5 -192 Q35 -220 57 -229
                   M4 -132 Q35 -160 57 -170"
                fill="none"
                stroke="#D5E4A0"
                stroke-width="1"
                opacity=".55"
            />

        </g>

    `;

}


// =========================================
// CONSTRUIR O CANAVIAL
// =========================================

function createField() {

    const field = $("caneField");

    field.replaceChildren();

    plants = [];


    const heights = [

        .72,

        .95,

        .82,

        1,

        .65,

        .88,

        .55

    ];


    for (let side = 0; side < 2; side++) {

        for (let i = 0; i < CANES_PER_SIDE; i++) {

            const index = side * CANES_PER_SIDE + i;


            const x =

                (side === 0 ? 15 : 775) +

                i * 210 / Math.max(1, CANES_PER_SIDE - 1);


            const wrapper = createSVGElement("g", {

                transform:

                    `translate(${x} 393) ` +

                    `scale(${heights[i % heights.length]})`

            });


            const plant = createSVGElement("g", {

                class: "cane-plant"

            });


            plant.style.setProperty(

                "--grow-delay",

                `${(i % 5) * .13}s`

            );


            plant.style.setProperty(

                "--plant-opacity",

                i % 2 === 0 ? ".85" : ".98"

            );


            plant.style.setProperty(

                "--wind-duration",

                `${2.5 + (i % 4) * .35}s`

            );


            plant.style.setProperty(

                "--wind-delay",

                `${-i * .4}s`

            );


            plant.innerHTML = createCane(index);


            wrapper.appendChild(plant);

            field.appendChild(wrapper);


            plants.push({

                element: plant,

                x

            });

        }

    }

}


// =========================================
// CONSTRUIR RODAS DO CAMINHÃO
// =========================================

function createTruckWheels() {

    const container = $("truckWheels");

    container.replaceChildren();


    for (const x of [38, 80, 270, 310, 414]) {

        const wrapper = createSVGElement("g", {

            transform: `translate(${x} 146)`

        });


        const wheel = createSVGElement("g", {

            class: "truck-wheel"

        });


        wheel.innerHTML = `

            <circle
                r="17"
                fill="#20262B"
                stroke="#13171A"
                stroke-width="2"
            />

            <circle
                r="12"
                fill="#424A50"
            />

            <circle
                r="8"
                fill="#A7B1B8"
            />

            <path
                d="M0 -7 V7 M-7 0 H7"
                stroke="#586269"
                stroke-width="3"
            />

            <circle
                r="3"
                fill="#333B42"
            />

        `;


        wrapper.appendChild(wheel);

        container.appendChild(wrapper);

    }

}


// =========================================
// CONTROLAR ESTADO DO CANAVIAL
// =========================================

function setField(status, immediate = false) {

    const scene = $("agricultureScene");


    if (immediate) {

        scene.classList.add("no-transition");

    }


    scene.classList.toggle(

        "field-visible",

        status !== "empty"

    );


    for (const plant of plants) {

        plant.element.classList.toggle(

            "grown",

            status === "grown"

        );


        plant.element.classList.toggle(

            "cut",

            status === "cut"

        );

    }


    if (immediate) {

        scene.getBoundingClientRect();

        scene.classList.remove("no-transition");

    }

}


// =========================================
// 06. NOVO CENÁRIO: BALANÇA E SONDA
//
// Criado diretamente pelo JavaScript.
// Não exige alterações no HTML ou CSS.
// =========================================

function createScaleStation() {

    const scene = $("agricultureScene");


    const station = createSVGElement("g", {

        id: "scaleStation",

        visibility: "hidden"

    });


    station.innerHTML = `

        <!-- =================================
             PLATAFORMA E RAMPAS DA BALANÇA
        ================================== -->

        <path
            d="M100 400
               L235 390
               H765
               L900 400
               Z"
            fill="#828D95"
            stroke="#26323D"
            stroke-width="2"
        />

        <rect
            x="235"
            y="390"
            width="530"
            height="10"
            rx="2"
            fill="#4C5964"
        />

        <path
            d="M240 392 H760"
            stroke="#D6BC61"
            stroke-width="3"
            stroke-dasharray="18 9"
        />


        <!-- =================================
             ESTRUTURA DA SONDA DE AMOSTRAGEM
        ================================== -->

        <path
            d="M205 390 V188 H438"
            fill="none"
            stroke="#35434E"
            stroke-width="20"
            stroke-linejoin="round"
        />

        <path
            d="M205 390 V188 H438"
            fill="none"
            stroke="#A3B0B9"
            stroke-width="12"
            stroke-linejoin="round"
        />

        <path
            d="M205 247 L270 188"
            stroke="#A3B0B9"
            stroke-width="8"
        />


        <!-- BASE DA ESTRUTURA -->

        <rect
            x="185"
            y="383"
            width="40"
            height="7"
            rx="2"
            fill="#35434E"
        />


        <!-- SUPORTE SUPERIOR DA SONDA -->

        <rect
            x="418"
            y="179"
            width="40"
            height="18"
            rx="4"
            fill="#D8B64B"
            stroke="#67582D"
            stroke-width="2"
        />


        <!-- =================================
             PAINEL DIGITAL DE PESAGEM
        ================================== -->

        <rect
            x="793"
            y="337"
            width="12"
            height="56"
            fill="#697681"
        />

        <rect
            x="716"
            y="275"
            width="166"
            height="63"
            rx="7"
            fill="#27313C"
            stroke="#AAB7C1"
            stroke-width="2"
        />

        <rect
            x="722"
            y="295"
            width="154"
            height="36"
            rx="3"
            fill="#101D25"
        />


        <!-- IDENTIFICAÇÃO DO PAINEL -->

        <text
            x="799"
            y="289"
            font-size="11"
            font-weight="bold"
            text-anchor="middle"
            fill="#F0F3F5"
        >
            BALANÇA · SIMULAÇÃO
        </text>


        <!-- PESO DIGITAL -->

        <text
            id="scaleWeight"
            x="799"
            y="320"
            font-family="monospace"
            font-size="20"
            font-weight="bold"
            text-anchor="middle"
            fill="#8DE8A9"
        >
            -- kg
        </text>


        <!-- SINALIZADOR -->

        <circle
            id="scaleSignal"
            cx="868"
            cy="283"
            r="3"
            fill="#E5B74B"
        />




    `;


    // ESTRUTURA ATRÁS DOS VEÍCULOS

    scene.insertBefore(

        station,

        $("harvester")

    );


    // =====================================
    // SONDA MÓVEL
    // =====================================

    const sampler = createSVGElement("g", {

        id: "sampleStation",

        visibility: "hidden"

    });


    sampler.innerHTML = `

        <!-- CILINDRO HIDRÁULICO -->

        <rect
            x="426"
            y="196"
            width="24"
            height="46"
            rx="4"
            fill="#75848E"
            stroke="#35434E"
            stroke-width="2"
        />

        <path
            d="M430 200 V238"
            stroke="#CAD4DA"
            stroke-width="3"
        />


        <!-- HASTE TELESCÓPICA -->

        <rect
            id="sampleRod"
            x="434"
            y="222"
            width="8"
            height="26"
            rx="2"
            fill="#DCE4E8"
            stroke="#64737C"
            stroke-width="1"
        />


        <!-- PONTA DA SONDA -->

        <g id="sampleProbe">

            <path
                d="M432 244
                   H444
                   V254
                   L438 260
                   L432 254
                   Z"
                fill="#AAB7C1"
                stroke="#475760"
                stroke-width="2"
            />


            <!-- AMOSTRA COLETADA -->

            <rect
                id="sampleMaterial"
                x="435"
                y="246"
                width="6"
                height="7"
                fill="#B6C67A"
                visibility="hidden"
            />

        </g>


        <g id="sampleDone" visibility="hidden"></g>

    `;


    // SONDA À FRENTE DA CARGA DO CAMINHÃO

    scene.appendChild(sampler);

}


// =========================================
// OCULTAR E RESTAURAR A BALANÇA
// =========================================

function hideScaleStation() {

    $("scaleStation").setAttribute(

        "visibility",

        "hidden"

    );


    $("sampleStation").setAttribute(

        "visibility",

        "hidden"

    );


    $("sampleProbe").setAttribute(

        "transform",

        "translate(0 0)"

    );


    $("sampleRod").setAttribute(

        "height",

        "26"

    );


    $("sampleMaterial").setAttribute(

        "visibility",

        "hidden"

    );


    $("sampleDone").setAttribute(

        "visibility",

        "hidden"

    );


    $("scaleWeight").textContent = "-- kg";


    $("scaleSignal").setAttribute(

        "fill",

        "#E5B74B"

    );

}


// =========================================
// EXIBIR BALANÇA E SONDA
// =========================================

function showScaleStation() {

    hideScaleStation();


    $("scaleStation").setAttribute(

        "visibility",

        "visible"

    );


    $("sampleStation").setAttribute(

        "visibility",

        "visible"

    );

}


// =========================================
// 07. CONTROLE DE CENÁRIO E MOVIMENTAÇÃO
// =========================================

function setVehiclePosition(vehicle, x, y) {

    vehicle.setAttribute(

        "transform",

        `translate(${x} ${y})`

    );

}


// =========================================
// OCULTAR VEÍCULOS
// =========================================

function hideVehicles() {

    const harvester = $("harvester");

    const truck = $("caneTruck");


    harvester.classList.remove(

        "visible",

        "moving",

        "cutting",

        "transferring"

    );


    truck.classList.remove(

        "visible",

        "moving",

        "reversing"

    );


    setVehiclePosition(

        harvester,

        1100,

        MACHINE_Y

    );


    setVehiclePosition(

        truck,

        1100,

        TRUCK_Y

    );


    $("caneTransfer").classList.remove("active");


    $("truckLoad").style.transform = "scaleY(0)";


    $("dustLayer").replaceChildren();


    hideScaleStation();

}


// =========================================
// LIMPAR CENÁRIO
// =========================================

function resetScene() {

    $("stage").classList.remove(

        "celebrating",

        "drawing",

        "working"

    );


    hideVehicles();


    setField("empty", true);

}


// =========================================
// MOVIMENTAR VEÍCULOS
// =========================================

async function moveVehicle(

    vehicle,

    fromX,

    toX,

    y,

    duration,

    onFrame = null

) {

    setVehiclePosition(

        vehicle,

        fromX,

        y

    );


    vehicle.classList.add(

        "visible",

        "moving"

    );


    try {

        await tween(duration, p => {

            const x =

                fromX +

                (toX - fromX) * ease(p);


            setVehiclePosition(

                vehicle,

                x,

                y

            );


            if (onFrame) {

                onFrame(x, p);

            }

        });

    } finally {

        vehicle.classList.remove("moving");

    }

}


// =========================================
// POEIRA DOS VEÍCULOS
// =========================================

function createDust(x, y = 389) {

    if (reducedMotion()) return;


    const particle = createSVGElement("circle", {

        class: "dust-particle",

        cx: x,

        cy: y,

        r: 3 + Math.random() * 5

    });


    $("dustLayer").appendChild(particle);


    particle.addEventListener(

        "animationend",

        () => particle.remove(),

        { once: true }

    );


    setTimeout(

        () => particle.remove(),

        1500

    );

}


function vehicleDust(x) {

    const now = performance.now();


    if (now - lastDust > 120) {

        createDust(x);

        lastDust = now;

    }

}


// =========================================
// 08. PRIMEIRA ETAPA
//
// CRESCIMENTO DA CANA
// =========================================

async function growCane() {

    hideVehicles();


    setField("empty", true);


    $("agricultureScene").getBoundingClientRect();


    setField("grown");


    await pause(GROW_DURATION);

}


// =========================================
// 09. SEGUNDA ETAPA
//
// COLHEITA DA CANA
// =========================================

async function harvestCane() {

    const stage = $("stage");

    const harvester = $("harvester");


    hideVehicles();


    setField("grown", true);


    stage.classList.add("working");


$   ("status").textContent = "SORTEANDO...";


    $("hint").textContent =

        "A próxima conquista está por vir.";


    harvester.classList.add("cutting");


    // COLHEDORA DA DIREITA PARA A ESQUERDA

    await moveVehicle(

        harvester,

        1050,

        -320,

        MACHINE_Y,

        HARVEST_DURATION,

        x => {

            const cuttingPosition =

                x + 26 * .85;


            // CORTE INDIVIDUAL DAS CANAS

            for (const plant of plants) {

                if (

                    cuttingPosition <= plant.x &&

                    !plant.element.classList.contains("cut")

                ) {

                    plant.element.classList.remove("grown");

                    plant.element.classList.add("cut");

                    createDust(plant.x);

                }

            }


            // POEIRA DA COLHEDORA

            if (x > -220 && x < 1000) {

                vehicleDust(x + 185);

            }

        }

    );


    harvester.classList.remove(

        "visible",

        "moving",

        "cutting"

    );


    setField("cut", true);


    $("dustLayer").replaceChildren();


    stage.classList.remove("working");

}


// =========================================
// 10. TERCEIRA ETAPA
//
// CARREGAMENTO DO CAMINHÃO
// =========================================

async function transferCane(duration) {

    const harvester = $("harvester");

    const transfer = $("caneTransfer");

    const load = $("truckLoad");


    transfer.classList.add("active");

    harvester.classList.add("transferring");


    const sourceX = 110 + 306 * .85;

    const sourceY = MACHINE_Y + 39 * .85;

    const targetX = 335 + 115 * .95;


    try {

        await tween(duration, p => {

            // AUMENTAR O VOLUME DA CARGA

            load.style.transform = `scaleY(${p})`;


            // ALTURA DA CANA NA CARROCERIA

            const targetY =

                TRUCK_Y + (125 - p * 83) * .95;


            // TRAJETÓRIA DA CANA PICADA

            const path =

                `M ${sourceX} ${sourceY} ` +

                `Q ${(sourceX + targetX) / 2} ` +

                `${sourceY - 15} ` +

                `${targetX} ${targetY}`;


            $("caneStream").setAttribute(

                "d",

                path

            );


            $("caneStreamLight").setAttribute(

                "d",

                path

            );

        });

    } finally {

        transfer.classList.remove("active");

        harvester.classList.remove("transferring");

    }

}


// =========================================
// CARREGAMENTO COMPLETO DO CAMINHÃO
// =========================================

async function loadCaneTruck() {

    const stage = $("stage");

    const harvester = $("harvester");

    const truck = $("caneTruck");


    hideVehicles();


    setField("cut", true);


    stage.classList.add("working");


    // ENTRADA DA COLHEDORA

    $("status").textContent = "SORTEANDO...";


    $("hint").textContent =

        "Posicionando a colhedora...";


    await moveVehicle(

        harvester,

        1050,

        110,

        MACHINE_Y,

        800

    );


    // ENTRADA DO CAMINHÃO

    $("hint").textContent =

        "Posicionando o caminhão canavieiro...";


    truck.classList.add("reversing");


    await moveVehicle(

        truck,

        1100,

        335,

        TRUCK_Y,

        TRUCK_ENTRY_DURATION

    );


    truck.classList.remove("reversing");


    // TRANSFERÊNCIA DA CANA

    $("status").textContent = "SORTEANDO...";


    $("hint").textContent =

        "Transferindo a matéria-prima para o caminhão.";


    await transferCane(

        TRUCK_LOADING_DURATION

    );


    // CARREGAMENTO CONCLUÍDO

    $("status").textContent = "SORTEANDO...";


    $("hint").textContent =

        "A cana está pronta para seguir até a indústria.";


    await pause(200);


    // SAÍDA DO CAMINHÃO

    $("hint").textContent =

        "Transportando a cana para a indústria...";


    await moveVehicle(

        truck,

        335,

        1100,

        TRUCK_Y,

        TRUCK_EXIT_DURATION,

        x => {

            if (x < 1000) {

                vehicleDust(x + 40);

            }

        }

    );


    truck.classList.remove("visible");


    // SAÍDA DA COLHEDORA

    await moveVehicle(

        harvester,

        110,

        -320,

        MACHINE_Y,

        700

    );


    hideVehicles();


    setField("cut", true);


    stage.classList.remove("working");

}


// =========================================
// 11. QUARTA ETAPA
//
// PESAGEM + COLETA DE AMOSTRA
// DURAÇÃO TOTAL: 5,3 SEGUNDOS
// =========================================

async function weighAndSample() {

    const stage = $("stage");

    const truck = $("caneTruck");


    // RESTAURAR CENÁRIO

    hideVehicles();


    // O CAMINHÃO CHEGOU À INDÚSTRIA.
    // NÃO EXISTE MAIS CANAVIAL NO CENÁRIO.

    setField("empty", true);


    stage.classList.add("working");


    // EXIBIR BALANÇA E SONDA

    showScaleStation();


    // CAMINHÃO JÁ ESTÁ CARREGADO

    $("truckLoad").style.transform = "scaleY(1)";


    try {

        /* =================================
           PRIMEIRO: ENTRADA NA BALANÇA
           DURAÇÃO: 1,2 SEGUNDOS
        ================================== */

        $("status").textContent = "SORTEANDO...";


        $("hint").textContent =

            "Caminhão carregado chegando à indústria.";


        await moveVehicle(

            truck,

            -480,

            SCALE_X,

            TRUCK_Y,

            SCALE_ENTRY_DURATION

        );


        /* =================================
           SEGUNDO: PESAGEM DO CAMINHÃO
           DURAÇÃO: 0,8 SEGUNDOS
        ================================== */

        $("status").textContent = "SORTEANDO...";


        $("hint").textContent =

            "Registrando o peso bruto da carga.";


        await tween(SCALE_WEIGHT_DURATION, p => {

            // PESO FICTÍCIO PARA A ANIMAÇÃO

            const weight =

                Math.round(68420 * p / 10) * 10;


            $("scaleWeight").textContent =

                weight.toLocaleString("pt-BR") +

                " kg";

        });


        // SINAL VERDE APÓS PESAGEM

        $("scaleSignal").setAttribute(

            "fill",

            "#8DE8A9"

        );


        /* =================================
           TERCEIRO: COLETA DE AMOSTRA
           DURAÇÃO: 2,2 SEGUNDOS
        ================================== */

        $("status").textContent = "SORTEANDO...";


        $("hint").textContent =

            "A sonda coleta uma amostra de cana.";


        await tween(SAMPLE_DURATION, p => {

            const ms = p * SAMPLE_DURATION;

            let distance;


            // 0,8 SEGUNDOS DESCENDO

            if (ms < 800) {

                distance =

                    58 * ease(ms / 800);

            }


            // 0,6 SEGUNDOS COLETANDO

            else if (ms < 1400) {

                distance = 58;

            }


            // 0,8 SEGUNDOS SUBINDO

            else {

                distance =

                    58 * (

                        1 - ease(

                            Math.min(

                                (ms - 1400) / 800,

                                1

                            )

                        )

                    );

            }


            // MOVIMENTAR PONTA DA SONDA

            $("sampleProbe").setAttribute(

                "transform",

                `translate(0 ${distance})`

            );


            // ESTENDER HASTE HIDRÁULICA

            $("sampleRod").setAttribute(

                "height",

                26 + distance

            );


            // EXIBIR AMOSTRA APÓS COLETA

            $("sampleMaterial").setAttribute(

                "visibility",

                ms >= 1400

                    ? "visible"

                    : "hidden"

            );

        });


        // CONFIRMAÇÃO DA COLETA

        $("sampleDone").setAttribute(

            "visibility",

            "visible"

        );


        $("status").textContent = "SORTEANDO...";   


        $("hint").textContent =

            "Caminhão liberado para seguir à descarga.";


        /* =================================
           QUARTO: SAÍDA DO CAMINHÃO
           DURAÇÃO: 1,1 SEGUNDOS
        ================================== */

        await moveVehicle(

            truck,

            SCALE_X,

            1100,

            TRUCK_Y,

            SCALE_EXIT_DURATION

        );

    } finally {

        // OCULTAR VEÍCULOS E BALANÇA

        hideVehicles();


        stage.classList.remove("working");

    }

}


// QUINTA ETAPA: DESCARGA DA CANA
// 


async function unloadCaneTruck() {
    const stage = $("stage");
    const scene = $("agricultureScene");

    hideVehicles();
    setField("empty", true);

    stage.classList.add("working");

    $("status").textContent = "SORTEANDO...";

    const station = createSVGElement("g", {
        id: "hiloScene",
        transform: "translate(80 64) scale(0.84)"
    });

    try {
        station.innerHTML = `
            <defs>
                <linearGradient id="hlSteel" x1="0" y1="0" x2="0" y2="1">
                    <stop stop-color="#C3CFD8"/>
                    <stop offset=".5" stop-color="#8193A3"/>
                    <stop offset="1" stop-color="#465969"/>
                </linearGradient>

                <linearGradient id="hlBlue" x1="0" y1="0" x2="0" y2="1">
                    <stop stop-color="#657DB9"/>
                    <stop offset="1" stop-color="#2C3776"/>
                </linearGradient>

                <linearGradient id="hlGold">
                    <stop stop-color="#92752E"/>
                    <stop offset=".5" stop-color="#E4C66C"/>
                    <stop offset="1" stop-color="#AA8A3C"/>
                </linearGradient>

                <pattern id="hlCane" width="22" height="17"
                    patternUnits="userSpaceOnUse">

                    <rect width="22" height="17" fill="#89994F"/>

                    <path d="M2 4L10 8 M13 2L20 7
                             M3 15L11 11 M15 13L21 16"
                        stroke="#C4CF8A"
                        stroke-width="3"
                        stroke-linecap="round"/>

                    <path d="M2 10L7 13 M12 8L19 10"
                        stroke="#637B37"
                        stroke-width="2.4"/>

                    <path d="M5 2L6 4 M12 16L13 13"
                        stroke="#E0DCA3"
                        stroke-width="2"/>
                </pattern>

                <clipPath id="hlBeltClip">
                    <path d="M497 338H922L907 366H513Z"/>
                </clipPath>

                <g id="hlTire">
                    <rect x="-24" y="-37"
                        width="48" height="74" rx="15"
                        fill="#1D2631"
                        stroke="#151D28" stroke-width="3"/>

                    <path d="M-17 -26l8 8 m-8 3l8 8
                             m-8 3l8 8 m-8 3l8 8 m-8 3l8 8
                             M17 -26l-8 8 m8 3l-8 8
                             m8 3l-8 8 m8 3l-8 8 m8 3l-8 8"
                        stroke="#36434E" stroke-width="4"/>

                    <rect x="-8" y="-25"
                        width="16" height="50" rx="6"
                        fill="url(#hlSteel)"
                        stroke="#354551" stroke-width="2"/>

                    <rect x="-3" y="-19"
                        width="6" height="38" rx="3"
                        fill="#C4D0D8"/>
                </g>
            </defs>

            <!-- GALPÃO INDUSTRIAL -->

            <g fill="none" stroke="#98A9CE"
                stroke-width="4" opacity=".26">

                <path d="M65 371V107L500 32 935 107V371
                         M65 107H935
                         M120 107V371
                         M880 107V371
                         M380 107V371
                         M650 107V371"/>

                <path d="M65 107L230 79 380 107
                         500 32 650 107 780 81 935 107"/>

                <path d="M120 110L157 149
                         M880 110L843 149"/>
            </g>

            <!-- ILUMINAÇÃO -->

            <g fill="#FFF2BF" opacity=".55">
                <rect x="203" y="104" width="52" height="5" rx="2"/>
                <rect x="474" y="104" width="52" height="5" rx="2"/>
                <rect x="757" y="104" width="52" height="5" rx="2"/>
            </g>

            <ellipse cx="510" cy="375"
                rx="445" ry="12"
                fill="#141C3D" opacity=".45"/>

            <path d="M63 372H939"
                stroke="#8190B2" stroke-width="2"/>

            <!-- ESTRUTURA DO HILO -->

            <path d="M823 75H855V337H823Z"
                fill="#B3974A" opacity=".22"/>

            <path d="M823 76V337 M855 76V337"
                stroke="url(#hlGold)" stroke-width="8"/>

            <g stroke="#C6A650" stroke-width="4" fill="none">
                <path d="M823 82L855 124L823 166
                         L855 208L823 250L855 292L823 334"/>

                <path d="M855 82L823 124L855 166
                         L823 208L855 250L823 292L855 334"/>
            </g>

            <path d="M823 76L717 52L710 78L823 116Z"
                fill="#E5C76C" fill-opacity=".18"
                stroke="#BDA050" stroke-width="5"
                stroke-linejoin="round"/>

            <path d="M717 52L760 92L772 64L823 116
                     M710 78L772 64L823 76"
                stroke="#C9AB55"
                stroke-width="4" fill="none"/>

            <rect x="811" y="329"
                width="57" height="14" rx="3"
                fill="url(#hlSteel)"
                stroke="#394B5B" stroke-width="2"/>

            <!-- CABO DE AÇO -->

            <path id="hlCable"
                fill="none" stroke="#C1CCD9"
                stroke-width="3.5"
                stroke-linejoin="round"
                opacity="0"/>

            <path d="M720 66L839 95V293"
                fill="none"
                stroke="#37475A" stroke-width="3"/>

            <!-- POLIA -->

            <g transform="translate(720 66)">
                <g id="hlPulley">
                    <circle r="15"
                        fill="#465B70"
                        stroke="#263849" stroke-width="3"/>

                    <circle r="10"
                        fill="url(#hlSteel)"
                        stroke="#AABAC8"/>

                    <path d="M-8 0H8 M0 -8V8"
                        stroke="#546A7F" stroke-width="2.5"/>

                    <circle r="4" fill="#D4E1E9"/>
                </g>
            </g>

            <!-- MOTOR DO GUINCHO -->

            <rect x="818" y="277"
                width="43" height="41" rx="5"
                fill="url(#hlBlue)"
                stroke="#18264A" stroke-width="2"/>

            <circle cx="839" cy="297" r="12"
                fill="url(#hlSteel)"
                stroke="#43576A" stroke-width="2"/>

            <circle cx="839" cy="297" r="4"
                fill="#34495E"/>

            <!-- CARRETA VISTA POR TRÁS -->

            <g id="hlTrailer">

                <ellipse cx="355" cy="370"
                    rx="145" ry="7"
                    fill="#111A33" opacity=".45"/>

                <!-- EIXO E RODAS -->

                <path d="M278 337H437"
                    stroke="#273B4B" stroke-width="13"/>

                <path d="M278 301V329 M437 301V329"
                    stroke="#71818F" stroke-width="12"/>

                <use href="#hlTire"
                    transform="translate(278 332)"/>

                <use href="#hlTire"
                    transform="translate(437 332)"/>

                <!-- CHASSI FIXO -->

                <rect x="249" y="280"
                    width="222" height="27" rx="3"
                    fill="url(#hlSteel)"
                    stroke="#394B5A" stroke-width="2"/>

                <rect x="228" y="278"
                    width="263" height="14" rx="3"
                    fill="#5A6E80"
                    stroke="#263B4E" stroke-width="2"/>

                <rect x="236" y="289"
                    width="16" height="7" rx="2"
                    fill="#CE544B"/>

                <rect x="469" y="289"
                    width="15" height="7" rx="2"
                    fill="#CE544B"/>

                <path d="M261 290H280 M290 290H309
                         M414 290H433 M443 290H462"
                    stroke="#E2E7E8" stroke-width="3"/>

                <path d="M440 278L465 253L490 253V279Z"
                    fill="url(#hlSteel)"
                    stroke="#405567" stroke-width="2"/>

                <!-- FUNDO DA CAIXA BASCULANTE -->

                <g id="hlBoxBack">
                    <path d="M-218 -119H0V0H-218Z"
                        fill="#B8C9DB"
                        fill-opacity=".32"
                        stroke="#7088A4" stroke-width="2"/>

                    <path d="M-208 -109H-10V-10H-208Z"
                        fill="#66809B"
                        fill-opacity=".13"/>
                </g>

                <!-- CARGA DE CANA -->

                <path id="hlLoad"
                    fill="url(#hlCane)"
                    stroke="#758A43" stroke-width="1.4"/>

                <!-- ESTRUTURA DA CAIXA -->

                <g id="hlBoxFront" fill="none">

                    <path d="M-218 -119V0H0V-119"
                        stroke="#1C2D60" stroke-width="10"
                        stroke-linejoin="round"/>

                    <path d="M-218 -119V0H0V-119"
                        stroke="#617AB1" stroke-width="4"
                        stroke-linejoin="round"/>

                    <path d="M-208 -109V-10H-10V-109"
                        stroke="#A8BBCA"
                        stroke-width="2.5" opacity=".65"/>

                    <path d="M-221 -116H-209 M-5 -116H5"
                        stroke="#283E73"
                        stroke-width="8"
                        stroke-linecap="round"/>

                    <circle cx="-218" cy="0" r="7"
                        fill="#DFBD61"
                        stroke="#887135" stroke-width="2.5"/>
                </g>

                <!-- PIVÔ FIXO -->

                <circle cx="465" cy="270" r="11"
                    fill="#D9B85C"
                    stroke="#937633" stroke-width="3"/>

                <circle cx="465" cy="270" r="4"
                    fill="#615839"/>
            </g>

            <!-- MESA ALIMENTADORA -->

            <path d="M492 334H929L912 370H510Z"
                fill="#35495B"
                stroke="#A6B9C8" stroke-width="2.5"/>

            <g clip-path="url(#hlBeltClip)">

                <rect x="491" y="338"
                    width="442" height="28"
                    fill="#273746"/>

                <path id="hlBeltLines"
                    fill="none"
                    stroke="#91A4B5" stroke-width="3"/>
            </g>

            <g fill="#788C9E"
                stroke="#B5C4CE" stroke-width="2.5">

                <circle cx="515" cy="352" r="12"/>
                <circle cx="907" cy="352" r="12"/>
            </g>

            <path d="M493 334H929"
                stroke="#C3D0DA" stroke-width="4"/>

            <rect x="523" y="370"
                width="15" height="5" rx="1"
                fill="#75899D"/>

            <rect x="883" y="370"
                width="15" height="5" rx="1"
                fill="#75899D"/>

            <!-- CANA DESCARREGADA -->

            <path id="hlPile"
                fill="url(#hlCane)"
                stroke="#8C9E52" stroke-width="1.2"/>

            <g id="hlParticles"></g>
        `;

        scene.appendChild(station);

        // =====================================
        // FUNÇÕES AUXILIARES
        // =====================================

        const el = id => station.querySelector("#" + id);

        const attr = (id, key, value) =>
            el(id).setAttribute(key, value);

        const clamp = value =>
            Math.max(0, Math.min(1, value));

        const phase = (t, start, end) =>
            clamp((t - start) / (end - start));

        const pivotX = 465;
        const pivotY = 270;

        const boxWidth = 218;
        const boxHeight = 119;

        const initialArea =
            boxWidth * boxHeight * .79;

        function tiltAt(t) {
            return 112 *
                ease(phase(t, 1.05, 2.65)) *
                (1 - ease(phase(t, 3.2, 4.25)));
        }

        function rotatePoint(x, y, angle) {
            const rad = angle * Math.PI / 180;

            return [
                pivotX + x * Math.cos(rad) - y * Math.sin(rad),
                pivotY + x * Math.sin(rad) + y * Math.cos(rad)
            ];
        }

        function boxAt(angle) {
            return [
                [-boxWidth, -boxHeight],
                [0, -boxHeight],
                [0, 0],
                [-boxWidth, 0]
            ].map(point =>
                rotatePoint(point[0], point[1], angle)
            );
        }

        // Recorta a carga para manter sua superfície
        // horizontal durante o tombamento.

        function clipPolygon(polygon, y) {
            const result = [];

            for (let i = 0; i < polygon.length; i++) {
                const a = polygon[i];

                const b =
                    polygon[(i + 1) % polygon.length];

                const insideA = a[1] >= y;
                const insideB = b[1] >= y;

                if (insideA) {
                    result.push(a);
                }

                if (insideA !== insideB) {
                    const p =
                        (y - a[1]) / (b[1] - a[1]);

                    result.push([
                        a[0] + (b[0] - a[0]) * p,
                        y
                    ]);
                }
            }

            return result;
        }

        function polygonArea(polygon) {
            let area = 0;

            for (let i = 0; i < polygon.length; i++) {
                const a = polygon[i];

                const b =
                    polygon[(i + 1) % polygon.length];

                area += a[0] * b[1] - b[0] * a[1];
            }

            return Math.abs(area) * .5;
        }

        function capacity(angle) {
            const topLeft =
                rotatePoint(-boxWidth, -boxHeight, angle);

            const topRight =
                rotatePoint(0, -boxHeight, angle);

            return polygonArea(
                clipPolygon(
                    boxAt(angle),
                    Math.max(topLeft[1], topRight[1])
                )
            );
        }

        function amountAt(t) {
            const peak =
                112 * ease(phase(t, 1.05, 2.65));

            return Math.min(
                initialArea,
                capacity(peak)
            );
        }

        function loadPath(polygon, amount) {
            if (amount < 1) return "";

            let low = Math.min(
                ...polygon.map(point => point[1])
            );

            let high = Math.max(
                ...polygon.map(point => point[1])
            );

            for (let i = 0; i < 20; i++) {
                const middle = (low + high) / 2;

                const area = polygonArea(
                    clipPolygon(polygon, middle)
                );

                if (area > amount) {
                    low = middle;
                } else {
                    high = middle;
                }
            }

            const points = clipPolygon(
                polygon,
                (low + high) / 2
            );

            if (!points.length) return "";

            return "M" + points.map(point =>
                point.map(n => n.toFixed(2)).join(" ")
            ).join("L") + "Z";
        }

        // =====================================
        // PARTÍCULAS DE CANA PICADA
        // =====================================

        const colors = [
            "#C4CF8A",
            "#A5B76A",
            "#637B37",
            "#8B9F50",
            "#D8DFA2"
        ];

        const particles = Array.from(
            { length: 125 },
            (_, i) => {
                const particle = createSVGElement("path", {
                    d: `M-3 0h${5 + i % 5}`,
                    stroke: colors[i % colors.length],
                    "stroke-width": 2.5 + i % 3 * .5,
                    "stroke-linecap": "round",
                    opacity: 0
                });

                el("hlParticles").appendChild(particle);

                const birth =
                    1.25 + i / 124 * 1.45;

                const angle = tiltAt(birth);

                const lip = rotatePoint(
                    0,
                    -boxHeight,
                    angle
                );

                const rate =
                    amountAt(birth - .025) -
                    amountAt(birth + .025);

                const flight = Math.sqrt(
                    Math.max(3, 334 - lip[1]) / 440
                );

                return {
                    element: particle,
                    birth,
                    lip,
                    rate,
                    flight,
                    index: i
                };
            }
        );

        // =====================================
        // ANIMAÇÃO PRINCIPAL
        // =====================================

        await tween(UNLOAD_DURATION, progress => {
            const t =
                progress * UNLOAD_DURATION / 1000;

            // -----------------------------
            // CHEGADA E SAÍDA DA CARRETA
            // -----------------------------

            const entry =
                ease(phase(t, 0, 1));

            const exit =
                ease(phase(t, 4.3, 5.3));

            const scale =
                1 - .32 * (1 - entry) - .28 * exit;

            const shift =
                -35 * (1 - entry) - 35 * exit;

            attr(
                "hlTrailer",
                "transform",
                `translate(
                    ${355 * (1 - scale)}
                    ${370 * (1 - scale) + shift}
                ) scale(${scale})`
            );

            attr(
                "hlTrailer",
                "opacity",
                phase(t, 0, .35) *
                (1 - phase(t, 4.85, 5.3))
            );

            // -----------------------------
            // TOMBAMENTO LATERAL
            // -----------------------------

            const angle = tiltAt(t);

            const boxTransform =
                `translate(${pivotX} ${pivotY}) ` +
                `rotate(${angle})`;

            attr("hlBoxBack", "transform", boxTransform);
            attr("hlBoxFront", "transform", boxTransform);

            // -----------------------------
            // CARGA DESLIZANDO
            // -----------------------------

            const remaining = amountAt(t);

            attr(
                "hlLoad",
                "d",
                loadPath(boxAt(angle), remaining)
            );

            // -----------------------------
            // CABO E POLIA
            // -----------------------------

            const anchor = rotatePoint(
                -boxWidth,
                0,
                angle
            );

            const cableX =
                355 * (1 - scale) + anchor[0] * scale;

            const cableY =
                370 * (1 - scale) +
                shift +
                anchor[1] * scale;

            attr(
                "hlCable",
                "d",
                `M${cableX} ${cableY}L720 66`
            );

            attr(
                "hlCable",
                "opacity",
                phase(t, .85, 1.05) *
                (1 - phase(t, 4.23, 4.4))
            );

            attr(
                "hlPulley",
                "transform",
                `rotate(${-angle * 4})`
            );

            // -----------------------------
            // MOVIMENTO DA MESA
            // -----------------------------

            let belt = "";

            const offset =
                Math.max(0, t - 1.55) * 70 % 15;

            for (
                let x = 475 + offset;
                x < 945;
                x += 15
            ) {
                belt += `M${x} 339l-9 26`;
            }

            attr("hlBeltLines", "d", belt);

            // -----------------------------
            // QUEDA DA CANA PICADA
            // -----------------------------

            particles.forEach(particle => {
                const {
                    element,
                    birth,
                    lip,
                    rate,
                    flight,
                    index
                } = particle;

                const age = t - birth;
                const p = age / flight;

                let x = 0;
                let y = 0;
                let opacity = 0;

                if (
                    age >= 0 &&
                    p < 1 &&
                    rate > 1
                ) {
                    x =
                        lip[0] + 5 +
                        (10 + index % 21) * p;

                    y =
                        lip[1] + 440 * age * age;

                    opacity = clamp(p * 10);

                } else if (
                    age >= flight &&
                    rate > 1
                ) {
                    x =
                        lip[0] + 15 +
                        (age - flight) * 84 +
                        index % 7;

                    y = 330 - index % 4;

                    opacity = x < 920 ? 1 : 0;
                }

                element.setAttribute(
                    "transform",
                    `translate(${x} ${y}) ` +
                    `rotate(${index * 31 + age * 170})`
                );

                element.setAttribute(
                    "opacity",
                    opacity
                );
            });

            // -----------------------------
            // ACÚMULO DE CANA NA MESA
            // -----------------------------

            const dumped = clamp(
                1 - remaining / initialArea
            );

            const growth =
                ease(phase(t, 1.5, 2.85)) * dumped;

            const drift =
                Math.max(0, t - 2.8) * 66;

            const start = 510 + drift;

            const end = Math.min(
                920,
                start + 240 * growth
            );

            let pile = "";

            if (growth > .002) {
                pile = `M${start} 333`;

                for (let i = 0; i <= 30; i++) {
                    const u = i / 30;

                    const x =
                        start + (end - start) * u;

                    const height =
                        19 * growth *
                        Math.pow(Math.sin(Math.PI * u), .8);

                    const y =
                        333 - height +
                        Math.sin(i * 2.6) * 2 * growth;

                    pile += `L${x} ${y}`;
                }

                pile += `L${end} 333Z`;
            }

            attr("hlPile", "d", pile);

            // -----------------------------
            // DESAPARECIMENTO SUAVE
            // -----------------------------

            station.setAttribute(
                "opacity",
                1 - ease(phase(t, 5.08, 5.3))
            );
        });

    } finally {
        station.remove();

        hideVehicles();

        stage.classList.remove("working");
    }
}




// =========================================
// SEXTA ETAPA: EXTRAÇÃO DO CALDO
// =========================================

async function extractCaneJuice() {

    const stage = $("stage");
    const scene = $("agricultureScene");

    hideVehicles();

    setField("empty", true);

    stage.classList.add("working");


    // =====================================
    // CRIAR CENÁRIO INDUSTRIAL
    // =====================================

    const mill = createSVGElement("g", {

        id: "extractionScene",

        transform: "translate(0 80)"

    });


    mill.innerHTML = `

        <defs>

            <!-- GRADIENTE METÁLICO -->

            <linearGradient
                id="extractSteel"
                x1="0%" y1="0%"
                x2="0%" y2="100%"
            >
                <stop offset="0%" stop-color="#C4D0D5"/>
                <stop offset="45%" stop-color="#7E929D"/>
                <stop offset="100%" stop-color="#435661"/>
            </linearGradient>


            <!-- TONALIDADE DA CANA -->

            <linearGradient
                id="extractGreen"
                x1="0%" y1="0%"
                x2="0%" y2="100%"
            >
                <stop offset="0%" stop-color="#829B5A"/>
                <stop offset="100%" stop-color="#435E35"/>
            </linearGradient>


            <!-- TONALIDADE DO CALDO -->

            <linearGradient
                id="extractJuiceGradient"
                x1="0%" y1="0%"
                x2="0%" y2="100%"
            >
                <stop offset="0%" stop-color="#D6CF78"/>
                <stop offset="100%" stop-color="#8E9C42"/>
            </linearGradient>


            <!-- TEXTURA DO BAGAÇO -->

            <pattern
                id="extractFibers"
                width="18"
                height="14"
                patternUnits="userSpaceOnUse"
            >

                <rect
                    width="18"
                    height="14"
                    fill="#9C895C"
                />

                <path
                    d="M1 2 L10 8
                       M8 0 L16 4
                       M2 13 L14 9"
                    stroke="#D4C398"
                    stroke-width="3"
                />

            </pattern>


            <!-- LIMITAR O CALDO AO TANQUE -->

            <clipPath id="extractTankClip">

                <rect
                    x="733"
                    y="229"
                    width="115"
                    height="72"
                    rx="9"
                />

            </clipPath>

        </defs>


        <!-- =================================
             SOMBRA E BASE INDUSTRIAL
        ================================== -->

        <ellipse
            cx="500"
            cy="307"
            rx="468"
            ry="8"
            fill="#101734"
            opacity="0.6"
        />

        <path
            d="M45 310 H955"
            stroke="#8A9AA4"
            stroke-width="5"
        />


        <!-- =================================
             ESTRUTURA METÁLICA DO GALPÃO
        ================================== -->

        <g
            opacity="0.65"
            stroke="#91A3B0"
            fill="none"
        >

            <!-- COLUNAS E COBERTURA -->

            <path
                d="M65 305 V48 H930 V305
                   M65 48 L190 9 H810 L930 48"
                stroke-width="7"
            />


            <!-- TRELIÇAS SUPERIORES -->

            <path
                d="M65 48
                   L160 9
                   L250 48
                   L340 9
                   L430 48
                   L520 9
                   L610 48
                   L700 9
                   L790 48
                   L880 33"
                stroke-width="4"
            />


            <!-- SUSTENTAÇÃO -->

            <path
                d="M65 70 H930
                   M85 70 V305
                   M910 70 V305"
                stroke-width="4"
            />

            <path
                d="M85 110 L125 70
                   M870 70 L910 110"
                stroke-width="5"
            />

        </g>


        <!-- =================================
             ESTEIRA DE ALIMENTAÇÃO
        ================================== -->

        <path
            d="M98 257
               L387 140
               L395 165
               L105 282 Z"
            fill="#34434C"
            stroke="#AAB9BF"
            stroke-width="3"
        />


        <!-- ESTRUTURA LATERAL DA ESTEIRA -->

        <path
            d="M105 275 L387 154
               M105 262 L387 145"
            stroke="#778B96"
            stroke-width="3"
        />


        <!-- ESTEIRA EM MOVIMENTO -->

        <path
            id="extractFeedBelt"
            d="M105 251 L388 137"
            stroke="#B8C5CA"
            stroke-width="5"
            stroke-dasharray="11 8"
        />


        <!-- PÉS DE SUSTENTAÇÃO -->

        <g
            stroke="#80929C"
            stroke-width="7"
            fill="none"
        >

            <path
                d="M145 265 V305
                   M308 199 V305
                   M145 305 L308 199"
            />

        </g>


        <!-- =================================
             MOEGA DE ALIMENTAÇÃO
        ================================== -->

        <path
            d="M54 208
               H150
               L130 247
               H78 Z"
            fill="url(#extractSteel)"
            stroke="#35434E"
            stroke-width="3"
        />


        <!-- CANA ACUMULADA NA MOEGA -->

        <path
            id="extractFeedPile"
            d="M54 208
               L72 192
               L88 199
               L105 181
               L126 194
               L150 208 Z"
            fill="url(#caneTexture)"
        />


        <!-- CANA TRANSPORTADA PELA ESTEIRA -->

        <g id="extractCanePieces"></g>


        <!-- =================================
             ESTRUTURA PRINCIPAL DA MOENDA
        ================================== -->

        <rect
            x="385"
            y="89"
            width="270"
            height="184"
            rx="8"
            fill="url(#extractSteel)"
            stroke="#35434E"
            stroke-width="4"
        />


        <!-- COMPARTIMENTO INTERNO -->

        <rect
            x="400"
            y="105"
            width="240"
            height="147"
            rx="5"
            fill="#26353E"
            stroke="#B7C6CC"
            stroke-width="3"
        />


        <!-- BASES DE SUSTENTAÇÃO -->

        <path
            d="M395 274 V305
               M645 274 V305"
            stroke="#A4B5BE"
            stroke-width="14"
        />


        <!-- COBERTURA DA MOENDA -->

        <rect
            x="380"
            y="77"
            width="280"
            height="13"
            rx="3"
            fill="#C5D0D5"
        />


        <!-- MÓDULO SUPERIOR -->

        <rect
            x="475"
            y="56"
            width="90"
            height="19"
            rx="4"
            fill="#778A96"
        />


        <!-- =================================
             TRÊS ROLOS DE COMPRESSÃO
        ================================== -->

        <g id="extractRollers"></g>


        <!-- ENTRADA DA CANA NA MOENDA -->

        <path
            d="M399 146
               H447
               L475 182
               H399 Z"
            fill="#52646D"
            stroke="#A3B0B9"
            stroke-width="2"
        />


        <!-- SAÍDA DO BAGAÇO -->

        <path
            d="M588 183
               H640
               V205
               H588 Z"
            fill="#52646D"
            stroke="#A3B0B9"
            stroke-width="2"
        />


        <!-- =================================
             CALDO CAINDO DOS ROLOS
        ================================== -->

        <g
            id="extractJuiceDrops"
            stroke="#C9CC75"
            stroke-width="4"
            stroke-linecap="round"
        ></g>


        <!-- BANDEJA COLETORA -->

        <path
            d="M420 252
               H620
               L588 274
               H452 Z"
            fill="url(#extractSteel)"
            stroke="#43535E"
            stroke-width="3"
        />


        <!-- =================================
             TUBULAÇÃO INDUSTRIAL
        ================================== -->

        <!-- SOMBRA DA TUBULAÇÃO -->

        <path
            d="M520 274
               V290
               H680
               V216
               H790
               V229"
            fill="none"
            stroke="#34434C"
            stroke-width="17"
            stroke-linejoin="round"
        />


        <!-- CORPO METÁLICO -->

        <path
            d="M520 274
               V290
               H680
               V216
               H790
               V229"
            fill="none"
            stroke="#9DABB2"
            stroke-width="12"
            stroke-linejoin="round"
        />


        <!-- FLUXO DE CALDO -->

        <path
            id="extractJuiceFlow"
            d="M520 274
               V290
               H680
               V216
               H790
               V229"
            fill="none"
            stroke="#BCC568"
            stroke-width="6"
            stroke-dasharray="12 8"
            opacity="0"
        />


        <!-- CONEXÕES DA TUBULAÇÃO -->

        <path
            d="M513 282 H527
               M603 283 V297
               M673 250 H687
               M735 209 V223"
            stroke="#D4DEE3"
            stroke-width="5"
        />


        <!-- =================================
             ESTEIRA DE SAÍDA DO BAGAÇO
        ================================== -->

        <path
            d="M640 190
               L912 156
               L914 177
               L640 211 Z"
            fill="#485963"
            stroke="#A3B0B9"
            stroke-width="3"
        />


        <!-- MOVIMENTAÇÃO DA ESTEIRA -->

        <path
            id="extractBagasseBelt"
            d="M642 186 L911 152"
            stroke="#B4C1C7"
            stroke-width="5"
            stroke-dasharray="11 8"
        />


        <!-- SUSTENTAÇÃO -->

        <path
            d="M878 182 V305
               M878 260 L802 194"
            stroke="#8598A3"
            stroke-width="7"
        />


        <!-- BAGAÇO EM MOVIMENTO -->

        <g id="extractBagassePieces"></g>


        <!-- BAGAÇO CAINDO DA ESTEIRA -->

        <g id="extractFallingBagasse"></g>


        <!-- =================================
             ACÚMULO DE BAGAÇO
        ================================== -->

        <g id="extractBagassePile">

            <path
                d="M880 300
                   L897 277
                   L912 282
                   L927 265
                   L946 282
                   L959 300 Z"
                fill="url(#extractFibers)"
            />

        </g>

        <path
            d="M872 300
               H965
               L953 309
               H884 Z"
            fill="#7C8E98"
        />


        <!-- =================================
             RESERVATÓRIO DE CALDO
        ================================== -->

        <!-- CORPO DO TANQUE -->

        <rect
            x="710"
            y="222"
            width="160"
            height="84"
            rx="13"
            fill="url(#extractSteel)"
            stroke="#34434C"
            stroke-width="3"
        />


        <!-- TAMPA SUPERIOR -->

        <ellipse
            cx="790"
            cy="223"
            rx="80"
            ry="12"
            fill="#B4C2C9"
            stroke="#536670"
            stroke-width="2"
        />


        <!-- VISOR DO TANQUE -->

        <rect
            x="733"
            y="229"
            width="115"
            height="72"
            rx="9"
            fill="#34434C"
        />


        <!-- LÍQUIDO DENTRO DO TANQUE -->

        <rect
            id="extractTankLiquid"
            x="733"
            y="301"
            width="115"
            height="0"
            fill="url(#extractJuiceGradient)"
            clip-path="url(#extractTankClip)"
        />


        <!-- SUPERFÍCIE DO LÍQUIDO -->

        <path
            id="extractLiquidSurface"
            fill="none"
            stroke="#E2DB91"
            stroke-width="2"
            opacity="0"
            clip-path="url(#extractTankClip)"
        />


        <!-- REFLEXO DO VISOR -->

        <path
            d="M741 235 V293"
            stroke="#FFFFFF"
            stroke-width="3"
            opacity="0.2"
        />


        <!-- INDICADORES LATERAIS -->

        <path
            d="M704 247 H716
               M704 268 H716
               M704 289 H716"
            stroke="#C6D1D6"
            stroke-width="3"
        />

        <path
            d="M860 249 H870
               M860 269 H870
               M860 289 H870"
            stroke="#455762"
            stroke-width="3"
        />

    `;


    scene.appendChild(mill);


    try {

        // =================================
        // CONSTRUIR OS TRÊS ROLOS
        // =================================

        const rollerPositions = [

            {
                x: 520,
                y: 137,
                direction: 1
            },

            {
                x: 476,
                y: 207,
                direction: -1
            },

            {
                x: 564,
                y: 207,
                direction: -1
            }

        ];


        const rollers = rollerPositions.map(position => {

            const roller = createSVGElement("g");


            const teeth = Array.from(

                { length: 18 },

                (_, i) => `

                    <path
                        d="M0 -34 V-42"
                        transform="rotate(${i * 20})"
                        stroke="#B8C6CB"
                        stroke-width="5"
                    />

                `

            ).join("");


            roller.innerHTML = `

                <!-- CONTORNO DO ROLO -->

                <circle
                    r="43"
                    fill="#35454E"
                    stroke="#BAC7CD"
                    stroke-width="3"
                />


                <!-- SUPERFÍCIE METÁLICA -->

                <circle
                    r="36"
                    fill="url(#extractSteel)"
                />


                <!-- RANHURAS -->

                ${teeth}


                <!-- PARTE INTERNA -->

                <circle
                    r="26"
                    fill="#627681"
                    stroke="#374953"
                    stroke-width="3"
                />


                <!-- ESTRUTURA DO ROLO -->

                <path
                    d="M0 -23 V23
                       M-23 0 H23
                       M-16 -16 L16 16
                       M-16 16 L16 -16"
                    stroke="#A9BAC2"
                    stroke-width="4"
                />


                <!-- EIXO CENTRAL -->

                <circle
                    r="10"
                    fill="#CFB65B"
                    stroke="#48555C"
                    stroke-width="3"
                />

            `;


            roller.setAttribute(

                "transform",

                `translate(${position.x} ${position.y})`

            );


            $("extractRollers").appendChild(roller);


            return {

                element: roller,

                x: position.x,

                y: position.y,

                direction: position.direction

            };

        });


        // =================================
        // CRIAR PEDAÇOS DE CANA E BAGAÇO
        // =================================

        function createPieces(containerId, quantity, colors) {

            const container = $(containerId);


            return Array.from(

                { length: quantity },

                (_, i) => {

                    const piece = createSVGElement("path", {

                        d: "M-7 -2 L7 2",

                        stroke: colors[i % colors.length],

                        "stroke-width": 5,

                        "stroke-linecap": "round"

                    });


                    container.appendChild(piece);


                    return piece;

                }

            );

        }


        const canePieces = createPieces(

            "extractCanePieces",

            30,

            [
                "#A8BC73",
                "#718B48",
                "#C3CC91",
                "#91B65D"
            ]

        );


        const bagassePieces = createPieces(

            "extractBagassePieces",

            24,

            [
                "#BEAA7A",
                "#D5C397",
                "#948258"
            ]

        );


        const fallingBagasse = createPieces(

            "extractFallingBagasse",

            12,

            [
                "#BEAA7A",
                "#D5C397",
                "#A99465"
            ]

        );


        // =================================
        // CRIAR GOTAS DE CALDO
        // =================================

        const drops = Array.from(

            { length: 14 },

            () => {

                const drop = createSVGElement("line");

                $("extractJuiceDrops").appendChild(drop);

                return drop;

            }

        );


        // =================================
        // MENSAGENS DO SORTEIO
        // =================================

        $("status").textContent = "SORTEANDO...";


        $("hint").textContent =

            "Transformando a cana em novas conquistas.";


        // =================================
        // EXECUTAR ANIMAÇÃO COMPLETA
        // =================================

        await tween(EXTRACTION_DURATION, p => {

            // TEMPO NORMALIZADO DA ANIMAÇÃO

            const t = p * 5300;


            // PROGRESSO DA EXTRAÇÃO

            const flow = Math.max(

                0,

                Math.min(1, (t - 1000) / 3800)

            );


            const processing =

                t >= 1000 && t < 4800;


            // =============================
            // ROTAÇÃO DOS TRÊS ROLOS
            // =============================

            rollers.forEach(roller => {

                const angle =

                    Math.min(t, 4800) *

                    0.16 *

                    roller.direction;


                roller.element.setAttribute(

                    "transform",

                    `translate(${roller.x} ${roller.y})
                     rotate(${angle})`

                );

            });


            // =============================
            // ESTEIRA DE ENTRADA
            // =============================

            $("extractFeedBelt").setAttribute(

                "stroke-dashoffset",

                -Math.min(t, 4800) / 14

            );


            // =============================
            // DIMINUIR CANA DA MOEGA
            // =============================

            const feedRemaining =

                Math.max(0, 1 - t / 4600);


            $("extractFeedPile").setAttribute(

                "transform",

                `translate(0 ${208 * (1 - feedRemaining)})
                 scale(1 ${feedRemaining})`

            );


            // =============================
            // CANA SUBINDO PELA ESTEIRA
            // =============================

            canePieces.forEach((piece, i) => {

                const q = (

                    t / 1800 +

                    i / canePieces.length

                ) % 1;


                const x = 105 + q * 290;

                const y = 250 - q * 115;


                const rotation =

                    -20 + (i % 4) * 12;


                piece.setAttribute(

                    "transform",

                    `translate(${x} ${y})
                     rotate(${rotation})`

                );


                const opacity = t > 4500

                    ? Math.max(0, (4800 - t) / 300)

                    : 1;


                piece.setAttribute(

                    "opacity",

                    opacity

                );

            });


            // =============================
            // CALDO CAINDO DOS ROLOS
            // =============================

            drops.forEach((drop, i) => {

                const q = (

                    t / 500 + i * 0.137

                ) % 1;


                const x = 457 + i * 9;

                const y = 226 + q * 20;


                drop.setAttribute("x1", x);

                drop.setAttribute("x2", x + 1);

                drop.setAttribute("y1", y);

                drop.setAttribute("y2", y + 6);


                drop.setAttribute(

                    "opacity",

                    processing ? 0.8 : 0

                );

            });


            // =============================
            // CALDO PASSANDO NA TUBULAÇÃO
            // =============================

            $("extractJuiceFlow").setAttribute(

                "opacity",

                processing ? 1 : 0

            );


            $("extractJuiceFlow").setAttribute(

                "stroke-dashoffset",

                -t / 11

            );


            // =============================
            // ESTEIRA DE SAÍDA DO BAGAÇO
            // =============================

            $("extractBagasseBelt").setAttribute(

                "stroke-dashoffset",

                -Math.min(t, 4800) / 13

            );


            // =============================
            // BAGAÇO SENDO TRANSPORTADO
            // =============================

            bagassePieces.forEach((piece, i) => {

                const q = (

                    t / 1700 +

                    i / bagassePieces.length

                ) % 1;


                const x = 642 + q * 270;

                const y = 180 - q * 34;


                piece.setAttribute(

                    "transform",

                    `translate(${x} ${y})
                     rotate(${i % 5 * 11})`

                );


                piece.setAttribute(

                    "opacity",

                    processing ? 1 : 0

                );

            });


            // =============================
            // BAGAÇO CAINDO DA ESTEIRA
            // =============================

            fallingBagasse.forEach((piece, i) => {

                const q = (

                    t / 650 +

                    i / fallingBagasse.length

                ) % 1;


                const x =

                    914 +

                    (i % 5 - 2) * 4 +

                    q * 10;


                const y =

                    165 +

                    115 * q * q;


                const rotation =

                    i * 31 + q * 180;


                piece.setAttribute(

                    "transform",

                    `translate(${x} ${y})
                     rotate(${rotation})`

                );


                piece.setAttribute(

                    "opacity",

                    processing ? 1 - q * 0.5 : 0

                );

            });


            // =============================
            // ACÚMULO GRADUAL DO BAGAÇO
            // =============================

            $("extractBagassePile").setAttribute(

                "transform",

                `translate(0 ${300 * (1 - flow)})
                 scale(1 ${flow})`

            );


            $("extractBagassePile").setAttribute(

                "opacity",

                flow > 0 ? 1 : 0

            );


            // =============================
            // PREENCHIMENTO DO RESERVATÓRIO
            // =============================

            const liquidHeight = 65 * flow;

            const liquidY = 301 - liquidHeight;


            $("extractTankLiquid").setAttribute(

                "y",

                liquidY

            );


            $("extractTankLiquid").setAttribute(

                "height",

                liquidHeight

            );


            // =============================
            // MOVIMENTO DA SUPERFÍCIE
            // DO CALDO DENTRO DO TANQUE
            // =============================

            const wave =

                processing

                    ? Math.sin(t / 100) * 2

                    : 0;


            const surfacePath =

                `M733 ${liquidY}
                 Q760 ${liquidY + wave}
                  790 ${liquidY}
                 T848 ${liquidY}`;


            $("extractLiquidSurface").setAttribute(

                "d",

                surfacePath

            );


            $("extractLiquidSurface").setAttribute(

                "opacity",

                flow > 0.03 ? 0.9 : 0

            );


            // =============================
            // DESAPARECIMENTO SUAVE
            // DO CENÁRIO INDUSTRIAL
            // =============================

            let sceneOpacity = 1;


            // Entrada suave

            if (t < 250) {

                sceneOpacity = t / 250;

            }


            // Saída suave

            if (t > 5000) {

                sceneOpacity =

                    Math.max(0, (5300 - t) / 300);

            }


            mill.setAttribute(

                "opacity",

                sceneOpacity

            );

        });

    } finally {

        // =================================
        // LIMPEZA COMPLETA DO CENÁRIO
        // =================================

        mill.remove();

        hideVehicles();

        stage.classList.remove("working");

    }

}

// =========================================
// SÉTIMA ETAPA: EVAPORAÇÃO E CONCENTRAÇÃO
// =========================================

async function evaporateAndConcentrate() {

    const stage = $("stage");
    const scene = $("agricultureScene");

    hideVehicles();
    setField("empty", true);

    stage.classList.add("working");

    const plant = createSVGElement("g", {
        id: "evaporationScene",
        transform: "translate(0 70)"
    });

    plant.innerHTML = `

        <defs>

            <linearGradient id="evSteel">
                <stop offset="0%" stop-color="#475D6B"/>
                <stop offset="20%" stop-color="#9CABB5"/>
                <stop offset="48%" stop-color="#CBD5DB"/>
                <stop offset="75%" stop-color="#8296A1"/>
                <stop offset="100%" stop-color="#435661"/>
            </linearGradient>

            <linearGradient id="evGlass">
                <stop offset="0%" stop-color="#15242B"/>
                <stop offset="50%" stop-color="#34464E"/>
                <stop offset="100%" stop-color="#172A32"/>
            </linearGradient>

            <linearGradient
                id="evLiquid0"
                x1="0%" y1="0%"
                x2="0%" y2="100%"
            >
                <stop offset="0%" stop-color="#D7D58A"/>
                <stop offset="100%" stop-color="#A8A34C"/>
            </linearGradient>

            <linearGradient
                id="evLiquid1"
                x1="0%" y1="0%"
                x2="0%" y2="100%"
            >
                <stop offset="0%" stop-color="#D9BA60"/>
                <stop offset="100%" stop-color="#A47D31"/>
            </linearGradient>

            <linearGradient
                id="evLiquid2"
                x1="0%" y1="0%"
                x2="0%" y2="100%"
            >
                <stop offset="0%" stop-color="#BE8942"/>
                <stop offset="100%" stop-color="#865020"/>
            </linearGradient>

            <filter id="evBlur">
                <feGaussianBlur stdDeviation="5"/>
            </filter>

        </defs>

        <g id="evPlant">

            <!-- SOMBRA / BASE -->

            <ellipse
                cx="500"
                cy="309"
                rx="465"
                ry="10"
                fill="#101734"
                opacity="0.65"
            />

            <!-- GALPÃO -->

            <g
                stroke="#8D9EAE"
                fill="none"
                opacity="0.65"
            >

                <path
                    d="M48 310 V55 H952 V310
                       M48 55 L150 12 H850 L952 55"
                    stroke-width="7"
                />

                <path
                    d="M48 55
                       L150 12
                       L250 55
                       L350 12
                       L450 55
                       L550 12
                       L650 55
                       L750 12
                       L850 55
                       L900 34"
                    stroke-width="4"
                />

                <path
                    d="M48 80 H952
                       M70 80 L110 55
                       M930 80 L890 55"
                    stroke-width="4"
                />

            </g>

            <path
                d="M36 313 H964"
                stroke="#91A2AD"
                stroke-width="5"
            />

            <!-- TUBULAÇÕES DE VAPOR ENTRE OS TANQUES -->

            <g
                stroke-linejoin="round"
                fill="none"
            >

                <path
                    d="M234 108 V77 H460 V103
                       M460 103 V65 H686 V98"
                    stroke="#34434C"
                    stroke-width="15"
                />

                <path
                    d="M234 108 V77 H460 V103
                       M460 103 V65 H686 V98"
                    stroke="#A6B7BF"
                    stroke-width="10"
                />

                <path
                    id="evSteamFlow"
                    d="M234 108 V77 H460 V103
                       M460 103 V65 H686 V98"
                    stroke="#DCE8ED"
                    stroke-width="4"
                    stroke-dasharray="8 10"
                    opacity="0"
                />

            </g>

            <!-- TUBULAÇÕES DE LÍQUIDO -->

            <g id="evPipes"></g>

            <!-- TANQUES EVAPORADORES -->

            <g id="evVessels"></g>

            <!-- VAPOR -->

            <g id="evSteam"></g>

            <!-- RESERVATÓRIO FINAL -->

            <g>

                <path
                    d="M822 282 V311
                       M936 282 V311"
                    stroke="#8699A3"
                    stroke-width="9"
                />

                <rect
                    x="811"
                    y="210"
                    width="138"
                    height="82"
                    rx="10"
                    fill="url(#evSteel)"
                    stroke="#34434C"
                    stroke-width="3"
                />

                <ellipse
                    cx="880"
                    cy="210"
                    rx="69"
                    ry="10"
                    fill="#B9C7CE"
                    stroke="#536773"
                    stroke-width="2"
                />

                <rect
                    x="835"
                    y="224"
                    width="90"
                    height="56"
                    rx="5"
                    fill="url(#evGlass)"
                    stroke="#647A87"
                    stroke-width="3"
                />

                <rect
                    id="evSyrup"
                    x="837"
                    y="278"
                    width="86"
                    height="0"
                    rx="3"
                    fill="url(#evLiquid2)"
                />

                <path
                    d="M842 229 V274"
                    stroke="#FFFFFF"
                    opacity="0.18"
                    stroke-width="3"
                />

                <path
                    d="M932 233 H941
                       M932 248 H941
                       M932 263 H941"
                    stroke="#34434C"
                    stroke-width="3"
                />

            </g>

        </g>

    `;

    scene.appendChild(plant);

    try {

        const positions = [234, 460, 686];

        function make(parent, tag, attrs = {}) {

            const element = createSVGElement(tag, attrs);
            parent.appendChild(element);
            return element;

        }

        const clamp = value => Math.max(0, Math.min(1, value));

        // =================================
        // TUBULAÇÕES DE TRANSFERÊNCIA
        // =================================

        const pipePaths = [
            "M40 240 H110 V205 H155",
            "M295 265 H335 V210 H381",
            "M521 265 H561 V205 H607",
            "M747 265 H790 V245 H835"
        ];

        const pipeColors = [
            "#D7D58A",
            "#C3AC56",
            "#B28A3F",
            "#A46F31"
        ];

        const flowPipes = pipePaths.map((d, index) => {

            const parent = $("evPipes");

            make(parent, "path", {
                d,
                stroke: "#34434C",
                "stroke-width": 18,
                fill: "none",
                "stroke-linejoin": "round",
                "stroke-linecap": "round"
            });

            make(parent, "path", {
                d,
                stroke: "#A9BAC2",
                "stroke-width": 12,
                fill: "none",
                "stroke-linejoin": "round",
                "stroke-linecap": "round"
            });

            return make(parent, "path", {
                d,
                stroke: pipeColors[index],
                "stroke-width": 6,
                fill: "none",
                "stroke-dasharray": "12 9",
                opacity: 0,
                "stroke-linejoin": "round",
                "stroke-linecap": "round"
            });

        });

        // =================================
        // CRIAR TANQUES EVAPORADORES
        // =================================

        const tanks = positions.map((x, index) => {

            const y = 108 - index * 5;

            const group = createSVGElement("g", {
                transform: `translate(${x} ${y})`
            });

            group.innerHTML = `

                <path
                    d="M-52 170 V202
                       M52 170 V202"
                    stroke="#8195A0"
                    stroke-width="12"
                />

                <path
                    d="M-58 190 H58
                       M-52 170 L52 202
                       M52 170 L-52 202"
                    stroke="#566C79"
                    stroke-width="4"
                    fill="none"
                />

                <rect
                    x="-78"
                    y="0"
                    width="156"
                    height="180"
                    rx="20"
                    fill="url(#evSteel)"
                    stroke="#34434C"
                    stroke-width="4"
                />

                <ellipse
                    cx="0"
                    cy="2"
                    rx="77"
                    ry="18"
                    fill="#B7C7CF"
                    stroke="#536773"
                    stroke-width="3"
                />

                <rect
                    x="-17"
                    y="-12"
                    width="34"
                    height="15"
                    rx="3"
                    fill="#82949E"
                    stroke="#536773"
                    stroke-width="2"
                />

                <rect
                    x="-81"
                    y="28"
                    width="162"
                    height="9"
                    rx="2"
                    fill="#C2CDD2"
                    stroke="#657986"
                    stroke-width="2"
                />

                <rect
                    x="-81"
                    y="147"
                    width="162"
                    height="9"
                    rx="2"
                    fill="#8FA2AD"
                    stroke="#536773"
                    stroke-width="2"
                />

                <rect
                    x="-40"
                    y="49"
                    width="80"
                    height="90"
                    rx="7"
                    fill="#536773"
                    stroke="#BDC5D2"
                    stroke-width="3"
                />

                <rect
                    x="-34"
                    y="55"
                    width="68"
                    height="78"
                    rx="4"
                    fill="url(#evGlass)"
                />

                <g class="evBubbles"></g>

                <path
                    d="M-29 61 V128"
                    stroke="#FFFFFF"
                    stroke-width="3"
                    opacity="0.18"
                />

                <g stroke="#6B7F8B" stroke-width="3">
                    <path d="M48 58 H60"/>
                    <path d="M48 78 H60"/>
                    <path d="M48 98 H60"/>
                    <path d="M48 118 H60"/>
                </g>

                <circle
                    cx="53"
                    cy="15"
                    r="9"
                    fill="#E0E6E9"
                    stroke="#506572"
                    stroke-width="3"
                />

                <path
                    d="M53 15 L57 11"
                    stroke="#4B5D67"
                    stroke-width="2"
                    fill="none"
                />

                <path
                    d="M-73 171 H73"
                    stroke="#C9D5DA"
                    stroke-width="3"
                    fill="none"
                />

                <path
                    d="M-64 42 V144"
                    stroke="#E1E8EB"
                    stroke-width="4"
                    opacity="0.5"
                    fill="none"
                />

                <path
                    d="M77 60 H89 V150 H77"
                    stroke="#788D9A"
                    stroke-width="8"
                    fill="none"
                />

            `;

            $("evVessels").appendChild(group);

            const bubbleGroup = group.querySelector(".evBubbles");

            const liquid = make(bubbleGroup, "rect", {
                x: -34,
                y: 133,
                width: 68,
                height: 0,
                rx: 3,
                fill: `url(#evLiquid${index})`
            });

            const foam = make(bubbleGroup, "path", {
                fill: "none",
                stroke: "#F3E2AC",
                "stroke-width": 2,
                opacity: 0
            });

            const dots = Array.from({ length: 15 }, (_, j) =>

                make(bubbleGroup, "circle", {
                    r: 1.5 + (j % 3),
                    fill: "#FFEDC4",
                    opacity: 0
                })

            );

            return { liquid, foam, dots };

        });

        // =================================
        // VAPOR
        // =================================

        const steamClouds = positions.flatMap((x, tankIndex) =>

            Array.from({ length: 8 }, (_, i) => {

                const cloud = make($("evSteam"), "ellipse", {
                    fill: "#DCE8EF",
                    filter: "url(#evBlur)",
                    opacity: 0
                });

                return {
                    element: cloud,
                    x,
                    tankIndex,
                    i
                };

            })

        );

        // =================================
        // MENSAGENS
        // =================================

        $("status").textContent = "SORTEANDO...";

        $("hint").textContent =
            "Concentrando o caldo para as próximas etapas.";

        // =================================
        // ANIMAÇÃO PRINCIPAL
        // =================================

        await tween(EVAPORATION_DURATION, progress => {

            const t = progress * EVAPORATION_DURATION;
            const fadeOut = clamp((5100 - t) / 300);

            // -----------------------------
            // TANQUES
            // -----------------------------

            tanks.forEach(({ liquid, foam, dots }, index) => {

                const start = index * 750;
                const fill = clamp((t - start) / 1250);
                const concentrate = clamp((t - start - 1250) / 2200);

                const height = fill * (70 - concentrate * 30);
                const y = 133 - height;

                liquid.setAttribute("y", y);
                liquid.setAttribute("height", height);

                const wave = Math.sin(t / 100 + index) * 2;

                foam.setAttribute(
                    "d",
                    `M-32 ${y + 2}
                     Q-15 ${y + wave} 0 ${y + 2}
                     T32 ${y + 2}`
                );

                foam.setAttribute(
                    "opacity",
                    fill > 0.1 ? 0.7 : 0
                );

                dots.forEach((dot, j) => {

                    const q = (t / 750 + j / 15) % 1;

                    dot.setAttribute(
                        "cx",
                        -28 + (j * 17) % 56 + Math.sin(q * 6 + j) * 2
                    );

                    dot.setAttribute(
                        "cy",
                        130 - q * Math.max(0, height - 4)
                    );

                    const opacity =
                        fill > 0.2 && t < 4700
                            ? 0.65 * Math.sin(Math.PI * q)
                            : 0;

                    dot.setAttribute("opacity", opacity);

                });

            });

            // -----------------------------
            // FLUXO ENTRE TUBULAÇÕES
            // -----------------------------

            flowPipes.forEach((pipe, index) => {

                pipe.setAttribute(
                    "opacity",
                    t > index * 950 && t < 4700 ? 1 : 0
                );

                pipe.setAttribute(
                    "stroke-dashoffset",
                    -t / (11 + index * 3)
                );

            });

            // -----------------------------
            // FLUXO DE VAPOR
            // -----------------------------

            $("evSteamFlow").setAttribute(
                "opacity",
                t > 900 && t < 4700 ? 0.9 : 0
            );

            $("evSteamFlow").setAttribute(
                "stroke-dashoffset",
                -t / 12
            );

            // -----------------------------
            // NUVENS DE VAPOR
            // -----------------------------

            steamClouds.forEach(({ element, x, tankIndex, i }) => {

                const q = (t / 1500 + i / 8) % 1;

                element.setAttribute(
                    "cx",
                    x + Math.sin(q * 5 + i) * 12 + q * 10
                );

                element.setAttribute(
                    "cy",
                    95 - tankIndex * 5 - q * 68
                );

                element.setAttribute("rx", 4 + q * 15);
                element.setAttribute("ry", 4 + q * 8);

                const opacity =
                    t > 650 + tankIndex * 400 && t < 4750
                        ? 0.38 * Math.sin(Math.PI * q)
                        : 0;

                element.setAttribute("opacity", opacity);

            });

            // -----------------------------
            // RESERVATÓRIO FINAL
            // -----------------------------

            const syrup = clamp((t - 2900) / 1800);

            $("evSyrup").setAttribute(
                "y",
                278 - 49 * syrup
            );

            $("evSyrup").setAttribute(
                "height",
                49 * syrup
            );

            // -----------------------------
            // DESAPARECIMENTO SUAVE
            // -----------------------------

            $("evPlant").setAttribute(
                "opacity",
                t > 4800 ? fadeOut : 1
            );

        });

    } finally {

        plant.remove();

        hideVehicles();

        stage.classList.remove("working");

    }

}


// =========================================
// OITAVA ETAPA: CRISTALIZAÇÃO E CENTRIFUGAÇÃO
// =========================================

async function crystallizeAndCentrifuge() {
    const stage = $("stage");
    const scene = $("agricultureScene");

    hideVehicles();
    setField("empty", true);

    stage.classList.add("working");

    $("status").textContent = "SORTEANDO...";

    const plant = createSVGElement("g", {
        id: "crystallizationScene",
        transform: "translate(80 64) scale(0.84)"
    });

    try {
        plant.innerHTML = `
            <defs>
                <!-- METAL DOS EQUIPAMENTOS -->

                <linearGradient id="crSteel">
                    <stop stop-color="#596C7D"/>
                    <stop offset=".23" stop-color="#D3DCE2"/>
                    <stop offset=".47" stop-color="#96A7B5"/>
                    <stop offset=".75" stop-color="#C3D0DA"/>
                    <stop offset="1" stop-color="#526473"/>
                </linearGradient>

                <linearGradient id="crDark">
                    <stop stop-color="#354453"/>
                    <stop offset=".45" stop-color="#8798A6"/>
                    <stop offset="1" stop-color="#465363"/>
                </linearGradient>

                <!-- XAROPE -->

                <linearGradient id="crAmber"
                    x1="0" y1="0" x2="0" y2="1">

                    <stop stop-color="#DCB06B"/>
                    <stop offset="1" stop-color="#9A572E"/>
                </linearGradient>

                <!-- MEL -->

                <linearGradient id="crHoney"
                    x1="0" y1="0" x2="0" y2="1">

                    <stop stop-color="#A26537"/>
                    <stop offset="1" stop-color="#4E2817"/>
                </linearGradient>

                <!-- AÇÚCAR -->

                <linearGradient id="crWhite"
                    x1="0" y1="0" x2="0" y2="1">

                    <stop stop-color="#FFFDF4"/>
                    <stop offset="1" stop-color="#CDD2D3"/>
                </linearGradient>

                <pattern id="crSugarPattern"
                    width="10" height="7"
                    patternUnits="userSpaceOnUse">

                    <rect width="10" height="7"
                        fill="#F0EEE4"/>

                    <g fill="#FFFFFF">
                        <circle cx="2" cy="2" r="1"/>
                        <circle cx="7" cy="4" r=".9"/>
                    </g>

                    <g fill="#CBD0CC">
                        <circle cx="4" cy="6" r=".65"/>
                        <circle cx="9" cy="1" r=".7"/>
                    </g>
                </pattern>

                <!-- RECORTES DOS VISORES -->

                <clipPath id="crTankClip">
                    <rect x="196" y="157"
                        width="115" height="104" rx="12"/>
                </clipPath>

                <clipPath id="crHoneyClip">
                    <rect x="752" y="207"
                        width="93" height="81" rx="8"/>
                </clipPath>

                <clipPath id="crBeltClip">
                    <rect x="509" y="319"
                        width="212" height="17" rx="8"/>
                </clipPath>
            </defs>

            <!-- =================================
                 GALPÃO INDUSTRIAL
            ================================== -->

            <ellipse cx="500" cy="358"
                rx="433" ry="17"
                fill="#101835" opacity=".5"/>

            <g stroke="#A5B5CC" stroke-width="5"
                fill="none" opacity=".33">

                <path d="M76 352V112L500 42 924 112V352
                         M76 112H924
                         M128 112V352
                         M386 112V352
                         M663 112V352
                         M876 112V352"/>

                <path d="M76 112L250 83 386 112
                         500 42 663 112 750 83 924 112"/>

                <path d="M128 115L166 151
                         M876 115L838 151
                         M386 115L419 148
                         M663 115L630 148"/>
            </g>

            <path d="M70 352H930"
                stroke="#6E80A8" stroke-width="2"/>

            <g fill="#FFF3C8" opacity=".7">
                <rect x="216" y="110"
                    width="50" height="5" rx="2"/>

                <rect x="475" y="110"
                    width="50" height="5" rx="2"/>

                <rect x="756" y="110"
                    width="50" height="5" rx="2"/>
            </g>

            <!-- =================================
                 TUBULAÇÃO DE ENTRADA
            ================================== -->

            <path d="M83 176H128V105H253V141"
                stroke="#354453"
                stroke-width="20"
                fill="none"
                stroke-linejoin="round"/>

            <path d="M83 176H128V105H253V141"
                stroke="url(#crSteel)"
                stroke-width="14"
                fill="none"
                stroke-linejoin="round"/>

            <path id="crFeed"
                d="M83 176H128V105H253V157"
                stroke="#D9AC64"
                stroke-width="6"
                stroke-dasharray="8 12"
                fill="none"
                opacity="0"/>

            <!-- =================================
                 CRISTALIZADOR
            ================================== -->

            <!-- SUPORTES -->

            <g fill="url(#crDark)">
                <path d="M174 270h16l-7 72h-18Z
                         M318 270h16l9 72h-18Z"/>

                <rect x="157" y="338"
                    width="40" height="7" rx="2"/>

                <rect x="318" y="338"
                    width="40" height="7" rx="2"/>
            </g>

            <!-- CORPO METÁLICO -->

            <path d="M161 151Q161 126 253 126
                     T345 151V264
                     Q345 289 253 289
                     T161 264Z"
                fill="url(#crSteel)"
                stroke="#536676" stroke-width="2"/>

            <ellipse cx="253" cy="151"
                rx="92" ry="25"
                fill="url(#crSteel)"
                stroke="#D9E2E8" stroke-width="1.5"/>

            <!-- MOTOR DO AGITADOR -->

            <rect x="236" y="91"
                width="34" height="38" rx="4"
                fill="url(#crDark)"
                stroke="#B7CAD6"/>

            <path d="M243 96V120
                     M250 96V120
                     M257 96V120
                     M264 96V120"
                stroke="#A8BAC7" stroke-width="2"/>

            <!-- VISOR -->

            <rect x="187" y="149"
                width="133" height="120" rx="16"
                fill="#425668"
                stroke="#C6D1D8" stroke-width="2"/>

            <rect x="196" y="157"
                width="115" height="104" rx="12"
                fill="#203746"/>

            <g clip-path="url(#crTankClip)">

                <rect id="crLiquid"
                    x="196" y="221"
                    width="115" height="100"
                    fill="url(#crAmber)"/>

                <path id="crSurface"
                    d="M196 221H311"
                    stroke="#E8BC75"
                    stroke-width="3"
                    fill="none"/>

                <!-- EIXO -->

                <path d="M253 150V245"
                    stroke="#C7D1D3" stroke-width="5"/>

                <!-- AGITADOR -->

                <g id="crMixer"
                    stroke="#D7DFDF"
                    stroke-width="5"
                    stroke-linecap="round">

                    <path d="M220 209H286
                             M230 239H276
                             M220 209l12 -10
                             M286 209l-12 10"/>
                </g>

                <!-- CRISTAIS -->

                <g id="crCrystalDots"></g>

                <rect x="204" y="162"
                    width="6" height="93" rx="3"
                    fill="#FFFFFF" opacity=".13"/>
            </g>

            <!-- =================================
                 TRANSFERÊNCIA PARA CENTRÍFUGA
            ================================== -->

            <path d="M345 244H399V141H538V169"
                stroke="#354453"
                stroke-width="23"
                fill="none"
                stroke-linejoin="round"/>

            <path d="M345 244H399V141H538V169"
                stroke="url(#crSteel)"
                stroke-width="16"
                fill="none"
                stroke-linejoin="round"/>

            <path id="crMass"
                d="M345 244H399V141H538V183"
                stroke="#DFC28E"
                stroke-width="7"
                stroke-dasharray="9 13"
                fill="none"
                opacity="0"/>

            <!-- =================================
                 CENTRÍFUGA
            ================================== -->

            <!-- SUPORTES -->

            <g fill="url(#crDark)">

                <path d="M455 269h18l-7 78h-17Z
                         M601 269h18l10 78h-18Z"/>

                <rect x="438" y="342"
                    width="39" height="6" rx="2"/>

                <rect x="601" y="342"
                    width="39" height="6" rx="2"/>
            </g>

            <!-- CORPO -->

            <path d="M442 185V254
                     Q442 282 538 282
                     T634 254V185Z"
                fill="url(#crSteel)"
                stroke="#526676" stroke-width="2"/>

            <path d="M443 246Q538 275 633 246"
                stroke="#D1DCE2"
                stroke-width="3" fill="none"/>

            <ellipse cx="538" cy="185"
                rx="96" ry="45"
                fill="url(#crSteel)"
                stroke="#D6E0E5" stroke-width="2"/>

            <ellipse cx="538" cy="185"
                rx="81" ry="35"
                fill="#253A4B"
                stroke="#708696" stroke-width="3"/>

            <!-- ROTOR -->

            <g transform="translate(538 185) scale(1 .43)">

                <g id="crRotor">

                    <circle r="77"
                        fill="url(#crDark)"
                        stroke="#C5D0D8" stroke-width="5"/>

                    <circle r="65"
                        fill="#546B7D"
                        stroke="#BAC8D0"
                        stroke-width="9"
                        stroke-dasharray="3 5"/>

                    <circle id="crSugarRing" r="54"
                        fill="none"
                        stroke="url(#crSugarPattern)"
                        stroke-width="21"
                        opacity="0"/>

                    <path d="M-40 0H40
                             M0 -40V40
                             M-28 -28L28 28
                             M28 -28L-28 28"
                        stroke="#C5D2D9"
                        stroke-width="6"/>

                    <circle r="17"
                        fill="url(#crSteel)"
                        stroke="#405666"
                        stroke-width="3"/>
                </g>
            </g>

            <!-- PAINEL DA CENTRÍFUGA -->

            <rect x="513" y="230"
                width="50" height="27" rx="5"
                fill="url(#crDark)"
                stroke="#B6C7D2"/>

            <circle cx="525" cy="243" r="3"
                fill="#98DFA2"/>

            <path d="M535 241H553 M535 246H553"
                stroke="#B3C5D0" stroke-width="2"/>

            <!-- =================================
                 TUBULAÇÃO DE MEL
            ================================== -->

            <path d="M634 239H691V177H798V203"
                stroke="#354453"
                stroke-width="19"
                fill="none"
                stroke-linejoin="round"/>

            <path d="M634 239H691V177H798V203"
                stroke="url(#crSteel)"
                stroke-width="13"
                fill="none"
                stroke-linejoin="round"/>

            <path id="crMolassesFlow"
                d="M634 239H691V177H798V215"
                stroke="#8B502C"
                stroke-width="6"
                stroke-dasharray="10 10"
                fill="none"
                opacity="0"/>

            <!-- =================================
                 RESERVATÓRIO DE MEL
            ================================== -->

            <g fill="url(#crDark)">
                <path d="M741 288h15l-5 57h-17Z
                         M841 288h15l8 57h-17Z"/>
            </g>

            <path d="M737 205
                     Q737 187 798 187
                     T859 205V284
                     Q859 303 798 303
                     T737 284Z"
                fill="url(#crSteel)"
                stroke="#536777" stroke-width="2"/>

            <ellipse cx="798" cy="205"
                rx="61" ry="18"
                fill="url(#crSteel)"
                stroke="#C2CED5"/>

            <rect x="746" y="201"
                width="105" height="93" rx="11"
                fill="#46596B"
                stroke="#B6C8D3"/>

            <rect x="752" y="207"
                width="93" height="81" rx="8"
                fill="#263C4E"/>

            <g clip-path="url(#crHoneyClip)">

                <rect id="crHoneyLevel"
                    x="752" y="284"
                    width="93" height="100"
                    fill="url(#crHoney)"/>

                <rect x="757" y="213"
                    width="5" height="67" rx="2"
                    fill="#FFFFFF" opacity=".12"/>
            </g>

            <!-- =================================
                 SAÍDA DO AÇÚCAR
            ================================== -->

            <path d="M513 274H565
                     L586 294L568 304
                     L548 287H513Z"
                fill="url(#crSteel)"
                stroke="#4A6072" stroke-width="2"/>

            <!-- ESTEIRA CURTA -->

            <g fill="url(#crDark)"
                stroke="#95A6B3">

                <path d="M527 334h10l-9 15h-11Z
                         M695 334h10l11 15h-12Z"/>

                <rect x="507" y="318"
                    width="216" height="20" rx="10"/>
            </g>

            <g clip-path="url(#crBeltClip)">
                <path id="crBeltLines"
                    stroke="#A0ACB5"
                    stroke-width="2"/>
            </g>

            <circle cx="518" cy="328" r="7"
                fill="#70869A"
                stroke="#BAC7D0"/>

            <circle cx="712" cy="328" r="7"
                fill="#70869A"
                stroke="#BAC7D0"/>

            <!-- CAMADA DE AÇÚCAR GRANULADO -->

            <path id="crGranularLayer"
                fill="url(#crSugarPattern)"
                stroke="#E0E2DA"
                stroke-width=".6"/>

            <!-- FLUXO DE AÇÚCAR -->

            <path id="crSugarStream"
                fill="url(#crWhite)"
                opacity="0"/>

            <g id="crSugarGrains"></g>

            <g id="crSugarEdge"></g>
        `;

        scene.appendChild(plant);

        // =====================================
        // FUNÇÕES AUXILIARES
        // =====================================

        const el = id => plant.querySelector("#" + id);

        const attr = (id, key, value) =>
            el(id).setAttribute(key, value);

        const clamp = value =>
            Math.max(0, Math.min(1, value));

        const phase = (t, start, end) =>
            clamp((t - start) / (end - start));

        function createGrains(
            groupId,
            quantity,
            colors,
            radius
        ) {
            const group = el(groupId);

            return Array.from(
                { length: quantity },
                (_, i) => {
                    const grain = createSVGElement(
                        "circle",
                        {
                            r: radius + i % 4 * .18,
                            fill: colors[i % colors.length],
                            opacity: 0
                        }
                    );

                    group.appendChild(grain);

                    return grain;
                }
            );
        }

        function positionGrain(grain, x, y, opacity) {
            grain.setAttribute("cx", x);
            grain.setAttribute("cy", y);

            grain.setAttribute(
                "opacity",
                clamp(opacity)
            );
        }

        function animateFlow(
            id, t, start, fadeIn,
            fadeOut, end, speed
        ) {
            attr(
                id,
                "opacity",
                phase(t, start, fadeIn) *
                (1 - phase(t, fadeOut, end))
            );

            attr(
                id,
                "stroke-dashoffset",
                -t * speed
            );
        }

        // =====================================
        // CRIAÇÃO DOS GRÃOS DE AÇÚCAR
        // =====================================

        const tankGrains = createGrains(
            "crCrystalDots",
            68,
            ["#FFECC0", "#E4C48D", "#FFF5D7"],
            .8
        );

        const sugarGrains = createGrains(
            "crSugarGrains",
            90,
            ["#FFFDF5", "#E3E2DA", "#F1EEE4"],
            .65
        );

        const edgeGrains = createGrains(
            "crSugarEdge",
            33,
            ["#FFFDF5", "#E3E2DA"],
            .7
        );

        // =====================================
        // ANIMAÇÃO PRINCIPAL
        // =====================================

        await tween(
            CRYSTALLIZATION_DURATION,
            progress => {
                const t =
                    progress *
                    CRYSTALLIZATION_DURATION / 1000;

                // -----------------------------
                // PREENCHIMENTO DO CRISTALIZADOR
                // -----------------------------

                const filling =
                    ease(phase(t, 0, .85));

                const crystal =
                    ease(phase(t, .55, 1.85));

                const draining =
                    ease(phase(t, 1.65, 3));

                const level =
                    221 - filling * 48 + draining * 70;

                attr("crLiquid", "y", level);

                attr(
                    "crSurface",
                    "d",
                    `M196 ${level}
                     Q225 ${level + Math.sin(t * 9) * 2}
                     253 ${level}
                     T311 ${level}`
                );

                // -----------------------------
                // AGITADOR INTERNO
                // -----------------------------

                const mixerWidth =
                    .25 + .75 *
                    Math.abs(Math.cos(t * 5));

                attr(
                    "crMixer",
                    "transform",
                    `translate(${253 * (1 - mixerWidth)} 0) ` +
                    `scale(${mixerWidth} 1)`
                );

                // -----------------------------
                // FLUXO NAS TUBULAÇÕES
                // -----------------------------

                animateFlow(
                    "crFeed",
                    t,
                    0, .2, .7, 1,
                    95
                );

                animateFlow(
                    "crMass",
                    t,
                    1.4, 1.75, 2.75, 3.1,
                    125
                );

                // -----------------------------
                // FORMAÇÃO DOS CRISTAIS
                // -----------------------------

                tankGrains.forEach((grain, i) => {
                    const x =
                        201 + i * 47 % 105 +
                        Math.sin(t * 3 + i) * 3;

                    const y =
                        level + 5 +
                        (i * 37 % 100) / 100 *
                        Math.max(0, 251 - level);

                    const opacity =
                        clamp(crystal * 1.5 - i / 90) *
                        (1 - draining);

                    positionGrain(
                        grain,
                        x,
                        y,
                        opacity
                    );
                });

                // -----------------------------
                // ROTAÇÃO DA CENTRÍFUGA
                // -----------------------------

                const spinTime =
                    Math.max(0, t - 2.05);

                const rotation =
                    spinTime < .65

                        ? 350 * spinTime * spinTime

                        : 350 * .65 * .65 +
                          (spinTime - .65) * 600;

                attr(
                    "crRotor",
                    "transform",
                    `rotate(${rotation})`
                );

                // -----------------------------
                // SEPARAÇÃO DO AÇÚCAR
                // -----------------------------

                attr(
                    "crSugarRing",
                    "opacity",
                    ease(phase(t, 2.5, 3.4)) *
                    (1 - phase(t, 3.8, 5))
                );

                // -----------------------------
                // TRANSFERÊNCIA DO MEL
                // -----------------------------

                animateFlow(
                    "crMolassesFlow",
                    t,
                    2.75, 3.05, 4.15, 4.65,
                    100
                );

                const honeyLevel =
                    284 - 59 *
                    ease(phase(t, 2.9, 4.6));

                attr(
                    "crHoneyLevel",
                    "y",
                    honeyLevel
                );

                // -----------------------------
                // MOVIMENTO DA ESTEIRA
                // -----------------------------

                let beltLines = "";

                for (let x = 488; x < 741; x += 14) {
                    beltLines += `M${x} 319v17`;
                }

                attr(
                    "crBeltLines",
                    "d",
                    beltLines
                );

                const beltOffset =
                    Math.max(0, t - 3.4) *
                    105 % 14;

                attr(
                    "crBeltLines",
                    "transform",
                    `translate(${beltOffset} 0)`
                );

                // -----------------------------
                // DESCARGA DE AÇÚCAR GRANULADO
                // -----------------------------

                const discharge =
                    phase(t, 3.35, 3.65) *
                    (1 - phase(t, 4.65, 4.95));

                const front = Math.min(
                    718,
                    575 + Math.max(0, t - 3.45) * 155
                );

                const tail = Math.min(
                    718,
                    575 + Math.max(0, t - 4.7) * 155
                );

                let layer = "";

                if (front > tail + 1) {
                    layer =
                        `M${tail} 318 ` +
                        `Q${tail + 8} 308 ` +
                        `${Math.min(front, tail + 17)} 309`;

                    for (
                        let x = tail + 17;
                        x < front;
                        x += 7
                    ) {
                        const y =
                            309 +
                            Math.sin(x * .24 + t * 18) * 1.1 +
                            Math.sin(x * .12) * .7;

                        layer += ` L${x} ${y}`;
                    }

                    layer += ` L${front} 318Z`;
                }

                attr(
                    "crGranularLayer",
                    "d",
                    layer
                );

                // -----------------------------
                // FLUXO CONTÍNUO DE AÇÚCAR
                // -----------------------------

                attr(
                    "crSugarStream",
                    "d",
                    `M561 296
                     Q567 301 568 318
                     H${568 + 9 * discharge}
                     Q578 306 572 296Z`
                );

                attr(
                    "crSugarStream",
                    "opacity",
                    discharge * .7
                );

                // -----------------------------
                // GRÃOS CAINDO SOBRE A ESTEIRA
                // -----------------------------

                sugarGrains.forEach((grain, i) => {
                    const p =
                        (t * 4 + i / 90) % 1;

                    const x =
                        564 + p * 10 +
                        Math.sin(i * 21 + t * 8) * 3;

                    const y =
                        296 + p * 21;

                    positionGrain(
                        grain,
                        x,
                        y,
                        discharge
                    );
                });

                // -----------------------------
                // AÇÚCAR SAINDO DA ESTEIRA
                // -----------------------------

                edgeGrains.forEach((grain, i) => {
                    const p =
                        (t * 3 + i / 33) % 1;

                    const x =
                        715 + p * 8 +
                        Math.sin(i * 7) * 2;

                    const y =
                        319 + p * 17;

                    const opacity =
                        front >= 717

                            ? (1 - p) * .85

                            : 0;

                    positionGrain(
                        grain,
                        x,
                        y,
                        opacity
                    );
                });

                // -----------------------------
                // DESAPARECIMENTO SUAVE
                // -----------------------------

                plant.setAttribute(
                    "opacity",
                    1 - ease(phase(t, 5, 5.3))
                );
            }
        );

    } finally {
        plant.remove();

        hideVehicles();

        stage.classList.remove("working");
    }
}


// =========================================
// NONA ETAPA: SECAGEM E ENSACAMENTO
// =========================================

async function dryAndBagSugar() {

    const stage = $("stage");
    const scene = $("agricultureScene");

    hideVehicles();
    setField("empty", true);

    stage.classList.add("working");

    $("status").textContent = "SORTEANDO...";

    const plant = createSVGElement("g", {
        id: "dryingScene",
        transform: "translate(80 64) scale(0.84)"
    });

    try {

        // =====================================
        // CONSTRUIR CENÁRIO INDUSTRIAL
        // =====================================

        plant.innerHTML = `

            <defs>

                <!-- METAL DOS EQUIPAMENTOS -->

                <linearGradient id="drySteel"
                    x1="0" y1="0" x2="0" y2="1">

                    <stop stop-color="#DCE5E9"/>
                    <stop offset=".2" stop-color="#A4B4C1"/>
                    <stop offset=".49" stop-color="#788B9A"/>
                    <stop offset=".78" stop-color="#AEBDC7"/>
                    <stop offset="1" stop-color="#465968"/>
                </linearGradient>

                <linearGradient id="dryDark"
                    x1="0" y1="0" x2="0" y2="1">

                    <stop stop-color="#8295A5"/>
                    <stop offset="1" stop-color="#344653"/>
                </linearGradient>

                <!-- VISOR DO SECADOR -->

                <linearGradient id="dryGlass"
                    x1="0" y1="0" x2="0" y2="1">

                    <stop stop-color="#152936"/>
                    <stop offset=".55" stop-color="#425463"/>
                    <stop offset="1" stop-color="#6E6358"/>
                </linearGradient>

                <!-- AR QUENTE -->

                <linearGradient id="dryHeat">

                    <stop stop-color="#E9B469"
                        stop-opacity=".38"/>

                    <stop offset="1"
                        stop-color="#D9BD8F"
                        stop-opacity="0"/>
                </linearGradient>

                <!-- EMBALAGENS -->

                <linearGradient id="dryBag">

                    <stop stop-color="#C9C9BC"/>
                    <stop offset=".3" stop-color="#FFFDF2"/>
                    <stop offset=".75" stop-color="#E9E7DA"/>
                    <stop offset="1" stop-color="#B5B9B3"/>
                </linearGradient>

                <!-- TEXTURA DO AÇÚCAR GRANULADO -->

                <pattern id="drySugar"
                    width="9" height="7"
                    patternUnits="userSpaceOnUse">

                    <rect width="9" height="7"
                        fill="#EAE7DA"/>

                    <circle cx="2" cy="2" r="1.1"
                        fill="#FFFDF5"/>

                    <circle cx="6" cy="5" r=".9"
                        fill="#FFFFFF"/>

                    <circle cx="8" cy="1" r=".6"
                        fill="#C3C6BC"/>

                    <circle cx="3" cy="6" r=".7"
                        fill="#CBD0C8"/>
                </pattern>

                <!-- ÁREAS DE RECORTE -->

                <clipPath id="dryDrumClip">
                    <rect x="21" y="-44"
                        width="265" height="88" rx="32"/>
                </clipPath>

                <clipPath id="dryHopperClip">
                    <path d="M692 226H766L746 262H712Z"/>
                </clipPath>

                <clipPath id="dryOutputClip">
                    <rect x="636" y="339"
                        width="301" height="18" rx="8"/>
                </clipPath>

                <clipPath id="dryFeedClip">
                    <rect x="0" y="0"
                        width="194" height="18" rx="8"/>
                </clipPath>

                <!-- MODELO DO SACO FINALIZADO -->

                <g id="dryFilledBag">

                    <path d="M-19 -53H19
                             L18 -44
                             Q28 -27 27 -8
                             Q25 0 16 0
                             H-16
                             Q-27 0 -27 -8
                             Q-28 -27 -18 -44Z"
                        fill="url(#dryBag)"
                        stroke="#B7BCB9"
                        stroke-width="1.3"/>

                    <path d="M-19 -50H19
                             M-19 -46H19"
                        stroke="#A5ADAE"
                        stroke-width="2"/>

                    <path d="M-20 -39Q-25 -20 -21 -7
                             M20 -39Q25 -20 21 -7"
                        stroke="#C3C7C2"
                        stroke-width="1.2"
                        fill="none"/>

                    <path d="M-22 -34H22L24 -22H-24Z"
                        fill="#43549B"/>

                    <path d="M-9 -34L-7 -22
                             M9 -34L7 -22"
                        stroke="#6174B6"
                        opacity=".7"/>
                </g>

            </defs>


            <!-- =================================
                 GALPÃO INDUSTRIAL
            ================================== -->

            <g fill="none"
                stroke="#A5B6CE"
                stroke-width="5"
                opacity=".27">

                <path d="M60 373V111L500 35
                         940 111V373
                         M60 111H940
                         M116 111V373
                         M884 111V373
                         M390 111V373
                         M650 111V373"/>

                <path d="M60 111L220 83
                         390 111L500 35
                         650 111L780 83
                         940 111
                         M116 112L153 149
                         M884 112L847 149"/>
            </g>

            <!-- ILUMINAÇÃO -->

            <g fill="#FFF1BD" opacity=".7">

                <rect x="189" y="108"
                    width="50" height="5" rx="2"/>

                <rect x="475" y="108"
                    width="50" height="5" rx="2"/>

                <rect x="760" y="108"
                    width="50" height="5" rx="2"/>
            </g>

            <ellipse cx="500" cy="375"
                rx="445" ry="12"
                fill="#111A39"
                opacity=".45"/>

            <path d="M56 370H949"
                stroke="#8292B1"
                stroke-width="2"/>


            <!-- =================================
                 ESTEIRA DE ALIMENTAÇÃO
            ================================== -->

            <!-- SUPORTES -->

            <g fill="url(#dryDark)"
                stroke="#536676"
                stroke-width="2">

                <path d="M99 244H111L103 365H91Z"/>

                <path d="M197 201H209L220 365H207Z"/>

                <rect x="81" y="361"
                    width="38" height="7" rx="2"/>

                <rect x="198" y="361"
                    width="35" height="7" rx="2"/>
            </g>

            <!-- ESTEIRA INCLINADA -->

            <g transform="translate(67 243) rotate(-25)">

                <rect width="194" height="18" rx="9"
                    fill="url(#dryDark)"
                    stroke="#A0B0BF"
                    stroke-width="2"/>

                <g clip-path="url(#dryFeedClip)">

                    <path id="dryFeedLines"
                        fill="none"
                        stroke="#ADBAC4"
                        stroke-width="2"/>
                </g>

                <circle cx="9" cy="9" r="6"
                    fill="#95A5B0"
                    stroke="#435866"/>

                <circle cx="185" cy="9" r="6"
                    fill="#95A5B0"
                    stroke="#435866"/>

                <!-- CAMADA DE AÇÚCAR -->

                <path id="dryFeedSugar"
                    fill="url(#drySugar)"
                    stroke="#EDECE2"
                    stroke-width=".5"/>

                <g id="dryFeedGrains"></g>
            </g>


            <!-- =================================
                 SUPORTES DO SECADOR
            ================================== -->

            <g fill="url(#dryDark)"
                stroke="#425563"
                stroke-width="2">

                <path d="M287 232H307L296 365H274Z"/>

                <path d="M488 245H508L521 365H499Z"/>

                <path d="M290 284L507 345
                         V355L290 297Z"/>

                <path d="M290 345L505 284
                         V297L290 356Z"/>

                <rect x="262" y="360"
                    width="47" height="9" rx="2"/>

                <rect x="489" y="360"
                    width="44" height="9" rx="2"/>
            </g>


            <!-- =================================
                 MOTOR DE ROTAÇÃO
            ================================== -->

            <rect x="341" y="291"
                width="92" height="17" rx="3"
                fill="#435865"
                stroke="#9EB0BA"/>

            <rect x="351" y="253"
                width="58" height="40" rx="6"
                fill="#5369A1"
                stroke="#273A6B"
                stroke-width="2"/>

            <path d="M360 259V286
                     M368 259V286
                     M376 259V286
                     M384 259V286
                     M392 259V286"
                stroke="#879AC5"
                stroke-width="3"/>

            <circle cx="409" cy="273" r="17"
                fill="url(#drySteel)"
                stroke="#425866"
                stroke-width="2"/>

            <g id="dryMotor">

                <path d="M399 273H419
                         M409 263V283"
                    stroke="#415460"
                    stroke-width="3"/>

                <circle cx="409" cy="273" r="4"
                    fill="#CED7DA"/>
            </g>

            <path d="M408 261L442 224"
                stroke="#3B4853"
                stroke-width="8"/>


            <!-- =================================
                 SECADOR ROTATIVO
            ================================== -->

            <g transform="translate(239 182) rotate(5)">

                <!-- CORPO METÁLICO -->

                <rect x="0" y="-60"
                    width="310" height="120" rx="48"
                    fill="url(#drySteel)"
                    stroke="#B7C8D3"
                    stroke-width="2.5"/>

                <ellipse cx="303" cy="0"
                    rx="22" ry="57"
                    fill="url(#dryDark)"
                    stroke="#B7C7D1"
                    stroke-width="2"/>

                <ellipse cx="5" cy="0"
                    rx="21" ry="55"
                    fill="url(#drySteel)"
                    stroke="#6D8290"
                    stroke-width="2"/>

                <!-- VISOR INTERNO -->

                <rect x="14" y="-48"
                    width="279" height="96" rx="36"
                    fill="#4B5C68"
                    stroke="#BAC7CF"
                    stroke-width="2"/>

                <rect x="21" y="-44"
                    width="265" height="88" rx="32"
                    fill="url(#dryGlass)"/>

                <g clip-path="url(#dryDrumClip)">

                    <!-- CALOR INTERNO -->

                    <rect id="dryHeatGlow"
                        x="18" y="-45"
                        width="271" height="90"
                        fill="url(#dryHeat)"
                        opacity="0"/>

                    <!-- AÇÚCAR DENTRO DO SECADOR -->

                    <path id="dryInternalSugar"
                        fill="url(#drySugar)"/>

                    <g id="dryInternalGrains"></g>

                    <!-- CIRCULAÇÃO DE AR QUENTE -->

                    <path id="dryHotAir"
                        d="M28 -21Q60 -30 92 -21
                           T156 -21T220 -21T284 -21
                           M30 0Q60 -9 92 0
                           T156 0T220 0T284 0"
                        stroke="#F2BB78"
                        stroke-width="2.7"
                        stroke-dasharray="14 16"
                        fill="none"
                        opacity="0"/>

                    <path d="M43 -41V42
                             M100 -43V43
                             M157 -43V43
                             M214 -43V43
                             M270 -42V42"
                        stroke="#BECDD5"
                        stroke-width="2"
                        opacity=".15"/>

                    <path d="M35 -34H267"
                        stroke="#DBE6E9"
                        stroke-width="4"
                        stroke-linecap="round"
                        opacity=".13"/>
                </g>

                <!-- ANÉIS DO TAMBOR -->

                <g fill="none"
                    stroke-width="10"
                    stroke="#536775">

                    <path d="M70 -56V56M242 -56V56"/>
                </g>

                <g stroke="#C3D0D8" stroke-width="5">

                    <path d="M68 -56V56M240 -56V56"/>
                </g>

                <g id="dryRotationMarks"
                    stroke="#E4EBED"
                    stroke-width="4"
                    stroke-dasharray="7 15">

                    <path d="M70 -53V53M242 -53V53"/>
                </g>

                <!-- ENTRADA E SAÍDA -->

                <rect x="-12" y="-18"
                    width="29" height="36" rx="5"
                    fill="url(#dryDark)"
                    stroke="#C2CDD3"
                    stroke-width="2"/>

                <rect x="303" y="-16"
                    width="29" height="33" rx="5"
                    fill="url(#drySteel)"
                    stroke="#536775"
                    stroke-width="2"/>
            </g>


            <!-- =================================
                 VENTILAÇÃO DE AR QUENTE
            ================================== -->

            <rect x="205" y="267"
                width="54" height="49" rx="8"
                fill="url(#dryDark)"
                stroke="#A6B6C1"
                stroke-width="2"/>

            <circle cx="231" cy="291" r="19"
                fill="#263D4C"
                stroke="#B4C4CE"
                stroke-width="2"/>

            <g id="dryFan">

                <path d="M231 291
                         Q212 291 219 276
                         Q232 275 231 291
                         Q244 278 248 292
                         Q242 304 231 291
                         Q235 310 220 305
                         Q212 295 231 291Z"
                    fill="#B7C8D4"/>

                <circle cx="231" cy="291" r="5"
                    fill="#627D8E"/>
            </g>

            <!-- TUBULAÇÃO DE AR -->

            <path d="M257 280H270V246L295 226"
                stroke="#3C4D5B"
                stroke-width="16"
                stroke-linejoin="round"
                fill="none"/>

            <path d="M257 280H270V246L295 226"
                stroke="url(#drySteel)"
                stroke-width="11"
                stroke-linejoin="round"
                fill="none"/>

            <path id="dryAirPipe"
                d="M257 280H270V246L295 226"
                stroke="#E6AD68"
                stroke-width="4"
                stroke-dasharray="6 9"
                fill="none"
                opacity="0"/>


            <!-- =================================
                 SISTEMA DE EXAUSTÃO
            ================================== -->

            <path d="M499 143V82H567V61"
                stroke="#344854"
                stroke-width="22"
                stroke-linejoin="round"
                fill="none"/>

            <path d="M499 143V82H567V61"
                stroke="url(#drySteel)"
                stroke-width="16"
                stroke-linejoin="round"
                fill="none"/>

            <rect x="553" y="55"
                width="28" height="7" rx="2"
                fill="#B7C6D0"
                stroke="#566A79"/>

            <g id="dryVapor"></g>


            <!-- =================================
                 TRANSFERÊNCIA DO AÇÚCAR
            ================================== -->

            <path d="M557 208L700 229"
                stroke="#3A4B58"
                stroke-width="25"
                stroke-linecap="round"
                fill="none"/>

            <path d="M557 208L700 229"
                stroke="url(#drySteel)"
                stroke-width="20"
                stroke-linecap="round"
                fill="none"/>

            <path id="dryTransfer"
                d="M557 208L700 229"
                stroke="#F6F4E9"
                stroke-width="6"
                stroke-dasharray="8 10"
                opacity="0"
                fill="none"/>


            <!-- =================================
                 ESTRUTURA DE ENSACAMENTO
            ================================== -->

            <g fill="url(#dryDark)"
                stroke="#627788"
                stroke-width="2">

                <rect x="659" y="187"
                    width="13" height="179" rx="2"/>

                <rect x="787" y="187"
                    width="13" height="179" rx="2"/>

                <rect x="652" y="182"
                    width="155" height="11" rx="2"/>

                <path d="M666 202L689 182
                         H701L666 214Z
                         M793 202L770 182
                         H758L793 214Z"/>

                <rect x="650" y="363"
                    width="31" height="7" rx="2"/>

                <rect x="780" y="363"
                    width="29" height="7" rx="2"/>
            </g>


            <!-- =================================
                 MOEGA DE AÇÚCAR SECO
            ================================== -->

            <path d="M684 196H774V224
                     L751 267H707
                     L684 224Z"
                fill="url(#drySteel)"
                stroke="#C3D0D9"
                stroke-width="2"/>

            <rect x="680" y="192"
                width="98" height="9" rx="3"
                fill="#A6B6C0"
                stroke="#657B89"/>

            <!-- VISOR DA MOEGA -->

            <path d="M692 226H766L746 262H712Z"
                fill="#304653"
                stroke="#C3D1D9"
                stroke-width="1.5"/>

            <g clip-path="url(#dryHopperClip)">

                <rect id="dryHopperSugar"
                    x="690" y="265"
                    width="79" height="42"
                    fill="url(#drySugar)"/>
            </g>

            <!-- DOSADOR -->

            <rect x="706" y="264"
                width="46" height="14" rx="3"
                fill="url(#dryDark)"
                stroke="#A6BAC8"
                stroke-width="1.5"/>

            <rect x="718" y="277"
                width="22" height="17" rx="2"
                fill="url(#drySteel)"
                stroke="#576A78"/>

            <g fill="#C0CDD6" stroke="#5D7281">

                <rect x="706" y="287"
                    width="9" height="9" rx="2"/>

                <rect x="743" y="287"
                    width="9" height="9" rx="2"/>
            </g>


            <!-- =================================
                 PAINEL DE CONTROLE
            ================================== -->

            <rect x="797" y="225"
                width="37" height="52" rx="4"
                fill="#465A72"
                stroke="#AEBDCD"
                stroke-width="1.5"/>

            <rect x="804" y="232"
                width="23" height="12" rx="2"
                fill="#253742"/>

            <path d="M807 238H824"
                stroke="#90DDAD"
                stroke-width="2"/>

            <circle id="dryLamp"
                cx="809" cy="255" r="4"
                fill="#84938D"/>

            <circle cx="822" cy="255" r="4"
                fill="#D1B971"/>

            <path d="M805 267H826"
                stroke="#A1B2C1"
                stroke-width="2"/>


            <!-- =================================
                 ESTEIRA DE SACOS PRONTOS
            ================================== -->

            <g fill="url(#dryDark)"
                stroke="#8B9FAC"
                stroke-width="1.5">

                <rect x="633" y="337"
                    width="306" height="22" rx="11"/>

                <path d="M654 358H665
                         L660 368H649Z
                         M909 358H920
                         L926 368H914Z"/>
            </g>

            <g clip-path="url(#dryOutputClip)">

                <path id="dryOutputLines"
                    fill="none"
                    stroke="#A8B6C1"
                    stroke-width="2"/>
            </g>

            <circle cx="644" cy="348" r="8"
                fill="#748C9C"
                stroke="#B4C5CE"/>

            <circle cx="928" cy="348" r="8"
                fill="#748C9C"
                stroke="#B4C5CE"/>


            <!-- =================================
                 SACOS FINALIZADOS
            ================================== -->

            <g id="dryBagOne" opacity="0">

                <use href="#dryFilledBag"/>
            </g>

            <g id="dryBagTwo" opacity="0">

                <use href="#dryFilledBag"/>
            </g>


            <!-- =================================
                 SACO EM ENCHIMENTO
            ================================== -->

            <g id="dryActiveBag"
                transform="translate(729 337)"
                opacity="0">

                <path id="dryBagBody"
                    fill="url(#dryBag)"
                    stroke="#B7BCB9"
                    stroke-width="1.3"/>

                <path id="dryBagStripe"
                    fill="#43549B"/>

                <path d="M-13 -47H13"
                    stroke="#AEB9BE"
                    stroke-width="2"/>
            </g>

            <!-- AÇÚCAR CAINDO -->

            <g id="dryFallingSugar"></g>

            <!-- FECHAMENTO DO SACO -->

            <g id="drySeal" opacity="0">

                <path d="M710 290H748"
                    stroke="#E4C279"
                    stroke-width="2.5"
                    stroke-linecap="round"/>
            </g>

        `;

        scene.appendChild(plant);


        // =====================================
        // FUNÇÕES AUXILIARES
        // =====================================

        const el = id =>
            plant.querySelector("#" + id);

        const attr = (id, key, value) =>
            el(id).setAttribute(key, value);

        const clamp = value =>
            Math.max(0, Math.min(1, value));

        const phase = (t, start, end) =>
            clamp((t - start) / (end - start));

        const colors = [
            "#FFFDF4",
            "#E7E5DA",
            "#F5F3EC",
            "#CBD1CE"
        ];


        // =====================================
        // CRIAR PARTÍCULAS
        // =====================================

        function createParticles(
            groupId,
            quantity,
            radius,
            tag = "circle"
        ) {

            const group = el(groupId);

            return Array.from(
                { length: quantity },
                (_, i) => {

                    const particle = createSVGElement(
                        tag,
                        {
                            fill: colors[i % colors.length],
                            opacity: 0
                        }
                    );

                    if (tag === "circle") {

                        particle.setAttribute(
                            "r",
                            radius + i % 3 * .2
                        );
                    }

                    group.appendChild(particle);

                    return particle;
                }
            );
        }


        function positionParticle(
            particle,
            x,
            y,
            opacity
        ) {

            particle.setAttribute("cx", x);

            particle.setAttribute("cy", y);

            particle.setAttribute(
                "opacity",
                clamp(opacity)
            );
        }


        // =====================================
        // GERAR LINHAS DAS ESTEIRAS
        // =====================================

        function beltLines(
            start,
            end,
            step,
            y,
            height,
            offset
        ) {

            let path = "";

            for (
                let x = start + offset;
                x < end;
                x += step
            ) {

                path += `M${x} ${y}v${height}`;
            }

            return path;
        }


        // =====================================
        // CONTROLAR VOLUME DO SACO
        // =====================================

        function fillBag(progress) {

            const width =
                13 + 14 * progress;

            attr(
                "dryBagBody",
                "d",

                `M-13 -47H13
                 L13 -40
                 Q${width} -30 ${width} -10
                 Q${width} 0 ${width - 9} 0
                 H${9 - width}
                 Q${-width} 0 ${-width} -10
                 Q${-width} -30 -13 -40Z`
            );

            attr(
                "dryBagStripe",
                "d",

                `M${-width + 2} -33
                 H${width - 2}
                 L${width - 1} -23
                 H${1 - width}Z`
            );
        }


        // =====================================
        // PARTÍCULAS DO PROCESSO
        // =====================================

        const feedGrains = createParticles(
            "dryFeedGrains",
            55,
            .65
        );

        const internalGrains = createParticles(
            "dryInternalGrains",
            132,
            .7
        );

        const fallingSugar = createParticles(
            "dryFallingSugar",
            38,
            .7
        );

        const vapor = createParticles(
            "dryVapor",
            10,
            0,
            "ellipse"
        );


        // =====================================
        // ANIMAÇÃO PRINCIPAL
        // =====================================

        await tween(
            DRYING_DURATION,
            progress => {

                const t =
                    progress * DRYING_DURATION / 1000;


                // =============================
                // 1. ENTRADA DO AÇÚCAR
                // =============================

                const front = Math.min(
                    194,
                    Math.max(0, t * 170)
                );

                const tail = Math.min(
                    194,
                    Math.max(0, (t - 1.05) * 170)
                );

                attr(
                    "dryFeedLines",
                    "d",
                    beltLines(
                        -15, 210, 13,
                        1, 16,
                        t * 100 % 13
                    )
                );

                let sugarPath = "";

                if (front > tail) {

                    sugarPath = `M${tail} 0`;

                    for (
                        let x = tail;
                        x < front;
                        x += 6
                    ) {

                        const y =
                            -7 -
                            Math.sin(x * .7 + t * 8) * 1.6;

                        sugarPath += `L${x} ${y}`;
                    }

                    sugarPath += `L${front} 0Z`;
                }

                attr(
                    "dryFeedSugar",
                    "d",
                    sugarPath
                );

                feedGrains.forEach((grain, i) => {

                    const x =
                        (i * 17 + t * 130) % 191;

                    const y =
                        -2 - i % 6;

                    const opacity =
                        front > tail &&
                        x >= tail &&
                        x <= front
                            ? 1
                            : 0;

                    positionParticle(
                        grain,
                        x,
                        y,
                        opacity
                    );
                });


                // =============================
                // 2. SECAGEM E AR QUENTE
                // =============================

                const drying =
                    phase(t, .5, 1.15) *
                    (1 - phase(t, 2.55, 3.1));

                const load =
                    ease(phase(t, .55, 1.45)) *
                    (1 - ease(phase(t, 2.1, 3.25)));

                attr(
                    "dryHeatGlow",
                    "opacity",
                    drying
                );

                attr(
                    "dryHotAir",
                    "opacity",
                    drying * .85
                );

                attr(
                    "dryHotAir",
                    "stroke-dashoffset",
                    -t * 110
                );

                attr(
                    "dryAirPipe",
                    "opacity",
                    drying
                );

                attr(
                    "dryAirPipe",
                    "stroke-dashoffset",
                    -t * 90
                );


                // =============================
                // 3. VENTILADOR E MOTOR
                // =============================

                attr(
                    "dryFan",
                    "transform",
                    `rotate(${t * 750} 231 291)`
                );

                attr(
                    "dryMotor",
                    "transform",
                    `rotate(${t * 450} 409 273)`
                );

                attr(
                    "dryRotationMarks",
                    "stroke-dashoffset",
                    -t * 105
                );


                // =============================
                // 4. AÇÚCAR DENTRO DO SECADOR
                // =============================

                let internalPath = "";

                if (load > .001) {

                    internalPath = "M20 43";

                    for (let i = 0; i <= 45; i++) {

                        const x =
                            20 + i * 6;

                        const wave =
                            2 * Math.sin(x * .16 + t * 12);

                        const height =
                            (
                                7 +
                                14 * Math.sin(Math.PI * i / 45)
                            ) * load;

                        const y =
                            43 - height + wave * load;

                        internalPath += `L${x} ${y}`;
                    }

                    internalPath += "L290 43Z";
                }

                attr(
                    "dryInternalSugar",
                    "d",
                    internalPath
                );

                internalGrains.forEach((grain, i) => {

                    const p =
                        (t * 1.7 + i / 132) % 1;

                    const x =
                        23 + (i * 41 + t * 51) % 262;

                    const y =
                        38 -
                        Math.sin(Math.PI * p) *
                        (10 + i % 40);

                    const opacity =
                        load *
                        clamp(Math.sin(Math.PI * p) * 1.8);

                    positionParticle(
                        grain,
                        x,
                        y,
                        opacity
                    );
                });


                // =============================
                // 5. SAÍDA DA UMIDADE
                // =============================

                vapor.forEach((cloud, i) => {

                    const p =
                        (t * .95 + i / 10) % 1;

                    cloud.setAttribute(
                        "rx",
                        4 + p * 11
                    );

                    cloud.setAttribute(
                        "ry",
                        3 + p * 8
                    );

                    const x =
                        567 + p * 20 +
                        Math.sin(p * 6 + i) * 4;

                    const y =
                        55 - p * 41;

                    const opacity =
                        drying *
                        Math.sin(Math.PI * p) * .36;

                    positionParticle(
                        cloud,
                        x,
                        y,
                        opacity
                    );
                });


                // =============================
                // 6. TRANSFERÊNCIA DO AÇÚCAR
                // =============================

                const transfer =
                    phase(t, 2, 2.3) *
                    (1 - phase(t, 3.05, 3.45));

                attr(
                    "dryTransfer",
                    "opacity",
                    transfer
                );

                attr(
                    "dryTransfer",
                    "stroke-dashoffset",
                    -t * 130
                );


                // =============================
                // 7. PREENCHIMENTO DA MOEGA
                // =============================

                const fillFirst =
                    ease(phase(t, 3.18, 3.86));

                const fillSecond =
                    ease(phase(t, 4.04, 4.78));

                const hopper = clamp(

                    ease(phase(t, 2.25, 3.2))

                    - .46 * fillFirst

                    - .49 * fillSecond
                );

                attr(
                    "dryHopperSugar",
                    "y",
                    265 - 39 * hopper
                );


                // =============================
                // 8. ENSACAMENTO
                // =============================

                const firstBag =
                    t < 3.94;

                const active = firstBag

                    ? phase(t, 3.04, 3.18) *
                      (1 - phase(t, 3.86, 3.94))

                    : phase(t, 3.96, 4.04) *
                      (1 - phase(t, 4.78, 4.86));

                const filling = firstBag

                    ? fillFirst

                    : fillSecond;

                fillBag(filling);

                attr(
                    "dryActiveBag",
                    "opacity",
                    active
                );

                attr(
                    "dryActiveBag",
                    "transform",

                    `translate(729 337) ` +
                    `scale(1 ${.86 + .14 * filling})`
                );


                // =============================
                // 9. AÇÚCAR CAINDO NOS SACOS
                // =============================

                const stream = firstBag

                    ? phase(t, 3.18, 3.27) *
                      (1 - phase(t, 3.73, 3.86))

                    : phase(t, 4.04, 4.13) *
                      (1 - phase(t, 4.67, 4.78));

                fallingSugar.forEach((grain, i) => {

                    const p =
                        (t * 4 + i / 38) % 1;

                    const x =
                        729 +
                        Math.sin(i * 19 + t * 5) * 4;

                    const y =
                        282 + p * 18;

                    positionParticle(
                        grain,
                        x,
                        y,
                        stream
                    );
                });


                // =============================
                // 10. FECHAMENTO DO SACO
                // =============================

                const sealing = Math.max(

                    phase(t, 3.75, 3.81) *
                    (1 - phase(t, 3.86, 3.92)),

                    phase(t, 4.67, 4.73) *
                    (1 - phase(t, 4.78, 4.86))
                );

                attr(
                    "drySeal",
                    "opacity",
                    sealing
                );

                attr(
                    "dryLamp",
                    "fill",
                    active > .3
                        ? "#8DE8A9"
                        : "#84938D"
                );


                // =============================
                // 11. ESTEIRA DE SAÍDA
                // =============================

                const belt =
                    Math.max(0, t - 3.86) * 126;

                attr(
                    "dryOutputLines",
                    "d",

                    beltLines(
                        621, 956, 14,
                        340, 16,
                        belt % 14
                    )
                );


                // =============================
                // 12. PRIMEIRO SACO PRONTO
                // =============================

                const firstX =
                    729 +
                    Math.max(0, t - 3.86) * 126;

                attr(
                    "dryBagOne",
                    "transform",
                    `translate(${firstX} 337)`
                );

                attr(
                    "dryBagOne",
                    "opacity",

                    phase(t, 3.86, 3.94) *

                    (1 - phase(t, 5.13, 5.3))
                );


                // =============================
                // 13. SEGUNDO SACO PRONTO
                // =============================

                const secondX =
                    729 +
                    Math.max(0, t - 4.78) * 126;

                attr(
                    "dryBagTwo",
                    "transform",
                    `translate(${secondX} 337)`
                );

                attr(
                    "dryBagTwo",
                    "opacity",
                    phase(t, 4.78, 4.86)
                );


                // =============================
                // 14. DESAPARECIMENTO SUAVE
                // =============================

                plant.setAttribute(
                    "opacity",

                    1 - ease(phase(t, 5.05, 5.3))
                );
            }
        );

    } finally {

        // REMOVER TODO O CENÁRIO TEMPORÁRIO

        plant.remove();

        hideVehicles();

        stage.classList.remove("working");
    }
}


// =========================================
// DÉCIMA ETAPA: FERMENTAÇÃO E DESTILAÇÃO
// =========================================

async function fermentAndDistill() {

    const stage = $("stage");
    const scene = $("agricultureScene");

    hideVehicles();
    setField("empty", true);

    stage.classList.add("working");

    $("status").textContent = "SORTEANDO...";

    const plant = createSVGElement("g", {
        id: "ethanolScene",
        transform: "translate(80 64) scale(0.84)"
    });

    try {

        // =====================================
        // CONSTRUIR CENÁRIO INDUSTRIAL
        // =====================================

        plant.innerHTML = `

            <defs>

                <!-- METAL DOS EQUIPAMENTOS -->

                <linearGradient id="etSteel">

                    <stop stop-color="#526778"/>
                    <stop offset=".2" stop-color="#A9BAC5"/>
                    <stop offset=".42" stop-color="#DCE4E9"/>
                    <stop offset=".65" stop-color="#8FA3B2"/>
                    <stop offset=".85" stop-color="#BDCBD3"/>
                    <stop offset="1" stop-color="#4B6072"/>

                </linearGradient>

                <linearGradient id="etDark">

                    <stop stop-color="#364958"/>
                    <stop offset=".45" stop-color="#8DA0AF"/>
                    <stop offset="1" stop-color="#405363"/>

                </linearGradient>

                <!-- VISORES -->

                <linearGradient id="etGlass"
                    x2="1" y2="1">

                    <stop stop-color="#152B38"/>
                    <stop offset=".65" stop-color="#334D60"/>
                    <stop offset="1" stop-color="#425668"/>

                </linearGradient>

                <!-- LÍQUIDO FERMENTADO -->

                <linearGradient id="etWine"
                    x2="0" y2="1">

                    <stop stop-color="#D6AE6B"/>
                    <stop offset=".55" stop-color="#AD773E"/>
                    <stop offset="1" stop-color="#77502C"/>

                </linearGradient>

                <!-- ETANOL -->

                <linearGradient id="etAlcohol"
                    x2="0" y2="1">

                    <stop stop-color="#F3FFFF"
                        stop-opacity=".96"/>

                    <stop offset=".6"
                        stop-color="#B8E5F3"
                        stop-opacity=".8"/>

                    <stop offset="1"
                        stop-color="#87B5CB"
                        stop-opacity=".85"/>

                </linearGradient>

                <!-- AQUECIMENTO -->

                <linearGradient id="etHeat"
                    x2="0" y2="1">

                    <stop stop-color="#E8BE77"
                        stop-opacity="0"/>

                    <stop offset="1"
                        stop-color="#DC9954"
                        stop-opacity=".65"/>

                </linearGradient>


                <!-- ÁREAS DE RECORTE -->

                <clipPath id="etColumnClip">

                    <rect x="468" y="89"
                        width="64" height="215" rx="8"/>

                </clipPath>

                <clipPath id="etCondenserClip">

                    <rect x="607" y="119"
                        width="136" height="67" rx="12"/>

                </clipPath>

                <clipPath id="etReceiverClip">

                    <rect x="798" y="230"
                        width="104" height="87" rx="11"/>

                </clipPath>


                <!-- =================================
                     MODELO DAS DORNAS
                ================================== -->

                <g id="etFermenter">

                    <!-- SUPORTES -->

                    <g fill="url(#etDark)"
                        stroke="#526776"
                        stroke-width="2">

                        <path d="M-60 267H-44
                                 L-49 351H-70Z
                                 M44 267H60
                                 L70 351H49Z"/>

                        <rect x="-77" y="346"
                            width="38" height="8" rx="2"/>

                        <rect x="39" y="346"
                            width="38" height="8" rx="2"/>

                        <path d="M-50 322H50"
                            stroke="#8C9CA9"
                            stroke-width="5"/>

                    </g>

                    <!-- CORPO DA DORNA -->

                    <path d="M-78 155
                             Q-78 128 0 128
                             Q78 128 78 155
                             V267
                             Q78 290 0 290
                             Q-78 290 -78 267Z"
                        fill="url(#etSteel)"
                        stroke="#536879"
                        stroke-width="2.5"/>

                    <ellipse cy="155"
                        rx="78" ry="23"
                        fill="url(#etSteel)"
                        stroke="#B9C9D4"
                        stroke-width="2"/>

                    <!-- CONEXÃO SUPERIOR -->

                    <rect x="-16" y="111"
                        width="32" height="23" rx="4"
                        fill="url(#etDark)"
                        stroke="#ADBFcb"
                        stroke-width="1.5"/>

                    <path d="M-9 117V128
                             M0 117V128
                             M9 117V128"
                        stroke="#B6C6CF"
                        stroke-width="2"/>

                    <!-- VISOR -->

                    <rect x="-58" y="170"
                        width="116" height="105" rx="14"
                        fill="#405665"
                        stroke="#D1DCE2"
                        stroke-width="2"/>

                    <rect x="-50" y="178"
                        width="100" height="89" rx="10"
                        fill="url(#etGlass)"/>

                    <path d="M-77 160H-65
                             M65 160H77
                             M-77 263H-65
                             M65 263H77"
                        stroke="#E1E8EB"
                        stroke-width="3"/>

                    <!-- MANÔMETRO -->

                    <circle cx="49" cy="146"
                        r="10"
                        fill="#D6E1E5"
                        stroke="#536777"
                        stroke-width="2"/>

                    <path d="M49 146L54 141"
                        stroke="#425564"
                        stroke-width="2"
                        stroke-linecap="round"/>

                </g>

            </defs>


            <!-- =================================
                 GALPÃO INDUSTRIAL
            ================================== -->

            <g fill="none"
                stroke="#A5B6CE"
                stroke-width="5"
                opacity=".27">

                <path d="M54 365V101L500 27
                         946 101V365
                         M54 101H946
                         M107 101V365
                         M379 101V365
                         M628 101V365
                         M892 101V365"/>

                <path d="M54 101L208 75
                         379 101L500 27
                         628 101L790 75
                         946 101"/>

                <path d="M107 104L148 145
                         M892 104L851 145"/>

            </g>

            <!-- ILUMINAÇÃO -->

            <g fill="#FFF0BF" opacity=".7">

                <rect x="190" y="99"
                    width="49" height="5" rx="2"/>

                <rect x="476" y="99"
                    width="48" height="5" rx="2"/>

                <rect x="760" y="99"
                    width="49" height="5" rx="2"/>

            </g>

            <ellipse cx="500" cy="371"
                rx="452" ry="12"
                fill="#111A39"
                opacity=".45"/>

            <path d="M52 360H948"
                stroke="#8192B2"
                stroke-width="2"/>


            <!-- =================================
                 ALIMENTAÇÃO DAS DORNAS
            ================================== -->

            <g fill="none" stroke-linejoin="round">

                <path d="M53 207H68V119H145V139
                         M145 119H321V139"
                    stroke="#344755"
                    stroke-width="18"/>

                <path d="M53 207H68V119H145V139
                         M145 119H321V139"
                    stroke="url(#etSteel)"
                    stroke-width="12"/>

                <path id="etFeed"
                    d="M53 207H68V119H145V139
                       M145 119H321V139"
                    stroke="#DFBC7B"
                    stroke-width="5"
                    stroke-dasharray="8 11"
                    opacity="0"/>

            </g>


            <!-- =================================
                 TUBULAÇÃO DO FERMENTADO
            ================================== -->

            <g fill="none" stroke-linejoin="round">

                <path d="M145 288V322H406V238H454
                         M321 288V322"
                    stroke="#344755"
                    stroke-width="19"/>

                <path d="M145 288V322H406V238H454
                         M321 288V322"
                    stroke="url(#etSteel)"
                    stroke-width="13"/>

                <path id="etTransfer"
                    d="M145 288V322H406V238H454
                       M321 288V322"
                    stroke="#D0A56C"
                    stroke-width="6"
                    stroke-dasharray="10 13"
                    opacity="0"/>

            </g>


            <!-- =================================
                 DORNAS DE FERMENTAÇÃO
            ================================== -->

            <use href="#etFermenter"
                transform="translate(145 0)"/>

            <use href="#etFermenter"
                transform="translate(321 0)"/>

            <g id="etTankContents"></g>


            <!-- =================================
                 BOMBA DE TRANSFERÊNCIA
            ================================== -->

            <g transform="translate(406 322)">

                <circle r="20"
                    fill="#3D5364"
                    stroke="#AEBFCA"
                    stroke-width="2"/>

                <circle r="14"
                    fill="url(#etDark)"
                    stroke="#C9D3D8"/>

                <g id="etPump">

                    <path d="M-9 0H9M0 -9V9"
                        stroke="#DBE4E7"
                        stroke-width="3"/>

                    <circle r="4"
                        fill="#415B70"/>

                </g>

            </g>

            <!-- VÁLVULAS -->

            <g fill="url(#etDark)"
                stroke="#B8C6CD"
                stroke-width="1.5">

                <rect x="135" y="297"
                    width="20" height="11" rx="2"/>

                <rect x="311" y="297"
                    width="20" height="11" rx="2"/>

            </g>


            <!-- =================================
                 SAÍDA DE CO2
            ================================== -->

            <g fill="none"
                stroke="#9CADBD"
                stroke-width="8"
                stroke-linejoin="round">

                <path d="M177 146V92H206V77"/>

                <path d="M353 146V92H382V77"/>

            </g>

            <g id="etGas"></g>


            <!-- =================================
                 COLUNA DE DESTILAÇÃO
            ================================== -->

            <!-- SUPORTES -->

            <g fill="url(#etDark)"
                stroke="#526674"
                stroke-width="2">

                <path d="M451 307H465
                         L457 350H440Z
                         M535 307H549
                         L560 350H543Z"/>

                <rect x="432" y="348"
                    width="42" height="8" rx="2"/>

                <rect x="535" y="348"
                    width="40" height="8" rx="2"/>

            </g>

            <!-- CORPO METÁLICO -->

            <path d="M444 75
                     Q444 52 500 52
                     Q556 52 556 75
                     V301
                     Q556 323 500 323
                     Q444 323 444 301Z"
                fill="url(#etSteel)"
                stroke="#526878"
                stroke-width="2.5"/>

            <ellipse cx="500" cy="76"
                rx="56" ry="19"
                fill="url(#etSteel)"
                stroke="#D2DEE3"
                stroke-width="1.7"/>

            <rect x="485" y="42"
                width="30" height="16" rx="3"
                fill="url(#etDark)"
                stroke="#C0D0D9"/>

            <!-- VISOR DA COLUNA -->

            <rect x="459" y="81"
                width="82" height="231" rx="12"
                fill="#536878"
                stroke="#C9D5DD"
                stroke-width="2"/>

            <rect x="468" y="89"
                width="64" height="215" rx="8"
                fill="url(#etGlass)"/>

            <g clip-path="url(#etColumnClip)">

                <rect id="etColumnHeat"
                    x="468" y="90"
                    width="64" height="215"
                    fill="url(#etHeat)"
                    opacity="0"/>

                <!-- VAPOR SUBINDO -->

                <g id="etColumnBubbles"></g>

                <!-- BANDEJAS DA COLUNA -->

                <g id="etTrays"></g>

                <!-- REFLEXO DO VIDRO -->

                <path d="M476 95V297"
                    stroke="#FFFFFF"
                    stroke-width="3"
                    opacity=".13"/>

            </g>

            <!-- CONEXÕES LATERAIS -->

            <g fill="url(#etSteel)"
                stroke="#617888"
                stroke-width="1.5">

                <rect x="440" y="124"
                    width="14" height="8" rx="2"/>

                <rect x="546" y="124"
                    width="14" height="8" rx="2"/>

                <rect x="440" y="203"
                    width="14" height="8" rx="2"/>

                <rect x="546" y="203"
                    width="14" height="8" rx="2"/>

                <rect x="440" y="281"
                    width="14" height="8" rx="2"/>

                <rect x="546" y="281"
                    width="14" height="8" rx="2"/>

            </g>


            <!-- =================================
                 VAPOR DE AQUECIMENTO
            ================================== -->

            <g fill="none" stroke-linejoin="round">

                <path d="M438 346H423V288H444"
                    stroke="#394E60"
                    stroke-width="16"/>

                <path d="M438 346H423V288H444"
                    stroke="url(#etSteel)"
                    stroke-width="10"/>

                <path id="etHeating"
                    d="M438 346H423V288H444"
                    stroke="#E9BD7D"
                    stroke-width="4"
                    stroke-dasharray="6 8"
                    opacity="0"/>

            </g>


            <!-- =================================
                 VAPOR ALCOÓLICO
            ================================== -->

            <g fill="none" stroke-linejoin="round">

                <path d="M500 42V34H675V105"
                    stroke="#344755"
                    stroke-width="20"/>

                <path d="M500 42V34H675V105"
                    stroke="url(#etSteel)"
                    stroke-width="13"/>

                <path id="etVaporPipe"
                    d="M500 42V34H675V105"
                    stroke="#EDF4F6"
                    stroke-width="5"
                    stroke-dasharray="7 12"
                    opacity="0"/>

            </g>


            <!-- =================================
                 CONDENSADOR HORIZONTAL
            ================================== -->

            <!-- SUPORTES -->

            <g fill="url(#etDark)"
                stroke="#586D7E"
                stroke-width="2">

                <path d="M615 186H629
                         L625 350H608Z
                         M724 186H738
                         L746 350H729Z"/>

                <path d="M625 312H733"
                    stroke-width="6"/>

                <path d="M625 315L735 235
                         M625 235L735 315"
                    stroke-width="4"/>

                <rect x="600" y="347"
                    width="38" height="7" rx="2"/>

                <rect x="719" y="347"
                    width="38" height="7" rx="2"/>

            </g>

            <!-- CORPO DO CONDENSADOR -->

            <rect x="589" y="103"
                width="172" height="99" rx="34"
                fill="url(#etSteel)"
                stroke="#C0D0D8"
                stroke-width="2"/>

            <ellipse cx="599" cy="152"
                rx="13" ry="42"
                fill="url(#etDark)"
                stroke="#8CA1AF"
                stroke-width="2"/>

            <ellipse cx="751" cy="152"
                rx="13" ry="42"
                fill="url(#etSteel)"
                stroke="#8195A2"
                stroke-width="2"/>

            <!-- VISOR -->

            <rect x="600" y="112"
                width="150" height="81" rx="17"
                fill="#4B6579"
                stroke="#C7D6E0"
                stroke-width="2"/>

            <rect x="607" y="119"
                width="136" height="67" rx="12"
                fill="#20475E"/>

            <g clip-path="url(#etCondenserClip)">

                <rect id="etCoolingGlow"
                    x="607" y="119"
                    width="136" height="67"
                    fill="#72BCD8"
                    opacity=".12"/>

                <!-- ÁGUA DE RESFRIAMENTO -->

                <g id="etCoolingWaves"
                    opacity=".5"
                    fill="none"
                    stroke="#74BDD9"
                    stroke-width="2">

                    <path d="M598 132Q612 127 626 132
                             T654 132T682 132T710 132
                             T738 132T766 132"/>

                    <path d="M598 156Q612 151 626 156
                             T654 156T682 156T710 156
                             T738 156T766 156"/>

                    <path d="M598 178Q612 173 626 178
                             T654 178T682 178T710 178
                             T738 178T766 178"/>

                </g>

                <!-- SERPENTINA -->

                <path d="M617 126H731
                         Q739 126 739 134
                         T731 142H620
                         Q611 142 611 150
                         T620 158H731
                         Q739 158 739 166
                         T731 174H619"
                    fill="none"
                    stroke="#1A3347"
                    stroke-width="10"
                    stroke-linecap="round"/>

                <path d="M617 126H731
                         Q739 126 739 134
                         T731 142H620
                         Q611 142 611 150
                         T620 158H731
                         Q739 158 739 166
                         T731 174H619"
                    fill="none"
                    stroke="#A8CEDF"
                    stroke-width="6"
                    stroke-linecap="round"/>

                <path id="etCondensation"
                    d="M617 126H731
                       Q739 126 739 134
                       T731 142H620
                       Q611 142 611 150
                       T620 158H731
                       Q739 158 739 166
                       T731 174H619"
                    fill="none"
                    stroke="#F0FFFF"
                    stroke-width="3.5"
                    stroke-dasharray="7 13"
                    opacity="0"/>

            </g>


            <!-- =================================
                 CIRCUITO DE RESFRIAMENTO
            ================================== -->

            <g fill="none" stroke-linejoin="round">

                <path d="M613 201V237H579V282
                         M733 201V245H766V282"
                    stroke="#354F67"
                    stroke-width="12"/>

                <path d="M613 201V237H579V282
                         M733 201V245H766V282"
                    stroke="#8EAFC6"
                    stroke-width="7"/>

                <path id="etCoolingWater"
                    d="M579 282V237H613V201
                       M733 201V245H766V282"
                    stroke="#76CCE9"
                    stroke-width="3.5"
                    stroke-dasharray="6 9"
                    opacity="0"/>

            </g>


            <!-- =================================
                 TRANSFERÊNCIA DO ETANOL
            ================================== -->

            <g fill="none" stroke-linejoin="round">

                <path d="M761 151H850V213"
                    stroke="#344755"
                    stroke-width="19"/>

                <path d="M761 151H850V213"
                    stroke="url(#etSteel)"
                    stroke-width="13"/>

                <path id="etProduct"
                    d="M761 151H850V213"
                    stroke="#E1F7FF"
                    stroke-width="5.5"
                    stroke-dasharray="9 12"
                    opacity="0"/>

            </g>


            <!-- =================================
                 RESERVATÓRIO FINAL
            ================================== -->

            <!-- SUPORTES -->

            <g fill="url(#etDark)"
                stroke="#526674"
                stroke-width="2">

                <path d="M784 312H799
                         L795 350H779Z
                         M901 312H916
                         L923 350H906Z"/>

                <rect x="772" y="347"
                    width="36" height="8" rx="2"/>

                <rect x="896" y="347"
                    width="36" height="8" rx="2"/>

            </g>

            <!-- CORPO METÁLICO -->

            <path d="M773 216
                     Q773 194 850 194
                     Q927 194 927 216
                     V311
                     Q927 332 850 332
                     Q773 332 773 311Z"
                fill="url(#etSteel)"
                stroke="#536979"
                stroke-width="2.5"/>

            <ellipse cx="850" cy="216"
                rx="77" ry="21"
                fill="url(#etSteel)"
                stroke="#C2D0D8"
                stroke-width="2"/>

            <!-- VISOR -->

            <rect x="788" y="222"
                width="124" height="103" rx="14"
                fill="#476275"
                stroke="#C6D7E0"
                stroke-width="2"/>

            <rect x="798" y="230"
                width="104" height="87" rx="11"
                fill="url(#etGlass)"/>

            <g clip-path="url(#etReceiverClip)">

                <!-- NÍVEL DO ETANOL -->

                <rect id="etProductLevel"
                    x="798" y="317"
                    width="104" height="90"
                    fill="url(#etAlcohol)"/>

                <!-- SUPERFÍCIE DO LÍQUIDO -->

                <path id="etProductSurface"
                    fill="none"
                    stroke="#F0FFFF"
                    stroke-width="2.5"
                    opacity="0"/>

                <path d="M850 222V251"
                    stroke="#E4FBFF"
                    stroke-width="3.5"
                    stroke-dasharray="3 6"
                    opacity=".3"/>

                <g id="etProductDrops"></g>

                <rect x="805" y="236"
                    width="5" height="75" rx="2"
                    fill="#FFFFFF"
                    opacity=".17"/>

            </g>

            <!-- INDICADORES DE NÍVEL -->

            <path d="M913 245H921
                     M913 260H921
                     M913 275H921
                     M913 290H921
                     M913 305H921"
                stroke="#D8E4EB"
                stroke-width="2"/>


            <!-- =================================
                 PAINEL DE CONTROLE
            ================================== -->

            <rect x="565" y="302"
                width="39" height="46" rx="4"
                fill="#4D6177"
                stroke="#B1C2CE"
                stroke-width="1.5"/>

            <rect x="571" y="308"
                width="27" height="13" rx="2"
                fill="#263E49"/>

            <path d="M576 314H593"
                stroke="#A1E5BE"
                stroke-width="2"/>

            <circle id="etLamp"
                cx="576" cy="334"
                r="4"
                fill="#7E9290"/>

            <circle cx="591" cy="334"
                r="4"
                fill="#D9BF76"/>

        `;

        scene.appendChild(plant);


        // =====================================
        // FUNÇÕES AUXILIARES
        // =====================================

        const el = id =>
            plant.querySelector("#" + id);

        const attr = (id, key, value) =>
            el(id).setAttribute(key, value);

        const clamp = value =>
            Math.max(0, Math.min(1, value));

        const phase = (t, start, end) =>
            clamp((t - start) / (end - start));


        function make(parent, tag, attrs = {}) {

            const element =
                createSVGElement(tag, attrs);

            parent.appendChild(element);

            return element;
        }


        function setAttributes(element, attrs) {

            for (const [key, value] of Object.entries(attrs)) {

                element.setAttribute(key, value);
            }
        }


        function pulse(t, start, fadeIn, fadeOut, end) {

            return phase(t, start, fadeIn) *
                (1 - phase(t, fadeOut, end));
        }


        function animateFlow(
            id,
            t,
            start,
            fadeIn,
            fadeOut,
            end,
            speed
        ) {

            attr(
                id,
                "opacity",
                pulse(t, start, fadeIn, fadeOut, end)
            );

            attr(
                id,
                "stroke-dashoffset",
                -t * speed
            );
        }


        // =====================================
        // CONSTRUIR CONTEÚDO DAS DORNAS
        // =====================================

        const tanks = [145, 321].map((x, index) => {

            const container =
                el("etTankContents");

            const clip = make(
                container,
                "clipPath",
                {
                    id: "etTankClip" + index
                }
            );

            make(clip, "rect", {
                x: x - 50,
                y: 178,
                width: 100,
                height: 89,
                rx: 10
            });

            const group = make(
                container,
                "g",
                {
                    "clip-path":
                        `url(#etTankClip${index})`
                }
            );

            // LÍQUIDO FERMENTADO

            const liquid = make(group, "rect", {
                x: x - 50,
                y: 267,
                width: 100,
                height: 0,
                fill: "url(#etWine)"
            });

            // BOLHAS DE FERMENTAÇÃO

            const bubbles = Array.from(
                { length: 33 },
                (_, i) => make(group, "circle", {
                    r: 1.4 + i % 4 * .65,
                    fill: "#FFF0BD",
                    opacity: 0
                })
            );

            // ESPUMA NA SUPERFÍCIE

            const foam = make(group, "path", {
                fill: "none",
                stroke: "#ECD4A4",
                "stroke-width": 4,
                "stroke-linecap": "round",
                opacity: 0
            });

            // REFLEXO DO VISOR

            make(group, "rect", {
                x: x - 43,
                y: 184,
                width: 5,
                height: 76,
                rx: 2,
                fill: "#FFFFFF",
                opacity: .13
            });

            return {
                x,
                liquid,
                bubbles,
                foam
            };
        });


        // =====================================
        // PARTÍCULAS DE CO2
        // =====================================

        const gasParticles = [206, 382].flatMap(x =>

            Array.from(
                { length: 7 },
                (_, i) => ({

                    x,

                    index: i,

                    element: make(
                        el("etGas"),
                        "ellipse",
                        {
                            fill: "#E8EFF2",
                            opacity: 0
                        }
                    )
                })
            )
        );


        // =====================================
        // CONSTRUIR BANDEJAS DA COLUNA
        // =====================================

        const trays = Array.from(
            { length: 8 },
            (_, i) => {

                const y = 111 + i * 25;

                const group =
                    make(el("etTrays"), "g");

                // BANDEJA HORIZONTAL

                make(group, "path", {
                    d: `M468 ${y}H532`,
                    stroke: "#C0D1DC",
                    "stroke-width": 3
                });

                // PASSAGEM ENTRE BANDEJAS

                make(group, "path", {
                    d: `M${i % 2 ? 480 : 511} ${y}v10`,
                    stroke: "#B4C6D1",
                    "stroke-width": 3
                });

                const liquid = make(
                    group,
                    "rect",
                    {
                        x: 470,
                        y: y - 5,
                        width: 60,
                        height: 4,
                        fill: "#E1B777",
                        opacity: 0
                    }
                );

                return {
                    liquid,
                    index: i
                };
            }
        );


        // =====================================
        // PARTÍCULAS DE VAPOR
        // =====================================

        const vapor = Array.from(
            { length: 62 },
            (_, i) => make(
                el("etColumnBubbles"),
                "circle",
                {
                    r: 1.3 + i % 4 * .6,
                    fill: "#F8E6C4",
                    opacity: 0
                }
            )
        );


        // =====================================
        // GOTAS DE ETANOL
        // =====================================

        const drops = Array.from(
            { length: 15 },
            (_, i) => make(
                el("etProductDrops"),
                "circle",
                {
                    r: 1 + i % 3 * .4,
                    fill: "#ECFFFF",
                    opacity: 0
                }
            )
        );


        // =====================================
        // ANIMAÇÃO PRINCIPAL
        // =====================================

        await tween(
            ETHANOL_DURATION,
            progress => {

                const t =
                    progress * ETHANOL_DURATION / 1000;


                // =============================
                // 1. ALIMENTAÇÃO DAS DORNAS
                // =============================

                const fermentation =
                    pulse(t, .3, .85, 1.9, 2.5);

                animateFlow(
                    "etFeed",
                    t,
                    0, .18, .85, 1.2,
                    100
                );


                // =============================
                // 2. FERMENTAÇÃO
                // =============================

                tanks.forEach(
                    ({ x, liquid, bubbles, foam }, i) => {

                        const delay =
                            i * .16;

                        const fill = ease(
                            phase(t, delay, .88 + delay)
                        );

                        const drain = ease(
                            phase(
                                t,
                                1.75 + delay,
                                2.85 + delay
                            )
                        );

                        const height =
                            12 + 66 * fill - 65 * drain;

                        const y =
                            267 - height;

                        setAttributes(liquid, {
                            y,
                            height
                        });


                        // ESPUMA NA SUPERFÍCIE

                        const wave =
                            Math.sin(t * 10 + i) * 1.6;

                        setAttributes(foam, {

                            d: `M${x - 47} ${y}
                                Q${x - 23} ${y + wave}
                                ${x} ${y}
                                T${x + 47} ${y}`,

                            opacity: fermentation * .85
                        });


                        // BOLHAS SUBINDO

                        bubbles.forEach((bubble, j) => {

                            const p =
                                (t * 1.55 + j / 33) % 1;

                            const bubbleX =
                                x - 44 +
                                (j * 37) % 88 +
                                Math.sin(t * 5 + j) * 2;

                            const bubbleY =
                                265 -
                                p * Math.max(0, height - 4);

                            const opacity =
                                fermentation *
                                Math.sin(Math.PI * p) * .8;

                            setAttributes(bubble, {
                                cx: bubbleX,
                                cy: bubbleY,
                                opacity
                            });
                        });
                    }
                );


                // =============================
                // 3. LIBERAÇÃO DE CO2
                // =============================

                gasParticles.forEach(
                    ({ x, index, element }) => {

                        const p =
                            (t * 1.3 + index / 7) % 1;

                        setAttributes(element, {

                            cx:
                                x + p * 12 +
                                Math.sin(
                                    index * 3 + p * 6
                                ) * 4,

                            cy:
                                75 - p * 35,

                            rx:
                                2 + p * 9,

                            ry:
                                2 + p * 6,

                            opacity:
                                fermentation *
                                Math.sin(Math.PI * p) * .3
                        });
                    }
                );


                // =============================
                // 4. TRANSFERÊNCIA DO FERMENTADO
                // =============================

                animateFlow(
                    "etTransfer",
                    t,
                    1.55, 1.85, 2.75, 3.1,
                    125
                );

                attr(
                    "etPump",
                    "transform",
                    `rotate(${Math.max(0, t - 1.55) * 650})`
                );


                // =============================
                // 5. AQUECIMENTO DA COLUNA
                // =============================

                const heat =
                    pulse(t, 1.95, 2.45, 4.2, 4.85);

                animateFlow(
                    "etHeating",
                    t,
                    1.95, 2.4, 4.2, 4.85,
                    90
                );

                attr(
                    "etColumnHeat",
                    "opacity",
                    heat
                );


                // =============================
                // 6. BANDEJAS DE DESTILAÇÃO
                // =============================

                trays.forEach(({ liquid, index }) => {

                    const activation = ease(

                        phase(
                            t,
                            2.05 + (7 - index) * .075,
                            2.4 + (7 - index) * .075
                        )
                    );

                    liquid.setAttribute(
                        "opacity",
                        heat * activation * .8
                    );
                });


                // =============================
                // 7. VAPOR SUBINDO PELA COLUNA
                // =============================

                vapor.forEach((particle, i) => {

                    const p = (

                        Math.max(0, t - 2) * .95 +
                        i / 62

                    ) % 1;

                    const x =
                        476 +
                        (i * 19) % 47 +
                        Math.sin(t * 5 + i) * 3;

                    const y =
                        300 - p * 205;

                    const opacity =
                        heat *
                        Math.sin(Math.PI * p) * .8;

                    setAttributes(particle, {
                        cx: x,
                        cy: y,
                        opacity
                    });
                });


                // =============================
                // 8. VAPOR ALCOÓLICO
                // =============================

                animateFlow(
                    "etVaporPipe",
                    t,
                    2.8, 3.15, 4.05, 4.5,
                    115
                );


                // =============================
                // 9. RESFRIAMENTO
                // =============================

                const cooling =
                    pulse(t, 3.05, 3.4, 4.7, 5.05);

                attr(
                    "etCoolingGlow",
                    "opacity",
                    .12 + .55 * cooling
                );

                attr(
                    "etCoolingWaves",
                    "transform",
                    `translate(${Math.sin(t * 4) * 8} 0)`
                );

                attr(
                    "etCoolingWaves",
                    "opacity",
                    .3 + .5 * cooling
                );

                animateFlow(
                    "etCoolingWater",
                    t,
                    3.05, 3.35, 4.7, 5.05,
                    100
                );


                // =============================
                // 10. CONDENSAÇÃO
                // =============================

                animateFlow(
                    "etCondensation",
                    t,
                    3.15, 3.45, 4.5, 4.9,
                    180
                );


                // =============================
                // 11. TRANSFERÊNCIA DO ETANOL
                // =============================

                animateFlow(
                    "etProduct",
                    t,
                    3.65, 3.95, 4.8, 5.1,
                    120
                );


                // =============================
                // 12. PREENCHIMENTO DO TANQUE
                // =============================

                const product =
                    ease(phase(t, 3.85, 5.05));

                const level =
                    317 - 70 * product;

                attr(
                    "etProductLevel",
                    "y",
                    level
                );

                const wave =
                    Math.sin(t * 11) * 1.4;

                attr(
                    "etProductSurface",
                    "d",

                    `M798 ${level}
                     Q824 ${level + wave}
                     850 ${level}
                     T902 ${level}`
                );

                attr(
                    "etProductSurface",
                    "opacity",
                    product > .005 ? .9 : 0
                );


                // =============================
                // 13. ETANOL CAINDO NO TANQUE
                // =============================

                const stream =
                    pulse(t, 3.75, 4, 4.8, 5.1);

                drops.forEach((drop, i) => {

                    const p =
                        (t * 2.8 + i / 15) % 1;

                    const x =
                        850 +
                        Math.sin(i * 7 + t * 3) * 2.6;

                    const y =
                        230 +
                        Math.max(0, level - 230) * p;

                    setAttributes(drop, {
                        cx: x,
                        cy: y,
                        opacity: stream
                    });
                });


                // =============================
                // 14. PAINEL DE CONTROLE
                // =============================

                attr(
                    "etLamp",
                    "fill",

                    heat > .2
                        ? "#8DE8A9"
                        : "#7E9290"
                );


                // =============================
                // 15. DESAPARECIMENTO SUAVE
                // =============================

                plant.setAttribute(
                    "opacity",

                    1 - ease(phase(t, 5.08, 5.3))
                );
            }
        );

    } finally {

        // REMOVER CENÁRIO TEMPORÁRIO

        plant.remove();

        hideVehicles();

        stage.classList.remove("working");
    }
}


// =========================================
// DÉCIMA PRIMEIRA ETAPA: COGERAÇÃO DE ENERGIA
// =========================================

async function generateEnergy() {

    const stage = $("stage");
    const scene = $("agricultureScene");

    hideVehicles();
    setField("empty", true);

    stage.classList.add("working");

    $("status").textContent = "SORTEANDO...";

    const plant = createSVGElement("g", {
        id: "cogenerationScene",
        transform: "translate(80 64) scale(0.84)"
    });

    try {

        // =====================================
        // CONSTRUIR CENÁRIO INDUSTRIAL
        // =====================================

        plant.innerHTML = `

            <defs>

                <!-- GRADIENTES METÁLICOS -->

                <linearGradient id="cgSteel">
                    <stop stop-color="#485E70"/>
                    <stop offset=".21" stop-color="#A9BBC7"/>
                    <stop offset=".43" stop-color="#D9E3E8"/>
                    <stop offset=".66" stop-color="#8CA0AE"/>
                    <stop offset=".84" stop-color="#B8CAD4"/>
                    <stop offset="1" stop-color="#495E6E"/>
                </linearGradient>

                <linearGradient id="cgDark"
                    x2="0" y2="1">

                    <stop stop-color="#90A3B2"/>
                    <stop offset="1" stop-color="#344756"/>
                </linearGradient>

                <linearGradient id="cgGlass"
                    x2="0" y2="1">

                    <stop stop-color="#192B38"/>
                    <stop offset="1" stop-color="#405665"/>
                </linearGradient>

                <linearGradient id="cgBlue">
                    <stop stop-color="#2C3776"/>
                    <stop offset=".5" stop-color="#617DB0"/>
                    <stop offset="1" stop-color="#283C72"/>
                </linearGradient>

                <!-- COBRE DO GERADOR -->

                <linearGradient id="cgCopper">
                    <stop stop-color="#8F562F"/>
                    <stop offset=".35" stop-color="#E3AB69"/>
                    <stop offset=".65" stop-color="#B9783D"/>
                    <stop offset="1" stop-color="#8B4D2B"/>
                </linearGradient>

                <!-- ÁGUA E COMBUSTÃO -->

                <linearGradient id="cgWater"
                    x2="0" y2="1">

                    <stop stop-color="#92CDE1"/>
                    <stop offset="1" stop-color="#386E98"/>
                </linearGradient>

                <linearGradient id="cgFire"
                    x2="0" y2="1">

                    <stop stop-color="#FFDB68"/>
                    <stop offset=".5" stop-color="#F79739"/>
                    <stop offset="1" stop-color="#D34F26"/>
                </linearGradient>

                <radialGradient id="cgFurnaceGlow">
                    <stop stop-color="#FDA744"
                        stop-opacity=".7"/>

                    <stop offset="1"
                        stop-color="#D95725"
                        stop-opacity="0"/>
                </radialGradient>

                <!-- TEXTURA DO BAGAÇO -->

                <pattern id="cgBagasse"
                    width="19" height="14"
                    patternUnits="userSpaceOnUse">

                    <rect width="19" height="14"
                        fill="#9E895E"/>

                    <path d="M1 3L10 7
                             M12 1L17 5
                             M2 13L10 10
                             M13 12L18 9"
                        stroke="#D3C49A"
                        stroke-width="2.7"
                        stroke-linecap="round"/>

                    <path d="M2 8L6 10M10 2L13 5"
                        stroke="#776643"
                        stroke-width="2"/>
                </pattern>

                <!-- ÁREAS DE RECORTE -->

                <clipPath id="cgFeedClip">
                    <rect width="185"
                        height="19" rx="9"/>
                </clipPath>

                <clipPath id="cgFurnaceClip">
                    <rect x="246" y="217"
                        width="136" height="88" rx="8"/>
                </clipPath>

                <clipPath id="cgWaterClip">
                    <rect x="250" y="137"
                        width="128" height="60" rx="9"/>
                </clipPath>

                <clipPath id="cgGenClip">
                    <rect x="665" y="194"
                        width="110" height="76" rx="8"/>
                </clipPath>

                <!-- EFEITO DE BRILHO ELÉTRICO -->

                <filter id="cgGlow"
                    x="-100%" y="-100%"
                    width="300%" height="300%">

                    <feGaussianBlur
                        stdDeviation="3"
                        result="b"/>

                    <feMerge>
                        <feMergeNode in="b"/>
                        <feMergeNode in="SourceGraphic"/>
                    </feMerge>
                </filter>

                <filter id="cgSmokeBlur">
                    <feGaussianBlur stdDeviation="3"/>
                </filter>

            </defs>


            <!-- =================================
                 GALPÃO INDUSTRIAL
            ================================== -->

            <g stroke="#A5B6CE"
                stroke-width="5"
                opacity=".26"
                fill="none">

                <path d="M49 368V105L412 34
                         802 105V368
                         M49 105H802
                         M106 105V368
                         M450 105V368
                         M780 105V368"/>

                <path d="M49 105L208 75
                         450 105L412 34
                         610 105L703 78
                         802 105"/>

                <path d="M106 108L145 148
                         M780 108L742 148"/>
            </g>

            <!-- ILUMINAÇÃO INICIAL -->

            <g fill="#FFF1C5" opacity=".7">

                <rect x="168" y="102"
                    width="45" height="5" rx="2"/>

                <rect x="460" y="102"
                    width="45" height="5" rx="2"/>

                <rect x="688" y="102"
                    width="45" height="5" rx="2"/>
            </g>

            <ellipse cx="500" cy="371"
                rx="466" ry="11"
                fill="#111A39" opacity=".45"/>

            <path d="M34 363H970"
                stroke="#8393B2"
                stroke-width="2.5"/>


            <!-- =================================
                 ALIMENTAÇÃO DE BAGAÇO
            ================================== -->

            <g fill="url(#cgDark)"
                stroke="#586B7B"
                stroke-width="2">

                <path d="M87 284H100
                         L95 361H80Z
                         M180 247H193
                         L201 361H185Z"/>

                <path d="M94 351L190 276
                         V288L94 361Z"/>

                <rect x="73" y="357"
                    width="37" height="7" rx="2"/>

                <rect x="175" y="357"
                    width="37" height="7" rx="2"/>
            </g>


            <!-- ESTEIRA INCLINADA -->

            <g transform="translate(55 280) rotate(-21)">

                <rect width="185" height="19" rx="9"
                    fill="url(#cgDark)"
                    stroke="#A9B9C6"
                    stroke-width="2"/>

                <g clip-path="url(#cgFeedClip)">

                    <path id="cgBeltLines"
                        stroke="#B3C0C8"
                        stroke-width="2"
                        fill="none"/>
                </g>

                <circle cx="9" cy="9" r="6"
                    fill="#879DAA"
                    stroke="#405766"/>

                <circle cx="176" cy="9" r="6"
                    fill="#879DAA"
                    stroke="#405766"/>

                <path id="cgFeedLayer"
                    fill="url(#cgBagasse)"/>

                <g id="cgFibers"></g>
            </g>


            <!-- MOEGA DE BAGAÇO -->

            <path d="M39 216H135L116 266H62Z"
                fill="url(#cgSteel)"
                stroke="#536877"
                stroke-width="2.5"/>

            <rect x="35" y="212"
                width="104" height="8" rx="2"
                fill="#B5C4CB"
                stroke="#647886"/>

            <path id="cgHopperPile"
                d="M40 212L53 197
                   68 201L83 187
                   102 197L117 193
                   134 212Z"
                fill="url(#cgBagasse)"
                stroke="#B09E77"/>

            <rect x="69" y="263"
                width="40" height="13" rx="3"
                fill="url(#cgDark)"
                stroke="#A3B5BF"/>

            <!-- ENTRADA DA FORNALHA -->

            <path d="M219 213L247 222
                     V258L219 240Z"
                fill="url(#cgSteel)"
                stroke="#516676"
                stroke-width="2"/>


            <!-- =================================
                 CALDEIRA INDUSTRIAL
            ================================== -->

            <!-- SUPORTES -->

            <g fill="url(#cgDark)"
                stroke="#4F6372"
                stroke-width="2">

                <path d="M235 313H254
                         L249 357H226Z
                         M375 313H393
                         L402 357H382Z"/>

                <rect x="217" y="353"
                    width="48" height="8" rx="2"/>

                <rect x="370" y="353"
                    width="44" height="8" rx="2"/>
            </g>

            <!-- CORPO DA CALDEIRA -->

            <rect x="224" y="112"
                width="180" height="209" rx="13"
                fill="url(#cgSteel)"
                stroke="#526A7C"
                stroke-width="3"/>

            <rect x="218" y="106"
                width="192" height="14" rx="3"
                fill="#BAC9D3"
                stroke="#617888"
                stroke-width="2"/>

            <path d="M230 208H398"
                stroke="#4E6272"
                stroke-width="7"/>

            <path d="M231 208H398"
                stroke="#C3D0D8"
                stroke-width="2"/>


            <!-- =================================
                 CÂMARA DE ÁGUA
            ================================== -->

            <rect x="240" y="127"
                width="148" height="79" rx="12"
                fill="#4B6171"
                stroke="#C6D3DA"
                stroke-width="2"/>

            <rect x="250" y="137"
                width="128" height="60" rx="9"
                fill="#203C50"/>

            <g clip-path="url(#cgWaterClip)">

                <rect id="cgWaterLevel"
                    x="250" y="160"
                    width="128" height="39"
                    fill="url(#cgWater)"/>

                <path id="cgWaterSurface"
                    fill="none"
                    stroke="#C3E9F3"
                    stroke-width="2"/>

                <g id="cgBoilerBubbles"></g>

                <rect x="256" y="141"
                    width="5" height="51" rx="2"
                    fill="#FFFFFF"
                    opacity=".16"/>
            </g>


            <!-- =================================
                 CÂMARA DE COMBUSTÃO
            ================================== -->

            <rect x="237" y="210"
                width="154" height="104" rx="10"
                fill="#6B757B"
                stroke="#BEC9D1"
                stroke-width="2"/>

            <rect x="246" y="217"
                width="136" height="88" rx="8"
                fill="#292C31"/>

            <g clip-path="url(#cgFurnaceClip)">

                <!-- BRILHO DO FOGO -->

                <ellipse id="cgFireGlow"
                    cx="314" cy="280"
                    rx="85" ry="65"
                    fill="url(#cgFurnaceGlow)"
                    opacity="0"/>

                <!-- REVESTIMENTO INTERNO -->

                <g stroke="#56616A"
                    stroke-width="3"
                    opacity=".6">

                    <path d="M246 239H382
                             M246 260H382
                             M246 281H382
                             M277 217V239
                             M337 217V239
                             M301 239V260
                             M360 239V260
                             M270 260V281
                             M331 260V281"/>
                </g>

                <!-- BAGAÇO NA FORNALHA -->

                <path id="cgFuelBed"
                    d="M246 294L263 287
                       281 292L302 284
                       320 289L343 284
                       366 292L382 289
                       V305H246Z"
                    fill="url(#cgBagasse)"
                    opacity=".25"/>

                <g id="cgFlames"></g>

                <g id="cgEmbers"></g>

                <path d="M246 302H382"
                    stroke="#85949E"
                    stroke-width="5"/>
            </g>


            <!-- TUBOS DE CIRCULAÇÃO -->

            <g stroke="#A1B6C2"
                stroke-width="6"
                fill="none">

                <path d="M241 154H233V287H241
                         M388 154H395V287H388"/>
            </g>

            <g id="cgHeatTubes"
                stroke="#E2AA64"
                stroke-width="3"
                fill="none"
                opacity="0">

                <path d="M241 154H233V287H241
                         M388 154H395V287H388"/>
            </g>


            <!-- =================================
                 MANÔMETRO
            ================================== -->

            <circle cx="382" cy="116" r="14"
                fill="#D7E0E6"
                stroke="#4C6171"
                stroke-width="2.5"/>

            <path d="M374 117L376 110
                     M382 106V109
                     M390 110L392 117"
                stroke="#6B7C88"
                stroke-width="1.7"/>

            <g id="cgPressureNeedle">

                <path d="M382 116L374 119"
                    stroke="#B24E36"
                    stroke-width="2.3"
                    stroke-linecap="round"/>

                <circle cx="382" cy="116"
                    r="2.5"
                    fill="#4B5965"/>
            </g>


            <!-- =================================
                 CHAMINÉ
            ================================== -->

            <path d="M247 106V57H281V106"
                fill="url(#cgSteel)"
                stroke="#566B7A"
                stroke-width="2"/>

            <rect x="241" y="51"
                width="46" height="8" rx="3"
                fill="#AEBFCB"
                stroke="#516775"
                stroke-width="1.5"/>

            <path d="M249 72H279"
                stroke="#536976"
                stroke-width="4"/>

            <g id="cgExhaust"></g>


            <!-- =================================
                 TUBULAÇÃO DE VAPOR
            ================================== -->

            <g fill="none"
                stroke-linejoin="round">

                <path d="M329 106V79H547V164"
                    stroke="#344957"
                    stroke-width="23"/>

                <path d="M329 106V79H547V164"
                    stroke="url(#cgSteel)"
                    stroke-width="16"/>

                <path id="cgSteamFlow"
                    d="M329 106V79H547V164"
                    stroke="#F0F7FA"
                    stroke-width="6"
                    stroke-dasharray="9 13"
                    opacity="0"/>

                <path d="M377 70V88
                         M478 70V88
                         M538 126H556"
                    stroke="#D7E2E7"
                    stroke-width="5"/>
            </g>

            <!-- VÁLVULA DE VAPOR -->

            <g transform="translate(436 79)">

                <path d="M-12 -9L12 9V-9L-12 9Z"
                    fill="#7D98A9"
                    stroke="#435969"
                    stroke-width="2"/>

                <path d="M0 -10V-20"
                    stroke="#B4C6CF"
                    stroke-width="3"/>

                <ellipse cy="-22" rx="12" ry="4"
                    fill="#B99856"
                    stroke="#79683F"/>
            </g>


            <!-- =================================
                 BASE DA TURBINA E DO GERADOR
            ================================== -->

            <rect x="467" y="334"
                width="334" height="23" rx="4"
                fill="url(#cgDark)"
                stroke="#8FA4B4"
                stroke-width="2"/>

            <path d="M475 346H794"
                stroke="#B3C3CE"
                stroke-width="2"/>

            <g fill="url(#cgSteel)"
                stroke="#546B7B"
                stroke-width="2">

                <path d="M489 270H514
                         L505 334H481Z"/>

                <path d="M578 270H602
                         L611 334H588Z"/>

                <path d="M674 275H694
                         L688 334H666Z"/>

                <path d="M749 275H769
                         L778 334H755Z"/>
            </g>


            <!-- =================================
                 APROVEITAMENTO TÉRMICO
            ================================== -->

            <g fill="none"
                stroke-linejoin="round">

                <path d="M546 285V311H441V285"
                    stroke="#344957"
                    stroke-width="15"/>

                <path d="M546 285V311H441V285"
                    stroke="#A1B3BE"
                    stroke-width="10"/>

                <path id="cgProcessSteam"
                    d="M546 285V311H441V285"
                    stroke="#E8E2D4"
                    stroke-width="4.5"
                    stroke-dasharray="7 11"
                    opacity="0"/>
            </g>

            <!-- TROCADOR DE CALOR -->

            <rect x="419" y="245"
                width="44" height="44" rx="5"
                fill="url(#cgSteel)"
                stroke="#526B7B"
                stroke-width="2"/>

            <rect x="426" y="252"
                width="30" height="30" rx="3"
                fill="#2F4656"/>

            <path id="cgHeatExchange"
                d="M432 258H450V264
                   H432V270H450V276H432"
                fill="none"
                stroke="#BA9B6A"
                stroke-width="3"/>


            <!-- =================================
                 EIXO DE TRANSMISSÃO
            ================================== -->

            <path d="M604 225H667"
                stroke="#263D4F"
                stroke-width="20"
                stroke-linecap="round"/>

            <path d="M604 225H667"
                stroke="url(#cgSteel)"
                stroke-width="13"/>

            <path id="cgShaftMarks"
                d="M606 225H664"
                stroke="#E3EAF0"
                stroke-width="5"
                stroke-dasharray="4 10"/>

            <rect x="624" y="209"
                width="11" height="32" rx="3"
                fill="url(#cgDark)"
                stroke="#B6C7D3"
                stroke-width="2"/>

            <rect x="638" y="209"
                width="11" height="32" rx="3"
                fill="url(#cgDark)"
                stroke="#B6C7D3"
                stroke-width="2"/>


            <!-- =================================
                 TURBINA A VAPOR
            ================================== -->

            <rect x="518" y="154"
                width="57" height="22" rx="5"
                fill="url(#cgDark)"
                stroke="#B4C5D0"
                stroke-width="2"/>

            <circle cx="547" cy="225" r="68"
                fill="url(#cgSteel)"
                stroke="#C6D5DF"
                stroke-width="3"/>

            <circle cx="547" cy="225" r="58"
                fill="#263F51"
                stroke="#617E93"
                stroke-width="3"/>

            <circle id="cgTurbineLight"
                cx="547" cy="225" r="52"
                fill="#A7D9ED"
                opacity="0"/>

            <!-- ROTOR DA TURBINA -->

            <g transform="translate(547 225)">

                <g id="cgTurbineRotor">

                    <circle r="47"
                        fill="url(#cgDark)"
                        stroke="#C6D3DB"
                        stroke-width="2"/>

                    <g id="cgBlades"></g>

                    <circle r="16"
                        fill="url(#cgSteel)"
                        stroke="#506A7C"
                        stroke-width="3"/>

                    <circle r="6"
                        fill="#D8E2E6"
                        stroke="#677B88"
                        stroke-width="2"/>
                </g>
            </g>

            <!-- PARAFUSOS DA CARCAÇA -->

            <g fill="#D1DCE2"
                stroke="#5A6D7E">

                <circle cx="547" cy="163" r="3"/>
                <circle cx="547" cy="287" r="3"/>
                <circle cx="485" cy="225" r="3"/>
                <circle cx="609" cy="225" r="3"/>
                <circle cx="503" cy="181" r="3"/>
                <circle cx="591" cy="181" r="3"/>
                <circle cx="503" cy="269" r="3"/>
                <circle cx="591" cy="269" r="3"/>
            </g>


            <!-- =================================
                 GERADOR ELÉTRICO
            ================================== -->

            <rect x="653" y="180"
                width="135" height="108" rx="12"
                fill="url(#cgBlue)"
                stroke="#8FA5C8"
                stroke-width="2.5"/>

            <rect x="646" y="196"
                width="15" height="76" rx="5"
                fill="url(#cgSteel)"
                stroke="#536C82"
                stroke-width="2"/>

            <rect x="782" y="194"
                width="13" height="80" rx="5"
                fill="url(#cgSteel)"
                stroke="#536C82"
                stroke-width="2"/>

            <!-- VISOR DO GERADOR -->

            <rect x="665" y="194"
                width="110" height="76" rx="8"
                fill="#213548"
                stroke="#7B95B4"
                stroke-width="2"/>

            <g clip-path="url(#cgGenClip)">

                <!-- BOBINAS DE COBRE -->

                <g id="cgCoils"
                    fill="url(#cgCopper)"
                    stroke="#F0BC82"
                    stroke-width="1">

                    <rect x="672" y="194"
                        width="15" height="22" rx="4"/>

                    <rect x="693" y="194"
                        width="15" height="22" rx="4"/>

                    <rect x="714" y="194"
                        width="15" height="22" rx="4"/>

                    <rect x="735" y="194"
                        width="15" height="22" rx="4"/>

                    <rect x="756" y="194"
                        width="15" height="22" rx="4"/>

                    <rect x="672" y="248"
                        width="15" height="22" rx="4"/>

                    <rect x="693" y="248"
                        width="15" height="22" rx="4"/>

                    <rect x="714" y="248"
                        width="15" height="22" rx="4"/>

                    <rect x="735" y="248"
                        width="15" height="22" rx="4"/>

                    <rect x="756" y="248"
                        width="15" height="22" rx="4"/>
                </g>

                <!-- ROTOR INTERNO -->

                <rect x="661" y="216"
                    width="119" height="31" rx="7"
                    fill="url(#cgSteel)"
                    stroke="#8197A8"
                    stroke-width="2"/>

                <path id="cgGeneratorRotor"
                    d="M665 222H779
                       M665 232H779
                       M665 241H779"
                    stroke="#445B70"
                    stroke-width="4"
                    stroke-dasharray="11 9"/>

                <!-- ENERGIA GERADA -->

                <rect id="cgElectricGlow"
                    x="665" y="194"
                    width="110" height="76"
                    fill="#FFE68A"
                    opacity="0"/>
            </g>

            <path d="M666 279H773"
                stroke="#849BC4"
                stroke-width="3"/>

            <rect x="696" y="163"
                width="49" height="18" rx="4"
                fill="url(#cgDark)"
                stroke="#AABCC8"
                stroke-width="2"/>

            <circle cx="708" cy="172" r="3"
                fill="#D3B975"/>

            <circle id="cgGenLamp"
                cx="732" cy="172" r="3.5"
                fill="#778B91"/>


            <!-- =================================
                 PAINEL ELÉTRICO
            ================================== -->

            <rect x="799" y="289"
                width="31" height="62" rx="3"
                fill="#43586E"
                stroke="#8FA7BB"
                stroke-width="1.8"/>

            <rect x="805" y="295"
                width="19" height="14" rx="2"
                fill="#253C47"/>

            <path id="cgMeter"
                d="M808 302H821"
                stroke="#7D938E"
                stroke-width="2"/>

            <circle cx="807" cy="319" r="3"
                fill="#CBB575"/>

            <circle id="cgPanelLamp"
                cx="820" cy="319" r="3"
                fill="#758B88"/>

            <path d="M806 333H823M806 339H823"
                stroke="#A5B6C4"
                stroke-width="2"/>


            <!-- =================================
                 TORRE DE TRANSMISSÃO
            ================================== -->

            <g fill="none"
                stroke-linejoin="round">

                <path d="M850 359L873 168
                         888 93L903 168
                         926 359
                         M873 168H903
                         M861 266H915
                         M850 359H926"
                    stroke="#53697B"
                    stroke-width="10"/>

                <path d="M850 359L873 168
                         888 93L903 168
                         926 359
                         M873 168H903
                         M861 266H915
                         M850 359H926"
                    stroke="#ADB ECA"
                    stroke-width="5"/>

                <!-- TRELIÇAS -->

                <path d="M850 359L915 266
                         864 240L908 214
                         870 188L903 168
                         M926 359L861 266
                         912 240L868 214
                         906 188L873 168
                         M873 168L895 130
                         881 130L903 168"
                    stroke="#8FA5B6"
                    stroke-width="3"/>

                <!-- BRAÇOS DA TORRE -->

                <path d="M845 154L888 135
                         931 154H845Z
                         M834 190L888 171
                         942 190H834Z"
                    stroke="#A5B8C7"
                    stroke-width="4"/>

                <!-- ISOLADORES -->

                <path d="M854 154V168
                         M922 154V168
                         M842 190V204
                         M934 190V204"
                    stroke="#D3DCE1"
                    stroke-width="5"
                    stroke-dasharray="2 2"/>
            </g>

            <!-- BASES DA TORRE -->

            <g fill="#718A9C"
                stroke="#B4C5D0">

                <rect x="840" y="355"
                    width="24" height="8" rx="2"/>

                <rect x="914" y="355"
                    width="24" height="8" rx="2"/>
            </g>


            <!-- =================================
                 REDE ELÉTRICA
            ================================== -->

            <g fill="none"
                stroke="#182B4B"
                stroke-width="4.5">

                <path d="M720 163V129
                         Q775 150 842 204"/>

                <path d="M842 204
                         Q895 241 977 193"/>

                <path d="M854 168
                         Q914 198 977 151"/>
            </g>

            <g fill="none"
                stroke="#C0CEDB"
                stroke-width="1.4">

                <path d="M720 163V129
                         Q775 150 842 204"/>

                <path d="M842 204
                         Q895 241 977 193"/>

                <path d="M854 168
                         Q914 198 977 151"/>
            </g>


            <!-- =================================
                 FLUXO DE ENERGIA ELÉTRICA
            ================================== -->

            <g id="cgElectricLines"
                opacity="0"
                filter="url(#cgGlow)"
                fill="none"
                stroke="#FFE797"
                stroke-linecap="round"
                stroke-width="3.5"
                stroke-dasharray="9 24">

                <path d="M720 163V129
                         Q775 150 842 204"/>

                <path d="M842 204
                         Q895 241 977 193"/>

                <path d="M854 168
                         Q914 198 977 151"/>
            </g>


            <!-- =================================
                 ILUMINAÇÃO FINAL DO GALPÃO
            ================================== -->

            <g id="cgPoweredLights"
                opacity="0"
                filter="url(#cgGlow)"
                fill="#FFF0AE">

                <rect x="168" y="102"
                    width="45" height="5" rx="2"/>

                <rect x="460" y="102"
                    width="45" height="5" rx="2"/>

                <rect x="688" y="102"
                    width="45" height="5" rx="2"/>
            </g>

        `;

        scene.appendChild(plant);

        // Corrigir a tonalidade metálica da torre.
        const tower = plant.querySelector(
            '[stroke="#ADB ECA"]'
        );

        if (tower) {
            tower.setAttribute("stroke", "#ADBECA");
        }


        // =====================================
        // FUNÇÕES AUXILIARES
        // =====================================

        const el = id =>
            plant.querySelector("#" + id);

        const attr = (id, key, value) =>
            el(id).setAttribute(key, value);

        const clamp = value =>
            Math.max(0, Math.min(1, value));

        const phase = (t, start, end) =>
            clamp((t - start) / (end - start));

        const pulse = (t, start, fadeIn, fadeOut, end) =>

            phase(t, start, fadeIn) *

            (1 - phase(t, fadeOut, end));


        function setAttributes(element, attributes) {

            for (
                const [key, value]
                of Object.entries(attributes)
            ) {

                element.setAttribute(key, value);
            }
        }


        function make(parent, tag, attributes = {}) {

            const element =
                createSVGElement(tag, attributes);

            parent.appendChild(element);

            return element;
        }


        function animateFlow(id, t, amount, speed) {

            attr(
                id,
                "opacity",
                amount
            );

            attr(
                id,
                "stroke-dashoffset",
                -t * speed
            );
        }


        // =====================================
        // CRIAR FIBRAS DE BAGAÇO
        // =====================================

        const fiberColors = [
            "#D0BE94",
            "#A58C5C",
            "#B8A277",
            "#E1D2AC"
        ];

        const fibers = Array.from(
            { length: 65 },
            (_, i) => make(
                el("cgFibers"),
                "path",
                {
                    d: `M-3 0h${4 + i % 5}`,

                    stroke:
                        fiberColors[i % fiberColors.length],

                    "stroke-width": 2.3,

                    "stroke-linecap": "round",

                    opacity: 0
                }
            )
        );


        // =====================================
        // CRIAR CHAMAS DA FORNALHA
        // =====================================

        const flames = Array.from(
            { length: 9 },
            (_, i) => {

                const group =
                    make(el("cgFlames"), "g");

                const outer = make(
                    group,
                    "path",
                    {
                        fill: "url(#cgFire)"
                    }
                );

                const inner = make(
                    group,
                    "path",
                    {
                        fill: "#FFF1A0",
                        opacity: .85
                    }
                );

                return {
                    group,
                    outer,
                    inner,
                    index: i
                };
            }
        );


        // =====================================
        // PARTÍCULAS INCANDESCENTES
        // =====================================

        const embers = Array.from(
            { length: 38 },
            (_, i) => make(
                el("cgEmbers"),
                "circle",
                {
                    r: .7 + i % 3 * .35,

                    fill: i % 2

                        ? "#FFDA76"

                        : "#F7A44F",

                    opacity: 0
                }
            )
        );


        // =====================================
        // BOLHAS DA ÁGUA AQUECIDA
        // =====================================

        const bubbles = Array.from(
            { length: 36 },
            (_, i) => make(
                el("cgBoilerBubbles"),
                "circle",
                {
                    r: 1.2 + i % 4 * .55,

                    fill: "#D5F4FA",

                    opacity: 0
                }
            )
        );


        // =====================================
        // EXAUSTÃO DA CHAMINÉ
        // =====================================

        const exhaust = Array.from(
            { length: 12 },
            () => make(
                el("cgExhaust"),
                "ellipse",
                {
                    fill: "#BAC5CD",

                    filter: "url(#cgSmokeBlur)",

                    opacity: 0
                }
            )
        );


        // =====================================
        // CONSTRUIR AS PÁS DA TURBINA
        // =====================================

        for (let i = 0; i < 12; i++) {

            make(
                el("cgBlades"),
                "path",
                {
                    d: "M-5 -15Q-10 -28 -7 -44" +
                       "L7 -43Q15 -26 6 -16Z",

                    fill: "url(#cgSteel)",

                    stroke: "#D0DCE3",

                    "stroke-width": 1,

                    transform: `rotate(${i * 30})`
                }
            );
        }


        // =====================================
        // ANIMAÇÃO PRINCIPAL
        // =====================================

        await tween(
            COGENERATION_DURATION,
            progress => {

                const t =
                    progress *
                    COGENERATION_DURATION / 1000;


                // =============================
                // CONTROLE DAS FASES
                // =============================

                const burning =
                    pulse(t, .65, 1.35, 4.4, 5.12);

                const steam =
                    pulse(t, 1.65, 2.3, 4.65, 5.15);

                const electric =
                    ease(phase(t, 3.35, 4.15));


                // =============================
                // 1. MOVIMENTO DA ESTEIRA
                // =============================

                const front =
                    Math.min(185, t * 155);

                const tail = Math.min(

                    185,

                    Math.max(0, t - 1.2) * 155
                );

                let beltLines = "";

                const beltOffset =

                    Math.min(t, 2.4) * 105 % 13;

                for (
                    let x = -15 + beltOffset;
                    x < 201;
                    x += 13
                ) {

                    beltLines += `M${x} 1v17`;
                }

                attr(
                    "cgBeltLines",
                    "d",
                    beltLines
                );


                // =============================
                // 2. BAGAÇO SOBRE A ESTEIRA
                // =============================

                let layer = "";

                if (front > tail) {

                    layer = `M${tail} 0`;

                    for (
                        let x = tail;
                        x < front;
                        x += 6
                    ) {

                        const y =

                            -7 -

                            Math.sin(x * .63 + t * 8) * 2;

                        layer += `L${x} ${y}`;
                    }

                    layer += `L${front} 0Z`;
                }

                attr(
                    "cgFeedLayer",
                    "d",
                    layer
                );


                // =============================
                // 3. ESVAZIAMENTO DA MOEGA
                // =============================

                const pile =

                    1 - .94 *
                    ease(phase(t, 0, 2.15));

                attr(
                    "cgHopperPile",
                    "transform",

                    `translate(0 ${212 * (1 - pile)}) ` +

                    `scale(1 ${pile})`
                );


                // =============================
                // 4. FIBRAS EM MOVIMENTO
                // =============================

                fibers.forEach((fiber, i) => {

                    const x =

                        (i * 21 + t * 155) % 184;

                    const y =

                        -2 - i % 6;

                    const opacity =

                        front > tail &&

                        x >= tail &&

                        x <= front

                            ? 1

                            : 0;

                    setAttributes(fiber, {

                        transform:

                            `translate(${x} ${y}) ` +

                            `rotate(${i % 5 * 12 - 24})`,

                        opacity
                    });
                });


                // =============================
                // 5. COMBUSTÃO DO BAGAÇO
                // =============================

                attr(
                    "cgFireGlow",
                    "opacity",

                    burning *

                    (.85 + .15 * Math.sin(t * 13))
                );

                attr(
                    "cgFuelBed",
                    "opacity",

                    .25 +

                    .65 *

                    ease(phase(t, .45, 1.75)) *

                    (1 - ease(phase(t, 3.9, 5.15)))
                );


                // =============================
                // 6. MOVIMENTO DAS CHAMAS
                // =============================

                flames.forEach(
                    ({ group, outer, inner, index }) => {

                        const x =

                            253 + index * 15;

                        const height =

                            (
                                27 +

                                index % 3 * 11 +

                                Math.sin(
                                    t * 16 + index * 1.7
                                ) * 10
                            ) * burning;

                        const bend =

                            Math.sin(
                                t * 12 + index * 2.1
                            ) * 8;

                        setAttributes(group, {

                            transform:
                                `translate(${x} 298)`,

                            opacity: burning
                        });

                        outer.setAttribute(
                            "d",

                            `M-10 0
                             Q-16 ${-height * .35}
                               -5 ${-height * .58}

                             Q${bend - 7} ${-height * .8}
                               ${bend} ${-height}

                             Q${bend + 6} ${-height * .62}
                               9 ${-height * .35}

                             Q16 -8 10 0Z`
                        );

                        inner.setAttribute(
                            "d",

                            `M-5 0

                             Q-8 ${-height * .3}
                               1 ${-height * .65}

                             Q11 ${-height * .25}
                               4 0Z`
                        );
                    }
                );


                // =============================
                // 7. PARTÍCULAS INCANDESCENTES
                // =============================

                embers.forEach((ember, i) => {

                    const p =

                        (t * 1.8 + i / 38) % 1;

                    setAttributes(ember, {

                        cx:

                            253 +

                            (i * 31) % 123 +

                            Math.sin(t * 7 + i) * 3,

                        cy:

                            299 - p * 71,

                        opacity:

                            burning *

                            Math.sin(Math.PI * p) * .75
                    });
                });


                // =============================
                // 8. EXAUSTÃO DA CALDEIRA
                // =============================

                exhaust.forEach((cloud, i) => {

                    const p =

                        (t * .9 + i / 12) % 1;

                    setAttributes(cloud, {

                        cx:

                            264 +

                            p * 38 +

                            Math.sin(i * 2 + p * 5) * 4,

                        cy:

                            49 - p * 37,

                        rx:

                            4 + p * 14,

                        ry:

                            3 + p * 9,

                        opacity:

                            burning *

                            Math.sin(Math.PI * p) * .3
                    });
                });


                // =============================
                // 9. AQUECIMENTO DA ÁGUA
                // =============================

                const boiling =

                    pulse(t, 1.05, 1.8, 4.55, 5.15);

                const waterY =

                    160 +

                    3 * ease(phase(t, 1.8, 4.9));

                attr(
                    "cgWaterLevel",
                    "y",
                    waterY
                );

                const wave =

                    Math.sin(t * 12) *

                    boiling * 2;

                attr(
                    "cgWaterSurface",
                    "d",

                    `M250 ${waterY}

                     Q282 ${waterY + wave}
                     314 ${waterY}

                     T378 ${waterY}`
                );


                // =============================
                // 10. ÁGUA EM EBULIÇÃO
                // =============================

                bubbles.forEach((bubble, i) => {

                    const p =

                        (t * 1.75 + i / 36) % 1;

                    setAttributes(bubble, {

                        cx:

                            255 +

                            (i * 31) % 118 +

                            Math.sin(t * 5 + i) * 1.7,

                        cy:

                            195 -

                            p * (195 - waterY),

                        opacity:

                            boiling *

                            Math.sin(Math.PI * p) * .85
                    });
                });

                attr(
                    "cgHeatTubes",
                    "opacity",
                    boiling * .9
                );


                // =============================
                // 11. PRESSÃO DA CALDEIRA
                // =============================

                const pressure =

                    ease(phase(t, 1, 2.3)) * 130;

                attr(
                    "cgPressureNeedle",
                    "transform",
                    `rotate(${pressure} 382 116)`
                );


                // =============================
                // 12. VAPOR PARA A TURBINA
                // =============================

                animateFlow(
                    "cgSteamFlow",
                    t,
                    steam,
                    135
                );


                // =============================
                // 13. ROTAÇÃO DA TURBINA
                // =============================

                const dt =

                    Math.max(0, t - 2.1);

                const angle =

                    dt < 1.15

                        ? 310 * dt * dt

                        : 310 * 1.15 * 1.15 +

                          (dt - 1.15) * 713;

                attr(
                    "cgTurbineRotor",
                    "transform",
                    `rotate(${angle})`
                );

                attr(
                    "cgTurbineLight",
                    "opacity",
                    steam * .2
                );


                // =============================
                // 14. EIXO E ROTOR DO GERADOR
                // =============================

                attr(
                    "cgShaftMarks",
                    "stroke-dashoffset",
                    -angle * .075
                );

                attr(
                    "cgGeneratorRotor",
                    "stroke-dashoffset",
                    -angle * .095
                );


                // =============================
                // 15. APROVEITAMENTO DO VAPOR
                // =============================

                const process =

                    pulse(t, 2.8, 3.3, 4.85, 5.2);

                animateFlow(
                    "cgProcessSteam",
                    t,
                    process,
                    100
                );

                attr(
                    "cgHeatExchange",
                    "stroke",

                    process > .1

                        ? "#EFD09A"

                        : "#BA9B6A"
                );


                // =============================
                // 16. GERAÇÃO DE ELETRICIDADE
                // =============================

                attr(
                    "cgElectricGlow",
                    "opacity",

                    electric *

                    (.09 + .05 * Math.sin(t * 21))
                );

                attr(
                    "cgGenLamp",
                    "fill",

                    electric > .1

                        ? "#A2F1B4"

                        : "#778B91"
                );

                attr(
                    "cgPanelLamp",
                    "fill",

                    electric > .2

                        ? "#8DE8A9"

                        : "#758B88"
                );

                attr(
                    "cgMeter",
                    "stroke",

                    electric > .1

                        ? "#9BE4BC"

                        : "#7D938E"
                );


                // =============================
                // 17. DISTRIBUIÇÃO DE ENERGIA
                // =============================

                attr(
                    "cgElectricLines",
                    "opacity",

                    electric *

                    (.87 + .13 * Math.sin(t * 13))
                );

                attr(
                    "cgElectricLines",
                    "stroke-dashoffset",

                    -Math.max(0, t - 3.35) * 190
                );


                // =============================
                // 18. ILUMINAÇÃO DO GALPÃO
                // =============================

                attr(
                    "cgPoweredLights",
                    "opacity",

                    ease(phase(t, 4.05, 4.75)) * .9
                );


                // =============================
                // 19. DESAPARECIMENTO SUAVE
                // =============================

                plant.setAttribute(
                    "opacity",

                    1 - ease(phase(t, 5.05, 5.3))
                );
            }
        );

    } finally {

        // REMOVER TODO O CENÁRIO TEMPORÁRIO

        plant.remove();

        hideVehicles();

        stage.classList.remove("working");
    }
}


// =========================================
// 12. SORTEIO E COMEMORAÇÃO
// =========================================

function fitSingleName() {

    const winner = $("winner");

    if (
        winner.classList.contains("batch-winners")
    ) return;

    winner.style.removeProperty("font-size");

    if (
        !document.body.classList.contains("presentation")
    ) return;

    let size = parseFloat(
        getComputedStyle(winner).fontSize
    );

    while (

        winner.clientHeight > 0 &&

        winner.scrollHeight > winner.clientHeight &&

        size > 22

    ) {

        size--;

        winner.style.fontSize = size + "px";
    }
}

window.addEventListener(
    "resize",
    fitSingleName
);


function show(person) {

    $("ticket").textContent =

        "Matrícula " + person.id +

        (
            person.sector

                ? " • Setor: " + person.sector

                : ""
        );

    $("winner").textContent = person.name;

    fitSingleName();
}


// =========================================
// ALTERNÂNCIA DOS NOMES
// =========================================

async function animateNames(people, duration) {

    const start = performance.now();

    const quantity = activeDrawQuantity;

    while (performance.now() - start < duration) {

        const elapsed = performance.now() - start;

        const progress = elapsed / duration;

        if (quantity === 1) {

            // SORTEIO INDIVIDUAL

            show(
                people[random(people.length)]
            );

        } else {

            // SORTEIO EM LOTE

            const preview =
                sampleBatch(people, quantity);

            $("ticket").textContent =
                quantity + " PARTICIPANTES";

            showBatch(
                preview,
                0,
                "rolling"
            );
        }

        // VELOCIDADE DOS NOMES
        // Começa em 300 ms e termina próximo de 800 ms.

        const delay =
            300 + Math.pow(progress, 2) * 500;

        await sleep(

            Math.min(

                delay,

                Math.max(
                    0,
                    duration -
                    (performance.now() - start)
                )
            )
        );
    }
}


// =========================================
// COMEMORAÇÃO DO GANHADOR
// =========================================

function celebrate() {
    const stage = $("stage");

    stage.classList.remove(
        "drawing",
        "working",
        "celebrating"
    );

    void stage.offsetWidth;

    stage.classList.add("celebrating");
}


// =========================================
// IDENTIFICAR ANIMAÇÃO
//
// 0 = Crescimento
// 1 = Colheita
// 2 = Carregamento
// 3 = Pesagem e coleta de amostra
// =========================================

// 


// =========================================
// GERENCIAMENTO DE PRÊMIOS
// =========================================

function prizeKey(name) {
    return name
        .trim()
        .normalize("NFC")
        .replace(/\s+/g, " ")
        .toLocaleLowerCase("pt-BR");
}


function createPrizeId() {

    const values = crypto.getRandomValues(
        new Uint32Array(4)
    );

    return "premio-" + Array.from(
        values,
        value => value.toString(16).padStart(8, "0")
    ).join("");
}


// Quantidade de unidades já sorteadas.

function prizeUsed(prizeId) {

    return state.winners.filter(
        winner => winner.prizeId === prizeId
    ).length;
}


// O estoque é calculado a partir dos ganhadores.
// Não existem dois controles independentes de saldo.

function prizeRemaining(prize) {

    return prize.quantity - prizeUsed(prize.id);
}


function totalPrizesRemaining() {

    return state.prizes.reduce(
        (total, prize) => total + prizeRemaining(prize),
        0
    );
}


// =========================================
// SALVAR ALTERAÇÕES COM SEGURANÇA
// =========================================

function commitState(nextState) {

    const previousState = state;

    state = nextState;

    if (save()) {
        return true;
    }

    // Se não conseguir salvar, desfaz a alteração.

    state = previousState;

    return false;
}


// =========================================
// VALIDAR QUANTIDADE CADASTRADA
// =========================================

function parsePrizeQuantity(value) {

    const text = String(value).trim();

    if (!/^\d+$/.test(text)) {
        return null;
    }

    const quantity = Number(text);

    return Number.isSafeInteger(quantity) &&
        quantity > 0

            ? quantity

            : null;
}


// =========================================
// ADICIONAR PRÊMIOS
// =========================================

function addPrizes(text) {

    if (busy) return;

    const nextPrizes = state.prizes.slice();

    const existing = new Set(
        nextPrizes.map(prize => prizeKey(prize.name))
    );

    let added = 0;
    let duplicates = 0;
    let invalid = 0;
    let units = 0;

    const lines = text
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/);

    for (const line of lines) {

        if (!line.trim()) continue;

        // Identificar separador do Excel ou CSV.

        const separator = line.includes("\t")

            ? "\t"

            : line.includes(";")

                ? ";"

                : ",";

        const parts = parseLine(line, separator);

        const [rawName, rawQuantity] = parts;

        // Ignorar cabeçalho.

        if (
            /^(pr[eê]mio|item|produto)$/i.test(
                rawName || ""
            ) &&
            /^(quantidade|qtd|qtde)$/i.test(
                rawQuantity || ""
            )
        ) {
            continue;
        }

        const name = (rawName || "")
            .trim()
            .replace(/\s+/g, " ");

        const quantity =
            parsePrizeQuantity(rawQuantity);

        if (
            parts.length !== 2 ||
            !name ||
            quantity === null
        ) {

            invalid++;
            continue;
        }

        const key = prizeKey(name);

        // Evitar cadastrar o mesmo prêmio duas vezes.

        if (existing.has(key)) {

            duplicates++;
            continue;
        }

        existing.add(key);

        nextPrizes.push({
            id: createPrizeId(),
            name,
            quantity
        });

        added++;
        units += quantity;
    }

    if (added) {

        const saved = commitState({
            ...state,
            prizes: nextPrizes
        });

        if (!saved) {

            $("prizeNotice").textContent =
                "Não foi possível salvar os prêmios.";

            return;
        }

        $("prizeSource").value = "";
    }

    $("prizeNotice").textContent =

        `${added} prêmio(s) cadastrado(s) • ` +

        `${units} unidade(s) • ` +

        `${duplicates} repetido(s) • ` +

        `${invalid} inválido(s).`;

    render();
}


// =========================================
// IMPORTAR ARQUIVO DE PRÊMIOS
// =========================================

async function importPrizeFile(event) {

    const file = event.target.files[0];

    if (!file || busy) {

        event.target.value = "";
        return;
    }

    try {

        let text = await file.text();

        if (text.includes("\uFFFD")) {

            text = new TextDecoder(
                "windows-1252"
            ).decode(
                await file.arrayBuffer()
            );
        }

        addPrizes(text);

    } catch (error) {

        console.error(error);

        $("prizeNotice").textContent =
            "Não foi possível importar os prêmios.";

    } finally {

        event.target.value = "";
    }
}


// =========================================
// EDITAR QUANTIDADE DE UM PRÊMIO
// =========================================

function editPrize(prizeId) {

    if (busy) return;

    const prize = state.prizes.find(
        item => item.id === prizeId
    );

    if (!prize) return;

    const used = prizeUsed(prizeId);

    const value = prompt(

        `Prêmio: ${prize.name}\n` +

        `Quantidade já sorteada: ${used}\n\n` +

        "Informe a nova quantidade TOTAL:",

        String(prize.quantity)
    );

    if (value === null) return;

    const quantity = parsePrizeQuantity(value);

    if (quantity === null) {

        alert("Informe uma quantidade inteira positiva.");
        return;
    }

    // Não permitir remover unidades já entregues.

    if (quantity < used) {

        alert(
            `Esse prêmio já foi sorteado ${used} vez(es). ` +
            "A quantidade total não pode ser menor " +
            "que a quantidade sorteada."
        );

        return;
    }

    const nextPrizes = state.prizes.map(item =>

        item.id === prizeId

            ? { ...item, quantity }

            : item
    );

    if (!commitState({
        ...state,
        prizes: nextPrizes
    })) {

        alert("Não foi possível salvar a alteração.");
        return;
    }

    $("prizeNotice").textContent =
        "Quantidade atualizada com sucesso.";

    render();
}


// =========================================
// EXCLUIR PRÊMIO
// =========================================

function deletePrize(prizeId) {

    if (busy) return;

    const prize = state.prizes.find(
        item => item.id === prizeId
    );

    if (!prize) return;

    // Preservar a integridade do histórico.

    if (prizeUsed(prizeId) > 0) {

        alert(
            "Não é possível excluir um prêmio " +
            "que já possui ganhadores."
        );

        return;
    }

    if (!confirm(
        `Deseja excluir o prêmio "${prize.name}"?`
    )) return;

    const nextPrizes = state.prizes.filter(
        item => item.id !== prizeId
    );

    if (!commitState({
        ...state,
        prizes: nextPrizes
    })) {

        alert("Não foi possível excluir o prêmio.");
        return;
    }

    $("prizeNotice").textContent =
        "Prêmio excluído com sucesso.";

    render();
}


// =========================================
// IDENTIFICAR PRÊMIO SELECIONADO
// =========================================

function getSelectedPrize() {

    return state.prizes.find(
        prize => prize.id === $("prizeSelect").value
    );
}


// =========================================
// VALIDAR SORTEIO INDIVIDUAL OU EM LOTE
// =========================================

function getDrawRequest() {

    const prize = getSelectedPrize();

    const field = $("drawQuantity");

    const rawQuantity = field.value.trim();

    const quantity = rawQuantity === ""

        ? 1

        : Number(rawQuantity);

    const people = available();

    if (
        field.validity.badInput ||
        !Number.isSafeInteger(quantity) ||
        quantity < 1
    ) {

        return {
            valid: false,
            message: "Informe uma quantidade inteira positiva."
        };
    }

    if (!people.length) {

        return {
            valid: false,
            message: "Nenhum participante disponível."
        };
    }

    if (!prize) {

        return {
            valid: false,
            message: "Selecione um prêmio para sortear."
        };
    }

    const stock = prizeRemaining(prize);

    if (quantity > stock) {

        return {
            valid: false,

            message:
                `Estoque insuficiente: ${stock} unidade(s).`
        };
    }

    if (quantity > people.length) {

        return {
            valid: false,

            message:
                `Somente ${people.length} participante(s) disponível(is).`
        };
    }

    return {

        valid: true,

        prize,

        quantity,

        people,

        message:

            quantity === 1

                ? "Sorteio individual."

                : `${quantity} ganhadores em uma única rodada.`
    };
}


// =========================================
// ATUALIZAR CONTROLES DE SORTEIO
// =========================================

function renderPrizeControls() {

    const request = getDrawRequest();

    $("prizeSelect").disabled = busy;

    $("drawQuantity").disabled = busy;

    $("draw").disabled =
        busy || !request.valid;

    const selected = getSelectedPrize();

    if (selected) {

        $("drawQuantity").max = Math.max(
            1,

            Math.min(
                prizeRemaining(selected),
                available().length
            )
        );

    } else {

        $("drawQuantity").removeAttribute("max");
    }

    $("drawValidation").textContent =

        busy

            ? "Sorteio em andamento..."

            : request.message;

    $("drawValidation").classList.toggle(
        "invalid",
        !busy && !request.valid
    );

    if (busy) {

        $("draw").textContent = "Sorteando...";

    } else if (
        state.prizes.length &&
        totalPrizesRemaining() === 0
    ) {

        $("draw").textContent =
            "Prêmios esgotados";

    } else if (
        !available().length &&
        state.people.length
    ) {

        $("draw").textContent =
            "Sorteio concluído";

    } else if (
        request.valid &&
        request.quantity > 1
    ) {

        $("draw").textContent =

            `Sortear ${request.quantity} participantes`;

    } else {

        $("draw").textContent =
            "Sortear participante";
    }
}


// =========================================
// RENDERIZAR LISTA DE PRÊMIOS DISPONÍVEIS
// =========================================

function renderPrizeStock() {
    

    const container = $("prizeStock");

    if (!container) return;

    container.replaceChildren();

    const prizes = state.prizes
        .map(prize => ({
            ...prize,
            remaining: prizeRemaining(prize)
        }))
        .filter(prize => prize.remaining > 0)
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

    if (!prizes.length) {

        container.appendChild(
            emptyMessage("Nenhum prêmio disponível.")
        );

        return;
    }

    for (const prize of prizes) {

        const row = document.createElement("div");
        row.className = "prize-stock-row";

        const name = document.createElement("span");
        name.className = "prize-stock-name";
        name.textContent = prize.name;

        const quantity = document.createElement("span");
        quantity.className = "prize-stock-quantity";
        quantity.textContent = prize.remaining;

        row.append(name, quantity);
        container.appendChild(row);
    }
}

// =========================================
// ATUALIZAR SELEÇÃO DE PRÊMIOS
// =========================================

function renderPrizeSelect() {

    const select = $("prizeSelect");

    const previousValue = select.value;

    select.replaceChildren();

    const placeholder = document.createElement("option");

    placeholder.value = "";

    placeholder.textContent =
        "Selecione um prêmio";

    select.appendChild(placeholder);

    for (const prize of state.prizes) {

        const remaining = prizeRemaining(prize);

        if (remaining <= 0) continue;

        const option = document.createElement("option");

        option.value = prize.id;

        option.textContent =
            `${prize.name} (${remaining} disponíveis)`;

        select.appendChild(option);
    }

    // Preservar o prêmio selecionado se ainda houver saldo.

    const exists = Array.from(select.options).some(
        option => option.value === previousValue
    );

    select.value = exists

        ? previousValue

        : "";
}


// =========================================
// RENDERIZAR GERENCIAMENTO ADMINISTRATIVO
// =========================================

function renderPrizeManagement() {

    const container = $("prizeManageList");

    const query = prizeKey(
        $("prizeSearch").value
    );

    container.replaceChildren();

    const filtered = state.prizes.filter(
        prize => prizeKey(prize.name).includes(query)
    );

    if (!filtered.length) {

        container.appendChild(
            emptyMessage("Nenhum prêmio encontrado.")
        );

        return;
    }

    for (const prize of filtered) {

        const used = prizeUsed(prize.id);

        const remaining = prizeRemaining(prize);

        const row = document.createElement("div");

        row.className = "prize-manage-entry";

        const name = document.createElement("strong");

        name.textContent = prize.name;

        const details = document.createElement("small");

        details.textContent =

            `Total: ${prize.quantity} • ` +

            `Sorteados: ${used} • ` +

            `Disponíveis: ${remaining}`;

        const actions = document.createElement("div");

        actions.className = "prize-manage-actions";

        // BOTÃO EDITAR

        const edit = document.createElement("button");

        edit.className = "light";

        edit.textContent = "Editar quantidade";

        edit.disabled = busy;

        edit.addEventListener(
            "click",
            () => editPrize(prize.id)
        );

        // BOTÃO EXCLUIR

        const remove = document.createElement("button");

        remove.className = "light danger";

        remove.textContent = "Excluir";

        remove.disabled = busy || used > 0;

        remove.addEventListener(
            "click",
            () => deletePrize(prize.id)
        );

        actions.append(edit, remove);

        row.append(name, details, actions);

        container.appendChild(row);
    }
}


// =========================================
// ATUALIZAR TODA A INTERFACE DE PRÊMIOS
// =========================================

function renderPrizes() {

    $("prizesRemaining").textContent =
        totalPrizesRemaining();

    $("addPrizes").disabled = busy;

    $("importPrizes").disabled = busy;

    $("prizeSource").disabled = busy;

    $("prizeFile").disabled = busy;

    renderPrizeStock();

    renderPrizeSelect();

    renderPrizeManagement();

    renderPrizeControls();
}


// =========================================
// REGISTRAR EVENTOS DOS PRÊMIOS
// =========================================

function registerPrizeEvents() {

    $("addPrizes").addEventListener(
        "click",
        () => addPrizes($("prizeSource").value)
    );

    $("importPrizes").addEventListener(
        "click",
        () => $("prizeFile").click()
    );

    $("prizeFile").addEventListener(
        "change",
        importPrizeFile
    );

    $("prizeSearch").addEventListener(
        "input",
        renderPrizeManagement
    );

    $("prizeSelect").addEventListener(
        "change",
        renderPrizeControls
    );

    $("drawQuantity").addEventListener(
        "input",
        renderPrizeControls
    );
}


// =========================================
// IDENTIFICAR ANIMAÇÃO
// =========================================

function getCurrentAnimation() {

    // Cada rodada avança uma animação,
    // independentemente do número de ganhadores.

    return state.rounds % 11;
}


// =========================================
// EXIBIR PRÊMIO NO PALCO
// =========================================

function showPrize(name) {

    const element = $("drawPrize");

    element.textContent = name

        ? "Prêmio: " + name

        : "";

    element.hidden = !name;
}


// =========================================
// EXIBIR RESULTADOS DA RODADA
// =========================================

// =========================================
// GERAR NOMES TEMPORÁRIOS SEM REPETIÇÃO
// =========================================

function sampleBatch(people, quantity, excluded = []) {

    const ids = new Set(
        excluded.map(person => person.id)
    );

    const pool = people.filter(
        person => !ids.has(person.id)
    );

    const result = [];

    for (
        let i = 0;
        i < quantity && pool.length;
        i++
    ) {

        const index = random(pool.length);

        result.push(pool[index]);

        pool.splice(index, 1);
    }

    return result;
}


// =========================================
// CONFIGURAR EXIBIÇÃO EM LOTE
// =========================================

function showBatch(
    people,
    confirmed,
    mode,
    focus = 0
) {

    $("winner").classList.add("batch-winners");

    $("winner").style.removeProperty("font-size");

    batchView = {
        people,
        confirmed,
        mode,
        focus
    };

    renderBatchPage();
}


// =========================================
// EXIBIR CARTÕES RESPONSIVOS
// =========================================

function renderBatchPage() {

    const element = $("winner");

    if (
        !batchView ||
        !element.classList.contains("batch-winners")
    ) return;

    const {
        people,
        confirmed,
        mode
    } = batchView;

    const stage = $("stage");

    const width = stage.clientWidth;

    const height = stage.clientHeight;

    const total = people.length;


    // QUANTIDADE DE COLUNAS

    let columns =

        width >= 1100 && total >= 10 ? 5 :

        width >= 850 && total >= 10 ? 4 :

        width >= 580 ? 3 :

        width >= 340 ? 2 : 1;


    // Quatro ganhadores ficam em duas linhas.

    if (total === 4) {

        columns = Math.min(columns, 2);
    }


    // ALTURA ADAPTÁVEL DOS CARTÕES

    const cardHeight = Math.max(

        60,

        Math.min(
            80,
            Math.floor(height * 0.11)
        )
    );


    // QUANTIDADE DE LINHAS DISPONÍVEIS

    const rows = Math.max(

        1,

        Math.min(

            4,

            Math.floor(
                (height * 0.55 - 110) /
                (cardHeight + 8)
            )
        )
    );

    const capacity = columns * rows;

    const pages = Math.max(
        1,
        Math.ceil(total / capacity)
    );

    const page = Math.min(

        pages - 1,

        Math.floor(
            batchView.focus / capacity
        )
    );

    const start = page * capacity;

    const end = Math.min(
        start + capacity,
        total
    );


    // CONFIGURAR DIMENSÕES

    element.style.setProperty(

        "--batch-card-width",

        "calc(" +
        (100 / columns) +
        "% - " +
        (8 * (columns - 1) / columns) +
        "px)"
    );

    element.style.setProperty(

        "--batch-card-height",

        cardHeight + "px"
    );

    element.replaceChildren();


    // CRIAR CARTÕES

    for (let i = start; i < end; i++) {

        const person = people[i];

        const card =
            document.createElement("div");

        card.className = "batch-winner-card";


        // Destacar ganhadores confirmados.

        if (
            i < confirmed &&
            mode !== "rolling"
        ) {

            card.classList.add(
                "batch-confirmed"
            );
        }

        const name =
            document.createElement("strong");

        name.textContent = person.name;

        const registration =
            document.createElement("small");

        registration.textContent =

            "Matrícula: " + person.id +

            (
                person.sector

                    ? " • Setor: " + person.sector

                    : ""
            );

        card.append(name, registration);

        element.append(card);


        // Reduzir nomes muito longos automaticamente.

        let size = parseFloat(
            getComputedStyle(name).fontSize
        );

        while (
            card.scrollHeight > card.clientHeight &&
            size > 10
        ) {

            size -= 0.5;

            name.style.fontSize =
                size + "px";
        }
    }


    // PAGINAÇÃO SEM BARRA DE ROLAGEM

    if (pages > 1) {

        const pager =
            document.createElement("div");

        pager.className = "batch-pager";

        const label =
            document.createElement("span");

        label.textContent =
            (start + 1) + "–" + end + " de " + total;


        if (mode === "result") {

            const previous =
                document.createElement("button");

            previous.type = "button";

            previous.textContent = "Anterior";

            previous.disabled = page === 0;

            previous.onclick = () => {

                batchView.focus =
                    (page - 1) * capacity;

                renderBatchPage();
            };


            const next =
                document.createElement("button");

            next.type = "button";

            next.textContent = "Próxima";

            next.disabled = page === pages - 1;

            next.onclick = () => {

                batchView.focus =
                    (page + 1) * capacity;

                renderBatchPage();
            };

            pager.append(
                previous,
                label,
                next
            );

        } else {

            pager.append(label);
        }

        element.append(pager);
    }

    // CALCULAR ESPAÇO DISPONÍVEL PARA A ANIMAÇÃO

    const stageRect =
        stage.getBoundingClientRect();

    const prizeRect =
        $("drawPrize").getBoundingClientRect();

    const freeHeight = Math.max(

        0,

        Math.floor(
            stageRect.bottom -
            prizeRect.bottom -
            12
        )
    );

    stage.style.setProperty(

        "--batch-scene-height",

        freeHeight + "px"
    );
}


// =========================================
// ADAPTAR AO TAMANHO DA TELA
// =========================================

window.addEventListener(
    "resize",
    renderBatchPage
);


// =========================================
// REVELAR GANHADORES PROGRESSIVAMENTE
// =========================================

async function revealBatch(winners, candidates) {

    if (reducedMotion()) return;

    const revealDelay = 2000;

    const rollDelay = 250;

    for (let i = 1; i <= winners.length; i++) {

        const revealed = winners.slice(0, i);

        if (i === winners.length) {

            showBatch(
                revealed,
                i,
                "revealing",
                i - 1
            );

            break;
        }

        const end = performance.now() + revealDelay;

        do {

            const remaining = sampleBatch(
                candidates,
                winners.length - i,
                revealed
            );

            showBatch(
                [...revealed, ...remaining],
                i,
                "revealing",
                i - 1
            );

            const timeLeft =
                end - performance.now();

            if (timeLeft <= 0) break;

            await sleep(
                Math.min(rollDelay, timeLeft)
            );

        } while (performance.now() < end);
    }
}


// =========================================
// EXIBIR RESULTADOS DA RODADA
// =========================================
function showRound(winners) {

    if (!winners.length) return;

    const element = $("winner");

    element.classList.remove("batch-winners");

    showPrize(winners[0].prizeName || "");


    // SORTEIO INDIVIDUAL

    if (winners.length === 1) {

        show(winners[0]);

        return;
    }


    // SORTEIO EM LOTE

    $("ticket").textContent =
        winners.length + " GANHADORES";

    showBatch(
        winners,
        winners.length,
        "result"
    );
}


// =========================================
// FINALIZAR A RODADA
// =========================================

async function finishDraw(people, prize, candidates) {

    const round = state.rounds + 1;

    const time = new Date().toISOString();

    const records = people.map(person => ({

        id: person.id,

        name: person.name,

        sector: person.sector || "",

        drawNumber: person.drawNumber,

        prizeId: prize.id,

        prizeName: prize.name,

        round,

        time
    }));

    // Salvar todos os ganhadores de uma vez.
    // O estoque será reduzido pelo histórico.

    const saved = commitState({

        ...state,

        rounds: round,

        winners: [
            ...state.winners,
            ...records
        ]
    });

    if (!saved) {

        throw new Error(
            "Não foi possível registrar os resultados."
        );
    }

    $("drawQuantity").value = "";

if (records.length > 1) {

    await revealBatch(records, candidates);

    await stopBatchPlayback();
}

    showRound(records);

    $("status").textContent =

        records.length === 1

            ? "PARABÉNS, VOCÊ GANHOU!"

            : "PARABÉNS AOS GANHADORES!";

    $("hint").textContent =

        available().length

            ? "Mais uma conquista para celebrar."

            : "Todos os participantes foram sorteados!";

    $("announcement").textContent =

        records.map(person =>

            `${person.name}, matrícula ${person.id}, ` +

            `prêmio ${person.prizeName}`

        ).join(". ");

    celebrate();
}


// =========================================
// EXECUTAR SORTEIO E ANIMAÇÃO JUNTOS
// =========================================

// =========================================
// ANIMAÇÃO CONTÍNUA COM TRANSIÇÃO SUAVE
// =========================================

function startBatchPlayback(animation, duration) {

    const scene = $("agricultureScene");

    const controller = new AbortController();

    const playback = {

        controller,

        stopping: false,

        error: null,

        task: null
    };

    batchPlayback = playback;

    batchAnimationSignal = controller.signal;


    scene.classList.add(

        "batch-scene-fade",

        "batch-scene-hidden"
    );


    playback.task = (async () => {

        await sleep(BATCH_FADE_MS);


        while (

            !playback.stopping &&

            !reducedMotion()

        ) {

            let timer;

            try {

                // PREPARAR A CENA INVISÍVEL

                const motion = animation();

                scene.getBoundingClientRect();


                // FADE-IN

                scene.classList.remove(
                    "batch-scene-hidden"
                );


                // FADE-OUT ANTES DO FIM DA ANIMAÇÃO

                timer = setTimeout(() => {

                    scene.classList.add(
                        "batch-scene-hidden"
                    );

                }, Math.max(
                    0,
                    duration - BATCH_FADE_MS
                ));


                await motion;


            } finally {

                clearTimeout(timer);

                scene.classList.add(
                    "batch-scene-hidden"
                );
            }


            // PEQUENA PAUSA ENTRE AS ANIMAÇÕES

            if (!playback.stopping) {

                await sleep(120);
            }
        }

    })().catch(error => {

        if (

            !controller.signal.aborted ||

            error !== controller.signal.reason

        ) {

            playback.error = error;
        }
    });
}


// =========================================
// FINALIZAR ANIMAÇÃO SUAVEMENTE
// =========================================

async function stopBatchPlayback() {

    const playback = batchPlayback;

    if (!playback) return;

    const scene = $("agricultureScene");

    playback.stopping = true;


    // DESAPARECER GRADUALMENTE

    scene.classList.add(
        "batch-scene-hidden"
    );

    await sleep(BATCH_FADE_MS);


    // INTERROMPER SOMENTE APÓS FICAR INVISÍVEL

    playback.controller.abort();

    await playback.task;


    batchAnimationSignal = null;

    batchPlayback = null;


    // LIMPAR CENÁRIO

    hideVehicles();

    setField("empty", true);

    $("stage").classList.remove("working");

    scene.classList.remove(

        "batch-scene-fade",

        "batch-scene-hidden"
    );

    if (playback.error) {

        console.error(
            "Erro na animação do lote:",
            playback.error
        );
    }
}


// =========================================
// EXECUTAR SORTEIO E ANIMAÇÃO JUNTOS
// =========================================

async function runTogether(
    animation,
    people,
    duration
) {

    // SORTEIO EM LOTE

    if (

        activeDrawQuantity > 1 &&

        !reducedMotion()

    ) {

        const visualDuration =

            animation === growCane

                ? GROW_DURATION

                : duration;


        startBatchPlayback(
            animation,
            visualDuration
        );


        await animateNames(
            people,
            duration
        );


        if (batchPlayback?.error) {

            throw batchPlayback.error;
        }

        return;
    }


    // SORTEIO INDIVIDUAL - FLUXO ORIGINAL

    const results = await Promise.allSettled([

        animation(),

        animateNames(

            people,

            reducedMotion()

                ? DRAW_DURATION

                : duration
        )
    ]);


    const failure = results.find(

        result => result.status === "rejected"
    );


    if (failure) {

        throw failure.reason;
    }
}

// =========================================
// RESTAURAR TELA INICIAL
// =========================================

function idle() {

    resetScene();

    $("winner").classList.remove("batch-winners");

    showPrize("");

    $("status").textContent =
        "SORTEIO OFICIAL";

    $("ticket").textContent =
        "USINA ESTER";

    $("winner").textContent =
        "Quem será o próximo?";

    $("hint").textContent =
        "Tudo pronto. Boa sorte a todos!";

    $("announcement").textContent = "";
}


// =========================================
// SORTEAR PARTICIPANTES SEM REPETIÇÃO
// =========================================

function selectWinners(people, quantity) {

    if (
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > people.length
    ) {

        throw new Error(
            "Quantidade de ganhadores inválida."
        );
    }

    const pool = people.slice();

    const winners = [];

    for (let i = 0; i < quantity; i++) {

        // Utilizar o algoritmo original do sistema.

        const chosen = drawByNumber(pool);

        if (!chosen) {

            throw new Error(
                "Não foi possível identificar um ganhador."
            );
        }

        winners.push(chosen);

        // Retirar o escolhido apenas da lista temporária
        // para evitar repetições dentro do mesmo lote.

        const index = pool.findIndex(
            person => person.id === chosen.id
        );

        if (index < 0) {

            throw new Error(
                "Participante inválido na rodada."
            );
        }

        pool.splice(index, 1);
    }

    return winners;
}


// =========================================
// REALIZAR SORTEIO INDIVIDUAL OU EM LOTE
// =========================================

async function draw() {

    if (busy) return;

    const request = getDrawRequest();

    if (!request.valid) {

        renderPrizeControls();

        return;
    }

    const {
        prize,
        quantity,
        people
    } = request;

    const animation = getCurrentAnimation();

    const stage = $("stage");

    busy = true;

    activeDrawQuantity = quantity;

    try {

        render();

        $("winner").classList.remove("batch-winners");

        $("winner").textContent = "";

        stage.classList.remove("celebrating");

        stage.classList.add("drawing");

        $("status").textContent = "SORTEANDO...";

        showPrize(prize.name);

        // Selecionar os ganhadores usando o algoritmo
        // de números aleatórios já existente.

        const chosen = selectWinners(
            people,
            quantity
        );


        // =================================
        // 1ª ANIMAÇÃO: CRESCIMENTO DA CANA
        // =================================

        if (animation === 0) {

            resetScene();

            stage.classList.add("drawing");

        if (quantity > 1) {

            await runTogether(
                growCane,
                people,
                DRAW_DURATION + GROW_DURATION
            );

        } else {

            await animateNames(
                people,
                DRAW_DURATION
            );

            await growCane();
        }


        // =================================
        // 2ª ANIMAÇÃO: COLHEITA
        // =================================

        } else if (animation === 1) {

            await runTogether(
                harvestCane,
                people,
                HARVEST_DURATION
            );


        // =================================
        // 3ª ANIMAÇÃO: CARREGAMENTO
        // =================================

        } else if (animation === 2) {

            const duration =

                800 +

                TRUCK_ENTRY_DURATION +

                TRUCK_LOADING_DURATION +

                200 +

                TRUCK_EXIT_DURATION +

                700;

            await runTogether(
                loadCaneTruck,
                people,
                duration
            );


        // =================================
        // 4ª ANIMAÇÃO: BALANÇA E AMOSTRAGEM
        // =================================

        } else if (animation === 3) {

            const duration =

                SCALE_ENTRY_DURATION +

                SCALE_WEIGHT_DURATION +

                SAMPLE_DURATION +

                SCALE_EXIT_DURATION;

            await runTogether(
                weighAndSample,
                people,
                duration
            );


        // =================================
        // 5ª ANIMAÇÃO: DESCARGA LATERAL
        // =================================

        } else if (animation === 4) {

            await runTogether(
                unloadCaneTruck,
                people,
                UNLOAD_DURATION
            );


        // =================================
        // 6ª ANIMAÇÃO: EXTRAÇÃO DO CALDO
        // =================================

        } else if (animation === 5) {

            await runTogether(
                extractCaneJuice,
                people,
                EXTRACTION_DURATION
            );


        // =================================
        // 7ª ANIMAÇÃO: EVAPORAÇÃO
        // =================================

        } else if (animation === 6) {

            await runTogether(
                evaporateAndConcentrate,
                people,
                EVAPORATION_DURATION
            );


        // =================================
        // 8ª ANIMAÇÃO: CRISTALIZAÇÃO
        // =================================

        } else if (animation === 7) {

            await runTogether(
                crystallizeAndCentrifuge,
                people,
                CRYSTALLIZATION_DURATION
            );


        // =================================
        // 9ª ANIMAÇÃO: SECAGEM E ENSACAMENTO
        // =================================

        } else if (animation === 8) {

            await runTogether(
                dryAndBagSugar,
                people,
                DRYING_DURATION
            );


        // =================================
        // 10ª ANIMAÇÃO: FERMENTAÇÃO
        // =================================

        } else if (animation === 9) {

            await runTogether(
                fermentAndDistill,
                people,
                ETHANOL_DURATION
            );


        // =================================
        // 11ª ANIMAÇÃO: COGERAÇÃO
        // =================================

        } else if (animation === 10) {

            await runTogether(
                generateEnergy,
                people,
                COGENERATION_DURATION
            );
        }


        // =================================
        // REGISTRAR RESULTADOS
        // =================================

        // Uma única gravação para todo o lote,
        // somente após concluir a animação.

        await finishDraw(chosen, prize, people);

        } catch (error) {

            await stopBatchPlayback();

            console.error(
                "Erro durante o sorteio:",
                error
        );

        restoreScene();

        alert(

            "Ocorreu um erro durante o sorteio. " +

            "Confira o histórico antes de tentar novamente."
        );

        } finally {

            try {

                await stopBatchPlayback();

            } catch (error) {

                console.error(
                    "Erro ao finalizar a animação:",
                    error
                );
            }

            busy = false;

            activeDrawQuantity = 1;

            stage.classList.remove(

                "drawing",

                "working",

                "sorteio-em-andamento"
            );

            render();
        }
}


// =========================================
// RESTAURAR CENÁRIO SALVO
// =========================================

function restoreScene() {

    idle();

    if (!state.winners.length) return;

    const lastWinner =

        state.winners[state.winners.length - 1];

    // Recuperar todos os ganhadores da última rodada.

    const lastRound = state.winners.filter(

        person => person.round === lastWinner.round
    );

    showRound(lastRound);

    $("status").textContent =

        lastRound.length === 1

            ? "ÚLTIMO GANHADOR"

            : "ÚLTIMOS GANHADORES";

    $("hint").textContent =

        available().length

            ? "Pronto para o próximo sorteio."

            : "Todos os participantes foram sorteados!";

    const last =

        (state.rounds - 1) % 11;

    setField(

        last === 0

            ? "grown"

            : last >= 3

                ? "empty"

                : "cut",

        true
    );

    celebrate();
}


// =========================================
// 13. REINICIAR, LIMPAR E EXPORTAR
// =========================================

function resetDraw() {

    if (busy) return;

    if (!confirm(

        "Deseja reiniciar o sorteio?\n\n" +

        "Todos os ganhadores voltarão para a lista " +

        "de participantes disponíveis.\n\n" +

        "O estoque inicial de prêmios será restaurado " +

        "e o histórico será apagado."

    )) return;

    const people = state.people.map(person => {

        const copy = { ...person };

        delete copy.drawNumber;

        return copy;
    });

    const saved = commitState({

        ...state,

        people,

        winners: [],

        rounds: 0
    });

    if (!saved) {

        alert("Não foi possível reiniciar o sorteio.");

        return;
    }

    $("drawQuantity").value = "";

    $("prizeSelect").value = "";

    $("prizeNotice").textContent =
        "Sorteio reiniciado. Estoque restaurado.";

    idle();

    render();
}


// =========================================
// LIMPAR TODOS OS DADOS
// =========================================

function clearData() {

    if (busy) return;

    if (!confirm(

        "Deseja excluir todos os participantes, " +

        "prêmios e resultados?\n\n" +

        "Essa operação não poderá ser desfeita."

    )) return;

    const saved = commitState({

        people: [],

        winners: [],

        prizes: [],

        rounds: 0
    });

    if (!saved) {

        alert("Não foi possível limpar os dados.");

        return;
    }

    $("source").value = "";

    $("search").value = "";

    $("notice").textContent = "";

    $("prizeSource").value = "";

    $("prizeSearch").value = "";

    $("prizeNotice").textContent = "";

    $("prizeSelect").value = "";

    $("drawQuantity").value = "";

    idle();

    render();
}


// =========================================
// EXPORTAR RESULTADOS COM PRÊMIOS
// =========================================

function exportResults() {

    if (busy || !state.winners.length) return;

    // Evitar que valores importados sejam interpretados
    // como fórmulas pelo Excel.

    function safe(value) {

        value = String(value ?? "");

        if (/^\s*[=+@-]/.test(value)) {

            value = "'" + value;
        }

        return '"' +

            value.replaceAll('"', '""') +

            '"';
    }

    const header =

        "\uFEFFOrdem;" +

        "Matrícula;" +

        "Nome completo;" +

        "Setor;" +

        "Número sorteado;" +

        "Prêmio;" +

        "Rodada;" +

        "Data e hora\r\n";

    const rows = state.winners.map((person, index) =>

        [
            index + 1,

            person.id,

            person.name,

            person.sector || "",

            person.drawNumber ?? "",

            person.prizeName || "Não registrado",

            person.round ?? "",

            new Date(person.time).toLocaleString("pt-BR")
        ]

        .map(safe)

        .join(";")
    );

    const blob = new Blob(

        [header + rows.join("\r\n")],

        {
            type: "text/csv;charset=utf-8"
        }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
        "ganhadores-usina-ester.csv";

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(

        () => URL.revokeObjectURL(url),

        1000
    );
}


// =========================================
// 14. MODO TELÃO
//
// MESMO COMPORTAMENTO DA VERSÃO ANTERIOR
// =========================================

function updatePresentation() {

    document.body.classList.toggle(

        "presentation",

        presentationMode

    );


    $("present").textContent = presentationMode

        ? "Sair do telão"

        : "Modo telão";

}


// =========================================
// ATIVAR MODO TELÃO
// =========================================

async function enablePresentation() {

    if (presentationChanging) return;


    presentationChanging = true;

    presentationMode = true;


    updatePresentation();


    window.scrollTo(0, 0);


    try {

        if (

            typeof document.documentElement.requestFullscreen === "function" &&

            !document.fullscreenElement

        ) {

            await document.documentElement.requestFullscreen();


            enteredFullscreen =

                Boolean(document.fullscreenElement);

        }

    } catch (error) {

        console.warn(

            "Tela cheia indisponível:",

            error

        );

    } finally {

        presentationChanging = false;

    }

}


// =========================================
// DESATIVAR MODO TELÃO
// =========================================

async function disablePresentation() {

    if (presentationChanging) return;


    presentationChanging = true;

    presentationMode = false;

    enteredFullscreen = false;


    updatePresentation();


    try {

        if (

            document.fullscreenElement &&

            typeof document.exitFullscreen === "function"

        ) {

            await document.exitFullscreen();

        }

    } catch (error) {

        console.warn(

            "Erro ao sair da tela cheia:",

            error

        );

    } finally {

        presentationChanging = false;

    }

}


// =========================================
// ALTERNAR MODO TELÃO
// =========================================

function togglePresentation() {

    return presentationMode

        ? disablePresentation()

        : enablePresentation();

}


// =========================================
// DETECTAR SAÍDA DA TELA CHEIA
// =========================================

document.addEventListener(

    "fullscreenchange",

    () => {

        if (document.fullscreenElement) {

            if (presentationMode) {

                enteredFullscreen = true;

            }

        } else if (

            presentationMode &&

            enteredFullscreen

        ) {

            enteredFullscreen = false;

            presentationMode = false;

            updatePresentation();

        }

    }

);


// =========================================
// ATALHOS DE TECLADO
// =========================================

document.addEventListener(

    "keydown",

    event => {

        if (event.repeat) return;


        // F8 - MODO TELÃO

        if (event.key === "F8") {

            event.preventDefault();

            togglePresentation();

        }


        // ESC - SAIR DO TELÃO

        if (

            event.key === "Escape" &&

            presentationMode

        ) {

            disablePresentation();

        }


        // VERIFICAR SE ESTÁ DIGITANDO

        const editing = [

            "INPUT",

            "TEXTAREA",

            "BUTTON",

            "SELECT"

        ].includes(

            document.activeElement?.tagName

        );


        // ESPAÇO - REALIZAR SORTEIO

        if (

            event.code === "Space" &&

            presentationMode &&

            !editing

        ) {

            event.preventDefault();

            draw();

        }

    }

);


// =========================================
// 15. REGISTRAR EVENTOS
// =========================================

function registerEvents() {

    $("add").addEventListener(

        "click",

        () => add($("source").value)

    );


    $("import").addEventListener(

        "click",

        () => $("file").click()

    );


    $("file").addEventListener(

        "change",

        importFile

    );


    $("search").addEventListener(

        "input",

        render

    );


    $("draw").addEventListener(

        "click",

        draw

    );


    $("reset").addEventListener(

        "click",

        resetDraw

    );


    $("clear").addEventListener(

        "click",

        clearData

    );


    $("export").addEventListener(

        "click",

        exportResults

    );


    $("present").addEventListener(

        "click",

        togglePresentation

    );

}


// =========================================
// INICIALIZAR SISTEMA
// =========================================

function initialize() {

    // RECUPERAR PARTICIPANTES E GANHADORES

    load();


    // CONSTRUIR CANAVIAL

    createField();


    // CONSTRUIR RODAS DO CAMINHÃO

    createTruckWheels();


    // CONSTRUIR BALANÇA E SONDA

    createScaleStation();


    // REGISTRAR EVENTOS

    registerEvents();

    registerPrizeEvents();


    // RESTAURAR CENÁRIO

    restoreScene();


    // ATUALIZAR INTERFACE

    render();


    console.log(

        "Central de Sorteios - Usina Ester | " +

        "Sistema inicializado."
    );
}

initialize();
