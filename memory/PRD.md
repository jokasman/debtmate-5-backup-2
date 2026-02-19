# DebtMate - PRD (Product Requirements Document)

## Problema Original
Web app mobile-first de gestão colaborativa de dívidas. Permitir aos utilizadores criar entidades, registar dívidas e pagamentos, saldar com um toque, ver posições líquidas após compensação automática, e colaborar em grupos partilhados.

## Arquitetura

### Backend (FastAPI + MongoDB)
- **Auth**: Emergent Google OAuth, sessions com cookies httpOnly
- **Grupos**: CRUD completo, convites por código
- **Entidades**: Pessoas, contas, empresas
- **Dívidas**: CRUD com estados (pending, partial, paid)
- **Pagamentos**: Registo manual e automático (saldar)
- **Compensação**: Algoritmo de simplificação de saldos
- **WebSocket**: Notificações em tempo real

### Frontend (React + Shadcn/UI)
- **PWA**: Instalável, mobile-first
- **Tema**: Claro/Escuro automático
- **Design**: Fintech minimalista (Revolut/Splitwise)

## User Personas
1. **Utilizador Casual**: Dividir contas de jantar com amigos
2. **Colega de Casa**: Gerir despesas partilhadas mensais
3. **Organizador de Viagem**: Controlar gastos de grupo

## Core Requirements (Estáticos)
- [x] Autenticação Google OAuth
- [x] Gestão de grupos colaborativos
- [x] Criação de entidades
- [x] Registo de dívidas (<5 segundos)
- [x] Registo de pagamentos
- [x] Botão "Saldar Dívida" com um toque
- [x] Compensação automática inteligente
- [x] Modo bruto vs simplificado
- [x] Resumo em linguagem natural
- [x] Dashboard com saldos
- [x] Tema claro/escuro automático

## O que foi implementado (2026-02-18)
- ✅ Backend completo com todos endpoints
- ✅ Auth via Emergent Google OAuth
- ✅ Frontend mobile-first com React + Shadcn
- ✅ PWA configurada (manifest.json)
- ✅ CRUD grupos, entidades, dívidas, pagamentos
- ✅ Liquidação rápida de dívidas
- ✅ Algoritmo de compensação
- ✅ WebSocket para updates (com fallback)
- ✅ Tema automático (system preference)
- ✅ Design fintech com cores semânticas

## Backlog Priorizado

### P0 (Crítico) - Done
- Nenhum item pendente

### P1 (Importante)
- [ ] Service Worker para offline básico
- [ ] Push notifications
- [ ] Histórico de alterações (audit log)

### P2 (Nice to Have)
- [ ] Export CSV/PDF
- [ ] Múltiplas moedas
- [ ] Anexar recibos/fotos
- [ ] Partilha de grupo via deep link
- [ ] Estatísticas e gráficos

## Próximas Tarefas
1. Adicionar Service Worker para cache offline
2. Implementar notificações push
3. Adicionar confirmação antes de eliminar
4. Melhorar feedback visual nas ações
5. Adicionar filtros no histórico
