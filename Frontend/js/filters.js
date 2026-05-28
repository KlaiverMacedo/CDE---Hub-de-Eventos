// filters.js - Sistema de Filtros para a Tabela de Eventos

let eventosData = [];
let filteredData = [];
let currentSort = { column: "id", direction: "asc" };
let currentPage = 1;
const itemsPerPage = 10;

// Dados de exemplo (substitua pelos dados reais do seu sistema)
const eventosExemplo = [
  {
    id: 43,
    evento: "Fiep 82 anos",
    data: "Fri, 31 Oct 2025 00:00:00 GMT",
    total: 10,
    ativos: 10,
    usados: 0,
    expirados: 0,
    uso: 0.0,
  },
  {
    id: 44,
    evento: "thayssa",
    data: "Sun, 19 Oct 2025 00:00:00 GMT",
    total: 20,
    ativos: 16,
    usados: 4,
    expirados: 0,
    uso: 20.0,
  },
  {
    id: 47,
    evento: "teste definitivo",
    data: "Sun, 19 Oct 2025 00:00:00 GMT",
    total: 50,
    ativos: 50,
    usados: 0,
    expirados: 0,
    uso: 0.0,
  },
  {
    id: 38,
    evento: "teste novo",
    data: "Thu, 16 Oct 2025 00:00:00 GMT",
    total: 1,
    ativos: 1,
    usados: 0,
    expirados: 0,
    uso: 0.0,
  },
  {
    id: 45,
    evento: "gggg",
    data: "Mon, 13 Oct 2025 00:00:00 GMT",
    total: 2,
    ativos: 1,
    usados: 1,
    expirados: 0,
    uso: 50.0,
  },
];

function initFilters() {
  eventosData = [...eventosExemplo];
  filteredData = [...eventosData];

  // Inicializar a tabela
  renderTable();

  // Configurar eventos
  setupEventListeners();

  // Atualizar KPIs
  updateKPIs();
}

function setupEventListeners() {
  // Busca rápida
  document
    .getElementById("search-events")
    .addEventListener("input", applyFilters);
  document
    .getElementById("clear-search")
    .addEventListener("click", clearSearch);

  // Filtros avançados
  document
    .getElementById("aplicar-filtros")
    .addEventListener("click", applyFilters);
  document
    .getElementById("limpar-filtros")
    .addEventListener("click", clearAllFilters);
  document
    .getElementById("toggle-filters")
    .addEventListener("click", toggleFilters);

  // Ordenação
  document.querySelectorAll("th[data-sort]").forEach((th) => {
    th.addEventListener("click", () => sortTable(th.dataset.sort));
  });

  // Paginação
  document.getElementById("prev-page").addEventListener("click", prevPage);
  document.getElementById("next-page").addEventListener("click", nextPage);

  // Filtros rápidos
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      document
        .querySelectorAll(".filter-btn")
        .forEach((b) => b.classList.remove("active"));
      e.target.classList.add("active");
      applyQuickFilter(e.target.dataset.filtro);
    });
  });
}

function applyFilters() {
  const searchTerm = document
    .getElementById("search-events")
    .value.toLowerCase();
  const filterEvento = document
    .getElementById("filter-evento")
    .value.toLowerCase();
  const filterDataInicio = document.getElementById("filter-data-inicio").value;
  const filterDataFim = document.getElementById("filter-data-fim").value;
  const filterStatus = document.getElementById("filter-status").value;
  const filterUso = document.getElementById("filter-uso").value;

  filteredData = eventosData.filter((evento) => {
    // Filtro de busca rápida
    if (searchTerm && !evento.evento.toLowerCase().includes(searchTerm)) {
      return false;
    }

    // Filtro por nome do evento
    if (filterEvento && !evento.evento.toLowerCase().includes(filterEvento)) {
      return false;
    }

    // Filtro por data
    if (filterDataInicio || filterDataFim) {
      const eventDate = new Date(evento.data);
      if (filterDataInicio && eventDate < new Date(filterDataInicio)) {
        return false;
      }
      if (filterDataFim && eventDate > new Date(filterDataFim)) {
        return false;
      }
    }

    // Filtro por status
    if (filterStatus) {
      if (filterStatus === "ativos" && evento.ativos === 0) return false;
      if (filterStatus === "usados" && evento.usados === 0) return false;
      if (filterStatus === "expirados" && evento.expirados === 0) return false;
    }

    // Filtro por % de uso
    if (filterUso) {
      if (filterUso === "alta" && evento.uso <= 50) return false;
      if (filterUso === "media" && (evento.uso < 20 || evento.uso > 50))
        return false;
      if (filterUso === "baixa" && evento.uso >= 20) return false;
    }

    return true;
  });

  currentPage = 1;
  renderTable();
  updateKPIs();
}

function applyQuickFilter(tipo) {
  switch (tipo) {
    case "ativos":
      filteredData = eventosData.filter((e) => e.ativos > 0);
      break;
    case "concluidos":
      filteredData = eventosData.filter((e) => e.usados > 0);
      break;
    case "este-mes":
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      filteredData = eventosData.filter((e) => new Date(e.data) >= firstDay);
      break;
    case "alta-performance":
      filteredData = eventosData.filter((e) => e.uso >= 50);
      break;
    default:
      filteredData = [...eventosData];
  }

  currentPage = 1;
  renderTable();
  updateKPIs();
}

function clearSearch() {
  document.getElementById("search-events").value = "";
  applyFilters();
}

