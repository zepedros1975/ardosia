# Ardósia — extensão do Chrome

Escrever por cima de qualquer página (Escola Virtual, manuais digitais, sites) e guardar a anotação na Ardósia.

## Instalar para testar (sem a Chrome Web Store)
1. Descompacte `ardosia-extensao.zip` para uma pasta.
2. No Chrome abra `chrome://extensions`.
3. Ligue **Modo de programador** (canto superior direito).
4. Carregue em **Carregar expandida** e escolha a pasta.
5. Fixe a extensão: ícone do puzzle → pionés ao lado de "Ardósia".

## Usar
- Clique no ícone da Ardósia (ou **Alt+A**) numa página para abrir a folha transparente.
- Caneta (P), marcador (M), borracha (E), cores, desfazer (Ctrl+Z), limpar.
- **Seta (Esc)**: volta a usar a página (clicar, fazer scroll) sem perder as anotações.
- **Guardar na Ardósia**: abre ardosia.me com uma ardósia nova (página + anotações editáveis).
- **Descarregar imagem**: grava um PNG no computador.

## Publicar na Chrome Web Store
1. Conta de programador em https://chrome.google.com/webstore/devconsole (taxa única de 5 USD).
2. **Novo item** → enviar `ardosia-extensao.zip`.
3. Política de privacidade: https://www.ardosia.me/privacidade
4. Justificação das permissões:
   - activeTab: só atua no separador onde o utilizador clica no ícone.
   - scripting: mostrar a folha de anotação nesse separador.
   - storage: guardar a posição da barra e entregar a captura à ardosia.me.
