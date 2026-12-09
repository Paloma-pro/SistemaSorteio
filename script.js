
"use strict";


/* =========================================
   CONFIGURAÇÕES DO SISTEMA
========================================= */

const $ = id => document.getElementById(id);


// Chave de armazenamento local

const KEY = "ester-sorteio-v1";


// Duração do primeiro sorteio

const DRAW_DURATION = 3200;


// Tempo de passagem da colhedora

const HARVEST_DURATION = 5200;


// Quantidade de pés de cana em cada lado

const CANES_PER_SIDE = 7;


// Tempo de crescimento das canas

const GROW_DURATION = 1800;


// Controle do sistema

let busy = false;

let presentationMode = false;

let presentationChanging = false;

let enteredFullscreen = false;


// Dados do sistema

let state = {
    people: [],
    winners: []
};


/* =========================================
   FUNÇÕES AUXILIARES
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


/* =========================================
   RECUPERAR DADOS SALVOS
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

            state = {

                people: saved.people,

                winners: saved.winners

            };

        }

    } catch (error) {

        console.error(
            "Erro ao recuperar os dados:",
            error
        );

    }

}


/* =========================================
   SALVAR DADOS
========================================= */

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
   PARTICIPANTES DISPONÍVEIS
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
   CRIAR REGISTRO VISUAL
========================================= */

