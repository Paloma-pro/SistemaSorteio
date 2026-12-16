
<div align="center">

  <h1>🌱 Central de Sorteios | Usina Ester</h1>

  <p><strong>Tecnologia, transparência e celebração de pessoas.</strong></p>

  <p>
    Sistema de sorteios desenvolvido para eventos internos da empresa,
    com uma experiência visual inspirada no ciclo da cana-de-açúcar.
  </p>

  <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white">
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black">
  <img src="https://img.shields.io/badge/SVG-Animações-FFB13B?style=for-the-badge&logo=svg&logoColor=white">
  <img src="https://img.shields.io/badge/Uso-Interno-343F78?style=for-the-badge">

  <p>
    <a href="#-sobre-o-projeto">Sobre</a> •
    <a href="#-funcionalidades">Funcionalidades</a> •
    <a href="#-ciclo-da-cana">Animações</a> •
    <a href="#-como-executar">Como executar</a> •
    <a href="#-lógica-do-sorteio">Lógica do sorteio</a>
  </p>

</div>

---

## 📖 Sobre o projeto

A **Central de Sorteios** foi desenvolvida com o objetivo de tornar os
sorteios realizados nos eventos internos da Usina Ester mais organizados,
dinâmicos, transparentes e interativos.

O sistema centraliza o gerenciamento de participantes, o controle de
prêmios e a realização dos sorteios em uma única aplicação, oferecendo
uma experiência visual personalizada e alinhada à identidade da empresa.

Seu principal diferencial é a utilização de animações que representam
as etapas do processo produtivo da usina, conectando a tecnologia
à realidade dos colaboradores.

---

## ✨ Funcionalidades

| Funcionalidade | Descrição |
|---|---|
| 👥 Cadastro de participantes | Importação de matrícula, nome completo e setor. |
| 📂 Importação de arquivos | Compatibilidade com arquivos CSV, TXT e dados copiados do Excel. |
| 🎁 Gestão de prêmios | Cadastro, edição de quantidades e controle automático de estoque. |
| 🎲 Sorteio individual | Seleção de um participante por rodada. |
| 🏆 Sorteio em lote | Seleção de múltiplos ganhadores em uma única rodada. |
| 🔒 Controle de duplicidades | Impede cadastros duplicados por matrícula e sorteios repetidos de um mesmo participante. |
| 🎬 Animações temáticas | Representação das etapas do processo produtivo da usina. |
| ⏳ Revelação progressiva | Apresentação dos ganhadores de forma gradual nos sorteios em lote. |
| 📺 Modo telão | Interface otimizada para apresentações em eventos. |
| 🔎 Busca inteligente | Pesquisa por nome, matrícula, setor e prêmio. |
| 📋 Histórico | Registro dos participantes sorteados e respectivos prêmios. |
| 💾 Persistência de dados | Armazenamento local no navegador. |
| 📊 Exportação | Geração de arquivo CSV contendo os resultados dos sorteios. |

---

## 🌾 Ciclo da cana

O sistema conta com **11 animações personalizadas**, desenvolvidas em SVG
e JavaScript, que representam diferentes etapas da produção
sucroenergética.

| Etapa | Processo |
|:---:|---|
| 01 | 🌱 Crescimento da cana-de-açúcar |
| 02 | 🚜 Colheita mecanizada |
| 03 | 🚛 Carregamento e transporte da cana |
| 04 | ⚖️ Pesagem e coleta de amostra |
| 05 | 🏗️ Descarga por tombamento lateral |
| 06 | ⚙️ Extração do caldo |
| 07 | ♨️ Evaporação e concentração |
| 08 | 💎 Cristalização e centrifugação |
| 09 | 📦 Secagem e ensacamento do açúcar |
| 10 | 🧪 Fermentação e destilação |
| 11 | ⚡ Cogeração de energia |

A cada rodada de sorteio, uma nova etapa é apresentada.

Ao finalizar todas as etapas, o ciclo é reiniciado automaticamente.

---

## 📺 Modo telão

O modo telão foi desenvolvido especialmente para a apresentação
dos sorteios durante eventos corporativos.

### Características

- Interface em tela cheia;
- Identidade visual personalizada;
- Indicadores de participação;
- Destaque para os participantes sorteados;
- Animações do processo produtivo;
- Histórico de ganhadores;
- Exibição dos prêmios disponíveis;
- Atualização automática de estoque;
- Revelação progressiva de ganhadores;
- Paginação dos resultados em grandes sorteios;
- Ocultação dos controles administrativos.

