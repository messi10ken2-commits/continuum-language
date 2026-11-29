import {worldLocations} from './continuum-world-model.mjs';
import {hoshiGoods} from './continuum-world-konbini-products.mjs';
const goods={en:['Spring water','Coffee','Water','Milk','Potato crisps','Crackers','Chocolate','Daily care','Bagel','Sandwich','Lunch plate','Fresh bread','Yogurt','Ice cream','Frozen meal','Fruit'],es:['Agua mineral','Café','Agua','Leche','Patatas','Galletas','Chocolate','Cuidado diario','Bocadillo','Sándwich','Plato del día','Pan fresco','Yogur','Helado','Comida preparada','Fruta'],pt:['Água mineral','Café','Água','Leite','Batatas','Bolachas','Chocolate','Cuidados diários','Sanduíche','Sanduíche','Prato do dia','Pão fresco','Iogurte','Gelado','Refeição pronta','Fruta']};
export function worldThemeMeshes(meshes,world,scene){
 const labels={...world.definition.labels,...(world.city(scene)?.id==='lisboa'?{fresh:'Refeições · Sandes',bakery:'Café · Pastelaria',frozen:'Gelados · Congelados'}:{})},place=world.locations.find(p=>p.id===scene),city=world.city(scene),route=world.routes.find(r=>r.scene===scene);
 const map=new Map(worldLocations.flatMap((p,i)=>[[p.sign,world.locations[i].sign],[p.title,world.locations[i].title]]));
 hoshiGoods.forEach(([name,sub],i)=>{map.set(name,goods[world.language][i]);map.set(sub,goods[world.language][i]);});
 for(const text of ['出口 EXIT','出口 / EXIT'])map.set(text,labels.exit);
 const groups=[
 [['KOMOREBI COFFEE','ほしマート'],place?.sign||city.name],
 [['HOSHI SELECT','SELECT','おいしさを、毎日に。'],world.language==='en'?'NEIGHBOURHOOD SELECT':world.language==='es'?'SELECCIÓN DEL BARRIO':'SELEÇÃO DO BAIRRO'],
 [['栄養成分表示','原材料・保存方法'],world.language==='en'?'Ingredients · Keep cool':world.language==='es'?'Ingredientes · Conservación':'Ingredientes · Conservação'],
 [['お菓子 ・ チョコレート','飲料 ・ 日用品','冷たい飲み物　 /　 DRINKS'],labels.drinks],
 [['お弁当 ・ おにぎり ・ サンドイッチ','食品 / DAILY GOODS','お弁当'],labels.fresh],
 [['お会計　　宅配便 ・ 公共料金','各種カード ・ 電子マネー'],labels.checkout],
 [['挽きたて珈琲　150円','ブレンド  ¥350  /  カフェラテ  ¥450','ミラノ風サンド  ¥490','ケーキセット  ¥680'],labels.bakery],
 [['アイス ・ 冷凍食品'],labels.frozen],
 [['本のご相談 ・ お会計','文学 ・ 小説','文庫'],labels.books],
 [['旅 ・ 暮らし','旅の手帖','街を歩く','東京散歩','大阪案内','日本の旅'],labels.travel],
 [['新刊 ・ スタッフのおすすめ','新刊・文具'],labels.recommend],
 [['見学 ・ 演奏体験 ・ レッスン','音楽と街'],labels.music],
 [['交流サロン ・ 2F / 学習室 ・ 3F','地域のイベント ・ 参加受付','朝日ビル / フロアガイド'],labels.community],
 [['食べ歩き ・ おみやげ ・ 商いの街','大阪みやげ','商店街の逸品','大阪の味'],labels.souvenirs],
 [['ご案内 / INFORMATION','駅案内 / TICKETS','店舗案内 / SHOPS'],labels.information],
 [['きっぷ ・ ご案内','きっぷ ・ Ticket','きっぷ'],labels.tickets],
 [['新幹線 → 改札・ホーム','新幹線 / SHINKANSEN →','乗換案内'],labels.gates],
 [['8号車 / CAR 8'],route?.mode==='flight'?'E8':'CAR 8'],
 [['たこ焼き 6個 480円 ・ 8個 620円','ソース ・ だし醤油','青のり ・ かつお節'],world.stock.find(s=>s.place==='osaka_takoyaki')?.native||labels.fresh],
 [['びん・缶　／　ペットボトル'],world.language==='en'?'RECYCLING':world.language==='es'?'RECICLAJE':'RECICLAGEM']
 ];for(const [keys,value]of groups)for(const key of keys)map.set(key,value);
 const text=value=>{const input=String(value);if(map.has(input))return map.get(input);if(/¥|円/.test(input))return (city.id==='london'?'£':city.id==='lisboa'?'€':labels.currency)+' 2.50';if(/[\u3040-\u30ff\u3400-\u9fff]/.test(input))return labels.information;return input;};
 return {...meshes,sign:(parent,value,...args)=>meshes.sign(parent,text(value),...args),canvasMaterial:(name,paint,parameters)=>meshes.canvasMaterial('world-'+world.language+'-'+scene+'-'+name,(ctx,n)=>{const proxy=new Proxy(ctx,{get(target,key){if(key==='fillText'||key==='strokeText')return(value,...args)=>target[key](text(value),...args);const v=target[key];return typeof v==='function'?v.bind(target):v;},set(target,key,value){target[key]=value;return true;}});paint(proxy,n);},parameters)};
}