function entry(person, index) {

    const element =
        document.createElement("div");

    element.className = "entry";


    const number =
        document.createElement("span");

    number.className = "num";

    number.textContent = index;


    const details =
        document.createElement("div");

    details.className = "entry-details";


    const name =
        document.createElement("strong");

    name.textContent = person.name;


    const registration =
        document.createElement("small");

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


/* =========================================
   MENSAGEM DE LISTA VAZIA
========================================= */

function emptyMessage(text) {

    const element =
        document.createElement("div");

    element.className = "empty-message";

    element.textContent = text;

    return element;

}


/* =========================================
   ATUALIZAR INTERFACE
========================================= */

function render() {

    const availablePeople = available();


    // Indicadores

    $("total").textContent =
        state.people.length;

    $("remaining").textContent =
        availablePeople.length;

    $("count").textContent =
        state.winners.length;


    // Controle do botão de sorteio

    $("draw").disabled =
        busy || availablePeople.length === 0;


    if (busy) {

        $("draw").textContent =
            "Sorteando...";

    } else if (
        availablePeople.length === 0 &&
        state.people.length > 0
    ) {

        $("draw").textContent =
            "Sorteio concluído";

    } else if (state.winners.length > 0) {

        $("draw").textContent =
            "Sortear próximo participante";

    } else {

        $("draw").textContent =
            "Sortear participante";

    }


    // Bloquear alterações durante o sorteio

    const controls = [

        "add",

        "import",

        "reset",

        "clear"

    ];

    for (const id of controls) {

        $(id).disabled = busy;

    }

    $("export").disabled =
        busy || state.winners.length === 0;


    // Histórico dos ganhadores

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


    // Pesquisa de participantes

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


    // Limitar registros visíveis

    if (filtered.length > 150) {

        list.append(

            emptyMessage(

                "Exibindo 150 de " +

                filtered.length +

                " participantes. Utilize a busca."

            )

        );

    }


    // Mensagem inicial

    if (!busy && state.winners.length === 0) {

        $("hint").textContent =

            availablePeople.length > 0

                ? "Tudo pronto. Boa sorte a todos!"

                : "Cadastre os participantes para começar.";

    }

}


/* =========================================
   INTERPRETAR LINHAS CSV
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
   IMPORTAR PARTICIPANTES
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


        // Identificar separador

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


        // Ignorar cabeçalhos

        if (

            /^(matr[ií]cula|registro|codigo|código)$/i.test(id || "") &&

            /nome/i.test(name || "")

        ) {

            continue;

        }


        // Validar dados

        if (
            !id ||
            !name ||
            parts.length !== 2
        ) {

            invalid++;

            continue;

        }


        // Verificar duplicidade

        if (existing.has(id)) {

            duplicates++;

            continue;

        }


        // Adicionar participante

        existing.add(id);

        state.people.push({

            id: id,

            name: name

        });

        added++;

    }


    // Resultado da importação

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
   IMPORTAR ARQUIVO
========================================= */

async function importFile(event) {

    const file = event.target.files[0];

    if (!file) {

        return;

    }


    try {

        let text = await file.text();


        // Corrigir possíveis problemas
        // de acentuação do Windows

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
   GERAÇÃO DE NÚMEROS ALEATÓRIOS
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
   GERAR SVG DE UM PÉ DE CANA
========================================= */

function createCaneSVG(index) {

    // Tonalidades diferentes para o canavial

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

        <svg
            viewBox="0 0 120 320"
            preserveAspectRatio="xMidYMax meet"
            xmlns="http://www.w3.org/2000/svg"
        >

            <!-- CAULE -->

            <path
                d="
                    M53 320
                    Q52 220 55 120
                    L58 25
                    H70
                    L67 120
                    Q64 220 65 320
                    Z
                "
                fill="${stalkColor}"
            />


            <!-- SOMBRA DO CAULE -->

            <path
                d="
                    M54 320
                    Q53 220 56 120
                    L59 25
                    H62
                    L60 120
                    Q57 220 58 320
                    Z
                "
                fill="#456C35"
                opacity="0.55"
            />


            <!-- DIVISÕES DA CANA -->

            <path
                d="
                    M57 48 H69
                    M56 88 H68
                    M55 128 H67
                    M54 168 H66
                    M53 208 H65
                    M53 248 H65
                    M53 288 H65
                "
                fill="none"
                stroke="#D2DE9A"
                stroke-width="3"
            />


            <!-- FOLHAS DO LADO ESQUERDO -->

            <g class="cane-leaves">

                <path
                    d="
                        M63 45
                        Q30 -5 2 16
                        Q30 22 63 66
                        Z
                    "
                    fill="${leafColor}"
                />

                <path
                    d="
                        M61 100
                        Q19 42 0 68
                        Q30 77 61 120
                        Z
                    "
                    fill="#719B46"
                />

                <path
                    d="
                        M60 162
                        Q18 108 1 131
                        Q32 141 60 180
                        Z
                    "
                    fill="${leafColor}"
                />

                <path
                    d="
                        M59 220
                        Q14 169 3 194
                        Q29 201 59 238
                        Z
                    "
                    fill="#62873E"
                />


                <!-- NERVURAS -->

                <path
                    d="
                        M63 52 Q32 24 8 18
                        M61 108 Q30 81 7 71
                        M60 170 Q31 145 8 134
                    "
                    fill="none"
                    stroke="#D5E4A0"
                    stroke-width="0.9"
                    opacity="0.55"
                />

            </g>


            <!-- FOLHAS DO LADO DIREITO -->

            <g class="cane-leaves">

                <path
                    d="
                        M65 60
                        Q98 2 120 24
                        Q94 38 65 81
                        Z
                    "
                    fill="${leafLight}"
                />

                <path
                    d="
                        M63 120
                        Q106 61 120 88
                        Q88 101 63 139
                        Z
                    "
                    fill="#8CAF58"
                />

                <path
                    d="
                        M62 180
                        Q102 123 119 147
                        Q89 157 62 200
                        Z
                    "
                    fill="${leafLight}"
                />

                <path
                    d="
                        M61 242
                        Q95 190 117 211
                        Q89 223 61 260
                        Z
                    "
                    fill="#719B46"
                />


                <!-- NERVURAS -->

                <path
                    d="
                        M65 68 Q94 38 115 26
                        M63 128 Q93 100 115 91
                        M62 188 Q93 160 115 150
                    "
                    fill="none"
                    stroke="#D5E4A0"
                    stroke-width="0.9"
                    opacity="0.55"
                />

            </g>

        </svg>

    `;

}


/* =========================================
   CRIAR CANAVIAL
========================================= */

function createField() {

    const field = $("caneField");

    field.replaceChildren();


    const heights = [

        62,

        78,

        70,

        85,

        56,

        74,

        48

    ];


    for (let side = 0; side < 2; side++) {

        for (let i = 0; i < CANES_PER_SIDE; i++) {

            const index = side * CANES_PER_SIDE + i;


            const plant =
                document.createElement("div");

            plant.className = "cane-plant";


            // Distribuir as canas nas laterais

            const spacing =

                22 / Math.max(1, CANES_PER_SIDE - 1);


            const position = side === 0

                ? -5 + i * spacing

                : 83 + i * spacing;


            // Diferentes alturas

            const height =

                heights[i % heights.length];


            // Diferentes larguras

            const width =

                12 + (i % 3) * 1.5;


            // Pequeno atraso entre crescimentos

            const delay =

                (i % 5) * 0.13;


            // Configurar posição

            plant.style.setProperty(

                "--plant-x",

                `${position}%`

            );


            // Configurar altura

            plant.style.setProperty(

                "--plant-height",

                `${height}%`

            );


            // Configurar largura

            plant.style.setProperty(

                "--plant-width",

                `${width}%`

            );


            // Configurar atraso de crescimento

            plant.style.setProperty(

                "--grow-delay",

                `${delay}s`

            );


            // Configurar intensidade das plantas

            plant.style.setProperty(

                "--plant-opacity",

                i % 2 === 0 ? "0.85" : "0.98"

            );


            // Configurar vento

            plant.style.setProperty(

                "--wind-duration",

                `${2.5 + (i % 4) * 0.35}s`

            );


            plant.style.setProperty(

                "--wind-delay",

                `${-(i * 0.4)}s`

            );


            // Criar desenho SVG

            plant.innerHTML = createCaneSVG(index);


            field.appendChild(plant);

        }

    }

}


/* =========================================
   EXIBIR PARTICIPANTE
========================================= */

function show(person) {

    $("ticket").textContent =
        "Matrícula " + person.id;

    $("winner").textContent =
        person.name;

}


/* =========================================
   LIMPAR EFEITOS
========================================= */

function clearCelebration() {

    const stage = $("stage");


    stage.classList.add("field-reset");


    stage.classList.remove(

        "celebrating",

        "drawing",

        "harvesting"

    );


    // Restaurar canas cortadas

    stage.querySelectorAll(".harvested")

        .forEach(plant => {

            plant.classList.remove("harvested");

        });


    // Restaurar colhedora

    $("harvester").style.transform = "";


    // Remover poeira

    $("dustLayer").replaceChildren();


    // Atualizar navegador

    void stage.offsetWidth;


    stage.classList.remove("field-reset");

}


/* =========================================
   INICIAR COMEMORAÇÃO
========================================= */

function celebrate() {

    clearCelebration();


    const stage = $("stage");


    // Forçar atualização visual

    void stage.offsetWidth;


    // Crescimento do canavial e iluminação

    stage.classList.add("celebrating");

}


/* =========================================
   RESTAURAR TELA INICIAL
========================================= */

function idle() {

    clearCelebration();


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
   GERAR POEIRA DA COLHEITA
========================================= */

function createDust(x) {

    if (reducedMotion()) {

        return;

    }


    const layer = $("dustLayer");

    const particle =
        document.createElement("div");


    particle.className = "dust-particle";


    const size =

        9 + Math.random() * 16;


    particle.style.width =
        `${size}px`;

    particle.style.height =
        `${size}px`;


    particle.style.left =
        `${x}px`;


    particle.style.bottom =

        `${3 + Math.random() * 12}px`;


    particle.style.setProperty(

        "--dust-x",

        `${20 + Math.random() * 35}px`

    );


    layer.appendChild(particle);


    // Remover automaticamente

    particle.addEventListener(

        "animationend",

        () => particle.remove(),

        { once: true }

    );

}


/* =========================================
   COLHEITA DA CANA-DE-AÇÚCAR
========================================= */

async function harvest() {

    const stage = $("stage");

    const harvester = $("harvester");


    // Aguardar o crescimento das canas

    if (!reducedMotion()) {

        await sleep(200);

    }


    stage.classList.add("harvesting");

    stage.classList.remove(

        "celebrating",

        "drawing"

    );


    // Mensagens durante a colheita

    $("status").textContent =
        "COLHENDO CONQUISTAS...";

    $("hint").textContent =
        "Uma nova conquista está por vir.";


    const plants = Array.from(

        $("caneField").querySelectorAll(
            ".cane-plant"
        )

    );


    // Respeitar preferência de movimento

    if (reducedMotion()) {

        clearCelebration();

        return;

    }


    return new Promise((resolve, reject) => {

        let start = null;

        let lastDust = 0;


        function frame(time) {

            try {

                if (start === null) {

                    start = time;

                }


                // Progresso da colheita

                const elapsed = time - start;

                const progress = Math.min(

                    elapsed / HARVEST_DURATION,

                    1

                );


                // Dimensões atualizadas

                const stageWidth =
                    stage.clientWidth;

                const machineWidth =
                    harvester.offsetWidth;


                // Máquina começa à direita

                const initialX =
                    stageWidth + 30;


                // Máquina termina à esquerda

                const finalX =
                    -machineWidth - 30;


                // Deslocamento linear

                const currentX =

                    initialX +

                    (finalX - initialX) * progress;


                harvester.style.transform =

                    `translateX(${currentX}px)`;


                // Localizar disco de corte

                const blade =

                    harvester.querySelector(
                        ".harvester-blade"
                    );


                const bladeRect =

                    blade.getBoundingClientRect();


                const cuttingPosition =

                    bladeRect.left +

                    bladeRect.width / 2;


                /* =============================
                   CORTE INDIVIDUAL DAS CANAS
                ============================== */

                for (const plant of plants) {

                    if (

                        plant.classList.contains(
                            "harvested"
                        )

                    ) {

                        continue;

                    }


                    const plantRect =

                        plant.getBoundingClientRect();


                    const plantCenter =

                        plantRect.left +

                        plantRect.width / 2;


                    // Cortar quando o disco
                    // alcançar o centro da cana

                    if (

                        cuttingPosition <= plantCenter

                    ) {

                        plant.classList.add(
                            "harvested"
                        );


                        // Poeira adicional no corte

                        createDust(

                            currentX +

                            machineWidth * 0.08

                        );

                    }

                }


                /* =============================
                   POEIRA DAS ESTEIRAS
                ============================== */

                if (

                    time - lastDust > 110 &&

                    currentX > -machineWidth &&

                    currentX < stageWidth

                ) {

                    createDust(

                        currentX +

                        machineWidth * 0.65

                    );

                    lastDust = time;

                }


                /* =============================
                   CONTINUAR COLHEITA
                ============================== */

                if (progress < 1) {

                    requestAnimationFrame(frame);

                } else {

                    // Restaurar o campo

                    clearCelebration();

                    resolve();

                }

            } catch (error) {

                reject(error);

            }

        }


        // Posicionar a colhedora fora do palco

        harvester.style.transform =

            `translateX(${stage.clientWidth + 30}px)`;


        requestAnimationFrame(frame);

    });

}


/* =========================================
   ANIMAÇÃO DOS NOMES
========================================= */

function animateNames(people, duration) {

    return new Promise((resolve, reject) => {

        const start = performance.now();


        function tick() {

            try {

                const elapsed =

                    performance.now() - start;


                if (elapsed >= duration) {

                    resolve();

                    return;

                }


                // Mostrar participante temporário

                const temporaryPerson =

                    people[random(people.length)];


                show(temporaryPerson);


                // Desaceleração progressiva

                const progress = elapsed / duration;


                const delay =

                    55 + Math.pow(progress, 2.5) * 300;


                setTimeout(tick, delay);

            } catch (error) {

                reject(error);

            }

        }

        tick();

    });

}


/* =========================================
   REALIZAR SORTEIO
========================================= */

async function draw() {

    if (busy) {

        return;

    }


    const availablePeople = available();


    if (availablePeople.length === 0) {

        return;

    }


    const stage = $("stage");


    // Identificar comemoração anterior

    const hasCelebration =

        stage.classList.contains(
            "celebrating"
        );


    // Selecionar ganhador de forma aleatória

    let chosen;


    try {

        chosen = availablePeople[

            random(availablePeople.length)

        ];

    } catch (error) {

        console.error(error);

        alert(
            "Não foi possível iniciar o sorteio."
        );

        return;

    }


    // Bloquear comandos

    busy = true;

    render();


    try {

        /* =================================
           PRIMEIRO SORTEIO
        ================================== */

        if (!hasCelebration) {

            clearCelebration();

            stage.classList.add("drawing");


            $("status").textContent =
                "SORTEANDO...";

            $("hint").textContent =
                "A próxima conquista pode ser sua.";


            await animateNames(

                availablePeople,

                DRAW_DURATION

            );

        } else {

            /* =============================
               SORTEIOS SEGUINTES
            ============================== */

            const duration = reducedMotion()

                ? DRAW_DURATION

                : HARVEST_DURATION + 200;


            // Executar a colheita e os nomes
            // simultaneamente

            const results = await Promise.allSettled([

                harvest(),

                animateNames(
                    availablePeople,
                    duration
                )

            ]);


            const failure = results.find(

                result => result.status === "rejected"

            );


            if (failure) {

                throw failure.reason;

            }

        }


        // Revelar o novo ganhador

        finishDraw(chosen);

    } catch (error) {

        console.error(

            "Erro durante o sorteio:",

            error

        );

        busy = false;

        idle();

        render();

        alert(

            "Ocorreu um erro durante o sorteio."

        );

    }

}


/* =========================================
   FINALIZAR SORTEIO
========================================= */

function finishDraw(person) {

    // Registrar ganhador

    state.winners.push({

        id: person.id,

        name: person.name,

        time: new Date().toISOString()

    });


    // Salvar resultado

    const saved = save();


    // Mostrar ganhador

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


    // Anúncio para leitores de tela

    $("announcement").textContent =

        "Ganhador: " +

        person.name +

        ", matrícula " +

        person.id;


    // Atualizar interface

    busy = false;

    render();


    // Crescimento do novo canavial

    celebrate();

}


/* =========================================
   REINICIAR SORTEIO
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
   LIMPAR TODOS OS DADOS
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
   EXPORTAR RESULTADOS EM CSV
========================================= */

function exportResults() {

    if (busy || state.winners.length === 0) {

        return;

    }


    function safe(value) {

        value = String(value);


        // Impedir execução de fórmulas no Excel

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


    const csv = header + rows.join("\r\n");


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
   MODO TELÃO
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


/* =========================================
   ATIVAR MODO TELÃO
========================================= */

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

            enteredFullscreen = true;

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


/* =========================================
   DESATIVAR MODO TELÃO
========================================= */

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


/* =========================================
   ALTERNAR MODO TELÃO
========================================= */

function togglePresentation() {

    if (presentationMode) {

        disablePresentation();

    } else {

        enablePresentation();

    }

}


/* =========================================
   DETECTAR SAÍDA DA TELA CHEIA
========================================= */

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
   ATALHOS DO TECLADO
========================================= */

document.addEventListener(

    "keydown",

    event => {

        if (event.repeat) {

            return;

        }


        // F8 - Modo telão

        if (event.key === "F8") {

            event.preventDefault();

            togglePresentation();

        }


        // ESC - Sair do modo telão

        if (

            event.key === "Escape" &&

            presentationMode

        ) {

            disablePresentation();

        }


        // Verificar se está digitando

        const editing = [

            "INPUT",

            "TEXTAREA",

            "BUTTON",

            "SELECT"

        ].includes(

            document.activeElement?.tagName

        );


        // Espaço - Sortear no modo telão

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
   REGISTRAR EVENTOS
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
   INICIALIZAR SISTEMA
========================================= */

function initialize() {

    // Recuperar dados

    load();


    // Construir o canavial

    createField();


    // Registrar eventos

    registerEvents();


    // Atualizar interface

    render();


    // Restaurar último ganhador

    if (state.winners.length > 0) {

        const lastWinner =

            state.winners[state.winners.length - 1];


        show(lastWinner);


        $("status").textContent =
            "ÚLTIMO GANHADOR";


        $("hint").textContent =

            available().length > 0

                ? "Pronto para o próximo sorteio."

                : "Todos os participantes foram sorteados!";


        celebrate();

    }


    console.log(

        "===================================="

    );

    console.log(

        "CENTRAL DE SORTEIOS - USINA ESTER"

    );

    console.log(

        "Sistema inicializado com sucesso."

    );

    console.log(

        "Participantes: " + state.people.length

    );

    console.log(

        "===================================="

    );

}


initialize();
