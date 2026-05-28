// server.js - Sistema Completo de Gerenciamento de Vouchers (COM DEVOLUÇÃO FUNCIONAL)
const API_URL = "";

class VoucherSystem {
  constructor() {
    this.eventos = JSON.parse(localStorage.getItem("eventos")) || [];
    this.vouchers = JSON.parse(localStorage.getItem("vouchers")) || [];
    this.filtroAtual = "todos"; // ✅ SISTEMA DE DEVOLUÇÃO INTEGRADO

    this.devolucao = {
      eventosDisponiveis: [],
      elementos: {},
    };

    this.init();
  }

  init() {
    this.setupEventListeners();
    this.carregarEventosNosSelects();
    this.carregarRelatorios();
    this.fetchUserInfo();
    this.mostrarSecao("cadastro"); // ✅ INICIALIZAR SISTEMA DE DEVOLUÇÃO

    setTimeout(() => {
      this.inicializarSistemaDevolucao();
    }, 100);
  } // ✅ SISTEMA DE DEVOLUÇÃO INTEGRADO

  inicializarSistemaDevolucao() {
    console.log("🚀 Inicializando sistema de devolução integrado...");
    this.carregarElementosDevolucao();
    this.carregarEventosParaDevolucao();
    this.configurarEventosDevolucao();
    this.carregarHistoricoDevolucao();
  }

  carregarElementosDevolucao() {
    console.log("🔍 Carregando elementos de devolução...");

    this.devolucao.elementos = {
      selectEvento: document.getElementById("eventoDevolucaoSelect"),
      inputQuantidade: document.getElementById("quantidadeDevolucao"),
      inputData: document.getElementById("dataDevolucao"),
      inputResponsavel: document.getElementById("responsavelDevolucao"),
      inputObservacoes: document.getElementById("observacaoDevolucao"),
      btnConfirmar: document.getElementById("btn-confirmar-devolucao"),
      containerResumo: document.getElementById("resumo-devolucao"),
      containerHistorico: document.getElementById("historico-devolucoes"),
      spanMaxVouchers: document.getElementById("max-devolucao"),
      formDevolucao: document.getElementById("form-devolucao"),
    }; // Configurar data atual

    if (this.devolucao.elementos.inputData) {
      const hoje = new Date().toISOString().split("T")[0];
      this.devolucao.elementos.inputData.value = hoje;
    }

    console.log(
      "✅ Elementos de devolução carregados:",
      this.devolucao.elementos
    );
  }

  async carregarEventosParaDevolucao() {
    try {
      console.log("📋 Carregando eventos para devolução...");

      const response = await fetch(`${API_URL}/api/eventos-devolucao`);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const eventos = await response.json();

      console.log(`📋 ${eventos.length} eventos recebidos da API`, eventos);

      this.devolucao.eventosDisponiveis = eventos.map((evento) => {
        const disponiveis = evento.disponiveis || evento.total_vouchers || 0;
        const devolucao_maxima =
          evento.devolucao_maxima || Math.max(1, Math.floor(disponiveis * 0.1));

        return {
          id: evento.id,
          evento: evento.nome || evento.evento,
          data: evento.data_evento || evento.data,
          disponiveis: disponiveis,
          devolucao_maxima: devolucao_maxima,
        };
      });

      console.log(
        `✅ ${this.devolucao.eventosDisponiveis.length} eventos carregados para devolução`
      );
      this.preencherSelectDevolucao();
    } catch (error) {
      console.error("❌ Erro ao carregar eventos para devolução:", error);
      this.mostrarMensagem(
        "Erro ao carregar eventos. Usando dados de exemplo.",
        "warning"
      ); // Fallback

      this.devolucao.eventosDisponiveis = [
        {
          id: 1,
          evento: "Evento de Teste 1",
          data: new Date().toLocaleDateString("pt-BR"),
          disponiveis: 15,
          devolucao_maxima: 2,
        },
        {
          id: 2,
          evento: "Evento de Teste 2",
          data: new Date(Date.now() + 86400000).toLocaleDateString("pt-BR"),
          disponiveis: 25,
          devolucao_maxima: 3,
        },
      ];
      this.preencherSelectDevolucao();
    }
  }

  preencherSelectDevolucao() {
    const { selectEvento } = this.devolucao.elementos;
    if (!selectEvento) {
      console.error("❌ selectEvento não encontrado!");
      return;
    }

    console.log(
      `🔄 Preenchendo select com ${this.devolucao.eventosDisponiveis.length} eventos`
    );

    selectEvento.innerHTML =
      '<option value="">-- Selecione um evento --</option>';

    this.devolucao.eventosDisponiveis.forEach((evento) => {
      const option = document.createElement("option");
      option.value = evento.id;
      option.textContent = `${evento.evento} (${evento.data}) - ${evento.disponiveis} disponíveis`;
      option.setAttribute("data-max", evento.devolucao_maxima);
      option.setAttribute("data-disponiveis", evento.disponiveis);
      selectEvento.appendChild(option);
    });

    console.log("✅ Select preenchido com sucesso!");
    this.atualizarQuantidadeMaximaDevolucao();
  }

  configurarEventosDevolucao() {
    const {
      selectEvento,
      inputQuantidade,
      inputData,
      inputResponsavel,
      inputObservacoes,
      btnConfirmar,
      formDevolucao,
    } = this.devolucao.elementos;

    console.log("🔍 Configurando eventos de devolução...");

    if (selectEvento) {
      selectEvento.addEventListener("change", () => {
        console.log("🔄 Select evento alterado");
        this.atualizarQuantidadeMaximaDevolucao();
        this.atualizarResumoDevolucao();
      });
    }

    if (inputQuantidade) {
      inputQuantidade.addEventListener("input", () => {
        console.log("🔄 Quantidade alterada:", inputQuantidade.value);
        this.validarQuantidadeDevolucao();
        this.atualizarResumoDevolucao();
      });
    }

    const campos = [inputData, inputResponsavel, inputObservacoes];
    campos.forEach((campo) => {
      if (campo) {
        campo.addEventListener("input", () => {
          this.atualizarResumoDevolucao();
        });
      }
    }); // ✅ CORREÇÃO: Configurar o formulário para prevenir submit padrão

    if (formDevolucao) {
      formDevolucao.addEventListener("submit", (e) => {
        e.preventDefault();
        console.log("📝 Formulário de devolução submetido");
        this.confirmarDevolucao();
      });
    }

    if (btnConfirmar) {
      console.log("✅ Botão confirmar encontrado, adicionando event listener");
      btnConfirmar.addEventListener("click", (e) => {
        e.preventDefault();
        console.log("🎯 Botão de confirmação clicado!");
        this.confirmarDevolucao();
      });
    } else {
      console.error("❌ Botão confirmar NÃO encontrado!");
    }

    console.log("✅ Eventos de devolução configurados");
  }

