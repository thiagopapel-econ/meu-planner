# Meu planner

Site de planejamento do semestre: rotina do dia hora a hora, metas com barra de progresso, horas de estudo por matéria, leitura e treino.

É HTML, CSS e JavaScript puro. Não precisa instalar nada nem compilar: basta abrir o `index.html`.

## Onde ficam os dados

O que você registra fica salvo só no navegador que você usou. Nada vai para o GitHub nem para outro servidor, e um aparelho não enxerga os dados do outro.

Para levar tudo ao celular ou guardar uma cópia: **Ajustes → Baixar cópia**. No outro aparelho: **Ajustes → Abrir cópia**.

## Site no ar

https://thiagopapel-econ.github.io/meu-planner/

O GitHub Pages publica a branch `main` (pasta `/ (root)`). Cada mudança enviada para ela entra no site em alguns minutos.

## Arquivos

| Arquivo | O que tem |
|---|---|
| `index.html` | Estrutura da página |
| `style.css` | Aparência, nos modos claro e escuro |
| `dados.js` | Rotina, metas e plano de treino iniciais |
| `app.js` | Funcionamento do site |

Mudar a rotina e as metas em `dados.js` só afeta quem abre o site pela primeira vez. No dia a dia, edite pela própria tela. O plano de treino das nove semanas é lido sempre de `dados.js`.
