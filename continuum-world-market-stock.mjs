// Authored market stock. IDs/options are shared by display models and server orders.
const rows={
 en:[
  ['market-fruit','Market apples','Market apples','Crisp apples from the produce stall. Choose a small or a large bag.','apple',['Small bag','Large bag']],
  ['market-pantry','Market honey','Local honey','A jar of honey from the provisions stall. Choose smooth or set honey.','jar',['Smooth honey','Set honey']],
  ['market-bakery','Artisan loaf','Sourdough loaf','A freshly baked loaf with a crisp crust. Choose a whole or sliced loaf.','bread',['Whole loaf','Sliced loaf']],
  ['market-craft','Tea tin','Breakfast tea','Loose-leaf breakfast tea in a reusable tin. Choose a small or a large tin.','tea-tin',['Small tin','Large tin']]],
 es:[
  ['market-fruit','Oranges','Naranjas del mercado','Naranjas frescas del puesto de fruta. Elige una bolsa pequeña o grande.','orange',['Bolsa pequeña','Bolsa grande']],
  ['market-pantry','Olive oil','Aceite de oliva','Aceite de oliva del puesto de productos locales. Elige una botella pequeña o grande.','olive-oil',['Botella pequeña','Botella grande']],
  ['market-bakery','Vegetable flatbread','Coca de verduras','Una coca con tomate y pimiento asados. Elige una porción o una pieza entera.','coca',['Una porción','Una pieza entera']],
  ['market-craft','Ceramic bowl','Cuenco de cerámica','Un cuenco azul del puesto de cerámica. Elige uno pequeño o grande.','ceramic',['Pequeño','Grande']]],
 pt:[
  ['market-fruit','Pears','Peras do mercado','Peras frescas da banca de fruta. Escolha um saco pequeno ou grande.','pear',['Saco pequeno','Saco grande']],
  ['market-pantry','Sardine tin','Conserva de sardinha','Uma lata de sardinhas da banca de conservas. Escolha azeite ou molho de tomate.','sardine-tin',['Em azeite','Em molho de tomate']],
  ['market-bakery','Corn bread','Broa de milho','Uma broa de milho com côdea dourada. Escolha inteira ou cortada.','cornbread',['Inteira','Cortada']],
  ['market-craft','Ceramic bowl','Taça de cerâmica','Uma taça azul e branca da banca de cerâmica. Escolha pequena ou grande.','ceramic',['Pequena','Grande']]]
};
export function marketStock(language){return (rows[language]||[]).map(([id,title,native,detail,model,labels])=>({id,place:'osaka_arcade',title,native,ja:native,detail,model,kind:'market',language,locale:language==='pt'?'pt-PT':language==='es'?'es-ES':'en-GB',options:labels.map((label,i)=>[i?'large':'small',label])}));}