  atualizarQuantidadeMaximaDevolucao() {
    const { selectEvento, inputQuantidade, spanMaxVouchers } =
      this.devolucao.elementos;
    if (!selectEvento || !inputQuantidade) return;

    const selectedOption = selectEvento.options[selectEvento.selectedIndex];

    if (selectedOption && selectedOption.value) {
      const maxDevolucao =
        parseInt(selectedOption.getAttribute("data-max")) || 0;
      const disponiveis =
        parseInt(selectedOption.getAttribute("data-disponiveis")) || 0;

      inputQuantidade.max = Math.min(maxDevolucao, disponiveis);
      inputQuantidade.placeholder = `Máx: ${inputQuantidade.max} vouchers`;
      inputQuantidade.disabled = false;

      if (spanMaxVouchers) {
        spanMaxVouchers.textContent = inputQuantidade.max;
      }

      console.log(`📊 Máximo de devolução: ${inputQuantidade.max} vouchers`);
    } else {
      inputQuantidade.max = 0;
      inputQuantidade.placeholder = "Selecione um evento primeiro";
      inputQuantidade.disabled = true;
      if (spanMaxVouchers) {
        spanMaxVouchers.textContent = "0";
      }
    }
  }

  validarQuantidadeDevolucao() {
    const { inputQuantidade } = this.devolucao.elementos;
    if (!inputQuantidade) return;

    const quantidade = parseInt(inputQuantidade.value) || 0;
    const maxPermitido = parseInt(inputQuantidade.max) || 0;

    if (quantidade > maxPermitido) {
      inputQuantidade.value = maxPermitido;
      this.mostrarMensagem(
        `Quantidade ajustada para o máximo permitido: ${maxPermitido}`,
        "warning"
      );
    }

    if (quantidade < 0) {
      inputQuantidade.value = 0;
    }
  }

  atualizarResumoDevolucao() {
    const {
      selectEvento,
      inputQuantidade,
      inputData,
      inputResponsavel,
      inputObservacoes,
      containerResumo,
      btnConfirmar,
    } = this.devolucao.elementos;

    if (!containerResumo) {
      console.error("❌ containerResumo não encontrado!");
      return;
    }

    const eventoId = selectEvento ? selectEvento.value : "";
    const quantidade = inputQuantidade
      ? parseInt(inputQuantidade.value) || 0
      : 0;
    const data = inputData ? inputData.value : "";
    const responsavel = inputResponsavel ? inputResponsavel.value.trim() : "";
    const observacoes = inputObservacoes ? inputObservacoes.value.trim() : "";

    console.log("🔍 VALIDAÇÃO BOTÃO:", {
      eventoId,
      quantidade,
      data,
      responsavel,
      todosPreenchidos: eventoId && quantidade > 0 && data && responsavel,
    });

    const eventoSelecionado = this.devolucao.eventosDisponiveis.find(
      (e) => e.id == eventoId
    ); // ✅ VALIDAÇÃO SIMPLES E DIRETA

    const todosCamposPreenchidos =
      eventoId && quantidade > 0 && data && responsavel;

    if (todosCamposPreenchidos) {
      containerResumo.style.display = "block";
      containerResumo.innerHTML = `
        <div class="card-header bg-success text-white">
          <i class="bi bi-check-circle"></i> Resumo da Devolução
        </div>
        <div class="card-body">
          <div class="row">
            <div class="col-md-6">
              <strong>Evento:</strong> <span id="resumo-evento">${
        eventoSelecionado ? eventoSelecionado.evento : "N/A"
      }</span>
            </div>
            <div class="col-md-6">
              <strong>Quantidade:</strong>
              <span id="resumo-quantidade">${quantidade}</span> vouchers
            </div>
            <div class="col-md-6">
              <strong>Data:</strong> <span id="resumo-data">${this.formatarDataDevolucao(
        data
      )}</span>
            </div>
            <div class="col-md-6">
              <strong>Responsável:</strong>
              <span id="resumo-responsavel">${responsavel}</span>
            </div>
            <div class="col-md-12 mt-2">
              <strong>Observações:</strong>
              <span id="resumo-observacoes">${observacoes || "-"}</span>
            </div>
          </div>
        </div>
      `;

      if (btnConfirmar) {
        btnConfirmar.disabled = false;
        btnConfirmar.classList.remove("btn-secondary");
        btnConfirmar.classList.add("btn-primary");
        console.log("✅ Botão HABILITADO");
      }
    } else {
      containerResumo.style.display = "none";
      if (btnConfirmar) {
        btnConfirmar.disabled = true;
        btnConfirmar.classList.remove("btn-primary");
        btnConfirmar.classList.add("btn-secondary");
        console.log("❌ Botão DESABILITADO - Campos faltando:", {
          evento: !eventoId,
          quantidade: !quantidade,
          data: !data,
          responsavel: !responsavel,
        });
      }
    }
  }

