
"use strict";


/* =========================================
   01. CONFIGURAÇÕES
========================================= */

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


// QUANTIDADE DE CANAS POR LADO

const CANES_PER_SIDE = 7;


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


// POSIÇÕES FIXAS NO CENÁRIO SVG

const MACHINE_Y = 228;

const TRUCK_Y = 236;


// LISTA DE CANAS DO CENÁRIO

let plants = [];


// CONTROLE DE POEIRA

let lastDust = 0;


/* =========================================
   02. FUNÇÕES AUXILIARES
========================================= */

function sleep(milliseconds) {

    return new Promise(resolve => {

        setTimeout(resolve, milliseconds);

    });

}


function reducedMotion() {

    return window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

}


function createSVGElement(tag, attributes = {}) {

    const element = document.createElementNS(
        SVG_NS,
        tag
    );

    for (const [name, value] of Object.entries(attributes)) {

        element.setAttribute(name, value);

    }

    return element;

}


/* =========================================
   03. ARMAZENAMENTO LOCAL
========================================= */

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


/* =========================================
   04. PARTICIPANTES DISPONÍVEIS
========================================= */

function available() {

    const used = new Set(

        state.winners.map(person => person.id)

    );

    return state.people.filter(

        person => !used.has(person.id)

    );

}


/* =========================================
   05. CRIAR REGISTRO VISUAL
========================================= */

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


    details.append(
        name,
        registration
    );

    element.append(
        number,
        details
    );

    return element;

}


function emptyMessage(text) {

    const element = document.createElement("div");

    element.className = "empty-message";

    element.textContent = text;

    return element;

}


/* =========================================
   06. ATUALIZAR INTERFACE
========================================= */

function render() {

    const availablePeople = available();


    // INDICADORES

    $("total").textContent =
        state.people.length;

    $("remaining").textContent =
        availablePeople.length;

    $("count").textContent =
        state.winners.length;


    // BOTÃO DO SORTEIO

    $("draw").disabled =
        busy || availablePeople.length === 0;


    if (busy) {

        $("draw").textContent = "Sorteando...";

    } else if (
        availablePeople.length === 0 &&
        state.people.length > 0
    ) {

        $("draw").textContent = "Sorteio concluído";

    } else if (state.winners.length > 0) {

        $("draw").textContent =
            "Sortear próximo participante";

    } else {

        $("draw").textContent =
            "Sortear participante";

    }


    // BLOQUEAR ALTERAÇÕES DURANTE O SORTEIO

    const controls = [
        "add",
        "import",
        "reset",
        "clear"
    ];

    controls.forEach(id => {

        $(id).disabled = busy;

    });


    $("export").disabled =
        busy || state.winners.length === 0;


    // HISTÓRICO

    const history = $("history");

    history.replaceChildren();


    if (state.winners.length === 0) {

        history.append(

            emptyMessage(
                "Nenhum ganhador ainda."
            )

        );

    } else {

        state.winners
            .slice()
            .reverse()
            .forEach((person, index) => {

                history.append(

                    entry(
                        person,
                        state.winners.length - index
                    )

                );

            });

    }


    // PESQUISA

    const query = $("search")
        .value
        .trim()
        .toLocaleLowerCase("pt-BR");


    const filtered = availablePeople.filter(person => {

        const text = (

            person.name + " " + person.id

        ).toLocaleLowerCase("pt-BR");

        return text.includes(query);

    });


    const list = $("list");

    list.replaceChildren();


    if (filtered.length === 0) {

        list.append(

            emptyMessage(
                "Nenhum participante disponível."
            )

        );

    } else {

        filtered
            .slice(0, 150)
            .forEach((person, index) => {

                list.append(
                    entry(person, index + 1)
                );

            });

    }


    if (filtered.length > 150) {

        list.append(

            emptyMessage(

                "Exibindo 150 de " +

                filtered.length +

                " participantes. Utilize a busca."

            )

        );

    }


    // MENSAGEM INICIAL

    if (!busy && state.winners.length === 0) {

        $("hint").textContent =

            availablePeople.length > 0

                ? "Tudo pronto. Boa sorte a todos!"

                : "Cadastre os participantes para começar.";

    }

}


/* =========================================
   07. INTERPRETAR ARQUIVO CSV
========================================= */

