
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


    $("status").textContent =

        "COLHENDO CONQUISTAS...";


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

    $("status").textContent =

        "TRANSPORTE DA CANA";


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

    $("status").textContent =

        "CARREGANDO A CANA...";


    $("hint").textContent =

        "Transferindo a matéria-prima para o caminhão.";


    await transferCane(

        TRUCK_LOADING_DURATION

    );


    // CARREGAMENTO CONCLUÍDO

    $("status").textContent =

        "CARREGAMENTO CONCLUÍDO";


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

        $("status").textContent =

            "ENTRADA NA BALANÇA";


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

        $("status").textContent =

            "PESAGEM DO CAMINHÃO";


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

        $("status").textContent =

            "COLETA DE AMOSTRA";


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


        $("status").textContent =

            "AMOSTRA COLETADA";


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

    return state.winners.length % 4;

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


    $("status").textContent =

        "SORTEANDO...";


    $("hint").textContent =

        "A próxima conquista pode ser sua.";


    try {

        /* =================================
           SORTEIO 1: CRESCIMENTO
        ================================== */

        if (animation === 0) {

            resetScene();


            stage.classList.add("drawing");


            await animateNames(

                people,

                DRAW_DURATION

            );


            finishDraw(chosen);


            await growCane();

        }


        /* =================================
           SORTEIO 2: COLHEITA
        ================================== */

        else if (animation === 1) {

            await runTogether(

                harvestCane,

                people,

                HARVEST_DURATION

            );


            finishDraw(chosen);

        }


        /* =================================
           SORTEIO 3: CARREGAMENTO
        ================================== */

        else if (animation === 2) {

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

        }


        /* =================================
           SORTEIO 4: PESAGEM E AMOSTRAGEM
        ================================== */

        else {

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

        (state.winners.length - 1) % 4;


    setField(

        last === 0

            ? "grown"

            : last === 3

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

        "\uFEFFOrdem;Matrícula;Nome completo;Data e hora\r\n";


    const rows = state.winners.map((p, i) =>

        [

            i + 1,

            p.id,

            p.name,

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
