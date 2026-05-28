const API_URL = ""; // Host da API para testes locais

document.addEventListener("DOMContentLoaded", () => {
  // Verifica se já existe um token de login válido (usuário já logado)
  const token = localStorage.getItem("auth_token");
  if (token) {
    // Se já tiver token, vai direto para o sistema
    window.location.href = "index.html";
    return;
  }

  // Garante que o evento de submissão do formulário seja capturado
  const loginForm = document.getElementById("form-login");

  if (loginForm) {
    loginForm.addEventListener("submit", handleLogin);

    // Foca automaticamente no campo de email
    document.getElementById("loginEmail").focus();
  } else {
    console.error("ERRO: Form de Login não encontrado no HTML.");
  }
});

async function handleLogin(event) {
  event.preventDefault();
  const email = document.getElementById("loginEmail").value;
  const senha = document.getElementById("loginSenha").value;
  const feedback = document.getElementById("login-feedback");
  const submitBtn = event.target.querySelector('button[type="submit"]');

  // Feedback de carregamento
  feedback.className = "mt-3 text-center text-primary";
  feedback.innerHTML =
    '<i class="bi bi-arrow-repeat spinner me-2"></i>Validando credenciais...';
  submitBtn.disabled = true;

  try {
    const response = await fetch(`${API_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha }),
    });
    const result = await response.json();

    if (response.ok) {
      // ✅ SUCESSO: Armazena o token E OS DADOS DO USUÁRIO
      localStorage.setItem("auth_token", result.token);
      localStorage.setItem("user_name", result.nome); // ← Nome do usuário
      localStorage.setItem("user_email", result.email); // ← Email do usuário

      feedback.className = "mt-3 text-center text-success";
      feedback.innerHTML =
        '<i class="bi bi-check-circle me-2"></i>Login realizado com sucesso! Redirecionando...';

      // Redireciona após breve delay
      setTimeout(() => {
        window.location.href = "index.html";
      }, 1000);
    } else {
      // ERRO: Mostra mensagem de erro
      feedback.className = "mt-3 text-center text-danger";
      feedback.innerHTML = `<i class="bi bi-exclamation-triangle me-2"></i>${
        result.erro || "E-mail ou senha incorretos."
      }`;
      submitBtn.disabled = false;

      // Foca no campo de senha para nova tentativa
      document.getElementById("loginSenha").focus();
    }
  } catch (error) {
    console.error("Erro no login:", error);
    feedback.className = "mt-3 text-center text-danger";
    feedback.innerHTML =
      '<i class="bi bi-wifi-off me-2"></i>Erro ao conectar com o servidor. Verifique sua conexão.';
    submitBtn.disabled = false;
  }
}

// Permite que o Enter submeta o formulário
document
  .getElementById("loginSenha")
  .addEventListener("keypress", function (event) {
    if (event.key === "Enter") {
      event.preventDefault();
      document.getElementById("form-login").dispatchEvent(new Event("submit"));
    }
  });