function parseLine(line, separator) {

    const result = [];

    let value = "";

    let quoted = false;


    for (let i = 0; i < line.length; i++) {

        const character = line[i];


        if (character === '"') {

            if (
                quoted &&
                line[i + 1] === '"'
            ) {

                value += '"';

                i++;

            } else {

                quoted = !quoted;

            }

        } else if (
            character === separator &&
            !quoted
        ) {

            result.push(value.trim());

            value = "";

        } else {

            value += character;

        }

    }


    if (quoted) {

        return [];

    }


    result.push(value.trim());

    return result;

}


/* =========================================
   08. IMPORTAR PARTICIPANTES
========================================= */

function add(text) {

    if (busy) {

        return;

    }


    const existing = new Set(

        state.people.map(person => person.id)

    );


    let added = 0;

    let duplicates = 0;

    let invalid = 0;


    const lines = text

        .replace(/^\uFEFF/, "")

        .split(/\r?\n/);


    for (const line of lines) {

        if (!line.trim()) {

            continue;

        }


        const separator = line.includes("\t")

            ? "\t"

            : line.includes(";")

                ? ";"

                : ",";


        const parts = parseLine(
            line,
            separator
        );


        const [id, name] = parts;


        // IGNORAR CABEÇALHO

        if (

            /^(matr[ií]cula|registro|codigo|código)$/i.test(id || "") &&

            /nome/i.test(name || "")

        ) {

            continue;

        }


        // VALIDAR DADOS

        if (
            !id ||
            !name ||
            parts.length !== 2
        ) {

            invalid++;

            continue;

        }


        // IMPEDIR MATRÍCULAS DUPLICADAS

        if (existing.has(id)) {

            duplicates++;

            continue;

        }


        existing.add(id);


        state.people.push({

            id: id,

            name: name

        });


        added++;

    }


    $("notice").textContent =

        `${added} adicionado(s) • ` +

        `${duplicates} repetido(s) • ` +

        `${invalid} inválido(s).`;


    save();

    render();


    if (added > 0) {

        $("source").value = "";

    }

}


/* =========================================
   09. IMPORTAR ARQUIVO
========================================= */

async function importFile(event) {

    const file = event.target.files[0];

    if (!file) {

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


        add(text);

    } catch (error) {

        $("notice").textContent =
            "Não foi possível importar o arquivo.";

        console.error(error);

    } finally {

        event.target.value = "";

    }

}


/* =========================================
   10. SORTEIO ALEATÓRIO
========================================= */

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

        4294967296 -

        (4294967296 % maximum);


    const array = new Uint32Array(1);


    do {

        window.crypto.getRandomValues(array);

    } while (array[0] >= limit);


    return array[0] % maximum;

}


/* =========================================
   11. DESENHAR UM PÉ DE CANA
========================================= */

function createCane(index) {

    const stalkColors = [

        "#91B65D",

        "#A4BF70",

        "#7E9F4D",

        "#B0C77A",

        "#88AA57"

    ];


    const leafColors = [

        "#638A48",

        "#719B46",

        "#8CAF58",

        "#A4C46D"

    ];


    const stalkColor =

        stalkColors[index % stalkColors.length];


    const leafColor =

        leafColors[index % leafColors.length];


    const leafLight =

        leafColors[(index + 2) % leafColors.length];


    return `

        <path
            d="M-6 0
               Q-7 -100 -4 -200
               L-1 -295
               H11
               L8 -200
               Q5 -100 6 0 Z"
            fill="${stalkColor}"
        />

        <path
            d="M-6 0
               Q-7 -100 -4 -200
               L-1 -295
               H3
               L0 -200
               Q-3 -100 -2 0 Z"
            fill="#456C35"
            opacity="0.55"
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

        <g class="cane-leaves">

            <path
                d="M5 -275
                   Q-32 -325 -60 -304
                   Q-30 -298 5 -254 Z"
                fill="${leafColor}"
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
                fill="${leafColor}"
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
                opacity="0.55"
            />

        </g>


        <g class="cane-leaves">

            <path
                d="M7 -260
                   Q40 -318 62 -296
                   Q36 -282 7 -239 Z"
                fill="${leafLight}"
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
                fill="${leafLight}"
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
                opacity="0.55"
            />

        </g>

    `;

}