function clearAllFilters() {
  document.getElementById("search-events").value = "";
  document.getElementById("filter-evento").value = "";
  document.getElementById("filter-data-inicio").value = "";
  document.getElementById("filter-data-fim").value = "";
  document.getElementById("filter-status").value = "";
  document.getElementById("filter-uso").value = "";

  // Reativar filtro "Todos"
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.classList.remove("active");
    if (btn.dataset.filtro === "todos") {
      btn.classList.add("active");
    }
  });

  applyFilters();
}

function toggleFilters() {
  const content = document.getElementById("filter-content");
  const button = document.getElementById("toggle-filters");
  const icon = button.querySelector("i");

  content.classList.toggle("collapsed");
  if (content.classList.contains("collapsed")) {
    icon.className = "bi bi-chevron-right";
  } else {
    icon.className = "bi bi-chevron-down";
  }
}

function sortTable(column) {
  if (currentSort.column === column) {
    currentSort.direction = currentSort.direction === "asc" ? "desc" : "asc";
  } else {
    currentSort.column = column;
    currentSort.direction = "asc";
  }

  // Atualizar indicadores visuais
  document.querySelectorAll("th[data-sort]").forEach((th) => {
    th.classList.remove("sort-asc", "sort-desc");
    const icon = th.querySelector("i");
    if (icon) icon.className = "bi bi-arrow-down-up";
  });

  const currentTh = document.querySelector(`th[data-sort="${column}"]`);
  const icon = currentTh.querySelector("i");
  currentTh.classList.add(`sort-${currentSort.direction}`);
  icon.className =
    currentSort.direction === "asc" ? "bi bi-arrow-up" : "bi bi-arrow-down";

  // Ordenar dados
  filteredData.sort((a, b) => {
    let aValue = a[column];
    let bValue = b[column];

    if (column === "data") {
      aValue = new Date(aValue);
      bValue = new Date(bValue);
    }

    if (aValue < bValue) return currentSort.direction === "asc" ? -1 : 1;
    if (aValue > bValue) return currentSort.direction === "asc" ? 1 : -1;
    return 0;
  });

  renderTable();
}

function renderTable() {
  const tbody = document.getElementById("events-table-body");
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const pageData = filteredData.slice(startIndex, endIndex);

  if (pageData.length === 0) {
    tbody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center">
                    <div class="alert alert-info">
                        <i class="bi bi-info-circle"></i>
                        Nenhum evento encontrado com os filtros aplicados.
                    </div>
                </td>
            </tr>
        `;
  } else {
    tbody.innerHTML = pageData
      .map(
        (evento) => `
            <tr>
                <td>${evento.id}</td>
                <td>${highlightText(
                  evento.evento,
                  document.getElementById("search-events").value
                )}</td>
                <td>${formatDate(evento.data)}</td>
                <td>${evento.total}</td>
                <td><span class="status-badge badge-ativo">${
                  evento.ativos
                }</span></td>
                <td><span class="status-badge badge-usado">${
                  evento.usados
                }</span></td>
                <td><span class="status-badge badge-expirado">${
                  evento.expirados
                }</span></td>
                <td class="usage-percent ${getUsageClass(
                  evento.uso
                )}">${evento.uso.toFixed(2)}%</td>
            </tr>
        `
      )
      .join("");
  }

  updatePagination();
  updateTableInfo();
}

function highlightText(text, searchTerm) {
  if (!searchTerm) return text;
  const regex = new RegExp(`(${searchTerm})`, "gi");
  return text.replace(regex, '<mark class="highlight">$1</mark>');
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString("pt-BR");
}

function getUsageClass(usage) {
  if (usage >= 50) return "usage-high";
  if (usage >= 20) return "usage-medium";
  return "usage-low";
}

function updatePagination() {
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const prevBtn = document.getElementById("prev-page");
  const nextBtn = document.getElementById("next-page");
  const pageInfo = document.getElementById("page-info");

  prevBtn.disabled = currentPage === 1;
  nextBtn.disabled = currentPage === totalPages || totalPages === 0;

  pageInfo.textContent = `Página ${currentPage} de ${totalPages}`;
}

function updateTableInfo() {
  const total = filteredData.length;
  const start = Math.min((currentPage - 1) * itemsPerPage + 1, total);
  const end = Math.min(currentPage * itemsPerPage, total);

  document.getElementById(
    "table-info"
  ).textContent = `Mostrando ${start} a ${end} de ${total} eventos`;
}

function prevPage() {
  if (currentPage > 1) {
    currentPage--;
    renderTable();
  }
}

function nextPage() {
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  if (currentPage < totalPages) {
    currentPage++;
    renderTable();
  }
}

function updateKPIs() {
  const totalEventos = eventosData.length;
  const vouchersAtivos = eventosData.reduce((sum, e) => sum + e.ativos, 0);
  const taxaUso =
    eventosData.length > 0
      ? (
          (eventosData.reduce((sum, e) => sum + e.usados, 0) /
            eventosData.reduce((sum, e) => sum + e.total, 0)) *
          100
        ).toFixed(1)
      : 0;
  const vouchersExpirados = eventosData.reduce(
    (sum, e) => sum + e.expirados,
    0
  );

  document.querySelectorAll(".kpi-value")[0].textContent = totalEventos;
  document.querySelectorAll(".kpi-value")[1].textContent = vouchersAtivos;
  document.querySelectorAll(".kpi-value")[2].textContent = `${taxaUso}%`;
  document.querySelectorAll(".kpi-value")[3].textContent = vouchersExpirados;
}

// Inicializar quando o DOM estiver carregado
document.addEventListener("DOMContentLoaded", initFilters);
