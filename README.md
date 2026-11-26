# Tempestade ao Vivo

Filtro de câmera em tempo real que simula uma tempestade (chuva, vento, relâmpagos e trovões), feito para sala de aula.

## Como rodar

O projeto usa módulos JavaScript, então **precisa de um servidor local** (não funciona com duplo clique no arquivo):

- **VS Code:** clique com o botão direito em `index.html` → **Open with Live Server**.
- Ou, no terminal, dentro da pasta: `python -m http.server` e abra `http://localhost:8000`.

A câmera só é liberada em `localhost`, `127.0.0.1` ou `https://`.

## Estrutura

```
index.html              Marcação da página
css/style.css           Todos os estilos
js/
  main.js               Ponto de entrada: loop de animação e qualidade adaptativa
  config.js             ⚙️ Ajustes da tempestade (quantidade de chuva, vento, cores, raios…)
  state.js              Estado compartilhado (intensidade, vento, clarão)
  utils.js              Funções auxiliares
  scene.js              Camadas da cena, color grading, vinheta e tremor de câmera
  camera.js             Acesso à webcam
  audio.js              Som procedural (chuva, vento, trovão) com Web Audio API
  snapshot.js           Foto em PNG (vídeo + efeitos)
  segmentation.js       Recorte de pessoas com IA (MediaPipe), carregado só ao ligar o tornado
  effects/
    rain.js             Chuva em 3 camadas + respingos
    wind.js             Rajadas, folhas, poeira e névoa
    lightning.js        Raios, clarão e trovão
    tornado.js          Tornado se formando ao fundo (atrás das pessoas)
  ui/
    controls.js         Barra de controles, atalhos e modo oculto
    welcome.js          Tela inicial e mensagens de erro da câmera
```

## Atalhos

| Tecla | Ação |
|---|---|
| R | Disparar raio |
| T | Formar/dissipar tornado |
| F | Tirar foto |
| M | Ligar/desligar som |
| H | Ocultar/mostrar interface |
| ↑ ↓ | Aumentar/diminuir intensidade |

## Tornado ao fundo

O botão **🌪️ Formar Tornado** (ou tecla **T**) mostra um tornado se formando em ~15 s: o céu escurece, a nuvem-parede gira, o funil desce e toca o chão levantando poeira e destroços.

O tornado fica sempre **na lateral** da tela (nunca no centro) e escolhe sozinho o lado com menos pessoas. Se a turma mudar de lugar, ele atravessa devagar para o lado livre. As posições ficam em `SIDE_X`, no topo de `js/effects/tornado.js`.

Para o tornado ficar **atrás** das pessoas, a página usa o *Selfie Segmenter* do MediaPipe (Google). A biblioteca (~10 MB) é baixada da internet na primeira vez que o tornado é ligado; o vídeo é processado só no computador. Sem internet, o tornado aparece por cima do vídeo, mais transparente.

## Desempenho

- Partículas pré-alocadas e desenhadas em lote (um traço por camada de chuva).
- Vinheta desenhada só ao redimensionar, em um canvas separado.
- Raios guardados como `Path2D` (não são recalculados a cada quadro).
- **Qualidade adaptativa:** se o computador não mantém ~40 fps, a quantidade de partículas é reduzida automaticamente.
- Densidade de pixels limitada (`MAX_DPR` em `config.js`).