/* =========================================
   12. CONSTRUIR O CANAVIAL
========================================= */

function createField() {

    const field = $("caneField");

    field.replaceChildren();

    plants = [];


    const heights = [

        0.72,

        0.95,

        0.82,

        1.00,

        0.65,

        0.88,

        0.55

    ];


    for (let side = 0; side < 2; side++) {

        for (let i = 0; i < CANES_PER_SIDE; i++) {

            const index =

                side * CANES_PER_SIDE + i;


            const spacing =

                210 / Math.max(1, CANES_PER_SIDE - 1);


            const x = side === 0

                ? 15 + i * spacing

                : 775 + i * spacing;


            const height =

                heights[i % heights.length];


            const wrapper = createSVGElement("g", {

                transform:
                    `translate(${x} 393) scale(${height})`

            });


            const plant = createSVGElement("g", {

                class: "cane-plant"

            });


            plant.style.setProperty(

                "--grow-delay",

                `${(i % 5) * 0.13}s`

            );


            plant.style.setProperty(

                "--plant-opacity",

                i % 2 === 0 ? "0.85" : "0.98"

            );


            plant.style.setProperty(

                "--wind-duration",

                `${2.5 + (i % 4) * 0.35}s`

            );


            plant.style.setProperty(

                "--wind-delay",

                `${-i * 0.4}s`

            );


            plant.innerHTML = createCane(index);


            wrapper.appendChild(plant);

            field.appendChild(wrapper);


            plants.push({

                element: plant,

                x: x

            });

        }

    }

}


/* =========================================
   13. CONSTRUIR RODAS DO CAMINHÃO
========================================= */

function createTruckWheels() {

    const container = $("truckWheels");

    container.replaceChildren();


    const positions = [

        38,

        80,

        270,

        310,

        414

    ];


    for (const x of positions) {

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


/* =========================================
   14. CONTROLAR ESTADO DO CANAVIAL

   Estados possíveis:

   empty = vazio
   grown = crescido
   cut   = cortado
========================================= */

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

        plant.element.classList.remove(

            "grown",

            "cut"

        );


        if (status === "grown") {

            plant.element.classList.add("grown");

        }


        if (status === "cut") {

            plant.element.classList.add("cut");

        }

    }


    if (immediate) {

        scene.getBoundingClientRect();

        scene.classList.remove("no-transition");

    }

}


/* =========================================
   15. POSICIONAR VEÍCULOS
========================================= */

function setVehiclePosition(vehicle, x, y) {

    vehicle.setAttribute(

        "transform",

        `translate(${x} ${y})`

    );

}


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

}


/* =========================================
   16. LIMPAR CENÁRIO
========================================= */

function resetScene() {

    const stage = $("stage");


    stage.classList.remove(

        "celebrating",

        "drawing",

        "working"

    );


    hideVehicles();

    setField("empty", true);

}


/* =========================================
   17. MOVIMENTAR VEÍCULOS

   A movimentação utiliza as coordenadas
   fixas do SVG, não a largura da janela.
========================================= */

function moveVehicle(

    vehicle,

    fromX,

    toX,

    y,

    duration,

    onFrame = null

) {

    return new Promise((resolve, reject) => {

        let start = null;


        if (reducedMotion()) {

            duration = 0;

        }


        setVehiclePosition(
            vehicle,
            fromX,
            y
        );


        vehicle.classList.add(

            "visible",

            "moving"

        );


        function frame(time) {

            try {

                if (start === null) {

                    start = time;

                }


                const progress = duration === 0

                    ? 1

                    : Math.min(

                        (time - start) / duration,

                        1

                    );


                // ACELERAÇÃO E DESACELERAÇÃO

                const movement =

                    progress *

                    progress *

                    (3 - 2 * progress);


                const x =

                    fromX +

                    (toX - fromX) * movement;


                setVehiclePosition(

                    vehicle,

                    x,

                    y

                );


                if (typeof onFrame === "function") {

                    onFrame(x, progress);

                }


                if (progress < 1) {

                    requestAnimationFrame(frame);

                } else {

                    vehicle.classList.remove("moving");

                    resolve();

                }

            } catch (error) {

                vehicle.classList.remove("moving");

                reject(error);

            }

        }


        requestAnimationFrame(frame);

    });

}


