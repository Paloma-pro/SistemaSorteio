
describe("Funcionalidade: Aleatoriedade do sorteio", () => {

    const X = 100; // Quantidade de participantes
    const Y = 20;  // Quantidade de ganhadores

    const KEY = "ester-sorteio-v1";


    beforeEach(() => {

        const participantes = Array.from(
            { length: X },
            (_, index) => ({

                id: String(index + 1).padStart(6, "0"),

                name: `Participante ${index + 1}`

            })
        );


        cy.visit("http://127.0.0.1:5500/index.html", {

            onBeforeLoad(win) {

                win.localStorage.setItem(

                    KEY,

                    JSON.stringify({

                        people: participantes,

                        winners: []

                    })

                );

            }

        });

    });


    it(`Deve sortear ${Y} ganhadores entre ${X} participantes`, () => {

        // Validar quantidade inicial de participantes

        cy.get("#total")
            .should("have.text", String(X));

        cy.get("#remaining")
            .should("have.text", String(X));

        cy.get("#count")
            .should("have.text", "0");


        // Realizar os sorteios

        for (let i = 1; i <= Y; i++) {

            cy.log(`Sorteio ${i} de ${Y}`);

            cy.get("#draw")
                .should("be.enabled")
                .click();


            // Aguardar a conclusão da animação

            cy.get("#draw", { timeout: 30000 })
                .should("be.enabled");


            // Validar os indicadores

            cy.get("#count")
                .should("have.text", String(i));

            cy.get("#remaining")
                .should("have.text", String(X - i));

        }


        // Validar histórico de ganhadores

        cy.get("#history .entry")
            .should("have.length", Y);


        // Verificar se existem ganhadores repetidos

        cy.window().then(win => {

            const dados = JSON.parse(
                win.localStorage.getItem(KEY)
            );

            const matriculas = dados.winners.map(
                participante => participante.id
            );

            expect(matriculas.length)
                .to.equal(Y);

            expect(new Set(matriculas).size)
                .to.equal(Y);

        });


        // Garantir que a exportação está disponível

        cy.get("#export")
            .should("be.enabled");

    });

});