Durante a realização do sorteio, os elementos desnecessários são
ocultados para proporcionar uma experiência visual mais limpa e imersiva.

---

## 🛠️ Tecnologias utilizadas

| Tecnologia | Aplicação |
|---|---|
| HTML5 | Estrutura da aplicação |
| CSS3 | Estilização, responsividade e transições |
| JavaScript | Lógica de negócio e gerenciamento de dados |
| SVG | Desenvolvimento das animações |
| Web Crypto API | Geração de números aleatórios |
| LocalStorage | Persistência local dos dados |
| Node.js | Ambiente de execução dos testes automatizados |
| Cypress | Automação de testes funcionais e end-to-end |

A aplicação funciona diretamente no navegador, sem necessidade de
frameworks, banco de dados externo ou servidor backend.

---

## 📁 Estrutura do projeto

```text
📦 Central de Sorteios
│
├── 📄 index.html
├── 📄 .gitignore
├── 🎨 style.css
├── ⚙️ script.js
├── 📖 README.md
│
└── 📁 tests
    └── 🧪 Cypress
    └── ⚙️ package.json
    └── 🔒 package-lock.js
    └── ⚙️ cypress.config.js
```

| Arquivo | Responsabilidade |
|---|---|
| `index.html` | Estrutura e componentes da interface |
| `style.css` | Identidade visual e layout responsivo |
| `script.js` | Lógica do sorteio, animações e gerenciamento de dados |
| `.gitignore` | Define os arquivos e diretórios ignorados pelo Git |
| `README.md` | Documentação do projeto |

## Ambiente de Testes

| Arquivo ou diretório | Responsabilidade |
|---|---|
| `tests/` | Ambiente independente de testes automatizados |
| `Cypress/` | Cenários e arquivos de suporte dos testes |
| `package.json` | Gerenciamento das dependências de testes |
| `package-lock.json` | Registro das versões das dependências instaladas |
| `cypress.config.js` | Configuração de execução do Cypress |

---

## 🚀 Como executar

### Pré-requisitos

- Navegador atualizado;
- Visual Studio Code;
- Extensão Live Server (recomendada).

### Execução

1. Clone ou baixe o repositório.
2. Abra a pasta do projeto no Visual Studio Code.
3. Localize o arquivo `index.html`.
4. Clique com o botão direito sobre o arquivo.
5. Selecione **Open with Live Server**.

A aplicação será disponibilizada em um endereço local, por exemplo:

```text
http://127.0.0.1:5500
```

Não é necessário instalar dependências para executar a aplicação principal.

---

## 📋 Como utilizar

### 1. Importação de participantes

O sistema aceita dados organizados em três colunas:

- Matrícula;
- Nome completo;
- Setor.

Exemplo com dados fictícios:

```csv
Matrícula;Nome;Setor
100001;ANA SILVA;ADMINISTRATIVO
100002;BRUNO SANTOS;MOAGEM
100003;CARLA OLIVEIRA;ELÉTRICA
```

Os dados podem ser copiados diretamente do Excel ou importados
por meio de um arquivo CSV/TXT.

### 2. Cadastro de prêmios

Informe o nome do prêmio e sua respectiva quantidade.

```csv
Prêmio;Quantidade
Air Fryer;15
Smart TV;2
Micro-ondas;2
Ventilador;3
Liquidificador;3
```

O estoque é atualizado automaticamente conforme os ganhadores
são registrados.

### 3. Realização do sorteio

1. Selecione o prêmio desejado.
2. Informe a quantidade de participantes que serão sorteados.
3. Clique em **Sortear participante**.
4. Aguarde a animação e a revelação dos ganhadores.
5. Consulte os resultados no histórico.

A quantidade de ganhadores não pode ultrapassar o estoque
disponível do prêmio ou a quantidade de participantes elegíveis.

### 4. Exportação dos resultados

O sistema permite exportar os resultados em formato CSV,
contendo as seguintes informações:

- Ordem do sorteio;
- Matrícula;
- Nome completo;
- Setor;
- Número sorteado;
- Prêmio recebido;
- Rodada;
- Data e hora do sorteio.

---

## 🎲 Lógica do sorteio

O sistema utiliza a **Web Crypto API**, por meio da função
`crypto.getRandomValues()`, para gerar números aleatórios.

Diferentemente de uma abordagem convencional baseada exclusivamente
em `Math.random()`, essa API utiliza um gerador de números
pseudoaleatórios criptograficamente seguro.

### Etapas do processo

