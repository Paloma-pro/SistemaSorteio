
describe("Funcionalidade: Central de Sorteios - Ester", () => {

    const KEY = "ester-sorteio-v1";

    const PARTICIPANTES = [
        { id: "000001", name: "João da Silva" },
        { id: "000002", name: "Maria Oliveira" },
        { id: "000003", name: "Pedro Santos" },
        { id: "000004", name: "Ana Ferreira" },
        { id: "000005", name: "Carlos Almeida" },
    ];


    // PREPARAÇÃO DOS TESTES


    beforeEach(() => {

        cy.visit("http://127.0.0.1:5500/index.html", {

            onBeforeLoad(win) {

                win.localStorage.removeItem(KEY);

            }

        });

    });


    // =====================================
    // FUNÇÕES AUXILIARES
    // =====================================

    function cadastrarParticipantes(
        participantes = PARTICIPANTES
    ) {

        const texto = participantes.map(p =>

            `${p.id};${p.name}`

        ).join("\n");


        cy.get("#source")
            .should("be.visible")
            .clear()
            .type(texto, { delay: 0 });


        cy.get("#add")
            .should("be.enabled")
            .click();

    }


    function obterDados() {

        return cy.window().then(win => {

            const dados = JSON.parse(

                win.localStorage.getItem(KEY)

            );

            expect(dados).to.not.be.null;

            return dados;

        });

    }


    function realizarSorteio() {

        cy.get("#draw")
            .should("be.enabled")
            .click();


        // Aguarda a conclusão da animação

        cy.get("#draw", { timeout: 30000 })
            .should(($botao) => {

                expect($botao.text())
                    .to.not.equal("Sorteando...");

            });

    }


    function validarIndicadores(
        total,
        disponiveis,
        ganhadores
    ) {

        cy.get("#total")
            .should("have.text", String(total));

        cy.get("#remaining")
            .should("have.text", String(disponiveis));

        cy.get("#count")
            .should("have.text", String(ganhadores));

    }


    // =====================================
    // CT01 - CADASTRAR PARTICIPANTES
    // =====================================

    it("CT01 - Deve cadastrar os participantes corretamente", () => {

        cadastrarParticipantes();

        validarIndicadores(5, 5, 0);


        obterDados().then(dados => {

            expect(dados.people)
                .to.have.length(5);

            expect(dados.winners)
                .to.have.length(0);

        });

    });


    // =====================================
    // CT02 - IMPEDIR DUPLICIDADES
    // =====================================

    it("CT02 - Não deve cadastrar matrículas duplicadas", () => {

        cadastrarParticipantes();

        cadastrarParticipantes();

        validarIndicadores(5, 5, 0);


        obterDados().then(dados => {

            const matriculas = dados.people.map(

                p => p.id

            );

            expect(new Set(matriculas).size)
                .to.equal(5);

            expect(dados.people)
                .to.have.length(5);

        });

    });


    // =====================================
    // CT03 - REALIZAR UM SORTEIO
    // =====================================

    it("CT03 - Deve realizar um sorteio e registrar o ganhador", () => {

        cadastrarParticipantes();

        realizarSorteio();

        validarIndicadores(5, 4, 1);


        obterDados().then(dados => {

            expect(dados.winners)
                .to.have.length(1);


            const ganhador = dados.winners[0];


            const participante = dados.people.find(

                p => p.id === ganhador.id

            );


            expect(participante).to.exist;

            expect(ganhador.name)
                .to.equal(participante.name);


            cy.get("#winner")
                .should("have.text", ganhador.name);


            cy.get("#ticket")
                .should(
                    "have.text",
                    `Matrícula ${ganhador.id}`
                );


            cy.get("#history .entry")
                .should("have.length", 1);

        });

    });


    // =====================================
    // CT04 - SORTEAR SEM REPETIÇÃO
    // =====================================

    it("CT04 - Não deve repetir ganhadores na mesma rodada", () => {

        cadastrarParticipantes();


        for (let i = 1; i <= 4; i++) {

            realizarSorteio();

            validarIndicadores(5, 5 - i, i);

        }


        obterDados().then(dados => {

            const matriculas = dados.winners.map(

                p => p.id

            );


            expect(matriculas)
                .to.have.length(4);


            expect(
                new Set(matriculas).size,
                "Quantidade de ganhadores únicos"
            ).to.equal(4);

        });

    });


    // =====================================
    // CT05 - SORTEAR TODOS OS PARTICIPANTES
    // =====================================

    it("CT05 - Deve bloquear o sorteio quando não houver participantes", () => {

        cadastrarParticipantes();


        for (let i = 1; i <= 5; i++) {

            realizarSorteio();

        }


        validarIndicadores(5, 0, 5);


        cy.get("#draw")
            .should("be.disabled")
            .and("have.text", "Sorteio concluído");


        obterDados().then(dados => {

            const matriculas = dados.winners.map(

                p => p.id

            );


            expect(new Set(matriculas).size)
                .to.equal(5);

        });

    });


    // =====================================
    // CT06 - REINICIAR SORTEIO
    // =====================================

    it("CT06 - Deve disponibilizar os participantes novamente ao reiniciar", () => {

        cadastrarParticipantes();

        realizarSorteio();

        realizarSorteio();


        validarIndicadores(5, 3, 2);


        cy.on("window:confirm", () => true);


        cy.get("#reset")
            .should("be.enabled")
            .click();


        validarIndicadores(5, 5, 0);


        obterDados().then(dados => {

            expect(dados.people)
                .to.have.length(5);

            expect(dados.winners)
                .to.have.length(0);

        });


        cy.get("#draw")
            .should("be.enabled");

    });


    // =====================================
    // CT07 - PERSISTÊNCIA DOS RESULTADOS
    // =====================================

    it("CT07 - Deve preservar os resultados após atualizar a página", () => {

        cadastrarParticipantes();

        realizarSorteio();

        realizarSorteio();


        obterDados().then(dados => {

            const ganhadoresAnteriores =

                dados.winners.map(p => p.id);


            cy.reload();


            validarIndicadores(5, 3, 2);


            obterDados().then(novosDados => {

                const ganhadoresAtuais =

                    novosDados.winners.map(p => p.id);


                expect(ganhadoresAtuais)
                    .to.deep.equal(ganhadoresAnteriores);

            });

        });

    });


    // =====================================
    // CT08 - LIMPAR TODOS OS DADOS
    // =====================================

    it("CT08 - Deve excluir participantes e ganhadores ao limpar os dados", () => {

        cadastrarParticipantes();

        realizarSorteio();


        cy.on("window:confirm", () => true);


        cy.get("#clear")
            .should("be.enabled")
            .click();


        validarIndicadores(0, 0, 0);


        obterDados().then(dados => {

            expect(dados.people)
                .to.have.length(0);

            expect(dados.winners)
                .to.have.length(0);

        });


        cy.get("#draw")
            .should("be.disabled");

    });

});
