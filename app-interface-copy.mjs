const locales=['ja','es','pt','zh','fr','ko','id','ru','ar'];
const rows=[
 ['Reminder time','通知する時刻','Hora del recordatorio','Horário do lembrete','提醒时间','Heure du rappel','알림 시간','Waktu pengingat','Время напоминания','وقت التذكير'],
 ['Premium benefits','Premiumの機能','Ventajas de Premium','Recursos Premium','Premium 功能','Avantages Premium','Premium 기능','Fitur Premium','Возможности Premium','مزايا Premium'],
 ["Market apples", "りんご", "Manzanas del mercado", "Maçãs do mercado", "苹果", "Pommes du marché", "사과", "Apel pasar", "Яблоки", "تفاح السوق"],
 ["Market honey", "はちみつ", "Miel local", "Mel local", "蜂蜜", "Miel local", "꿀", "Madu lokal", "Мёд", "عسل محلي"],
 ["Artisan loaf", "手作りパン", "Pan artesano", "Pão artesanal", "手工面包", "Pain artisanal", "수제 빵", "Roti artisan", "Ремесленный хлеб", "خبز حرفي"],
 ["Tea tin", "紅茶の缶", "Lata de té", "Lata de chá", "茶叶罐", "Boîte de thé", "홍차 틴", "Kaleng teh", "Банка чая", "علبة شاي"],
 ["Oranges", "オレンジ", "Naranjas", "Laranjas", "橙子", "Oranges", "오렌지", "Jeruk", "Апельсины", "برتقال"],
 ["Olive oil", "オリーブオイル", "Aceite de oliva", "Azeite", "橄榄油", "Huile d’olive", "올리브유", "Minyak zaitun", "Оливковое масло", "زيت زيتون"],
 ["Vegetable flatbread", "野菜の平焼きパン", "Coca de verduras", "Pão achatado de legumes", "蔬菜薄饼", "Pain plat aux légumes", "채소 납작빵", "Roti pipih sayuran", "Лепёшка с овощами", "خبز مسطح بالخضار"],
 ["Ceramic bowl", "陶器のボウル", "Cuenco de cerámica", "Taça de cerâmica", "陶瓷碗", "Bol en céramique", "도자기 그릇", "Mangkuk keramik", "Керамическая миска", "وعاء خزفي"],
 ["Pears", "洋なし", "Peras", "Peras", "梨", "Poires", "배", "Pir", "Груши", "كمثرى"],
 ["Sardine tin", "イワシの缶詰", "Lata de sardinas", "Conserva de sardinha", "沙丁鱼罐头", "Boîte de sardines", "정어리 통조림", "Sarden kaleng", "Сардины в банке", "سردين معلب"],
 ["Corn bread", "コーンブレッド", "Pan de maíz", "Broa de milho", "玉米面包", "Pain de maïs", "옥수수빵", "Roti jagung", "Кукурузный хлеб", "خبز الذرة"]
];
export const appInterfaceCopy=Object.fromEntries(rows.map(([key,...values])=>[key,Object.fromEntries(locales.map((locale,i)=>[locale,values[i]]))]));
