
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

let presentationMode = false;

let presentationChanging = false;

let enteredFullscreen = false;


// DADOS DO SISTEMA

let state = {
    people: [],
    winners: []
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


const pause = ms =>
    sleep(reducedMotion() ? 0 : ms);


function createSVGElement(tag, attrs = {}) {

    const el = document.createElementNS(SVG_NS, tag);

    for (const [key, value] of Object.entries(attrs)) {

        el.setAttribute(key, value);

    }

    return el;

}


function tween(duration, update) {

    return new Promise((resolve, reject) => {

        if (reducedMotion()) duration = 0;

        let start;

        function frame(time) {

            try {

                if (start === undefined) start = time;

                const p = duration === 0

                    ? 1

                    : Math.min((time - start) / duration, 1);

                update(p);

                if (p < 1) {

                    requestAnimationFrame(frame);

                } else {

                    resolve();

                }

            } catch (error) {

                reject(error);

            }

        }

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

            state.winners = saved.winners;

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

        (p.name + " " + p.id)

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


    const existing = new Set(
        state.people.map(p => p.id)
    );


    let added = 0;

    let duplicates = 0;

    let invalid = 0;


    for (const line of text
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)) {

        if (!line.trim()) continue;


        const separator = line.includes("\t")

            ? "\t"

            : line.includes(";")

                ? ";"

                : ",";


        const parts = parseLine(line, separator);

        const [id, name] = parts;


        // IGNORAR CABEÇALHO

        if (

            /^(matr[ií]cula|registro|codigo|código)$/i.test(id || "") &&

            /nome/i.test(name || "")

        ) {

            continue;

        }


        // VALIDAR DADOS

        if (!id || !name || parts.length !== 2) {

            invalid++;

            continue;

        }


        // EVITAR DUPLICIDADES

        if (existing.has(id)) {

            duplicates++;

            continue;

        }


        existing.add(id);

        state.people.push({ id, name });

        added++;

    }


    $("notice").textContent =

        `${added} adicionado(s) • ` +

        `${duplicates} repetido(s) • ` +

        `${invalid} inválido(s).`;


    save();

    render();


    if (added) $("source").value = "";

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
// 12. SORTEIO E COMEMORAÇÃO
// =========================================

function show(person) {
    $("ticket").textContent =
        "Matrícula " + person.id;

    $("winner").textContent =
        person.name;
}


// =========================================
// ALTERNÂNCIA DOS NOMES
// =========================================

async function animateNames(people, duration) {
    const start = performance.now();

    while (true) {
        const elapsed =
            performance.now() - start;

        if (elapsed >= duration) {
            break;
        }

        show(
            people[random(people.length)]
        );

        const delay =
            55 +
            Math.pow(elapsed / duration, 2.5) * 300;

        await sleep(
            Math.min(
                delay,
                Math.max(0, duration - elapsed)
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

function getCurrentAnimation() {
    return state.winners.length % 8;
}


// =========================================
// FINALIZAR SORTEIO
// =========================================

function finishDraw(person) {

state.winners.push({
    id: person.id,
    name: person.name,
    drawNumber: person.drawNumber,
    time: new Date().toISOString()
});

    const saved = save();

    show(person);

    $("status").textContent =
        "PARABÉNS, VOCÊ GANHOU!";

    $("hint").textContent = available().length
        ? "Mais uma conquista para celebrar."
        : "Todos os participantes foram sorteados!";

    if (!saved) {
        $("hint").textContent +=
            " Atenção: resultado não salvo no navegador.";
    }

    $("announcement").textContent =
        `Ganhador: ${person.name}, matrícula ${person.id}`;

    celebrate();

    render();
}


// =========================================
// EXECUTAR SORTEIO E ANIMAÇÃO JUNTOS
// =========================================

async function runTogether(
    animation,
    people,
    duration
) {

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
        r => r.status === "rejected"
    );

    if (failure) {
        throw failure.reason;
    }
}


// =========================================
// REALIZAR SORTEIO
// =========================================

// =========================================
// RESTAURAR TELA INICIAL
// =========================================

function idle() {
    resetScene();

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


async function draw() {

    if (busy) return;

    const people = available();

    if (!people.length) return;

    let chosen;

    try {

        chosen = drawByNumber(people);

    } catch (error) {

        console.error(error);

        alert("Não foi possível iniciar o sorteio.");

        return;
    }

    const animation = getCurrentAnimation();

    const stage = $("stage");

    busy = true;

    render();

    stage.classList.remove("celebrating");
    stage.classList.add("drawing");

    $("status").textContent = "SORTEANDO...";

    $("hint").textContent =
        "A próxima conquista pode ser sua.";

    try {

        // =================================
        // 1ª ANIMAÇÃO: CRESCIMENTO DA CANA
        // =================================

        if (animation === 0) {

            resetScene();

            stage.classList.add("drawing");

            await animateNames(
                people,
                DRAW_DURATION
            );

            finishDraw(chosen);

            await growCane();

        // =================================
        // 2ª ANIMAÇÃO: COLHEITA
        // =================================

        } else if (animation === 1) {

            await runTogether(
                harvestCane,
                people,
                HARVEST_DURATION
            );

            finishDraw(chosen);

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

            finishDraw(chosen);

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

            finishDraw(chosen);

        // =================================
        // 5ª ANIMAÇÃO: DESCARGA LATERAL - HILO
        // =================================

        } else if (animation === 4) {

            await runTogether(
                unloadCaneTruck,
                people,
                UNLOAD_DURATION
            );

            finishDraw(chosen);

        // =================================
        // 6ª ANIMAÇÃO: EXTRAÇÃO DO CALDO
        // =================================

        } else if (animation === 5) {

            await runTogether(
                extractCaneJuice,
                people,
                EXTRACTION_DURATION
            );

            finishDraw(chosen);

        // =================================
        // 7ª ANIMAÇÃO: EVAPORAÇÃO E CONCENTRAÇÃO
        // =================================

        } else if (animation === 6) {

            await runTogether(
                evaporateAndConcentrate,
                people,
                EVAPORATION_DURATION
            );

            finishDraw(chosen);

        // =================================
        // 8ª ANIMAÇÃO: CRISTALIZAÇÃO E CENTRIFUGAÇÃO
        // =================================

        } else if (animation === 7) {

            await runTogether(
                crystallizeAndCentrifuge,
                people,
                CRYSTALLIZATION_DURATION
            );

            finishDraw(chosen);
        }

    } catch (error) {

        console.error(
            "Erro durante o sorteio:",
            error
        );

        restoreScene();

        alert(
            "Ocorreu um erro durante o sorteio. " +
            "O último resultado registrado foi preservado."
        );

    } finally {

        busy = false;

        stage.classList.remove(
            "drawing",
            "working"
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


    show(
        state.winners[state.winners.length - 1]
    );


    $("status").textContent =
        "ÚLTIMO GANHADOR";


    $("hint").textContent = available().length

        ? "Pronto para o próximo sorteio."

        : "Todos os participantes foram sorteados!";


    const last =
        (state.winners.length - 1) % 8;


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
    if (
        busy ||
        !confirm(
            "Deseja reiniciar o sorteio?\n\n" +
            "Todos os ganhadores voltarão para a lista " +
            "de participantes disponíveis."
        )
    ) return;

    state.winners = [];

    // Remove os números da rodada anterior
    state.people.forEach(person => {
        delete person.drawNumber;
    });

    save();
    idle();
    render();
}


// =========================================
// LIMPAR TODOS OS DADOS
// =========================================

function clearData() {
    if (
        busy ||
        !confirm(
            "Deseja excluir todos os participantes " +
            "e resultados?\n\n" +
            "Essa operação não poderá ser desfeita."
        )
    ) {
        return;
    }

    state.people = [];
    state.winners = [];

    $("source").value = "";
    $("search").value = "";
    $("notice").textContent = "";

    save();
    idle();
    render();
}

// =========================================
// EXPORTAR RESULTADOS
// =========================================

function exportResults() {
    if (busy || !state.winners.length) return;

    function safe(value) {
        value = String(value);

        if (/^[\s]*[=+@-]/.test(value)) {
            value = "'" + value;
        }

        return '"' +
            value.replaceAll('"', '""') +
            '"';
    }


    const header =
        "\uFEFFOrdem;Matrícula;Nome completo;Número sorteado;Data e hora\r\n";

const rows = state.winners.map((p, i) =>

    [
        i + 1,
        p.id,
        p.name,
        p.drawNumber ?? "",
        new Date(p.time).toLocaleString("pt-BR")
    ]

        .map(safe)
        .join(";")

);


    const url = URL.createObjectURL(
        new Blob(
            [
                header + rows.join("\r\n")
            ],
            {
                type: "text/csv;charset=utf-8"
            }
        )
    );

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