/* =========================================
   18. POEIRA DOS VEÍCULOS
========================================= */

function createDust(x, y = 389) {

    if (reducedMotion()) {

        return;

    }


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

}


function vehicleDust(x) {

    const now = performance.now();


    if (now - lastDust > 120) {

        createDust(x);

        lastDust = now;

    }

}


/* =========================================
   19. ANIMAÇÃO 1

   CRESCIMENTO DA CANA
========================================= */

async function growCane() {

    hideVehicles();


    // GARANTIR QUE O CAMPO COMECE VAZIO

    setField("empty", true);


    // PERMITIR QUE O NAVEGADOR ATUALIZE O SVG

    $("agricultureScene").getBoundingClientRect();


    // CRESCER TODAS AS CANAS

    setField("grown");


    if (!reducedMotion()) {

        await sleep(GROW_DURATION);

    }

}


/* =========================================
   20. ANIMAÇÃO 2

   COLHEITA DA CANA
========================================= */

async function harvestCane() {

    const stage = $("stage");

    const harvester = $("harvester");


    // LIMPAR SOMENTE OS VEÍCULOS

    hideVehicles();


    // GARANTIR QUE EXISTE CANA CRESCIDA

    setField("grown", true);


    stage.classList.add("working");


    $("status").textContent =
        "COLHENDO CONQUISTAS...";


    $("hint").textContent =
        "A próxima conquista está por vir.";


    harvester.classList.add("cutting");


    // A COLHEDORA VAI DA DIREITA PARA A ESQUERDA

    await moveVehicle(

        harvester,

        1050,

        -320,

        MACHINE_Y,

        HARVEST_DURATION,

        (x) => {

            // POSIÇÃO DO DISCO DE CORTE

            const cuttingPosition =

                x + 26 * 0.85;


            // CORTAR CADA CANA INDIVIDUALMENTE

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


            // POEIRA DAS ESTEIRAS

            if (x > -220 && x < 1000) {

                vehicleDust(x + 185);

            }

        }

    );


    // A COLHEDORA SAI COMPLETAMENTE DO PALCO

    harvester.classList.remove(

        "visible",

        "moving",

        "cutting"

    );


    // GARANTIR QUE TODAS AS CANAS ESTÃO CORTADAS

    setField("cut", true);


    $("dustLayer").replaceChildren();


    stage.classList.remove("working");

}


/* =========================================
   21. TRANSFERÊNCIA DA CANA

   PREENCHE A CARROCERIA PROGRESSIVAMENTE
========================================= */

function transferCane(duration) {

    const harvester = $("harvester");

    const transfer = $("caneTransfer");

    const load = $("truckLoad");


    if (reducedMotion()) {

        load.style.transform = "scaleY(1)";

        return Promise.resolve();

    }


    return new Promise((resolve, reject) => {

        let start = null;


        transfer.classList.add("active");

        harvester.classList.add("transferring");


        // COORDENADAS FIXAS DA TRANSFERÊNCIA

        const sourceX = 110 + 306 * 0.85;

        const sourceY = MACHINE_Y + 39 * 0.85;


        const targetX = 335 + 115 * 0.95;


        function frame(time) {

            try {

                if (start === null) {

                    start = time;

                }


                const progress = Math.min(

                    (time - start) / duration,

                    1

                );


                // AUMENTAR A CARGA DO CAMINHÃO

                load.style.transform =

                    `scaleY(${progress})`;


                // A CANA CAI MAIS ALTO
                // CONFORME A CARGA AUMENTA

                const targetY =

                    TRUCK_Y +

                    (125 - progress * 83) * 0.95;


                const controlX =

                    (sourceX + targetX) / 2;


                const controlY =

                    sourceY - 15;


                const path =

                    `M ${sourceX} ${sourceY} ` +

                    `Q ${controlX} ${controlY} ` +

                    `${targetX} ${targetY}`;


                $("caneStream").setAttribute(

                    "d",

                    path

                );


                $("caneStreamLight").setAttribute(

                    "d",

                    path

                );


                if (progress < 1) {

                    requestAnimationFrame(frame);

                } else {

                    transfer.classList.remove("active");

                    harvester.classList.remove("transferring");

                    resolve();

                }

            } catch (error) {

                transfer.classList.remove("active");

                harvester.classList.remove("transferring");

                reject(error);

            }

        }


        requestAnimationFrame(frame);

    });

}