  async confirmarDevolucao() {
    const {
      selectEvento,
      inputQuantidade,
      inputData,
      inputResponsavel,
      inputObservacoes,
      btnConfirmar,
    } = this.devolucao.elementos;

    try {
      const eventoId = selectEvento.value;
      const quantidade = parseInt(inputQuantidade.value) || 0;
      const dataDevolucao = inputData.value;
      const responsavel = inputResponsavel.value.trim();
      const observacoes = inputObservacoes.value.trim();

      console.log("🎯 Confirmando devolução:", {
        eventoId,
        quantidade,
        dataDevolucao,
        responsavel,
        observacoes,
      }); // Validações

      if (!eventoId || !quantidade || !dataDevolucao || !responsavel) {
        this.mostrarMensagem("Preencha todos os campos obrigatórios", "error");
        return;
      }

      const eventoSelecionado = this.devolucao.eventosDisponiveis.find(
        (e) => e.id == eventoId
      );
      const maxPermitido = eventoSelecionado
        ? eventoSelecionado.devolucao_maxima
        : 0;

      if (quantidade > maxPermitido) {
        this.mostrarMensagem(
          `Quantidade excede o máximo permitido de ${maxPermitido} vouchers`,
          "error"
        );
        return;
      } // Confirmação

      const confirmacao = confirm(
        `🎫 CONFIRMAR DEVOLUÇÃO\n\n` +
          `Evento: ${eventoSelecionado.evento}\n` +
          `Quantidade: ${quantidade} vouchers\n` +
          `Data: ${this.formatarDataDevolucao(dataDevolucao)}\n` +
          `Responsável: ${responsavel}\n\n` +
          `Deseja confirmar?`
      );

      if (!confirmacao) return; // Processar

      btnConfirmar.disabled = true;
      btnConfirmar.innerHTML =
        '<i class="bi bi-hourglass-split"></i> Processando...';

      const dadosDevolucao = {
        evento_id: parseInt(eventoId),
        quantidade: quantidade,
        data_devolucao: dataDevolucao,
        responsavel: responsavel,
        observacoes: observacoes,
      };

      console.log("📤 Enviando devolução para API:", dadosDevolucao);

      const response = await fetch(`${API_URL}/api/devolucoes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dadosDevolucao),
      });

      const resultado = await response.json();

      if (response.ok && resultado.success) {
        this.mostrarMensagem(resultado.message, "success");
        this.limparFormularioDevolucao();
        await this.carregarEventosParaDevolucao();
        await this.carregarHistoricoDevolucao(); // ✅ RECARREGAR RELATÓRIOS PARA MOSTRAR A NOVA DEVOLUÇÃO
        this.carregarRelatorios();
      } else {
        throw new Error(resultado.erro || "Erro ao registrar devolução");
      }
    } catch (error) {
      console.error("❌ Erro na devolução:", error);
      this.mostrarMensagem(error.message, "error");
    } finally {
      if (btnConfirmar) {
        btnConfirmar.disabled = false;
        btnConfirmar.innerHTML =
          '<i class="bi bi-check-lg"></i> Confirmar Devolução';
      }
    }
  }

  async carregarHistoricoDevolucao() {
    try {
      const { containerHistorico } = this.devolucao.elementos;
      if (!containerHistorico) return;

      const response = await fetch(`${API_URL}/api/devolucoes`);

      if (!response.ok) {
        throw new Error("Erro ao carregar histórico");
      }

      const devolucoes = await response.json();
      this.atualizarTabelaHistoricoDevolucao(devolucoes);
    } catch (error) {
      console.error("❌ Erro ao carregar histórico:", error);
      this.atualizarTabelaHistoricoDevolucao([]);
    }
  }

  atualizarTabelaHistoricoDevolucao(devolucoes) {
    const { containerHistorico } = this.devolucao.elementos;
    if (!containerHistorico) return;

    if (!devolucoes || devolucoes.length === 0) {
      containerHistorico.innerHTML = `
        <tr>
          <td colspan="5" class="text-center text-muted">
            <i class="bi bi-inbox"></i> Nenhuma devolução registrada
          </td>
        </tr>
      `;
      return;
    }

    const tabelaHTML = devolucoes
      .map(
        (devolucao) => `
          <tr>
            <td>${
          devolucao.data_devolucao_formatada ||
          this.formatarDataDevolucao(devolucao.data_devolucao)
        }</td>
            <td>${devolucao.evento_nome || "N/A"}</td>
            <td><span class="badge bg-primary">${
          devolucao.quantidade
        }</span></td>
            <td>${devolucao.responsavel}</td>
            <td><span class="badge bg-success">Concluída</span></td>
          </tr>
        `
      )
      .join("");

    containerHistorico.innerHTML = tabelaHTML;
  }

  limparFormularioDevolucao() {
    const {
      selectEvento,
      inputQuantidade,
      inputResponsavel,
      inputObservacoes,
      inputData,
      containerResumo,
    } = this.devolucao.elementos;

    if (selectEvento) selectEvento.value = "";
    if (inputQuantidade) {
      inputQuantidade.value = "";
      inputQuantidade.disabled = true;
    }
    if (inputResponsavel) inputResponsavel.value = "";
    if (inputObservacoes) inputObservacoes.value = "";
    if (inputData) {
      const hoje = new Date().toISOString().split("T")[0];
      inputData.value = hoje;
    }
    if (containerResumo) containerResumo.style.display = "none";

    this.atualizarResumoDevolucao();
    this.atualizarQuantidadeMaximaDevolucao();
  }

  formatarDataDevolucao(dataString) {
    try {
      return new Date(dataString).toLocaleDateString("pt-BR");
    } catch (error) {
      return dataString;
    }
  }

  setupEventListeners() {
    // Navegação entre seções
    document.querySelectorAll(".menu-item").forEach((item) => {
      item.addEventListener("click", (e) => {
        if (!item.getAttribute("target")) {
          e.preventDefault();
          const targetId = item.getAttribute("href").substring(1);
          this.mostrarSecao(targetId);

          document.querySelectorAll(".menu-item").forEach((link) => {
            link.classList.remove("active");
          });
          item.classList.add("active");
        }
      });
    }); // Formulários

    document.getElementById("form-evento").addEventListener("submit", (e) => {
      e.preventDefault();
      this.cadastrarEvento();
    });

    document.getElementById("form-vouchers").addEventListener("submit", (e) => {
      e.preventDefault();
      this.gerarVouchers();
    });

    document
      .getElementById("form-acessar-vouchers")
      .addEventListener("submit", (e) => {
        e.preventDefault();
        this.acessarVouchers();
      }); // ✅ CORREÇÃO: Adicionar event listener para o formulário de devolução

    const formDevolucao = document.getElementById("form-devolucao");
    if (formDevolucao) {
      formDevolucao.addEventListener("submit", (e) => {
        e.preventDefault();
        this.confirmarDevolucao();
      });
    } // Configurar filtros e botões

    setTimeout(() => {
      this.setupFiltrosListeners();
      this.setupBotaoAtualizar();
      this.setupBotaoExportar();
    }, 100);
  }

  setupFiltrosListeners() {
    console.log("Configurando filtros..."); // Método 1: Por data-filtro

    document.querySelectorAll("[data-filtro]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const filtro = btn.getAttribute("data-filtro");
        this.aplicarFiltro(filtro);
      });
    }); // Método 2: Por ID

    const filtrosIds = [
      "filtro-todos",
      "filtro-ativos",
      "filtro-concluidos",
      "filtro-este-mes",
      "filtro-alta-performance",
    ];
    filtrosIds.forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          const filtro = id.replace("filtro-", "");
          this.aplicarFiltro(filtro);
        });
      }
    }); // Método 3: Por texto (fallback)

    document.querySelectorAll(".filter-btn").forEach((btn) => {
      if (!btn.hasAttribute("data-filtro") && !btn.id.includes("filtro-")) {
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          const texto = btn.textContent.toLowerCase();
          let filtro = "todos";

          if (texto.includes("ativos")) filtro = "ativos";
          else if (texto.includes("concluídos") || texto.includes("concluidos"))
            filtro = "concluidos";
          else if (texto.includes("este mês") || texto.includes("este mes"))
            filtro = "este-mes";
          else if (
            texto.includes("alta performance") ||
            texto.includes("alta-performance")
          )
            filtro = "alta-performance";

          this.aplicarFiltro(filtro);
        });
      }
    });
  }

  setupBotaoAtualizar() {
    console.log("Configurando botão atualizar..."); // Método 1: Por classe

    const btnAtualizar = document.querySelector(".btn-atualizar");
    if (btnAtualizar) {
      btnAtualizar.addEventListener("click", (e) => {
        e.preventDefault();
        this.carregarRelatorios();
        this.mostrarMensagem("Dados atualizados com sucesso!", "success");
      });
    } // Método 2: Por texto

    document.querySelectorAll("button").forEach((btn) => {
      if (
        btn.textContent.includes("Atualizar") ||
        btn.textContent.includes("Atualizar")
      ) {
        if (!btn.hasAttribute("data-listener")) {
          btn.setAttribute("data-listener", "true");
          btn.addEventListener("click", (e) => {
            e.preventDefault();
            this.carregarRelatorios();
            this.mostrarMensagem("Dados atualizados com sucesso!", "success");
          });
        }
      }
    });
  }

  setupBotaoExportar() {
    console.log("Configurando botão exportar..."); // Método 1: Por classe

    const btnExportar = document.querySelector(".btn-dashboard");
    if (btnExportar) {
      btnExportar.addEventListener("click", async (e) => {
        e.preventDefault();
        await this.exportarDados();
      });
    } // Método 2: Por texto

    document.querySelectorAll("button").forEach((btn) => {
      if (
        btn.textContent.includes("Exportar") ||
        btn.textContent.includes("Exportar")
      ) {
        if (!btn.hasAttribute("data-listener")) {
          btn.setAttribute("data-listener", "true");
          btn.addEventListener("click", async (e) => {
            e.preventDefault();
            await this.exportarDados();
          });
        }
      }
    });
  }

  aplicarFiltro(filtro) {
    console.log("Aplicando filtro:", filtro);
    this.filtroAtual = filtro; // Atualizar visual dos botões

    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.classList.remove("active");
    }); // Ativar o botão correto

    const btnAtivo =
      document.querySelector(`[data-filtro="${filtro}"]`) ||
      document.getElementById(`filtro-${filtro}`) ||
      this.encontrarBotaoPorTexto(filtro);

    if (btnAtivo) {
      btnAtivo.classList.add("active");
    } // Recarregar dados com filtro

    this.carregarRelatorios();
  }

  encontrarBotaoPorTexto(filtro) {
    const textos = {
      todos: ["todos", "todos os eventos"],
      ativos: ["ativos"],
      concluidos: ["concluídos", "concluidos"],
      "este-mes": ["este mês", "este mes"],
      "alta-performance": ["alta performance", "alta-performance"],
    };

    for (let [key, valores] of Object.entries(textos)) {
      if (key === filtro) {
        for (let texto of valores) {
          const btn = Array.from(document.querySelectorAll(".filter-btn")).find(
            (b) => b.textContent.toLowerCase().includes(texto)
          );
          if (btn) return btn;
        }
      }
    }
    return null;
  }

  mostrarMensagem(mensagem, tipo = "info") {
    // Criar alerta
    const alerta = document.createElement("div");
    alerta.className = `alert alert-${
      tipo === "error" ? "danger" : tipo
    } alert-dismissible fade show`;
    alerta.innerHTML = `
      <i class="bi bi-${
      tipo === "success"
        ? "check-circle"
        : tipo === "error"
        ? "exclamation-triangle"
        : "info-circle"
    }"></i> 
      ${mensagem}
      <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `; // Inserir no dashboard

    const dashboard = document.querySelector(".dashboard-container");
    if (dashboard) {
      dashboard.insertBefore(alerta, dashboard.firstChild); // Remover após 4 segundos

      setTimeout(() => {
        if (alerta.parentNode) {
          alerta.remove();
        }
      }, 4000);
    }
  }

  fetchUserInfo() {
    const userDisplayName = document.getElementById("user-display-name");
    if (userDisplayName) {
      userDisplayName.textContent = "Klaver Macedo";
    }
  }

  mostrarSecao(secaoId) {
    console.log("Mostrando seção:", secaoId);

    document.querySelectorAll(".content-section").forEach((sec) => {
      sec.classList.remove("active");
    });

    const targetSection = document.getElementById(secaoId);
    if (targetSection) {
      targetSection.classList.add("active");
    }

    if (secaoId === "relatorios") {
      this.carregarRelatorios();
    } // ✅ ATUALIZAR SEÇÃO DE DEVOLUÇÃO

    if (secaoId === "devolucao") {
      setTimeout(() => {
        this.carregarEventosParaDevolucao();
        this.carregarHistoricoDevolucao();
      }, 50);
    }
  }

  async carregarEventosNosSelects() {
    const selects = ["eventoSelect", "eventoAcessarSelect"];

    try {
      const response = await fetch(`${API_URL}/eventos`);
      if (response.ok) {
        const eventos = await response.json();

        console.log("📋 Eventos carregados do backend:", eventos);

        selects.forEach((selectId) => {
          const select = document.getElementById(selectId);
          if (select) {
            select.innerHTML =
              '<option value="">-- Selecione um evento --</option>';
            eventos.forEach((evento) => {
              const option = document.createElement("option");
              option.value = evento.id; // 🆕 MOSTRAR OS TIPOS NO NOME DO EVENTO
              const tipoBebida =
                evento.tipo_bebida === "com_bebida"
                  ? "COM BEBIDA"
                  : "SEM BEBIDA";
              const tipoAcesso =
                evento.tipo_acesso === "interno" ? "INTERNO" : "EXTERNO";
              option.textContent = `${evento.nome} (${tipoBebida} - ${tipoAcesso})`;
              option.setAttribute("data-tipo-bebida", evento.tipo_bebida);
              option.setAttribute("data-tipo-acesso", evento.tipo_acesso);
              select.appendChild(option);
            });

            console.log(
              `✅ Select ${selectId} populado com ${eventos.length} eventos`
            );
          }
        });
        return;
      }
    } catch (error) {
      console.log("API não disponível, usando dados locais");
    } // Fallback para dados locais

    selects.forEach((selectId) => {
      const select = document.getElementById(selectId);
      if (select) {
        select.innerHTML =
          '<option value="">-- Selecione um evento --</option>';
        this.eventos.forEach((evento) => {
          const option = document.createElement("option");
          option.value = evento.id; // 🆕 MOSTRAR OS TIPOS NO NOME DO EVENTO
          const tipoBebida =
            evento.tipo_bebida === "com_bebida" ? "COM BEBIDA" : "SEM BEBIDA";
          const tipoAcesso =
            evento.tipo_acesso === "interno" ? "INTERNO" : "EXTERNO";
          option.textContent = `${evento.nome} (${tipoBebida} - ${tipoAcesso})`;
          option.setAttribute("data-tipo-bebida", evento.tipo_bebida);
          option.setAttribute("data-tipo-acesso", evento.tipo_acesso);
          select.appendChild(option);
        });
      }
    });
  }

  async cadastrarEvento() {
    const nome = document.getElementById("nomeEvento").value;
    const data = document.getElementById("dataEvento").value; // 🆕 NOVOS CAMPOS - Agora pegando dos radio buttons
    const tipoBebida = document.querySelector(
      'input[name="tipoBebida"]:checked'
    ).value;
    const tipoAcesso = document.querySelector(
      'input[name="tipoAcesso"]:checked'
    ).value;

    if (!nome || !data) {
      alert("Por favor, preencha todos os campos!");
      return;
    } // 🆕 CONFIRMAÇÃO DO TIPO SELECIONADO

    const confirmacao = confirm(
      `🎫 CONFIRMAR CADASTRO DO EVENTO:\n\n` +
        `📝 Nome: ${nome}\n` +
        `📅 Data: ${new Date(data).toLocaleDateString("pt-BR")}\n` +
        `🚪 Acesso: ${tipoAcesso === "interno" ? "INTERNO" : "EXTERNO"}\n` +
        `🥤 Bebida: ${
          tipoBebida === "com_bebida" ? "COM BEBIDA" : "SEM BEBIDA"
        }\n\n` +
        `Deseja cadastrar este evento?`
    );

    if (!confirmacao) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/evento`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome,
          data, // 🆕 NOVOS CAMPOS
          tipo_bebida: tipoBebida,
          tipo_acesso: tipoAcesso,
        }),
      });

      if (response.ok) {
        const result = await response.json();
        this.mostrarMensagem(
          `✅ Evento cadastrado com sucesso!\n` +
            `📝 ${nome}\n` +
            `🚪 ${tipoAcesso === "interno" ? "INTERNO" : "EXTERNO"} | ` +
            `🥤 ${tipoBebida === "com_bebida" ? "COM BEBIDA" : "SEM BEBIDA"}`,
          "success"
        );
        document.getElementById("form-evento").reset();
        this.carregarEventosNosSelects();
        this.carregarRelatorios();
        return;
      } else {
        const errorData = await response.json();
        throw new Error(errorData.erro || "Erro ao cadastrar evento");
      }
    } catch (error) {
      console.log("API não disponível, salvando localmente"); // Fallback local (também atualizado com novos campos)

      const evento = {
        id: Date.now(),
        nome: nome,
        data: data,
        dataCriacao: new Date().toISOString(), // 🆕 NOVOS CAMPOS NO FALLBACK
        tipo_bebida: tipoBebida,
        tipo_acesso: tipoAcesso,
      };

      this.eventos.push(evento);
      this.salvarDados();
      this.carregarEventosNosSelects();
      document.getElementById("form-evento").reset();
      this.mostrarMensagem(
        `✅ Evento cadastrado localmente!\n` +
          `📝 ${nome}\n` +
          `🚪 ${tipoAcesso === "interno" ? "INTERNO" : "EXTERNO"} | ` +
          `🥤 ${tipoBebida === "com_bebida" ? "COM BEBIDA" : "SEM BEBIDA"}`,
        "success"
      );
    }
  }

  async gerarVouchers() {
    const eventoSelect = document.getElementById("eventoSelect");
    const eventoId = parseInt(eventoSelect.value);
    const quantidade = parseInt(
      document.getElementById("quantidadeVouchers").value
    );

    console.log("🎯 DEBUG GERAR VOUCHERS:");
    console.log(" - eventoSelect:", eventoSelect);
    console.log(" - eventoId:", eventoId, "(tipo:", typeof eventoId, ")");
    console.log(" - quantidade:", quantidade);

    const statusDiv = document.getElementById("status-geracao");

    if (!eventoId || isNaN(eventoId)) {
      statusDiv.innerHTML = `<div class="alert alert-danger">Por favor, selecione um evento válido.</div>`;
      return;
    }

    if (!quantidade || quantidade <= 0) {
      statusDiv.innerHTML = `<div class="alert alert-danger">Por favor, informe uma quantidade válida.</div>`;
      return;
    }

    statusDiv.innerHTML = `<div class="alert alert-info">Gerando ${quantidade} vouchers...</div>`;

    try {
      console.log(`🔄 Enviando requisição para: ${API_URL}/vouchers/gerar`);
      console.log(`📦 Dados:`, { evento_id: eventoId, quantidade: quantidade });

      const response = await fetch(`${API_URL}/vouchers/gerar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ evento_id: eventoId, quantidade: quantidade }),
      });

      console.log(
        `📨 Resposta recebida:`,
        response.status,
        response.statusText
      );

      if (response.ok) {
        const result = await response.json();
        console.log("✅ Vouchers gerados com sucesso:", result);

        statusDiv.innerHTML = `<div class="alert alert-success">${
          result.sucesso || "Vouchers gerados na API!"
        }</div>`;
        this.carregarRelatorios();

        if (result.vouchers && result.vouchers.length > 0) {
          this.gerarPaginaDeImpressao(result.vouchers);
        }

        document.getElementById("form-vouchers").reset();
        return;
      } else {
        const errorData = await response.json();
        console.error("❌ Erro na resposta:", errorData);
        statusDiv.innerHTML = `<div class="alert alert-danger">${
          errorData.erro || "Erro ao gerar vouchers"
        }</div>`;
      }
    } catch (error) {
      console.error("❌ Erro na requisição:", error);
      statusDiv.innerHTML = `<div class="alert alert-danger">Erro de conexão: ${error.message}</div>`;
    }
  }

  async acessarVouchers() {
    const eventoId = parseInt(
      document.getElementById("eventoAcessarSelect").value
    );
    const tamanho = document.getElementById("tamanhoImpressao").value;

    if (!eventoId) {
      alert("Por favor, selecione um evento.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/vouchers/${eventoId}`);
      if (response.ok) {
        const result = await response.json();
        this.gerarPaginaDeImpressao(result.vouchers || [], tamanho);
        return;
      }
    } catch (error) {
      console.log("API não disponível, usando dados locais");
    }

    const vouchersEvento = this.vouchers.filter((v) => v.eventoId === eventoId);
    if (vouchersEvento.length === 0) {
      alert("Nenhum voucher encontrado para este evento!");
      return;
    }

    this.gerarPaginaDeImpressao(vouchersEvento, tamanho);
  }

  async carregarRelatorios() {
    const tbody = document.querySelector("#relatorios .events-table tbody");
    if (!tbody) return;

    tbody.innerHTML =
      '<tr><td colspan="9" class="text-center">Carregando...</td></tr>';

    try {
      const response = await fetch(`${API_URL}/relatorios`);
      if (response.ok) {
        const relatorios = await response.json();

        if (relatorios && relatorios.length > 0) {
          const relatoriosFiltrados = this.aplicarFiltroNosDados(relatorios);
          this.atualizarTabelaRelatorios(relatoriosFiltrados);
          this.atualizarKPIs(relatoriosFiltrados);
        } else {
          this.mostrarMensagemSemDados();
        }
        return;
      }
    } catch (error) {
      console.log("API não disponível, usando dados locais");
    } // Fallback local

    try {
      const eventosLocais = JSON.parse(localStorage.getItem("eventos")) || [];
      const vouchersLocais = JSON.parse(localStorage.getItem("vouchers")) || [];

      if (eventosLocais.length > 0) {
        const relatoriosLocais = this.gerarRelatoriosDosDadosLocais(
          eventosLocais,
          vouchersLocais
        );
        const relatoriosFiltrados =
          this.aplicarFiltroNosDados(relatoriosLocais);
        this.atualizarTabelaRelatorios(relatoriosFiltrados);
        this.atualizarKPIs(relatoriosFiltrados);
      } else {
        this.mostrarMensagemSemDados();
      }
    } catch (error) {
      this.mostrarMensagemSemDados();
    }
  }

  aplicarFiltroNosDados(relatorios) {
    if (!relatorios || relatorios.length === 0) return [];

    const hoje = new Date();
    const primeiroDiaMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const ultimoDiaMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);

    switch (this.filtroAtual) {
      case "ativos":
        return relatorios.filter((rel) => rel.ativos > 0);

      case "concluidos":
        return relatorios.filter((rel) => {
          const dataEvento = new Date(
            rel.data_evento.split("/").reverse().join("-")
          );
          return dataEvento < hoje && rel.usados > 0;
        });

      case "este-mes":
        return relatorios.filter((rel) => {
          const dataEvento = new Date(
            rel.data_evento.split("/").reverse().join("-")
          );
          return dataEvento >= primeiroDiaMes && dataEvento <= ultimoDiaMes;
        });

      case "alta-performance":
        return relatorios.filter((rel) => rel.percentual_uso >= 50);

      case "todos":
      default:
        return relatorios;
    }
  }

  gerarRelatoriosDosDadosLocais(eventos, vouchers) {
    return eventos.map((evento) => {
      const vouchersEvento = vouchers.filter((v) => v.eventoId === evento.id);
      const total = vouchersEvento.length;
      const ativos = vouchersEvento.filter((v) => v.status === "ativo").length;
      const usados = vouchersEvento.filter((v) => v.status === "usado").length;
      const expirados = vouchersEvento.filter(
        (v) => v.status === "expirado"
      ).length; // ✅ NOVO: Calcular quantidade devolvida
      const devolvidos = vouchersEvento.filter(
        (v) => v.status === "devolvido"
      ).length; // CORRIGIR O CÁLCULO DO PERCENTUAL

      const percentual_uso =
        total > 0 ? parseFloat(((usados / total) * 100).toFixed(2)) : 0;

      return {
        id: evento.id,
        nome: evento.nome,
        data_evento: new Date(evento.data).toLocaleDateString("pt-BR"),
        total_vouchers: total,
        ativos: ativos,
        usados: usados,
        expirados: expirados, // ✅ NOVO CAMPO
        devolvidos: devolvidos,
        percentual_uso: percentual_uso,
      };
    });
  }

  mostrarMensagemSemDados() {
    const tbody = document.querySelector("#relatorios .events-table tbody");
    if (!tbody) return;

    tbody.innerHTML = `
            <tr>
                <td colspan="9" class="text-center">
                    <div class="alert alert-info">
                        <i class="bi bi-info-circle"></i> 
                        Nenhum dado encontrado. 
                        <br><small>Cadastre eventos e vouchers para ver os relatórios.</small>
                    </div>
                </td>
            </tr>
        `;

    const kpiElements = document.querySelectorAll(".kpi-value");
    kpiElements.forEach((kpi) => (kpi.textContent = "0"));
  }

  atualizarTabelaRelatorios(relatorios) {
    const tbody = document.querySelector("#relatorios .events-table tbody");
    if (!tbody) return;

    tbody.innerHTML = "";

    if (relatorios.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="9" class="text-center">Nenhum evento encontrado com este filtro.</td></tr>';
      return;
    }

    relatorios.forEach((relatorio) => {
      const row = document.createElement("tr");

      let percentClass = "usage-low";
      if (relatorio.percentual_uso > 50) percentClass = "usage-high";
      else if (relatorio.percentual_uso > 25) percentClass = "usage-medium";

      row.innerHTML = `
                <td><strong>${relatorio.id}</strong></td>
                <td>${relatorio.nome}</td>
                <td>${relatorio.data_evento}</td>
                <td>${relatorio.total_vouchers}</td>
                <td><span class="status-badge badge-active">${
        relatorio.ativos
      }</span></td>
                <td><span class="status-badge badge-used">${
        relatorio.usados
      }</span></td>
                <td><span class="status-badge badge-expired">${
        relatorio.expirados
      }</span></td>
                <!-- ✅ NOVA COLUNA: QUANTIDADE DEVOLVIDA -->
                <td><span class="status-badge badge-devolved">${
        relatorio.devolvidos || 0
      }</span></td>
                <td><span class="usage-percent ${percentClass}">${
        relatorio.percentual_uso
      }%</span></td>
            `;
      tbody.appendChild(row);
    });
  }

  atualizarKPIs(relatorios) {
    console.log("🔍 DEBUG KPIs - Dados recebidos:", relatorios);

    if (!relatorios || relatorios.length === 0) {
      const kpiElements = document.querySelectorAll(".kpi-value");
      kpiElements.forEach((kpi) => (kpi.textContent = "0"));
      return;
    }

    const totalEventos = relatorios.length;
    const totalVouchers = relatorios.reduce(
      (sum, rel) => sum + (parseInt(rel.total_vouchers) || 0),
      0
    );
    const vouchersAtivos = relatorios.reduce(
      (sum, rel) => sum + (parseInt(rel.ativos) || 0),
      0
    );
    const vouchersUsados = relatorios.reduce(
      (sum, rel) => sum + (parseInt(rel.usados) || 0),
      0
    );
    const vouchersDevolvidos = relatorios.reduce(
      (sum, rel) => sum + (parseInt(rel.devolvidos) || 0),
      0
    );

    console.log("🔍 DEBUG KPIs - Cálculos:", {
      totalEventos,
      totalVouchers,
      vouchersAtivos,
      vouchersUsados,
      vouchersDevolvidos,
    }); // CORRIGIR O CÁLCULO DA TAXA DE USO

    const taxaUso =
      totalVouchers > 0
        ? Math.round((vouchersUsados / totalVouchers) * 100)
        : 0;

    const kpiElements = document.querySelectorAll(".kpi-value");
    if (kpiElements.length >= 4) {
      kpiElements[0].textContent = totalEventos.toString();
      kpiElements[1].textContent = vouchersAtivos.toString();
      kpiElements[2].textContent = `${taxaUso}%`;
      kpiElements[3].textContent = vouchersDevolvidos.toString(); // Mostrar devolvidos no último KPI
    }

    console.log("🔍 DEBUG KPIs - Resultados finais:", {
      eventos: kpiElements[0]?.textContent,
      ativos: kpiElements[1]?.textContent,
      taxaUso: kpiElements[2]?.textContent,
      devolvidos: kpiElements[3]?.textContent,
    });
  } // 🆕 FUNÇÃO PARA OBTER DADOS ATUAIS

  async obterDadosParaExportacao() {
    try {
      // Tentar obter da API primeiro
      const response = await fetch(`${API_URL}/relatorios`);
      if (response.ok) {
        return await response.json();
      }
    } catch (error) {
      console.log("API não disponível, usando dados locais para exportação");
    } // Fallback para dados locais

    try {
      const eventosLocais = JSON.parse(localStorage.getItem("eventos")) || [];
      const vouchersLocais = JSON.parse(localStorage.getItem("vouchers")) || [];

      if (eventosLocais.length > 0) {
        return this.gerarRelatoriosDosDadosLocais(
          eventosLocais,
          vouchersLocais
        );
      }
    } catch (error) {
      console.error("Erro ao obter dados locais:", error);
    }

    return [];
  } // 🆕 FUNÇÃO PARA PREPARAR DADOS PARA EXPORTAÇÃO

  prepararDadosParaExportacao(relatorios) {
    return relatorios.map((relatorio) => ({
      ID: relatorio.id,
      Evento: relatorio.nome,
      "Data do Evento": relatorio.data_evento,
      "Total de Vouchers": relatorio.total_vouchers,
      "Vouchers Ativos": relatorio.ativos,
      "Vouchers Usados": relatorio.usados,
      "Vouchers Expirados": relatorio.expirados, // ✅ NOVA COLUNA NA EXPORTAÇÃO
      "Vouchers Devolvidos": relatorio.devolvidos || 0,
      "Taxa de Uso (%)": parseFloat(relatorio.percentual_uso) || 0,
    }));
  } // 🆕 FUNÇÃO PRINCIPAL DE EXPORTAÇÃO (CSV)

  async exportarDados() {
    try {
      console.log("📤 Iniciando exportação para CSV...");

      const relatorios = await this.obterDadosParaExportacao();

      if (!relatorios || relatorios.length === 0) {
        this.mostrarMensagem(
          "Nenhum dado disponível para exportar.",
          "warning"
        );
        return;
      } // Preparar dados para CSV

      const dadosExportacao = this.prepararDadosParaExportacao(relatorios); // Criar cabeçalho CSV

      const cabecalho = Object.keys(dadosExportacao[0]); // Criar linhas de dados

      const linhas = dadosExportacao.map((objeto) =>
        cabecalho.map((campo) => {
          const valor = objeto[campo]; // Adicionar aspas se o valor contiver vírgula
          return typeof valor === "string" && valor.includes(",")
            ? `"${valor}"`
            : valor;
        })
      ); // Combinar cabeçalho e dados

      const conteudoCSV = [cabecalho, ...linhas]
        .map((linha) => linha.join(","))
        .join("\n"); // Criar blob e fazer download

      const blob = new Blob(["\uFEFF" + conteudoCSV], {
        type: "text/csv;charset=utf-8;",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      const dataHoje = new Date().toISOString().split("T")[0];
      link.download = `relatorio_vouchers_${dataHoje}.csv`;
      link.href = url;
      link.style.display = "none";

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      this.mostrarMensagem(
        "Relatório exportado para CSV com sucesso! O arquivo pode ser aberto no Excel.",
        "success"
      );
      console.log("✅ Exportação para CSV concluída!");
    } catch (error) {
      console.error("❌ Erro na exportação para CSV:", error);
      this.mostrarMensagem("Erro ao exportar: " + error.message, "danger");
    }
  } // FUNÇÃO DE IMPRESSÃO ATUALIZADA COM NUMERAÇÃO SEQUENCIAL

  async gerarPaginaDeImpressao(vouchers, tamanho = "80") {
    if (vouchers.length === 0) {
      alert("Nenhum voucher para imprimir.");
      return;
    }

    console.log(`🎫 Iniciando impressão de ${vouchers.length} vouchers`); // Verificar se o serviço de impressão térmica está disponível

    try {
      const response = await fetch("http://localhost:3000/health");
      const status = await response.json();

      if (status.impressora === "conectada") {
        // USAR IMPRESSORA TÉRMICA COM CORTE AUTOMÁTICO
        await this.imprimirComImpressoraTermica(vouchers);
        return;
      }
    } catch (error) {
      console.log("⚠️ Serviço de impressão offline:", error.message);
    } // Fallback: impressão normal

    console.log("🖨️ Usando impressão normal (fallback)");
    this.imprimirNormal(vouchers);
  } // FUNÇÃO PARA IMPRESSÃO TÉRMICA COM CORTE AUTOMÁTICO

  async imprimirComImpressoraTermica(vouchers) {
    const totalVouchers = vouchers.length; // Confirmação do usuário

    const confirmacao = confirm(
      `🎫 IMPRESSORA TÉRMICA DETECTADA! 🖨️\n\n` +
        `Deseja imprimir ${totalVouchers} vouchers com CORTE AUTOMÁTICO?\n\n` +
        `✅ Numeração sequencial visual: 1 de ${totalVouchers}, 2 de ${totalVouchers}, etc.\n` +
        `✅ Código de barras mantido para validação\n` +
        `✅ Todos sairão cortados automaticamente\n\n` +
        `Clique em OK para imprimir ou Cancelar para impressão normal.`
    );

    if (!confirmacao) {
      this.imprimirNormal(vouchers);
      return;
    } // Mostrar interface de progresso

    const modalProgresso = this.mostrarModalProgresso(totalVouchers);

    try {
      console.log(`🖨️ Iniciando impressão em lote: ${totalVouchers} vouchers`); // ✅ CORREÇÃO: Manter o código original do voucher para validação // Apenas adicionar a numeração como campo extra, sem substituir o código

      const vouchersParaImpressao = vouchers.map((voucher, index) => ({
        ...voucher, // MANTER O CÓDIGO ORIGINAL para validação // código permanece como estava (ex: "expirado-000002") // Adicionar numeração apenas como campo visual
        numeracao: `${index + 1} de ${totalVouchers}`,
        indice: index + 1,
        total: totalVouchers,
      }));

      const response = await fetch("http://localhost:3000/imprimir-lote", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          vouchers: vouchersParaImpressao,
          delayEntreVouchers: 2000, // ✅ MANTER O CÓDIGO ORIGINAL para validação
          usarNumeracao: false, // Não substituir o código
        }),
      });

      const resultado = await response.json(); // Fechar modal de progresso

      modalProgresso.fechar(); // Mostrar resultado

      if (resultado.success) {
        alert(
          `🎉 IMPRESSÃO CONCLUÍDA! 🎉\n\n` +
            `✅ ${resultado.impressos} vouchers impressos e CORTADOS\n` +
            `📝 Numeração visual: 1 de ${totalVouchers} até ${totalVouchers} de ${totalVouchers}\n` +
            `🔐 Códigos de validação mantidos\n` +
            `❌ ${resultado.erros} erros\n\n` +
            `Todos os vouchers foram cortados automaticamente!`
        );

        console.log("📊 Resultado detalhado:", resultado);
      } else {
        throw new Error(resultado.error);
      }
    } catch (error) {
      modalProgresso.fechar();
      alert(
        `❌ Erro na impressão automática:\n${error.message}\n\n` +
          `Voltando para impressão normal...`
      );
      this.imprimirNormal(vouchers);
    }
  } // FUNÇÃO AUXILIAR - Modal de Progresso

  mostrarModalProgresso(total) {
    const modal = document.createElement("div");
    modal.id = "modal-impressao-fiep";
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.9);
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        color: white;
        z-index: 10000;
        font-family: Arial, sans-serif;
    `;

    modal.innerHTML = `
        <div style="text-align: center; background: #2c3e50; padding: 30px; border-radius: 15px; min-width: 400px; max-width: 90%;">
            <h2 style="color: #27ae60; margin-bottom: 20px;">🖨️ Imprimindo Vouchers</h2>
            
            <div style="margin: 25px 0;">
                <div style="font-size: 48px; margin-bottom: 15px;">⏳</div>
                <p style="font-size: 18px; margin: 10px 0;">Processando <strong>${total}</strong> vouchers...</p>
                <p style="font-size: 14px; color: #bdc3c7; margin: 5px 0;">
                    <span style="color: #27ae60;">✓</span> Numeração sequencial: 1 de ${total}, 2 de ${total}, etc.
                </p>
                <p style="font-size: 14px; color: #bdc3c7; margin: 5px 0;">
                    <span style="color: #27ae60;">✓</span> Corte automático ativado
                </p>
            </div>
            
            <div style="background: #34495e; border-radius: 10px; overflow: hidden; margin: 20px 0;">
                <div id="progresso-bar-fiep" style="height: 12px; background: #27ae60; width: 0%; transition: width 0.3s;"></div>
            </div>
            
            <div id="progresso-texto-fiep" style="font-size: 14px; color: #ecf0f1; margin: 10px 0;">
                Iniciando impressão em lote...
            </div>
            
            <div style="margin-top: 20px; padding: 10px; background: #1a252f; border-radius: 5px;">
                <p style="font-size: 12px; color: #95a5a6; margin: 0;">
                    ⚠️ Não feche esta janela durante a impressão
                </p>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    return {
      atualizar: (atual, mensagem) => {
        const percentual = Math.min((atual / total) * 100, 100);
        const bar = document.getElementById("progresso-bar-fiep");
        const texto = document.getElementById("progresso-texto-fiep");

        if (bar) bar.style.width = percentual + "%";
        if (texto) {
          texto.innerHTML =
            mensagem ||
            `Imprimindo ${atual} de ${total} vouchers... (${Math.round(
              percentual
            )}%)`;
        }
      },
      fechar: () => {
        const modal = document.getElementById("modal-impressao-fiep");
        if (modal && document.body.contains(modal)) {
          document.body.removeChild(modal);
        }
      },
    };
  } // FUNÇÃO DE IMPRESSÃO NORMAL (fallback) - ATUALIZADA COM NUMERAÇÃO

  imprimirNormal(vouchers) {
    const impressaoJanela = window.open("", "_blank");

    let htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Vouchers para Impressão - FIEP</title>
            <style>
                * {
                    margin: 0;
                    padding: 0;
                    box-sizing: border-box;
                }
                body { 
                    font-family: 'Arial', sans-serif; 
                    margin: 0; 
                    padding: 10px;
                    background: white;
                    width: 80mm;
                }
                .voucher { 
                    width: 100%; 
                    padding: 12px;
                    border: 2px solid #000;
                    margin-bottom: 10px;
                    text-align: center;
                    page-break-after: always;
                    background: white;
                    position: relative;
                }
                .voucher:last-child {
                    page-break-after: auto;
                }
                .logo {
                    font-size: 16px;
                    font-weight: bold;
                    color: #2c3e50;
                    margin-bottom: 8px;
                    text-transform: uppercase;
                }
                .titulo-voucher {
                    font-size: 14px;
                    font-weight: bold;
                    margin: 5px 0;
                    color: #000;
                }
                .evento-info {
                    font-size: 10px;
                    margin: 3px 0;
                    color: #333;
                }
                .validade {
                    font-size: 9px;
                    color: #666;
                    margin-top: 5px;
                }
                .numeracao {
                    font-size: 8px;
                    color: #999;
                    position: absolute;
                    bottom: 5px;
                    right: 10px;
                }
                .numeracao-container {
                    margin: 10px 0;
                    padding: 12px;
                    background: #f8f9fa;
                    border: 2px solid #2c3e50;
                    border-radius: 8px;
                    text-align: center;
                }
                .numeracao-principal {
                    font-size: 20px;
                    font-weight: bold;
                    color: #2c3e50;
                    margin: 0;
                }
                .numeracao-legenda {
                    font-size: 10px;
                    color: #666;
                    margin-top: 4px;
                    text-transform: uppercase;
                }
                .detalhes {
                    background: #f8f9fa;
                    padding: 6px;
                    margin: 8px 0;
                    border-radius: 3px;
                    border: 1px dashed #ccc;
                }
                .codigo-barras {
                    margin: 8px 0;
                    padding: 5px;
                    background: white;
                }
                .codigo-texto {
                    font-size: 8px;
                    font-family: 'Courier New', monospace;
                    letter-spacing: 1px;
                    margin-top: 2px;
                }
                
                /* Configurações de impressão COM CORTE */
                @media print { 
                    body { 
                        margin: 0;
                        padding: 0;
                        width: 80mm;
                    }
                    .voucher { 
                        border: 2px solid #000;
                        margin-bottom: 0;
                        height: 100mm;
                        display: flex;
                        flex-direction: column;
                        justify-content: space-between;
                        page-break-after: always !important;
                        break-after: page !important;
                    }
                    .voucher:last-child {
                        page-break-after: auto !important;
                        break-after: auto !important;
                    }
                    @page { 
                        margin: 0;
                        size: 80mm 100mm;
                    }
                    .no-print {
                        display: none;
                    }
                }
            </style>
        </head>
        <body>
            <div id="container-vouchers">`;

    vouchers.forEach((voucher, index) => {
      // ✅ MANTER O CÓDIGO ORIGINAL para validação
      const codigoOriginal = voucher.codigo || `voucher-${voucher.id}`;
      const numeracao = `${index + 1} de ${vouchers.length}`; // PEGAR OS TIPOS DO VOUCHER PARA MOSTRAR NA IMPRESSÃO

      const tipoBebida =
        voucher.tipo_bebida === "com_bebida" ? "COM BEBIDA" : "SEM BEBIDA";
      const tipoAcesso =
        voucher.tipo_acesso === "interno" ? "ACESSO INTERNO" : "ACESSO EXTERNO";

      htmlContent += `
                <div class="voucher">
                    <div>
                        <div class="logo">FIEP - VOUCHER</div>
                        
                        <!-- NUMERAÇÃO SEQUENCIAL (APENAS VISUAL) -->
                        <div class="numeracao-container">
                            <div class="numeracao-principal">${index + 1} de ${
        vouchers.length
      }</div>
                            <div class="numeracao-legenda">Voucher ${
        index + 1
      }</div>
                        </div>
                        
                        <!-- MOSTRAR TIPO DE BEBIDA NO TÍTULO -->
                        <div class="titulo-voucher">VOUCHER DE ALMOÇO - ${tipoBebida}</div>
                        
                        <div class="detalhes">
                            <div class="evento-info">
                                <strong>Evento:</strong><br>
                                ${
        voucher.nome_evento || voucher.eventoNome || "N/A"
      }
                            </div>
                            <div class="evento-info">
                                <strong>Data:</strong><br>
                                ${
        voucher.data_formatada ||
        voucher.data_criacao ||
        new Date().toLocaleDateString("pt-BR")
      }
                            </div>
                            <!-- MOSTRAR TIPO DE ACESSO -->
                            <div class="evento-info">
                                <strong>Acesso:</strong><br>
                                ${tipoAcesso}
                            </div>
                        </div>

                        <!-- ✅ CÓDIGO DE BARRAS PARA VALIDAÇÃO -->
                        <div class="codigo-barras">
                            <svg id="barcode-${index}"></svg>
                            <div class="codigo-texto">${codigoOriginal}</div>
                        </div>
                        
                        <div class="validade">
                            <strong>Validade:</strong> ${
        voucher.data_expiracao || "N/A"
      }<br>
                            Apresente no local do evento
                        </div>
                    </div>
                    
                    <div class="numeracao">${numeracao}</div>
                </div>`;
    });

    htmlContent += `
            </div>
            <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"></script>
            <script>
                // Gerar códigos de barras
                setTimeout(() => {
                    ${vouchers
      .map((voucher, index) => {
        const codigo = voucher.codigo || `voucher-${voucher.id}`;
        return `
                        JsBarcode("#barcode-${index}", "${codigo}", {
                          format: "CODE128",
                          width: 1,
                          height: 30,
                          displayValue: false
                        });`;
      })
      .join("")}
                }, 100);

                // Imprimir automaticamente
                setTimeout(() => {
                    window.print();
                }, 500);

                // Fechar janela após impressão
                window.onafterprint = function() {
                    setTimeout(() => {
                        window.close();
                    }, 1000);
                };
            </script>
        </body>
        </html>`;

    impressaoJanela.document.write(htmlContent);
    impressaoJanela.document.close();
  }

  gerarIdUnico() {
    return Date.now() + Math.floor(Math.random() * 1000);
  }

  gerarCodigoVoucher() {
    const caracteres = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let codigo = "";
    for (let i = 0; i < 8; i++) {
      codigo += caracteres.charAt(
        Math.floor(Math.random() * caracteres.length)
      );
    }
    return codigo;
  }

  salvarDados() {
    localStorage.setItem("eventos", JSON.stringify(this.eventos));
    localStorage.setItem("vouchers", JSON.stringify(this.vouchers));
  }
}

// Inicializar o sistema
document.addEventListener("DOMContentLoaded", () => {
  new VoucherSystem();
});
