# Guia de Instalação — TS Concept PDV

## Opção 1: Instalar pelo Instalador (Usuário Final)

### Pré-requisitos
- Windows 10 ou 11 (64-bit)
- Nenhum software adicional necessário

### Passos
1. Copie o arquivo `TS Concept PDV Setup x.x.x.exe` (gerado em `release/`) para a máquina destino
2. Execute o instalador com duplo clique
3. Siga as instruções na tela (próximo → instalar → concluir)
4. O atalho **TS Concept PDV** aparecerá na Área de Trabalho e no Menu Iniciar
5. Abra o programa e faça login com:
   - **Usuário:** `admin`
   - **Senha:** `admin123`

> Em uma instalação nova o sistema **obriga a trocar a senha do admin** no primeiro acesso (mínimo de 8 caracteres).
>
> O Windows pode avisar "editor desconhecido" ao abrir o instalador, porque ele não é assinado. Clique em *Mais informações → Executar assim mesmo*.

---

## Opção 2: Gerar o Instalador (Desenvolvedor)

### Pré-requisitos
- [Node.js 18+](https://nodejs.org) instalado
- Git (opcional, apenas para clonar)

### Passos
```bash
# 1. Clone ou copie o projeto para a máquina de build
git clone <repositorio> pdv-loja-roupas
cd pdv-loja-roupas

# 2. Instale as dependências
npm install

# 3. Ajuste a versão em package.json e package-lock.json, depois gere o instalador
#    (no PowerShell use "npm.cmd" em vez de "npm")
npm run electron:build
```

O instalador ficará em `release/TS Concept PDV Setup x.x.x.exe`.
Distribua esse arquivo para as máquinas onde o sistema será instalado.

### Se o build falhar no Windows
- **`spawn UNKNOWN` na etapa do NSIS:** o *Smart App Control* do Windows 11 está ligado e bloqueia o desinstalador temporário (não assinado). O build só conclui com ele desligado — o que é irreversível sem reinstalar o Windows — ou em outra máquina.
- **`Cannot create symbolic link` ao extrair `winCodeSign`:** extraia manualmente o `.7z` de `%LOCALAPPDATA%\electron-builder\Cache\winCodeSign\` para uma subpasta `winCodeSign-2.6.0`, sem a pasta `darwin`, e rode o build de novo.
- **Depois do build, `npm test` falha** com erro de versão do módulo: rode `npm rebuild better-sqlite3`.

---

## Onde os Dados São Armazenados

Todos os dados ficam em:
```
C:\Users\<usuário>\AppData\Roaming\pdv-loja-roupas\
```

Arquivos principais:
| Arquivo | Conteúdo |
|---|---|
| `pdv.sqlite` | Banco de dados com tudo: usuários, produtos, estoque, vendas, clientes, notas fiscais e configurações |
| `backups-auto/backup-auto-*` | Backups automáticos: o mais recente de cada um dos últimos 14 dias |
| `backups-auto/pre-migration-*.sqlite` | Cópia feita antes de cada atualização que altera o banco |
| `backups-auto/antes-de-*.sqlite` | Cópia feita antes de restaurar ou limpar o banco |
| `pdv-erros.log` | Erros do sistema (envie este arquivo ao pedir suporte) |

> Esses arquivos contêm dados de clientes, senhas (cifradas) e os tokens da nota fiscal. Não compartilhe.

---

## Configuração Inicial (Primeira Vez)

1. **Dados da empresa:** Menu *Configurações → Empresa* — preencha nome, endereço, CNPJ e telefone (aparecem no recibo)
2. **Impressora:** Menu *Configurações → Impressora* — clique em "Buscar Impressoras", selecione a impressora de cupom e salve
3. **Formas de pagamento:** Menu *Configurações → Pagamentos* — ative/desative conforme necessário
4. **Categorias e produtos:** Cadastre em *Produtos* antes de usar o PDV
5. **Estoque inicial:** Cadastre em *Estoque → Novo Item* com as quantidades iniciais
6. **Usuários adicionais:** Crie em *Usuários* com o perfil adequado:
   - **Admin:** tudo, inclusive Configurações, Backup e Auditoria
   - **Gerente:** tudo menos Configurações/Backup/Auditoria; autoriza descontos e cancelamentos
   - **Caixa:** vende, mexe em estoque, despesas, promoções, caixa e fechamento
   - **Vendedor:** vende e consulta; não altera cadastros nem vê relatórios
7. **Nota fiscal (NFC-e):** Menu *Configurações → Fiscal* — dados da empresa, tokens da Focus NFe e CSC. Teste em homologação antes de passar para produção
8. **Limite de desconto e cupom automático:** Menu *Configurações → Operacional*

---

## Migração de Dados (de outra máquina)

### Exportar da máquina antiga
1. Abra o sistema na máquina antiga
2. Vá em *Backup → Exportar Backup*
3. Salve o arquivo `.json` gerado (ex.: em pen drive ou nuvem)

### Importar na máquina nova
1. Instale e abra o sistema normalmente na máquina nova (faça login com admin/admin123 e troque a senha quando o sistema pedir)
2. Vá em *Backup → Importar Backup*
3. Selecione o arquivo `.json` exportado
4. O sistema restaurará todos os dados (produtos, clientes, vendas, configurações) — inclusive os **usuários e senhas da máquina antiga**, que passam a valer
5. Reinicie o aplicativo após a importação e entre com um usuário da máquina antiga

---

## Backup e Recuperação

- **Backup automático:** gerado automaticamente ao abrir o sistema e a cada 24h
  - Local: `%APPDATA%\pdv-loja-roupas\backups-auto\`
  - Mantém o backup mais recente de cada um dos últimos 14 dias
  - Se uma pasta do Google Drive estiver configurada em *Backup*, grava uma cópia nela também
  - Se o backup falhar (ou a pasta do Drive sumir), aparece um **aviso no Dashboard** para admin e gerente
- **Antes de restaurar ou limpar o banco** o sistema guarda sozinho uma cópia do estado anterior em `backups-auto\antes-de-*.sqlite`
- **Backup manual:** *Backup → Exportar Backup* — recomendado antes de qualquer atualização

---

## Atualização do Sistema

1. Feche o sistema na máquina
2. Faça backup dos dados (*Backup → Exportar*)
3. Execute o novo instalador — ele substituirá a versão anterior automaticamente
4. Os dados em `%APPDATA%\pdv-loja-roupas\` são preservados durante a atualização
5. Na primeira abertura a versão nova pode ajustar o banco de dados; antes disso ela guarda uma cópia em `backups-auto\pre-migration-*.sqlite`

### O que muda na rotina a partir da 1.9.0
- **Senha de gerente/admin** passa a ser pedida de verdade em desconto manual acima do limite (*Configurações → Operacional*) e em Compra Interna. Preço à vista cadastrado e promoções não pedem senha.
- **Venda cancelada não pode ser reativada**, e cancelar uma venda com nota fiscal cancela a nota na SEFAZ (prazo legal: 30 minutos após a emissão).
- **Troca** exige escolher a peça nova já no cadastro; não dá para devolver mais do que foi vendido.
- **Item de estoque que já teve venda** não pode ser excluído — zere a quantidade.
- **Novidades:** tela *Financeiro → Caixa* (abertura, sangria, suprimento e fechamento com conferência), pagamento em duas formas, desconto por item, escolha de tamanho/cor ao clicar no produto, leitura contínua de código de barras, limite e vencimento de fiado, cupom automático.

---

## Solução de Problemas

### Aparece uma janela "Falha ao iniciar o sistema"
O sistema não conseguiu abrir o banco de dados ou iniciar. A mensagem mostra o motivo e os detalhes ficam em `%APPDATA%\pdv-loja-roupas\pdv-erros.log`. Não apague a pasta de dados; envie o arquivo de log ao suporte.

### O sistema não abre / fica carregando
Pode haver um processo travado da sessão anterior. Abra o **Gerenciador de Tarefas** (Ctrl+Shift+Esc), encerre processos `electron.exe` e `node.exe` se existirem, depois abra o sistema novamente.

### "Porta 3001 já está em uso"
Outro processo está usando a porta. Encerre `node.exe` pelo Gerenciador de Tarefas ou reinicie o computador.

### Não consigo fazer login com admin/admin123
- `admin123` só vale em instalação nova, até a primeira troca de senha. Depois de restaurar um backup, a senha é a da máquina de origem.
- Após 5 senhas erradas o login fica bloqueado por 5 minutos.
- O usuário `admin` é reativado automaticamente ao abrir o sistema. Se a senha foi perdida, restaure um backup em que ela seja conhecida ou peça suporte.

### Impressora não aparece na lista
- Certifique-se de que a impressora está instalada no Windows e aparece em *Dispositivos e Impressoras*
- Clique em "Buscar Impressoras" novamente após instalar o driver
- Para impressoras térmicas USB, instale o driver do fabricante antes de buscar

### Recibo não imprime silenciosamente
Verifique se uma impressora foi selecionada em *Configurações → Impressora*. Se nenhuma estiver configurada, o sistema abre uma janela de impressão padrão do Windows como alternativa.

---

## Requisitos de Sistema

| Item | Mínimo |
|---|---|
| Sistema Operacional | Windows 10 64-bit |
| Processador | Intel/AMD dual-core 1.8 GHz |
| Memória RAM | 4 GB |
| Espaço em disco | 300 MB (instalação) + espaço para dados |
| Resolução | 1024 × 600 |
| Conexão | Só para emitir/cancelar nota fiscal (NFC-e); vendas, estoque e caixa funcionam offline |