/* =========================================
   22. ANIMAÇÃO 3

   CARREGAMENTO DO CAMINHÃO
========================================= */

async function loadCaneTruck() {

    const stage = $("stage");

    const harvester = $("harvester");

    const truck = $("caneTruck");


    // LIMPAR VEÍCULOS ANTERIORES

    hideVehicles();


    // O CANAVIAL CONTINUA CORTADO

    setField("cut", true);


    stage.classList.add("working");


    // POSIÇÕES DOS VEÍCULOS

    const harvesterPosition = 110;

    const truckPosition = 335;


    // CARROCERIA COMEÇA VAZIA

    $("truckLoad").style.transform = "scaleY(0)";


    /* =====================================
       PRIMEIRO: ENTRADA DA COLHEDORA
    ====================================== */

    $("status").textContent =
        "TRANSPORTE DA CANA";


    $("hint").textContent =
        "Posicionando a colhedora...";


await moveVehicle(
    harvester,
    1050,
    harvesterPosition,
    MACHINE_Y,
    800
);


    /* =====================================
       SEGUNDO: ENTRADA DO CAMINHÃO

       O caminhão entra de ré para posicionar
       a carreta sob a saída do elevador.
    ====================================== */

    $("hint").textContent =
        "Posicionando o caminhão canavieiro...";


    truck.classList.add("reversing");


    await moveVehicle(

        truck,

        1100,

        truckPosition,

        TRUCK_Y,

        TRUCK_ENTRY_DURATION

    );


    truck.classList.remove("reversing");


    /* =====================================
       TERCEIRO: CARREGAMENTO
    ====================================== */

    $("status").textContent =
        "CARREGANDO A CANA...";


    $("hint").textContent =
        "Transferindo a matéria-prima para o caminhão.";


    await transferCane(

        TRUCK_LOADING_DURATION

    );


    /* =====================================
       QUARTO: CARREGAMENTO CONCLUÍDO
    ====================================== */

    $("status").textContent =
        "CARREGAMENTO CONCLUÍDO";


    $("hint").textContent =
        "A cana está pronta para seguir até a indústria.";


    if (!reducedMotion()) {

        await sleep(200);

    }


    /* =====================================
       QUINTO: SAÍDA DO CAMINHÃO
    ====================================== */

    $("hint").textContent =
        "Transportando a cana para a indústria...";


    await moveVehicle(

        truck,

        truckPosition,

        1100,

        TRUCK_Y,

        TRUCK_EXIT_DURATION,

        (x) => {

            if (x < 1000) {

                vehicleDust(x + 40);

            }

        }

    );


    truck.classList.remove(

        "visible",

        "moving"

    );


    /* =====================================
       SEXTO: SAÍDA DA COLHEDORA
    ====================================== */

await moveVehicle(
    harvester,
    harvesterPosition,
    -320,
    MACHINE_Y,
    700
);


    // NENHUM VEÍCULO PERMANECE NO PALCO

    hideVehicles();


    // O CANAVIAL PERMANECE CORTADO

    setField("cut", true);


    stage.classList.remove("working");

}


/* =========================================
   23. EXIBIR PARTICIPANTE
========================================= */

function show(person) {

    $("ticket").textContent =

        "Matrícula " + person.id;


    $("winner").textContent =

        person.name;

}


/* =========================================
   24. ANIMAÇÃO DOS NOMES
========================================= */

async function animateNames(people, duration) {

    const start = performance.now();


    while (true) {

        const elapsed =

            performance.now() - start;


        if (elapsed >= duration) {

            break;

        }


        const temporaryPerson =

            people[random(people.length)];


        show(temporaryPerson);


        const progress = elapsed / duration;


        const delay =

            55 + Math.pow(progress, 2.5) * 300;


        await sleep(delay);

    }

}


/* =========================================
   25. COMEMORAÇÃO DO GANHADOR

   Esta função NÃO altera o canavial.
   Esta função NÃO movimenta veículos.
========================================= */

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


/* =========================================
   26. IDENTIFICAR ANIMAÇÃO DO SORTEIO

   0 = Crescimento
   1 = Colheita
   2 = Carregamento
========================================= */

