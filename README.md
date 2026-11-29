# Polímata — Arquitetura de Maestria e Cronogramas

Aplicação web instalável (PWA) e gerador automático de **APK Android** para traçar planos de estudo, curar aulas reais no YouTube e organizar cronogramas diários com base no seu tempo disponível.

## 1. Publicar no GitHub

No seu terminal local (dentro da pasta do projeto):

```bash
git init
git add .
git commit -m "Versão inicial Polímata (Site + PWA + APK)"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/polimata.git
git push -u origin main
```

## 2. Baixar o APK Android pronto pelo GitHub

Este repositório inclui o fluxo automático `.github/workflows/build-apk-and-site.yml`:

1. Após enviar o código para o GitHub, abra a aba **Actions** do seu repositório.
2. Clique na execução mais recente de **Build Site e Android APK**.
3. Quando concluir, baixe o artefato **`Polimata-Android-APK`** (contém o `app-debug.apk` pronto para instalar no Android).

### Conectar o APK ao seu Site/Servidor (IA ativa no celular)

Como a chave `GEMINI_API_KEY` fica protegida apenas no servidor (`server.ts`), o APK precisa saber o endereço público onde o site está hospedado para gerar novos planos:

1. No GitHub, acesse **Settings → Secrets and variables → Actions → Variables**.
2. Crie uma variável chamada `VITE_API_BASE_URL` com a URL pública do seu site (exemplo: `https://meu-polimata.onrender.com`).
3. Rode novamente a Action para gerar o APK conectado ao seu servidor.

## 3. Publicar o Site (Frontend + Backend Gemini)

O projeto usa `server.ts` (Express + Vite/dist) e pode ser publicado gratuitamente ou em nuvem com o `Dockerfile` incluso (Render, Railway, Fly.io ou Google Cloud Run):

- **Build command**: `npm install && npm run build`
- **Start command**: `npm start`
- **Variável de ambiente obrigatória**: `GEMINI_API_KEY`
- **Porta**: `3000`

Além disso, o site já é um **PWA completo**: qualquer pessoa pode clicar em **Instalar App** direto pelo navegador no Android, iOS ou computador.
