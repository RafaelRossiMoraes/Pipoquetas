// api-local.js — o "servidor" do Pipoquetas rodando dentro do próprio navegador.
// Faz o mesmo que api/index.php + api/rotas/*.php (mesmas rotas, mesmas regras, mesmas respostas),
// mas guarda os dados no localStorage. Por isso o site abre com dois cliques em index.html
// (ou no GitHub Pages), sem INICIAR.bat, sem PHP e sem instalar nada.
//
// Uso (feito pelo js/api.js):  window.pipoApiLocal(metodo, rota, corpo, token) -> Promise<{status, corpo}>
(function () {
  "use strict";

  var CHAVE_BD = "pipo_bd_local";
  var CHAVE_UPLOADS = "pipo_bd_local_uploads";
  var SESSAO_DIAS = 30;
  var DESTINOS = { usuario: "index.html", empresa: "empresa.html", administrador: "admin.html" };
  var GENEROS = ["Ação", "Animação", "Aventura", "Comédia", "Crime", "Documentário", "Drama",
    "Família", "Fantasia", "Faroeste", "Ficção científica", "Guerra", "História",
    "Mistério", "Música", "Romance", "Suspense", "Terror", "Thriller"];
  var ICONES = ["heart", "list-star", "star", "smile", "bookmark", "film", "bolt", "rocket", "trophy", "users", "video", "moon"];
  var UPLOAD_MAX = 4194304;

  var DIRETORES = {
    "duna-parte-2": "Denis Villeneuve", "interestelar": "Christopher Nolan", "blade-runner-2049": "Denis Villeneuve",
    "matrix-resurrections": "Lana Wachowski", "star-wars-ep2": "George Lucas", "homem-aranha-aranhaverso": "Sam Raimi",
    "filme-1917": "Sam Mendes", "titanic": "James Cameron", "capitao-america-guerra-civil": "Anthony e Joe Russo",
    "estrelas-alem-do-tempo": "Christopher Nolan", "batman-a-queda-do-morcego-parte-1": "Matt Reeves",
    "homem-aranha-um-novo-dia": "Jon Watts", "avatar-aang-o-ultimo-mestre-do-ar": "James Cameron",
    "resident-evil": "Paul W. S. Anderson", "como-magica": "Bill Condon", "sobrenatural-agora-entre-nos": "Dexter Fletcher",
    "a-odisseia": "Christopher Nolan", "demon-slayer-kimetsu-no-yaiba-castelo-infinito": "Tatsuya Yoshihara",
    "matchbox-o-filme": "Nagesh Kukunoor", "a-captura": "Declan de Barra", "a-queda-2-no-limite": "Nakamura Shichiro",
    "um-sonho-de-liberdade": "Frank Darabont", "the-fix": "Abe Forsythe", "o-poderoso-chefao": "Pierre Coffin e Chris Renaud",
    "tres-horas-para-viver": "Paul W. S. Anderson", "devoradores-de-estrelas": "The Jim Henson Company",
    "sobrevivencia": "Marc Forster", "michael": "Niki Caro", "coracoes-jovens": "Duane Adler", "after-impact": "Baran bo Odar",
    "12-homens-e-uma-sentenca": "Alexander Payne", "resident-evil-bem-vindo-a-raccoon-city": "Johannes Roberts",
    "o-poderoso-chefao-parte-ii": "Pierre Coffin e Chris Renaud", "the-mongoose": "Martin Campbell",
    "a-lista-de-schindler": "Steven Spielberg", "meu-querido-assassino": "Gunnar Hellström", "coyote-vs-acme": "Dave Green",
    "batman-o-cavaleiro-das-trevas": "Christopher Nolan", "o-fim-da-rua": "Zach Lipovsky e Adam Siegel",
    "chainsaw-man-o-filme-arco-da-reze": "Dave Yarovesky", "toy-story-5": "Andrew Stanton", "a-viagem-de-chihiro": "Hayao Miyazaki",
    "outra-mamae": "Drew Barrymore", "a-espera-de-um-milagre": "Giuseppe Tornatore", "pinoquio-maldicao-de-madeira": "Guilherme Marcondes",
    "o-senhor-dos-aneis-o-retorno-do-rei": "Peter Jackson", "protocolo-de-exterminio": "Megan Nellis",
    "dilwale-vai-levar-a-noiva": "Nikhil Advani", "codigo-vinganca": "F. Gary Gray", "parasita": "Bong Joon-ho",
    "your-name": "Makoto Shinkai", "pulp-fiction-tempo-de-violencia": "Quentin Tarantino", "obsessao": "Steven Soderbergh",
    "harakiri": "Masaki Kobayashi", "tres-homens-em-conflito": "John Ford", "forrest-gump-o-contador-de-historias": "Robert Zemeckis",
    "digger": "Rohit Shetty", "cosas-imposibles": "Ivan Reitman", "noticias-em-perigo": "Spike Lee", "tumulo-dos-vagalumes": "John Singleton",
    "o-rebelde": "Martin Scorsese", "os-sete-samurais": "Akira Kurosawa", "v-h-s-mixtape": "David Duchovny",
    "os-bons-companheiros": "Martin Scorsese", "o-senhor-dos-aneis-a-sociedade-do-anel": "Peter Jackson", "clube-da-luta": "David Fincher",
    "a-hipotese-do-amor": "Charles Shyer", "a-vida-e-bela": "John Carney", "zona-zero": "Bryan W. Robinson",
    "cinema-paradiso": "Giuseppe Tornatore", "nao-olhe-para-baixo": "Scott Mann", "o-senhor-dos-aneis-as-duas-torres": "Peter Jackson",
    "vingadores-doutor-destino": "Anthony e Joe Russo", "cidade-de-deus": "Fernando Meirelles e Kátia Lund",
    "moana": "Ron Clements, John Musker e Taika Waititi"
  };

  /* ------------------------------------------------------------------ *
   *  Utilidades
   * ------------------------------------------------------------------ */
  function Resposta(status, corpo) { this.status = status; this.corpo = corpo; }
  function erro(msg, status) { throw new Resposta(status || 400, { erro: msg }); }
  function ok(dados) {
    throw new Resposta(200, (dados !== null && typeof dados === "object") ? dados : { dados: dados === undefined ? null : dados });
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function gmdate(ms) {
    var d = new Date(ms === undefined ? Date.now() : ms);
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()) + " " +
      pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + ":" + pad(d.getUTCSeconds());
  }
  function strtotime(s) { return Date.parse(String(s).replace(" ", "T") + "Z"); }
  function aparar(v) { return String(v == null ? "" : v).replace(/^\s+|\s+$/g, ""); }
  function tamanho(s) { return Array.from(String(s)).length; }
  function cortar(s, n) { return Array.from(String(s)).slice(0, n).join(""); }
  function arredondar1(x) { return Math.round((x + 1e-9) * 10) / 10; }
  function aleatorioHex(bytes) {
    var a = new Uint8Array(bytes), s = "", i;
    var c = window.crypto || window.msCrypto;
    if (c && c.getRandomValues) c.getRandomValues(a);
    else for (i = 0; i < bytes; i++) a[i] = Math.floor(Math.random() * 256);
    for (i = 0; i < bytes; i++) s += (a[i] < 16 ? "0" : "") + a[i].toString(16);
    return s;
  }
  function decodificar(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
  function copiar(o) { return JSON.parse(JSON.stringify(o)); }

  // Hash de senha (mesma conta do cyrb53 do projeto: contas importadas continuam entrando).
  function cyrb53(texto) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57, t = "pipoquetas::" + texto, i, ch;
    for (i = 0; i < t.length; i++) {
      ch = t.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }
  function hashSenha(senha) { return "cyrb53:" + cyrb53(senha); }
  function confereSenha(senha, guardado) {
    if (!guardado) return false;
    if (guardado.indexOf("cyrb53:") === 0) return guardado.substr(7) === cyrb53(senha);
    return false;
  }

  /* ------------------------------------------------------------------ *
   *  Armazenamento (localStorage; se estiver bloqueado, fica só na memória)
   * ------------------------------------------------------------------ */
  var memoria = {};
  function lerChave(chave) {
    try { var v = window.localStorage.getItem(chave); if (v !== null) return v; } catch (e) { /* sem storage */ }
    return memoria[chave] || null;
  }
  function gravarChave(chave, texto) {
    memoria[chave] = texto;
    try { window.localStorage.setItem(chave, texto); return true; } catch (e) { return false; }
  }

  var bd = null;
  var catalogoBase = null;

  function carregarCatalogoBase() {
    if (catalogoBase) return catalogoBase;
    var lista = [];
    try { lista = (typeof filmesData !== "undefined" && filmesData) ? filmesData : []; } catch (e) { lista = []; }
    catalogoBase = lista;
    return catalogoBase;
  }

  function bdVazio() {
    return {
      v: 2,
      seq: { usuarios: 0, playlists: 0, itens: 0, avaliacoes: 0, notificacoes: 0 },
      usuarios: [], sessoes: [], resets: [], filmes: [], filmesSemeados: [],
      playlists: [], itens: [], avaliacoes: [], notificacoes: [], semeouUsuarios: false
    };
  }
  function proximoId(tabela) { bd.seq[tabela] += 1; return bd.seq[tabela]; }

  function abrir() {
    var bruto = lerChave(CHAVE_BD), lido = null;
    if (bruto) { try { lido = JSON.parse(bruto); } catch (e) { lido = null; } }
    bd = (lido && lido.v === 2) ? lido : bdVazio();
    uploadsCache = null;
    semear();
  }
  var sujo = false;
  function salvar() { sujo = true; }
  function descarregar() {
    if (!sujo) return;
    sujo = false;
    if (!gravarChave(CHAVE_BD, JSON.stringify(bd))) { /* sem espaço: segue só na memória desta página */ }
  }

  var uploadsCache = null;
  function uploads() {
    if (uploadsCache) return uploadsCache;
    var bruto = lerChave(CHAVE_UPLOADS), o = {};
    if (bruto) { try { o = JSON.parse(bruto) || {}; } catch (e) { o = {}; } }
    uploadsCache = o;
    return o;
  }
  function gravarUploads() { return gravarChave(CHAVE_UPLOADS, JSON.stringify(uploadsCache || {})); }

  // Imagens enviadas pelo painel ficam guardadas no navegador: ao sair, viram data URL.
  function imagemSaida(caminho) {
    if (caminho && String(caminho).indexOf("assets/img-filmes/uploads/") === 0) {
      var u = uploads();
      if (u[caminho]) return u[caminho];
    }
    return caminho;
  }
  function imagemEntrada(valor) {
    if (valor && String(valor).indexOf("data:image/") === 0) {
      var u = uploads(), k;
      for (k in u) { if (Object.prototype.hasOwnProperty.call(u, k) && u[k] === valor) return k; }
    }
    return valor;
  }

  /* ------------------------------------------------------------------ *
   *  Carga inicial (mesma do db.php)
   * ------------------------------------------------------------------ */
  function acharUsuarioPor(campo, valor) {
    for (var i = 0; i < bd.usuarios.length; i++) if (bd.usuarios[i][campo] === valor) return bd.usuarios[i];
    return null;
  }
  function acharUsuarioId(id) {
    for (var i = 0; i < bd.usuarios.length; i++) if (bd.usuarios[i].id === id) return bd.usuarios[i];
    return null;
  }
  function acharFilme(id) {
    for (var i = 0; i < bd.filmes.length; i++) if (bd.filmes[i].id === id) return bd.filmes[i];
    return null;
  }

  function semear() {
    var agora = Date.now(), i, j;

    if (!bd.semeouUsuarios) {
      var senha = hashSenha("123456");
      var contas = [
        ["usuario", "Usuário Demo", "usuario", "usuario@pipoquetas.demo"],
        ["empresa", "Empresa Demo", "empresa", "empresa@pipoquetas.demo"],
        ["administrador", "Administrador Demo", "administrador", "administrador@pipoquetas.demo"],
        ["usuario", "Jorel", "jorel", "jorel@pipoquetas.demo"],
        ["usuario", "Pessoa Feliz", "pessoa_feliz", "pessoa.feliz@pipoquetas.demo"],
        ["usuario", "Carla Menezes", "carla_menezes", "carla.menezes@pipoquetas.demo"],
        ["usuario", "Rafael Antunes", "rafael_antunes", "rafael.antunes@pipoquetas.demo"],
        ["usuario", "Bruna Sales", "bruna_sales", "bruna.sales@pipoquetas.demo"],
        ["usuario", "Diego Alencar", "diego_alencar", "diego.alencar@pipoquetas.demo"],
        ["usuario", "Patrícia Rocha", "patricia_rocha", "patricia.rocha@pipoquetas.demo"],
        ["usuario", "Thiago Lemos", "thiago_lemos", "thiago.lemos@pipoquetas.demo"]
      ];
      for (i = 0; i < contas.length; i++) {
        if (acharUsuarioPor("usuario", contas[i][2])) continue;
        bd.usuarios.push({
          id: proximoId("usuarios"), tipo: contas[i][0], nome: contas[i][1], usuario: contas[i][2], email: contas[i][3],
          senha_hash: senha, cnpj: null, nascimento: null, status: "ativo", criado_em: gmdate(agora)
        });
      }
      bd.semeouUsuarios = true;
      salvar();
      for (i = 0; i < bd.usuarios.length; i++) criarPlaylistsObrigatorias(bd.usuarios[i].id);
      var modelo = [
        ["curtida", "fa-heart", "assets/avatar2.png", "Clare;ncio; curtiu sua crítica sobre: \"Duna - Parte 2\".", "filme.html?id=duna-parte-2", 240],
        ["estreia", "fa-clapperboard", null, "O Filme \"Interestelar\" acaba de entrar nos destaques da semana", "filme.html?id=interestelar", 2700],
        ["social", "fa-user-plus", "assets/avatar.png", "Mordecai começou a seguir você!", null, 21600],
        ["comentario", "fa-comment-dots", "assets/avatar2.png", "Gumball respondeu ao seu comentário em \"1917\": \"Concordo totalmente...\"", "filme.html?id=filme-1917", 25200],
        ["critica", "fa-comment-dots", null, "Sua crítica de \"Estrelas Além do Tempo\" atingiu 50 curtidas e subiu para o topo!", "filme.html?id=estrelas-alem-do-tempo", 86400],
        ["recomendacao", "fa-circle-info", null, "Baseado em \"Titanic\", achamos que você vai gostar de \"A Forma da Água\".", "filme.html?id=titanic", 172800]
      ];
      var alvos = ["usuario", "administrador", "empresa"];
      for (i = 0; i < bd.usuarios.length; i++) {
        var u = bd.usuarios[i];
        if (alvos.indexOf(u.usuario) < 0) continue;
        for (j = 0; j < modelo.length; j++) {
          bd.notificacoes.push({
            id: proximoId("notificacoes"), usuario_id: u.id, tipo: modelo[j][0], icone: modelo[j][1], imagem: modelo[j][2],
            titulo: null, descricao: modelo[j][3], link: modelo[j][4], lida: 0, criado_em: gmdate(agora - modelo[j][5] * 1000)
          });
        }
      }
    }

    // catálogo: entram os filmes de js/dados-filmes.js que o banco ainda não conhece
    var base = carregarCatalogoBase(), novos = {}, houveNovos = false;
    for (i = 0; i < base.length; i++) {
      var f = base[i];
      if (!f || !f.id) continue;
      if (bd.filmesSemeados.indexOf(f.id) >= 0 || acharFilme(f.id)) continue;
      bd.filmes.push({
        id: f.id, titulo: f.titulo || "", ano: f.ano || null, duracao: f.duracao || null, generos: f.generos || [],
        classificacao: f.classificacao || null, nota: Number(f.nota || 0), num_avaliacoes: Number(f.numAvaliacoes || 0),
        plataforma: f.plataforma || null, imagem: f.imagem || null, sinopse: f.sinopse || null,
        trailer_youtube_id: f.trailerYoutubeId || null, elenco: f.elenco || [], onde_assistir: f.ondeAssistir || [],
        relacionados: f.relacionados || [], diretores: DIRETORES[f.id] || null, secao: f.secao || null,
        empresa_id: null, status: "aprovado", criado_em: gmdate(agora)
      });
      bd.filmesSemeados.push(f.id);
      novos[f.id] = true;
      houveNovos = true;
    }
    if (houveNovos) {
      salvar();
      semearAvaliacoes(novos, agora);
    }
    descarregar();
  }

  function semearAvaliacoes(novos, agora) {
    var ids = {}, i, j;
    for (i = 0; i < bd.usuarios.length; i++) if (bd.usuarios[i].tipo === "usuario") ids[bd.usuarios[i].usuario] = bd.usuarios[i].id;
    var criticos = ["carla_menezes", "rafael_antunes", "bruna_sales", "diego_alencar", "patricia_rocha", "thiago_lemos"];
    var legado = [
      ["duna-parte-2", "jorel", 1, "NÃO GOSTEI NEM UM POUCO, ESPERAVA MUITO MAIS JÁ QUE A FRANQUIA NUNCA NOS DECEPCIONOU. COMO UM GRANDE FÃ, ESTOU ENTRISTECIDO COM A QUALIDADE DO FILME."],
      ["filme-1917", "pessoa_feliz", 4, "Muito interessante de fato, mas não é o melhor da franquia."]
    ];
    var modelos = [
      "O ritmo de %s me prendeu do começo ao fim — vale cada minuto.",
      "Terminei %s e achei que durava duas horas. Recomendo demais.",
      "%s tem uma fotografia belíssima, mas o roteiro tropeça no terço final.",
      "Esperava mais de %s mesmo assim; o resultado agrada.",
      "A trilha sonora de %s sozinha já valeria a sessão.",
      "%s é daqueles filmes que você termina discutindo com os amigos.",
      "Sentei com a família e ninguém olhou para o celular. %s funciona.",
      "%s tem um ritmo irregular, mas o elenco salva. Nota pra atuação.",
      "Revisitei %s anos depois e continua funcionando muito bem.",
      "%s me prendeu, mas o final poderia ser mais limpo.",
      "A direção de %s é precisa e o resultado aparece na tela.",
      "Demorei para engatar com %s, mas no fim gostei bastante."
    ];
    function temAvaliacao(filmeId, usuarioId) {
      for (var k = 0; k < bd.avaliacoes.length; k++) {
        if (bd.avaliacoes[k].filme_id === filmeId && (usuarioId === undefined || bd.avaliacoes[k].usuario_id === usuarioId)) return true;
      }
      return false;
    }
    function inserir(filmeId, usuarioId, nota, texto, quando) {
      bd.avaliacoes.push({ id: proximoId("avaliacoes"), filme_id: filmeId, usuario_id: usuarioId, nota: nota, texto: texto, criado_em: gmdate(quando) });
    }
    for (i = 0; i < legado.length; i++) {
      var l = legado[i];
      if (!novos[l[0]] || ids[l[1]] === undefined) continue;
      if (temAvaliacao(l[0], ids[l[1]])) continue;
      inserir(l[0], ids[l[1]], l[2], l[3], agora - 7200 * 1000);
    }
    var ordenados = bd.filmes.slice().sort(function (a, b) { return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0); });
    for (i = 0; i < ordenados.length; i++) {
      var f = ordenados[i];
      if (!novos[f.id]) continue;
      if (temAvaliacao(f.id)) continue;
      var baseNota = Math.max(1, Math.min(5, Math.round(Number(f.nota))));
      var quantos = (i % 3 === 0) ? 3 : 2;
      for (j = 0; j < quantos; j++) {
        var autor = criticos[(i * 5 + j * 2) % criticos.length];
        if (ids[autor] === undefined) continue;
        if (temAvaliacao(f.id, ids[autor])) continue;
        var nota = Math.max(1, Math.min(5, baseNota + ((i + j) % 3) - 1));
        var texto = modelos[(i * 7 + j) % modelos.length].replace("%s", f.titulo);
        inserir(f.id, ids[autor], nota, texto, agora - 86400 * 1000 * ((i % 9) + 1));
      }
    }
  }

  /* ------------------------------------------------------------------ *
   *  Sessão e autorização
   * ------------------------------------------------------------------ */
  var tokenAtual = "";

  function usuarioLogado() {
    if (!tokenAtual) return null;
    var s = null, i;
    for (i = 0; i < bd.sessoes.length; i++) if (bd.sessoes[i].token === tokenAtual) { s = bd.sessoes[i]; break; }
    if (!s) return null;
    if (strtotime(s.expira_em) < Date.now()) {
      bd.sessoes.splice(bd.sessoes.indexOf(s), 1);
      salvar();
      return null;
    }
    return acharUsuarioId(s.usuario_id);
  }
  function exigir(tipos) {
    var u = usuarioLogado();
    if (!u) erro("Entre na sua conta para continuar.", 401);
    if (tipos && tipos.length && tipos.indexOf(u.tipo) < 0) erro("Acesso negado.", 403);
    return u;
  }
  function abrirSessao(usuarioId) {
    var token = aleatorioHex(24), agora = Date.now();
    bd.sessoes.push({ token: token, usuario_id: usuarioId, criado_em: gmdate(agora), expira_em: gmdate(agora + SESSAO_DIAS * 86400 * 1000) });
    return token;
  }
  function publico(u) {
    return {
      id: u.id, tipo: u.tipo, nome: u.nome, usuario: u.usuario, email: u.email,
      nascimento: u.nascimento === undefined ? null : u.nascimento,
      criado_em: u.criado_em === undefined ? null : u.criado_em
    };
  }

  /* ------------------------------------------------------------------ *
   *  Rotas: conta (auth.php)
   * ------------------------------------------------------------------ */
  function rotaEu() {
    var u = usuarioLogado();
    if (!u) ok({ logado: false, usuario: null, nao_lidas: 0 });
    var n = 0;
    for (var i = 0; i < bd.notificacoes.length; i++) if (bd.notificacoes[i].usuario_id === u.id && bd.notificacoes[i].lida === 0) n++;
    ok({ logado: true, usuario: publico(u), nao_lidas: n });
  }

  function rotaLogin(d) {
    var ident = aparar(d.identificador).toLowerCase(), senha = String(d.senha == null ? "" : d.senha);
    if (ident === "" || senha === "") erro("Informe usuário e senha.");
    var u = acharUsuarioPor("usuario", ident) || acharUsuarioPor("email", ident);
    if (!u || !confereSenha(senha, u.senha_hash)) erro("Usuário ou senha não conferem.", 401);
    if (u.status === "pendente") erro("Seu cadastro ainda aguarda a aprovação do administrador.", 403);
    if (u.status === "recusado") erro("Cadastro recusado pelo administrador.", 403);
    var token = abrirSessao(u.id);
    salvar();
    ok({ token: token, destino: DESTINOS[u.tipo] || "index.html", usuario: publico(u) });
  }

  function rotaLogout() {
    if (tokenAtual) {
      for (var i = bd.sessoes.length - 1; i >= 0; i--) if (bd.sessoes[i].token === tokenAtual) bd.sessoes.splice(i, 1);
      salvar();
    }
    ok();
  }

  function rotaCadastro(d) {
    var tipo = String(d.tipo == null ? "usuario" : d.tipo);
    var nome = aparar(d.nome), usuario = aparar(d.usuario).toLowerCase(), email = aparar(d.email).toLowerCase();
    var senha = String(d.senha == null ? "" : d.senha);
    if (tipo === "administrador" || ["usuario", "empresa"].indexOf(tipo) < 0) erro("Perfil inválido. Escolha Cliente ou Empresa.");
    if (tamanho(nome) < 2) erro("Informe seu nome.");
    if (!/^[a-z0-9_.-]{3,30}$/.test(usuario)) erro("Usuário: 3 a 30 letras minúsculas, números, ponto, hífen ou _.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) erro("E-mail inválido.");
    if (tamanho(senha) < 6) erro("A senha precisa ter pelo menos 6 caracteres.");
    var cnpj = null;
    if (tipo === "empresa") {
      cnpj = String(d.cnpj == null ? "" : d.cnpj).replace(/\D/g, "");
      if (cnpj.length !== 14) erro("CNPJ inválido (são 14 números).");
      cnpj = cnpj.substr(0, 2) + "." + cnpj.substr(2, 3) + "." + cnpj.substr(5, 3) + "/" + cnpj.substr(8, 4) + "-" + cnpj.substr(12);
    }
    if (acharUsuarioPor("usuario", usuario) || acharUsuarioPor("email", email)) erro("Usuário ou e-mail já cadastrado.", 409);
    var status = (tipo === "empresa") ? "pendente" : "ativo";
    var novo = {
      id: proximoId("usuarios"), tipo: tipo, nome: nome, usuario: usuario, email: email, senha_hash: hashSenha(senha), cnpj: cnpj,
      nascimento: d.nascimento ? String(d.nascimento).substr(0, 10) : null, status: status, criado_em: gmdate()
    };
    bd.usuarios.push(novo);
    criarPlaylistsObrigatorias(novo.id);
    if (status === "pendente") {
      salvar();
      ok({ ok: true, mensagem: "Cadastro enviado! Aguarde a aprovação do administrador para entrar." });
    }
    var token = abrirSessao(novo.id);
    salvar();
    ok({ token: token, destino: DESTINOS[tipo], usuario: publico(novo) });
  }

  function rotaEsqueci(d) {
    var ident = aparar(d.identificador).toLowerCase();
    var r = { mensagem: "Se a conta existir, um código de 6 dígitos foi gerado (vale por 15 minutos)." };
    var u = acharUsuarioPor("usuario", ident) || acharUsuarioPor("email", ident);
    if (u) {
      var codigo = String(Math.floor(Math.random() * 1000000));
      while (codigo.length < 6) codigo = "0" + codigo;
      r.codigo = codigo; // modo demonstração: sem e-mail, o código aparece na tela
      bd.resets.push({ codigo: codigo, usuario_id: u.id, expira_em: gmdate(Date.now() + 900 * 1000) });
      salvar();
    }
    ok(r);
  }

  function rotaRedefinir(d) {
    var ident = aparar(d.identificador).toLowerCase(), codigo = aparar(d.codigo), senha = String(d.senha == null ? "" : d.senha);
    var u = acharUsuarioPor("usuario", ident) || acharUsuarioPor("email", ident);
    if (!u) erro("Código inválido ou expirado. Peça um novo.", 400);
    var r = null, i;
    for (i = 0; i < bd.resets.length; i++) if (bd.resets[i].codigo === codigo && bd.resets[i].usuario_id === u.id) { r = bd.resets[i]; break; }
    if (!r || strtotime(r.expira_em) < Date.now()) erro("Código inválido ou expirado. Peça um novo.", 400);
    if (tamanho(senha) < 6) erro("A nova senha precisa ter pelo menos 6 caracteres.");
    u.senha_hash = hashSenha(senha);
    bd.resets.splice(bd.resets.indexOf(r), 1);
    salvar();
    ok({ mensagem: "Senha alterada! Já pode entrar." });
  }

  function rotaPerfil(p, metodo, d) {
    var u = exigir();
    if ((p[1] || "") !== "senha" || metodo !== "POST") erro("Rota não encontrada.", 404);
    var atual = String(d.senha_atual == null ? "" : d.senha_atual), nova = String(d.nova_senha == null ? "" : d.nova_senha);
    if (!confereSenha(atual, u.senha_hash)) erro("A senha atual não confere.", 403);
    if (tamanho(nova) < 6) erro("A nova senha precisa ter pelo menos 6 caracteres.");
    u.senha_hash = hashSenha(nova);
    for (var i = bd.sessoes.length - 1; i >= 0; i--) {
      if (bd.sessoes[i].usuario_id === u.id && bd.sessoes[i].token !== tokenAtual) bd.sessoes.splice(i, 1);
    }
    salvar();
    ok({ mensagem: "Senha alterada com sucesso." });
  }

  function rotaImportar(d) {
    var lista = d.clientes;
    if (!Array.isArray(lista)) ok({ importados: 0 });
    var n = 0;
    for (var i = 0; i < lista.length; i++) {
      var c = lista[i];
      if (!c || typeof c !== "object" || !c.usuario || !c.email) continue;
      if (acharUsuarioPor("usuario", c.usuario) || acharUsuarioPor("email", c.email)) continue;
      var senha = String(c.senha_hash || "");
      if (senha.indexOf("cyrb53:") !== 0) senha = "cyrb53:" + cyrb53("123456");
      var tipo = (c.tipo === "usuario" || c.tipo === "empresa") ? c.tipo : "usuario";
      var novo = {
        id: proximoId("usuarios"), tipo: tipo, nome: c.nome || c.usuario, usuario: c.usuario, email: c.email, senha_hash: senha,
        cnpj: c.cnpj || null, nascimento: c.nascimento || null, status: c.status || "ativo", criado_em: c.criado_em || gmdate()
      };
      bd.usuarios.push(novo);
      criarPlaylistsObrigatorias(novo.id);
      n++;
    }
    if (n) salvar();
    ok({ importados: n });
  }

  function rotaExportar() {
    var lista = bd.usuarios.map(function (u) {
      return { id: u.id, tipo: u.tipo, nome: u.nome, usuario: u.usuario, email: u.email, cnpj: u.cnpj, nascimento: u.nascimento, status: u.status, criado_em: u.criado_em };
    });
    ok({ clientes: lista });
  }

  /* ------------------------------------------------------------------ *
   *  Filmes (filmes.php)
   * ------------------------------------------------------------------ */
  function semAcento(t) { return String(t).normalize ? String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "") : String(t); }
  function chaveGenero(g) { return semAcento(g).toLowerCase().replace(/[^a-z0-9]+/g, ""); }
  function normalizarGeneros(recebidos) {
    var apelidos = {
      scifi: "Ficção científica", ficcaocientifica: "Ficção científica", ficcao: "Ficção científica", musical: "Música",
      investigacao: "Mistério", misterio: "Mistério", policial: "Crime", infantil: "Família", biografia: "História"
    };
    var mapa = {}, i, saida = [];
    for (i = 0; i < GENEROS.length; i++) mapa[chaveGenero(GENEROS[i])] = GENEROS[i];
    for (var k in apelidos) if (Object.prototype.hasOwnProperty.call(apelidos, k)) mapa[k] = apelidos[k];
    var lista = Array.isArray(recebidos) ? recebidos : [];
    for (i = 0; i < lista.length; i++) {
      var chave = chaveGenero(aparar(lista[i]));
      if (chave !== "" && Object.prototype.hasOwnProperty.call(mapa, chave) && saida.indexOf(mapa[chave]) < 0) saida.push(mapa[chave]);
    }
    return saida.slice(0, 6);
  }
  function slug(t) {
    t = semAcento(t).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return t !== "" ? t : "filme";
  }
  function limparFilme(d) {
    var classes = ["L", "10", "12", "14", "16", "18"];
    var imagem = cortar(aparar(imagemEntrada(d.imagem)), 500);
    if (imagem !== "" && !/^assets\/img-filmes\/(?:uploads\/)?[A-Za-z0-9._-]+$/.test(imagem)) imagem = "";
    return {
      titulo: cortar(aparar(d.titulo), 120),
      ano: cortar(String(d.ano == null ? "" : d.ano).replace(/\D/g, ""), 4),
      classificacao: classes.indexOf(String(d.classificacao == null ? "" : d.classificacao)) >= 0 ? String(d.classificacao) : "L",
      generos: normalizarGeneros(d.generos),
      plataforma: cortar(aparar(d.plataforma), 60),
      sinopse: cortar(aparar(d.sinopse), 1500),
      imagem: imagem || "assets/img-filmes/placeholder.svg"
    };
  }
  function agregados(filmeId) {
    var soma = 0, q = 0;
    for (var i = 0; i < bd.avaliacoes.length; i++) if (bd.avaliacoes[i].filme_id === filmeId) { soma += bd.avaliacoes[i].nota; q++; }
    return { q: q, media: q ? soma / q : null };
  }
  function filmeAdm(f) {
    var a = agregados(f.id), emp = f.empresa_id !== null ? acharUsuarioId(f.empresa_id) : null;
    return {
      id: f.id, titulo: f.titulo, ano: f.ano, duracao: f.duracao, classificacao: f.classificacao, generos: f.generos || [],
      plataforma: f.plataforma, sinopse: f.sinopse, imagem: imagemSaida(f.imagem), nota: Number(f.nota),
      numAvaliacoes: Number(f.num_avaliacoes), avaliacoes: a.q, notaMedia: a.media !== null ? arredondar1(a.media) : 0,
      visualizacoes: 0, empresaId: f.empresa_id !== null ? f.empresa_id : null, empresaNome: emp ? emp.nome : null, status: f.status
    };
  }
  function filmePublico(f) {
    return {
      id: f.id, titulo: f.titulo, ano: f.ano, duracao: f.duracao, generos: f.generos || [], classificacao: f.classificacao,
      nota: Number(f.nota), numAvaliacoes: Number(f.num_avaliacoes), plataforma: f.plataforma, imagem: imagemSaida(f.imagem),
      sinopse: f.sinopse, trailerYoutubeId: f.trailer_youtube_id, elenco: f.elenco || [], ondeAssistir: f.onde_assistir || [],
      relacionados: f.relacionados || [], diretores: f.diretores
    };
  }
  function porTitulo(a, b) { return a.titulo < b.titulo ? -1 : (a.titulo > b.titulo ? 1 : 0); }
  function podeVer(u, f) { return u.tipo === "administrador" || Number(f.empresa_id || 0) === u.id; }

  function rotaFilmes(p, metodo, d) {
    var i;
    if ((p[1] || "") === "catalogo" && metodo === "GET") {
      var cat = bd.filmes.filter(function (f) { return f.status === "aprovado"; }).sort(porTitulo).map(function (f) {
        return { id: f.id, titulo: f.titulo, ano: f.ano, imagem: imagemSaida(f.imagem), plataforma: f.plataforma, nota: Number(f.nota), generos: f.generos || [], classificacao: f.classificacao };
      });
      ok(cat);
    }
    if ((p[1] || "") === "upload" && metodo === "POST") return rotaUpload(d);
    if ((p[2] || "") === "avaliacoes") return rotaAvaliacoes(p, metodo, d);

    var u = exigir(["administrador", "empresa"]);

    if (!p[1]) {
      if (metodo === "GET") {
        var lista = bd.filmes.filter(function (f) { return u.tipo === "administrador" || f.empresa_id === u.id; }).sort(porTitulo).map(filmeAdm);
        ok(lista);
      }
      if (metodo === "POST") {
        var n = limparFilme(d);
        if (n.titulo === "") erro("Informe o título do filme.");
        var base = slug(n.titulo), id = base, c = 2;
        while (acharFilme(id)) id = base + "-" + (c++);
        var novo = {
          id: id, titulo: n.titulo, ano: n.ano, duracao: null, generos: n.generos, classificacao: n.classificacao, nota: 0, num_avaliacoes: 0,
          plataforma: n.plataforma, imagem: n.imagem, sinopse: n.sinopse, trailer_youtube_id: null, elenco: [], onde_assistir: [], relacionados: [],
          diretores: null, secao: "recomendados", empresa_id: u.tipo === "empresa" ? u.id : null,
          status: u.tipo === "empresa" ? "pendente" : "aprovado", criado_em: gmdate()
        };
        bd.filmes.push(novo);
        salvar();
        ok(filmeAdm(novo));
      }
      erro("Método não permitido.", 405);
    }

    var filme = acharFilme(String(p[1]));
    if (!filme) erro("Filme não encontrado.", 404);
    if (!podeVer(u, filme)) erro("Acesso negado.", 403);
    if (metodo === "PUT") {
      var e = limparFilme(d);
      if (e.titulo === "") erro("Informe o título do filme.");
      filme.titulo = e.titulo; filme.ano = e.ano; filme.generos = e.generos; filme.classificacao = e.classificacao;
      filme.plataforma = e.plataforma; filme.sinopse = e.sinopse; filme.imagem = e.imagem;
      filme.status = (u.tipo === "empresa") ? "pendente" : filme.status;
      salvar();
      ok(filmeAdm(filme));
    }
    if (metodo === "DELETE") {
      bd.filmes.splice(bd.filmes.indexOf(filme), 1);
      // mesmo efeito do ON DELETE CASCADE do banco
      bd.itens = bd.itens.filter(function (x) { return x.filme_id !== filme.id; });
      bd.avaliacoes = bd.avaliacoes.filter(function (x) { return x.filme_id !== filme.id; });
      salvar();
      ok();
    }
    erro("Rota não encontrada.", 404);
  }

  // Upload: valida, reduz (cabe no localStorage) e guarda a imagem no navegador. Devolve uma Promise.
  function rotaUpload(d) {
    exigir(["administrador", "empresa"]);
    var nome = aparar(d.nome == null ? "imagem" : d.nome), dados = String(d.dados == null ? "" : d.dados);
    var m = /^data:image\/(png|jpe?g|webp|gif);base64,(.+)$/i.exec(dados);
    if (!m) erro("Envie uma imagem JPG, PNG, WEBP ou GIF.");
    var bytes = Math.floor(m[2].length * 3 / 4);
    if (bytes > UPLOAD_MAX) erro("A imagem pode ter no máximo 4 MB.");
    return new Promise(function (resolve) {
      var img = new Image(), terminou = false;
      function falha(msg, status) { if (terminou) return; terminou = true; clearTimeout(espera); resolve(new Resposta(status || 400, { erro: msg })); }
      // nunca deixa o painel esperando para sempre
      var espera = setTimeout(function () { falha("Não foi possível ler o arquivo enviado."); }, 15000);
      img.onerror = function () { falha("O arquivo enviado não é uma imagem válida."); };
      img.onload = function () {
        if (terminou) return;
        var maxLado = 900, w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, saida = dados;
        if (!w || !h) return falha("O arquivo enviado não é uma imagem válida.");
        try {
          var escala = Math.min(1, maxLado / Math.max(w, h));
          var cv = document.createElement("canvas");
          cv.width = Math.max(1, Math.round(w * escala));
          cv.height = Math.max(1, Math.round(h * escala));
          var cx = cv.getContext("2d");
          cx.fillStyle = "#ffffff";
          cx.fillRect(0, 0, cv.width, cv.height);
          cx.drawImage(img, 0, 0, cv.width, cv.height);
          saida = cv.toDataURL("image/jpeg", 0.85);
        } catch (e) { saida = dados; }
        if (saida.length > 1500000) return falha("A imagem é grande demais para guardar no navegador. Escolha uma menor.");
        var arquivo = slug(nome.replace(/\.[^.]*$/, "")) + "-" + aleatorioHex(6) + (saida.indexOf("data:image/jpeg") === 0 ? ".jpg" : "." + m[1].toLowerCase().replace("jpeg", "jpg"));
        var caminho = "assets/img-filmes/uploads/" + arquivo;
        uploads()[caminho] = saida;
        if (!gravarUploads()) {
          delete uploads()[caminho];
          return falha("Sem espaço no navegador para guardar essa imagem. Escolha uma menor.", 500);
        }
        terminou = true;
        clearTimeout(espera);
        resolve(new Resposta(200, { caminho: caminho, nome: nome }));
      };
      img.src = dados;
    });
  }

  /* ------------------------------------------------------------------ *
   *  Avaliações (avaliacoes.php)
   * ------------------------------------------------------------------ */
  function avatar(usuarioId) { return (usuarioId % 3 === 0) ? "assets/avatar2.png" : "assets/avatar.png"; }
  function resumoAvaliacoes(filmeId) {
    var a = agregados(filmeId);
    return { media: a.media !== null ? arredondar1(a.media) : null, quantidade: a.q };
  }
  function porDataDesc(a, b) {
    if (a.criado_em !== b.criado_em) return a.criado_em < b.criado_em ? 1 : -1;
    return b.id - a.id;
  }

  function rotaAvaliacoes(p, metodo, d) {
    var filmeId = aparar(p[1]);
    if (filmeId === "") erro("Filme não informado.");
    if (!acharFilme(filmeId)) erro("Filme não encontrado.", 404);
    if (metodo === "GET") {
      var lista = bd.avaliacoes.filter(function (a) { return a.filme_id === filmeId; }).sort(porDataDesc).map(function (a) {
        var us = acharUsuarioId(a.usuario_id) || {};
        return { id: a.id, usuario: us.nome, usuarioId: a.usuario_id, avatar: avatar(a.usuario_id), nota: a.nota, texto: String(a.texto || ""), criado_em: a.criado_em };
      });
      var r = resumoAvaliacoes(filmeId);
      ok({ media: r.media, quantidade: r.quantidade, lista: lista });
    }
    if (metodo === "POST") {
      var u = exigir();
      var nota = parseInt(d.nota, 10) || 0, texto = aparar(d.texto);
      if (nota < 1 || nota > 5) erro("A nota deve ser de 1 a 5 estrelas.");
      if (texto === "") erro("Escreva um comentário para publicar a avaliação.");
      texto = cortar(texto, 2000);
      var existente = null;
      for (var i = 0; i < bd.avaliacoes.length; i++) {
        if (bd.avaliacoes[i].filme_id === filmeId && bd.avaliacoes[i].usuario_id === u.id) { existente = bd.avaliacoes[i]; break; }
      }
      if (existente) { existente.nota = nota; existente.texto = texto; existente.criado_em = gmdate(); }
      else bd.avaliacoes.push({ id: proximoId("avaliacoes"), filme_id: filmeId, usuario_id: u.id, nota: nota, texto: texto, criado_em: gmdate() });
      salvar();
      var s = resumoAvaliacoes(filmeId);
      ok({ media: s.media, quantidade: s.quantidade });
    }
    erro("Método não permitido.", 405);
  }

  function rotaMinhasAvaliacoes() {
    var u = exigir();
    var lista = bd.avaliacoes.filter(function (a) { return a.usuario_id === u.id && acharFilme(a.filme_id); }).sort(porDataDesc).slice(0, 100).map(function (a) {
      var f = acharFilme(a.filme_id);
      return { id: a.id, filmeId: f.id, titulo: f.titulo, imagem: imagemSaida(f.imagem), ano: f.ano, nota: a.nota, texto: String(a.texto || ""), criado_em: a.criado_em };
    });
    ok({ avaliacoes: lista });
  }

  /* ------------------------------------------------------------------ *
   *  Notificações (notificacoes.php)
   * ------------------------------------------------------------------ */
  function listarNotificacoes(usuarioId) {
    var naoLidas = 0;
    var lista = bd.notificacoes.filter(function (n) { return n.usuario_id === usuarioId; }).sort(porDataDesc).map(function (n) {
      if (n.lida === 0) naoLidas++;
      return { id: n.id, tipo: n.tipo, icone: n.icone, imagem: n.imagem, titulo: n.titulo, descricao: String(n.descricao || ""), link: n.link, lida: n.lida === 1, criado_em: n.criado_em };
    });
    ok({ notificacoes: lista, nao_lidas: naoLidas });
  }

  function rotaNotificacoes(p, metodo) {
    var u = exigir(), i;
    if ((p[1] || "") === "ler-todas" && metodo === "POST") {
      for (i = 0; i < bd.notificacoes.length; i++) if (bd.notificacoes[i].usuario_id === u.id) bd.notificacoes[i].lida = 1;
      salvar();
      ok({ nao_lidas: 0 });
    }
    if ((p[2] || "") === "lida" && metodo === "POST") {
      var id = parseInt(p[1], 10) || 0;
      for (i = 0; i < bd.notificacoes.length; i++) if (bd.notificacoes[i].id === id && bd.notificacoes[i].usuario_id === u.id) bd.notificacoes[i].lida = 1;
      salvar();
      listarNotificacoes(u.id);
    }
    if ((p[1] || "") === "" && metodo === "GET") listarNotificacoes(u.id);
    erro("Rota não encontrada.", 404);
  }

  /* ------------------------------------------------------------------ *
   *  Administração (admin.php)
   * ------------------------------------------------------------------ */
  function rotaAdmin(p, metodo) {
    exigir(["administrador"]);
    var acao = p[1] || "";
    if (acao === "empresas" && metodo === "GET") {
      var lista = bd.usuarios.filter(function (e) { return e.tipo === "empresa" && e.status === "pendente"; })
        .sort(function (a, b) { return a.criado_em < b.criado_em ? -1 : (a.criado_em > b.criado_em ? 1 : a.id - b.id); })
        .map(function (e) { return { id: e.id, nome: e.nome, cnpj: String(e.cnpj || ""), email: e.email, data: String(e.criado_em).substr(0, 10), status: e.status }; });
      ok(lista);
    }
    if (acao === "empresas" && p[3] !== undefined) {
      var id = parseInt(p[2], 10) || 0, novo = (p[3] === "aprovar") ? "ativo" : "recusado";
      for (var i = 0; i < bd.usuarios.length; i++) if (bd.usuarios[i].id === id && bd.usuarios[i].tipo === "empresa") bd.usuarios[i].status = novo;
      salvar();
      ok();
    }
    if (acao === "filmes" && p[3] !== undefined) {
      var f = acharFilme(String(p[2]));
      if (f) { f.status = (p[3] === "aprovar") ? "aprovado" : "recusado"; salvar(); }
      ok();
    }
    erro("Rota não encontrada.", 404);
  }

  /* ------------------------------------------------------------------ *
   *  Playlists, favoritos e lista de interesses (playlists.php)
   * ------------------------------------------------------------------ */
  function criarPlaylistsObrigatorias(usuarioId) {
    var modelo = [
      ["favoritos", "Favoritos", "Filmes salvos como favoritos", "heart", "privada"],
      ["lista-interesses", "Lista de Interesses", "Filmes salvos como interessantes para serem assistidos depois.", "list-star", "privada"]
    ];
    var agora = gmdate();
    for (var i = 0; i < modelo.length; i++) {
      if (playlistTipo(usuarioId, modelo[i][0])) continue;
      bd.playlists.push({
        id: proximoId("playlists"), usuario_id: usuarioId, nome: modelo[i][1], descricao: modelo[i][2], icone: modelo[i][3],
        privacidade: modelo[i][4], obrigatoria: 1, tipo: modelo[i][0], criado_em: agora, atualizado_em: agora
      });
    }
  }
  function playlistTipo(usuarioId, tipo) {
    for (var i = 0; i < bd.playlists.length; i++) if (bd.playlists[i].usuario_id === usuarioId && bd.playlists[i].tipo === tipo) return bd.playlists[i];
    return null;
  }
  function playlistPorId(id) {
    for (var i = 0; i < bd.playlists.length; i++) if (bd.playlists[i].id === id) return bd.playlists[i];
    return null;
  }
  function totalItens(playlistId) {
    var n = 0;
    for (var i = 0; i < bd.itens.length; i++) if (bd.itens[i].playlist_id === playlistId) n++;
    return n;
  }
  function playlistPublica(p, total) {
    return {
      id: p.id, nome: p.nome, descricao: String(p.descricao || ""), icone: p.icone, privacidade: p.privacidade,
      obrigatoria: p.obrigatoria === 1, tipo: p.tipo, total: total || 0, criado_em: p.criado_em, atualizado_em: p.atualizado_em
    };
  }
  function limparPlaylist(d) {
    var icone = String(d.icone == null ? "heart" : d.icone), priv = String(d.privacidade == null ? "privada" : d.privacidade);
    if (icone === "" || ICONES.indexOf(icone) < 0) icone = "heart";
    if (["publica", "privada"].indexOf(priv) < 0) priv = "privada";
    return { nome: cortar(aparar(d.nome), 80), descricao: cortar(aparar(d.descricao), 300), icone: icone, privacidade: priv };
  }
  function idsDaPlaylist(playlistId) {
    return bd.itens.filter(function (x) { return x.playlist_id === playlistId; }).sort(function (a, b) { return a.id - b.id; }).map(function (x) { return x.filme_id; });
  }
  function filmesPorIds(ids) {
    var saida = [];
    for (var i = 0; i < ids.length; i++) { var f = acharFilme(ids[i]); if (f) saida.push(filmePublico(f)); }
    return saida;
  }
  function verPlaylist(pl) {
    var ids = idsDaPlaylist(pl.id);
    ok({ playlist: playlistPublica(pl, ids.length), filmes: filmesPorIds(ids) });
  }

  function rotaPlaylists(p, metodo, d) {
    var u = exigir(), id = p[1] !== undefined ? (parseInt(p[1], 10) || 0) : 0;
    if (id === 0) {
      if (metodo === "GET") {
        var lista = bd.playlists.filter(function (x) { return x.usuario_id === u.id; }).sort(function (a, b) {
          if (a.obrigatoria !== b.obrigatoria) return b.obrigatoria - a.obrigatoria;
          if (a.tipo !== b.tipo) return String(a.tipo) < String(b.tipo) ? -1 : 1;
          return a.nome < b.nome ? -1 : (a.nome > b.nome ? 1 : 0);
        }).map(function (x) { return playlistPublica(x, totalItens(x.id)); });
        ok({ playlists: lista });
      }
      if (metodo === "POST") {
        var n = limparPlaylist(d);
        if (n.nome === "") erro("Informe o nome da playlist.");
        var agora = gmdate();
        var nova = {
          id: proximoId("playlists"), usuario_id: u.id, nome: n.nome, descricao: n.descricao, icone: n.icone, privacidade: n.privacidade,
          obrigatoria: 0, tipo: "personalizada", criado_em: agora, atualizado_em: agora
        };
        bd.playlists.push(nova);
        salvar();
        ok({ playlist: playlistPublica(nova, 0) });
      }
      erro("Método não permitido.", 405);
    }

    var pl = playlistPorId(id);
    if (!pl) erro("Playlist não encontrada.", 404);
    var dono = pl.usuario_id === u.id;
    if (!dono && pl.privacidade !== "publica") erro("Esta playlist é privada.", 403);

    if (metodo === "GET") verPlaylist(pl);
    if (metodo === "PUT") {
      if (!dono) erro("Você só pode editar as suas playlists.", 403);
      var e = limparPlaylist(d);
      if (e.nome === "") erro("Informe o nome da playlist.");
      pl.nome = e.nome; pl.descricao = e.descricao; pl.icone = e.icone; pl.privacidade = e.privacidade; pl.atualizado_em = gmdate();
      salvar();
      ok({ playlist: playlistPublica(pl, totalItens(pl.id)) });
    }
    if (metodo === "DELETE" && (p[2] === undefined)) {
      if (!dono) erro("Você só pode excluir as suas playlists.", 403);
      if (pl.obrigatoria === 1) erro("As playlists Favoritos e Lista de Interesses não podem ser excluídas.");
      bd.playlists.splice(bd.playlists.indexOf(pl), 1);
      bd.itens = bd.itens.filter(function (x) { return x.playlist_id !== pl.id; });
      salvar();
      ok();
    }
    if (p[2] === "itens") {
      if (metodo === "POST") {
        if (!dono) erro("Você só pode alterar as suas playlists.", 403);
        var filmeId = aparar(d.filme_id);
        if (filmeId === "") erro("Informe o filme.");
        if (!acharFilme(filmeId)) erro("Filme não encontrado.", 404);
        if (!temItem(pl.id, filmeId)) bd.itens.push({ id: proximoId("itens"), playlist_id: pl.id, filme_id: filmeId, criado_em: gmdate() });
        salvar();
        ok({ total: totalItens(pl.id) });
      }
      if (metodo === "DELETE") {
        if (!dono) erro("Você só pode alterar as suas playlists.", 403);
        var alvo = aparar(decodificar(p[3] || ""));
        bd.itens = bd.itens.filter(function (x) { return !(x.playlist_id === pl.id && x.filme_id === alvo); });
        salvar();
        ok({ total: totalItens(pl.id) });
      }
      erro("Método não permitido.", 405);
    }
    erro("Rota não encontrada.", 404);
  }
  function temItem(playlistId, filmeId) {
    for (var i = 0; i < bd.itens.length; i++) if (bd.itens[i].playlist_id === playlistId && bd.itens[i].filme_id === filmeId) return true;
    return false;
  }

  function rotaListaTipo(p, metodo, tipo) {
    var u = exigir();
    var pl = playlistTipo(u.id, tipo);
    if (!pl) { criarPlaylistsObrigatorias(u.id); salvar(); pl = playlistTipo(u.id, tipo); }
    var filmeId = p[1] !== undefined ? aparar(decodificar(String(p[1]))) : "";
    if (metodo === "GET") verPlaylist(pl);
    if (metodo === "POST") {
      if (filmeId === "") erro("Informe o filme.");
      if (!acharFilme(filmeId)) erro("Filme não encontrado.", 404);
      var ativo = temItem(pl.id, filmeId);
      if (ativo) bd.itens = bd.itens.filter(function (x) { return !(x.playlist_id === pl.id && x.filme_id === filmeId); });
      else bd.itens.push({ id: proximoId("itens"), playlist_id: pl.id, filme_id: filmeId, criado_em: gmdate() });
      salvar();
      ok({ ativo: !ativo, total: totalItens(pl.id) });
    }
    erro("Método não permitido.", 405);
  }

  /* ------------------------------------------------------------------ *
   *  Roteador (index.php)
   * ------------------------------------------------------------------ */
  function rotear(metodo, rota, d) {
    var p = String(rota == null ? "" : rota).replace(/^\/+|\/+$/g, "").split("/").filter(function (s) { return s.length; }).map(decodificar);
    switch (p[0] || "") {
      case "eu": return rotaEu();
      case "login": return rotaLogin(d);
      case "logout": return rotaLogout();
      case "cadastro": return rotaCadastro(d);
      case "esqueci-senha": return rotaEsqueci(d);
      case "redefinir-senha": return rotaRedefinir(d);
      case "perfil": return rotaPerfil(p, metodo, d);
      case "minhas-avaliacoes": return rotaMinhasAvaliacoes();
      case "clientes": return (p[1] === "importar") ? rotaImportar(d) : rotaExportar();
      case "filmes": return rotaFilmes(p, metodo, d);
      case "playlists": return rotaPlaylists(p, metodo, d);
      case "favoritos": return rotaListaTipo(p, metodo, "favoritos");
      case "lista-interesses": return rotaListaTipo(p, metodo, "lista-interesses");
      case "notificacoes": return rotaNotificacoes(p, metodo);
      case "admin": return rotaAdmin(p, metodo);
      default: return erro("Rota não encontrada.", 404);
    }
  }

  // Ponto de entrada: sempre devolve uma Promise de { status, corpo }.
  window.pipoApiLocal = function (metodo, rota, corpo, token) {
    return new Promise(function (resolve) {
      var resposta;
      try {
        tokenAtual = String(token || "");
        abrir();
        resposta = rotear(String(metodo || "GET").toUpperCase(), rota, (corpo && typeof corpo === "object") ? copiar(corpo) : {});
      } catch (e) {
        resposta = e;
      }
      if (resposta && typeof resposta.then === "function") { // upload (assíncrono)
        resposta.then(function (r) { descarregar(); resolve(r); });
        return;
      }
      if (!(resposta instanceof Resposta)) {
        resposta = new Resposta(500, { erro: "Algo deu errado. Tente de novo." });
        if (window.console && console.error) console.error("pipoApiLocal:", resposta);
      }
      descarregar();
      resolve(resposta);
    });
  };
})();