1. Os participantes são cadastrados e identificados pela matrícula.
2. Uma numeração única é atribuída aos participantes.
3. Os números são embaralhados utilizando o algoritmo Fisher-Yates.
4. O sistema identifica os participantes disponíveis.
5. Um número é selecionado aleatoriamente entre os elegíveis.
6. O participante correspondente é identificado.
7. O prêmio é associado ao ganhador.
8. O resultado é registrado e o estoque é atualizado.
9. O ganhador deixa de participar dos sorteios seguintes.

Nos sorteios em lote, o processo de seleção é realizado sem reposição,
impedindo que uma mesma pessoa seja selecionada mais de uma vez.

O algoritmo também utiliza uma técnica de descarte de valores
fora da faixa uniforme, evitando o viés causado pela operação de módulo.

> As animações possuem finalidade exclusivamente visual e não
> interferem na seleção dos ganhadores.

---

## 🔄 Fluxo de funcionamento

```mermaid
flowchart TD
    A[Importar participantes] --> B[Cadastrar prêmios]
    B --> C[Selecionar prêmio]
    C --> D[Definir quantidade]
    D --> E{Estoque e participantes suficientes?}
    E -- Não --> F[Ajustar seleção]
    F --> C
    E -- Sim --> G[Realizar sorteio]
    G --> H[Executar animações]
    H --> I[Revelar ganhadores]
    I --> J[Atualizar histórico e estoque]
    J --> K{Existem mais sorteios?}
    K -- Sim --> C
    K -- Não --> L[Exportar resultados]
```

---

## 💾 Persistência dos dados

A aplicação utiliza o **LocalStorage** para armazenar os dados
localmente no navegador.

São armazenados:

- Participantes cadastrados;
- Numeração dos participantes;
- Prêmios cadastrados;
- Histórico de ganhadores;
- Associação entre ganhadores e prêmios;
- Rodadas realizadas.

Dessa forma, os dados já salvos são preservados mesmo após
atualizar ou fechar a página, desde que seja utilizado o mesmo
navegador, perfil e endereço da aplicação.

### Gerenciamento dos dados

| Ação | Comportamento |
|---|---|
| Recarregar página | Preserva os dados salvos |
| Reiniciar sorteio | Limpa o histórico e restaura os participantes disponíveis e o estoque inicial |
| Limpar todos os dados | Remove participantes, prêmios e resultados |

> [!IMPORTANT]
> Os dados são armazenados localmente e não são sincronizados
> entre dispositivos. A limpeza dos dados do navegador poderá
> resultar na perda dessas informações.
>
> Exporte os resultados antes de reiniciar ou limpar o sistema.

---

## Testes Automatizados

O projeto possui um ambiente independente de testes automatizados, 
desenvolvido utilizando o framework Cypress.

O objetivo é validar o funcionamento da aplicação, identificar
possíveis regressões e verificar a integridade das regras de negócio

## Cenários de validação

- Cadastro e importação de participantes;
- Controle de duplicidades;
- Cadastro de prêmios;
- Sorteio individual;
- Sorteio em lote;
- Prevenção de ganhadores repetidos;
- Atualização do estoque de prêmios;
- Persistência dos dados;
- Reinicialização dos sorteios;
- Exportação dos resultados.

### Instalação das dependências

Acesse o diretório responsável pelos testes:

```bash
cd tests
```

Instale as dependências:

```bash
npm install
```

### Executar testes no modo interativo

```bash
npx cypress open
```

### Executar testes pelo terminal

```bash
npx cypress run
```

> A aplicação principal deve estar em execução no endereço
> configurado no Cypress antes de iniciar os testes.

O ambiente de testes é separado da aplicação principal,
permitindo que o sistema funcione normalmente sem a necessidade
de instalação do Node.js ou das dependências do Cypress.

---

## 🔐 Privacidade e segurança

- Controle de duplicidades por matrícula;
- Seleção aleatória sem reposição;
- Validação da quantidade de prêmios disponíveis;
- Bloqueio de ações durante a execução dos sorteios;
- Registro dos resultados;
- Armazenamento local dos dados.

O projeto é destinado ao uso interno da Usina Ester.

Listas reais de colaboradores, resultados e outros dados pessoais
não devem ser publicados no repositório.

---

## 🏢 Desenvolvimento

Projeto desenvolvido para atender às necessidades dos eventos
corporativos da **Usina Ester**, unindo tecnologia, organização,
interatividade e valorização dos colaboradores.

---

<div align="center">

  <h3>🌱 Usina Ester</h3>

  <p><i>Cultivando conquistas, celebrando pessoas.</i></p>

  <p><strong>Central de Sorteios • Uso interno</strong></p>

</div>