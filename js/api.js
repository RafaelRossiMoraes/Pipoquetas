// api.js — cliente da API do Pipoquetas.
// Fala com js/api-local.js (dentro do navegador, sem servidor), usando os endereços /api/... do projeto:
//   api("GET", "/api/eu")            api("POST", "/api/login", {...})
// A sessão é um token guardado no navegador e conferido sempre no servidor.
(function () {
  var CHAVE_TOKEN = "pipo_sessao_token";
  var CHAVE_MIGRACAO = "pipo_migrado_bd";

  window.pipoServidorOn = true; // vira false quando o servidor não responde

  function ler(chave) { try { return localStorage.getItem(chave) || ""; } catch (e) { return ""; } }
  function gravar(chave, valor) { try { if (valor) localStorage.setItem(chave, valor); else localStorage.removeItem(chave); } catch (e) { /* sem storage */ } }

  window.pipoToken = function () { return ler(CHAVE_TOKEN); };
  window.pipoSetToken = function (token) { gravar(CHAVE_TOKEN, token || ""); };

  function rotaDe(caminho) {
    return String(caminho == null ? "" : caminho).replace(/^\/?api\//, "");
  }

  // Sem servidor: js/api-local.js responde dentro do próprio navegador (mesmas rotas e respostas do PHP).
  function pedirLocal(metodo, caminho, dados) {
    var resposta = $.Deferred();
    window.pipoApiLocal(metodo, rotaDe(caminho), metodo === "GET" ? {} : (dados || {}), window.pipoToken())
      .then(function (r) {
        window.pipoServidorOn = true;
        if (r.status >= 200 && r.status < 300) {
          resposta.resolve(r.corpo);
        } else {
          var msg = (r.corpo && r.corpo.erro) || "Algo deu errado. Tente de novo.";
          resposta.reject({ status: r.status, responseJSON: r.corpo }, "error", msg);
        }
      });
    return resposta.promise();
  }

  function pedir(metodo, caminho, dados) {
    return pedirLocal(metodo, caminho, dados);
  }

  // Traz do navegador para o banco as contas que existiam no localStorage (uma única vez).
  var migracao = null;
  function garantirMigracao() {
    if (migracao) return migracao;
    migracao = $.Deferred().resolve().promise();
    if (ler(CHAVE_MIGRACAO)) return migracao; // já migrou em outra visita
    var bruto = "";
    try { bruto = localStorage.getItem("pipo_clientes") || ""; } catch (e) { bruto = ""; }
    var lista = null;
    try { lista = bruto ? JSON.parse(bruto) : null; } catch (e) { lista = null; }
    if (!lista || !lista.length) {
      gravar(CHAVE_MIGRACAO, "1");
      return migracao;
    }
    // a migração nunca bloqueia o site: se falhar, as requisições continuam normalmente
    var d = $.Deferred();
    migracao = d.promise();
    pedir("POST", "/api/clientes/importar", { clientes: lista })
      .done(function () { gravar(CHAVE_MIGRACAO, "1"); })
      .always(function () { d.resolve(); });
    return migracao;
  }

  window.api = function (metodo, caminho, dados) {
    return garantirMigracao().then(function () {
      return pedir(metodo, caminho, dados);
    });
  };

  // Botão da tela de login: baixa os cadastros como arquivo JSON
  window.baixarClientesJson = function () {
    window.api("GET", "/api/clientes/export").done(function (r) {
      var lista = (r && r.clientes) ? r.clientes : ($.isArray(r) ? r : []);
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(lista, null, 2)], { type: "application/json" }));
      a.download = "clientes.json";
      a.click();
    }).fail(function (x) {
      window.pipoAviso(window.erroMsg(x));
    });
  };

  // Aviso rápido (usado quando o servidor não responde)
  window.pipoAviso = function (texto) {
    if (!texto) return;
    var $aviso = $("#pipoAviso");
    if (!$aviso.length) {
      $aviso = $('<div id="pipoAviso" role="status"></div>').appendTo("body");
    }
    $aviso.text(texto).addClass("visible");
    clearTimeout($aviso.data("t"));
    $aviso.data("t", setTimeout(function () { $aviso.removeClass("visible"); }, 4200));
  };

  // Aviso com HTML (para mensagens com link)
  window.pipoAvisoHtml = function (html) {
    if (!html) return;
    var $aviso = $("#pipoAviso");
    if (!$aviso.length) {
      $aviso = $('<div id="pipoAviso" role="status"></div>').appendTo("body");
    }
    $aviso.html(html).addClass("visible");
    clearTimeout($aviso.data("t"));
    $aviso.data("t", setTimeout(function () { $aviso.removeClass("visible"); }, 5200));
  };
})();