function getCurrentAnimation() {

    return state.winners.length % 3;

}


/* =========================================
   27. FINALIZAR SORTEIO
========================================= */

function finishDraw(person) {

    state.winners.push({

        id: person.id,

        name: person.name,

        time: new Date().toISOString()

    });


    const saved = save();


    show(person);


    $("status").textContent =
        "PARABÉNS, VOCÊ GANHOU!";


    $("hint").textContent =

        available().length === 0

            ? "Todos os participantes foram sorteados!"

            : "Mais uma conquista para celebrar.";


    if (!saved) {

        $("hint").textContent +=

            " Atenção: resultado não salvo no navegador.";

    }


    $("announcement").textContent =

        "Ganhador: " +

        person.name +

        ", matrícula " +

        person.id;


    celebrate();


    render();

}


/* =========================================
   28. REALIZAR SORTEIO

   Esta função executa apenas UMA etapa
   agrícola por clique.
========================================= */

async function draw() {

    if (busy) {

        return;

    }


    const people = available();


    if (people.length === 0) {

        return;

    }


    const stage = $("stage");


    let chosen;


    try {

        chosen = people[

            random(people.length)

        ];

    } catch (error) {

        alert("Não foi possível iniciar o sorteio.");

        console.error(error);

        return;

    }


    // IDENTIFICAR A ETAPA ANTES DE REGISTRAR

    const animation = getCurrentAnimation();


    // BLOQUEAR TODOS OS CONTROLES

    busy = true;

    render();


    // LIMPAR APENAS A COMEMORAÇÃO ANTERIOR

    stage.classList.remove("celebrating");

    stage.classList.add("drawing");


    $("status").textContent = "SORTEANDO...";


    $("hint").textContent =
        "A próxima conquista pode ser sua.";


    try {

        /* =================================
           SORTEIO 1: CRESCIMENTO DA CANA
        ================================== */

        if (animation === 0) {

            resetScene();

            stage.classList.add("drawing");


            // ALTERNAR NOMES

            await animateNames(

                people,

                DRAW_DURATION

            );


            // REVELAR GANHADOR

            finishDraw(chosen);


            // FAZER A CANA CRESCER

            await growCane();

        }


        /* =================================
           SORTEIO 2: COLHEITA
        ================================== */

        else if (animation === 1) {

            // EXECUTAR A COLHEITA E O SORTEIO

            const results = await Promise.allSettled([

                harvestCane(),

                animateNames(

                    people,

                    reducedMotion()

                        ? DRAW_DURATION

                        : HARVEST_DURATION

                )

            ]);


            const error = results.find(

                result => result.status === "rejected"

            );


            if (error) {

                throw error.reason;

            }


            // REVELAR GANHADOR SOMENTE APÓS
            // A COLHEDORA SAIR COMPLETAMENTE

            finishDraw(chosen);

        }


        /* =================================
           SORTEIO 3: CAMINHÃO
        ================================== */

        else if (animation === 2) {

            const duration = reducedMotion()

                ? DRAW_DURATION

                : 800 +

                  TRUCK_ENTRY_DURATION +

                  TRUCK_LOADING_DURATION +

                  200 +

                  TRUCK_EXIT_DURATION +

                  700;


            const results = await Promise.allSettled([

                loadCaneTruck(),

                animateNames(

                    people,

                    duration

                )

            ]);


            const error = results.find(

                result => result.status === "rejected"

            );


            if (error) {

                throw error.reason;

            }


            // REVELAR GANHADOR APÓS O
            // CARREGAMENTO E A SAÍDA DOS VEÍCULOS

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

            "O último resultado salvo foi preservado."

        );

    } finally {

        // LIBERAR NOVO SORTEIO SOMENTE DEPOIS
        // QUE A ANIMAÇÃO TERMINAR

        busy = false;


        stage.classList.remove(

            "drawing",

            "working"

        );


        render();

    }

}


/* =========================================
   29. RESTAURAR TELA INICIAL
========================================= */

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


/* =========================================
   30. RESTAURAR CENÁRIO SALVO
========================================= */

