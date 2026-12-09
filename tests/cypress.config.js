const { defineConfig } = require("cypress");

module.exports = defineConfig({

    video: false,

    screenshotOnRunFailure: true,

    defaultCommandTimeout: 10000,

    retries: 0,

    e2e: {

        baseUrl: "http://127.0.0.1:5500/index.html",

        specPattern: "cypress/e2e/**/*.cy.js",

        supportFile: false,

        testIsolation: true

    }

});