function restoreScene() {

    idle();


    if (state.winners.length === 0) {

        return;

    }


    const lastWinner =

        state.winners[state.winners.length - 1];


    const lastAnimation =

        (state.winners.length - 1) % 3;


    // RESTAURAR ÚLTIMO GANHADOR

    show(lastWinner);


    $("status").textContent =
        "ÚLTIMO GANHADOR";


    $("hint").textContent =

        available().length > 0

            ? "Pronto para o próximo sorteio."

            : "Todos os participantes foram sorteados!";


    // RESTAURAR APENAS O ESTADO FINAL

    if (lastAnimation === 0) {

        setField("grown", true);

    } else {

        setField("cut", true);

    }


    celebrate();

}


/* =========================================
   31. REINICIAR SORTEIO
========================================= */

function resetDraw() {

    if (busy) {

        return;

    }


    const confirmed = confirm(

        "Deseja reiniciar o sorteio?\n\n" +

        "Todos os ganhadores voltarão para " +

        "a lista de participantes disponíveis."

    );


    if (!confirmed) {

        return;

    }


    state.winners = [];


    save();

    idle();

    render();

}


/* =========================================
   32. LIMPAR TODOS OS DADOS
========================================= */

function clearData() {

    if (busy) {

        return;

    }


    const confirmed = confirm(

        "Deseja excluir todos os participantes " +

        "e resultados?\n\n" +

        "Essa operação não poderá ser desfeita."

    );


    if (!confirmed) {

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


/* =========================================
   33. EXPORTAR RESULTADOS
========================================= */

function exportResults() {

    if (busy || state.winners.length === 0) {

        return;

    }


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


    const rows = state.winners.map(

        (person, index) => {

            return [

                index + 1,

                person.id,

                person.name,

                new Date(person.time)

                    .toLocaleString("pt-BR")

            ]

                .map(safe)

                .join(";");

        }

    );


    const csv =

        header + rows.join("\r\n");


    const blob = new Blob(

        [csv],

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


    setTimeout(() => {

        URL.revokeObjectURL(url);

    }, 1000);

}


/* =========================================
   34. MODO TELÃO
========================================= */

function updatePresentation() {

    document.body.classList.toggle(

        "presentation",

        presentationMode

    );


    $("present").textContent =

        presentationMode

            ? "Sair do telão"

            : "Modo telão";

}


/* ATIVAR MODO TELÃO */

async function enablePresentation() {

    if (presentationChanging) {

        return;

    }


    presentationChanging = true;

    presentationMode = true;


    updatePresentation();


    window.scrollTo(0, 0);


    try {

        const page = document.documentElement;


        if (

            typeof page.requestFullscreen === "function" &&

            !document.fullscreenElement

        ) {

            await page.requestFullscreen();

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


/* DESATIVAR MODO TELÃO */

async function disablePresentation() {

    if (presentationChanging) {

        return;

    }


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


/* ALTERNAR MODO TELÃO */

function togglePresentation() {

    if (presentationMode) {

        disablePresentation();

    } else {

        enablePresentation();

    }

}


/* DETECTAR SAÍDA DA TELA CHEIA */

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


/* =========================================
   35. ATALHOS DO TECLADO
========================================= */

document.addEventListener(

    "keydown",

    event => {

        if (event.repeat) {

            return;

        }


        // F8 - MODO TELÃO

        if (event.key === "F8") {

            event.preventDefault();

            togglePresentation();

        }


        // ESC - SAIR DO MODO TELÃO

        if (

            event.key === "Escape" &&

            presentationMode

        ) {

            disablePresentation();

        }


        // VERIFICAR SE O USUÁRIO ESTÁ DIGITANDO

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


/* =========================================
   36. REGISTRAR EVENTOS
========================================= */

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


/* =========================================
   37. INICIALIZAR SISTEMA
========================================= */

function initialize() {

    // RECUPERAR DADOS

    load();


    // CONSTRUIR CANAVIAL

    createField();


    // CONSTRUIR RODAS DO CAMINHÃO

    createTruckWheels();


    // REGISTRAR EVENTOS

    registerEvents();


    // RESTAURAR CENÁRIO

    restoreScene();


    // ATUALIZAR INTERFACE

    render();


    console.log(

        "Central de Sorteios - Usina Ester"

    );


    console.log(

        "Sistema inicializado com sucesso."

    );


    console.log(

        "Participantes: " + state.people.length

    );

}


initialize();
