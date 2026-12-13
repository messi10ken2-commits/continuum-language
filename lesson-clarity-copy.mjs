import {focusedListeningFeedback,focusedReasonFeedback,expandedListeningFeedback,expandedReasonFeedback} from './focused-listening-feedback.mjs';
const rows=[
 ['Write only the missing word or phrase.','空欄に入る語句だけを入力してください。','Escribe solo la palabra o expresión que falta.','Digite apenas a palavra ou expressão que falta.','只填写空缺的单词或短语。','Écrivez uniquement le mot ou le groupe de mots manquant.'],
 ['Choose the matching word or phrase.','意味に合う語句を選んでください。','Elige la palabra o expresión que corresponde.','Escolha a palavra ou expressão correspondente.','选择对应的单词或短语。','Choisissez le mot ou le groupe de mots qui correspond.'],
 ['Choose the meaning or use.','意味や使い方を選んでください。','Elige el significado o el uso.','Escolha o significado ou o uso.','选择含义或用法。','Choisissez le sens ou l’emploi.'],
 ['Complete the sentence.','空欄を埋めてください。','Completa la frase.','Complete a frase.','请补全句子。','Complétez la phrase.'],
 ['Complete the model.','例文の空欄を埋めてください。','Completa el modelo.','Complete o modelo.','请补全例句。','Complétez le modèle.'],
 ['Use this lesson’s wording.','このレッスンで学んだ語句を使ってください。','Usa las palabras de esta lección.','Use as palavras desta lição.','请使用本课所学的词语。','Utilisez les mots de cette leçon.'],
 ['Complete the missing form.','指定された形で空欄を埋めてください。','Escribe la forma que falta.','Escreva a forma que falta.','请填写所缺的形式。','Écrivez la forme manquante.'],
 ['Choose the meaning.','意味を選んでください。','Elige el significado.','Escolha o significado.','请选择含义。','Choisissez le sens.'],
 ['Put the words in order.','語句を正しい順番に並べてください。','Ordena las palabras.','Coloque as palavras em ordem.','请将词语按正确顺序排列。','Remettez les mots dans l’ordre.'],
 ['Write the word or phrase.','当てはまる語句を入力してください。','Escribe la palabra o expresión.','Escreva a palavra ou expressão.','请填写对应的单词或短语。','Écrivez le mot ou l’expression.'],
 ['What does this mean?','どのような意味ですか？','¿Qué significa?','O que significa?','这是什么意思？','Que signifie cette expression ?'],
 ['Example','例文','Ejemplo','Exemplo','例句','Exemple'],
 ['Everyday conversations','日常会話','Conversaciones cotidianas','Conversas do dia a dia','日常会话','Conversations du quotidien'],
 ['Travel & discovery','旅行と発見','Viajes y descubrimientos','Viagens e descobertas','旅行与探索','Voyages et découvertes'],
 ['Getting around','移動と道案内','Desplazarse','Como se locomover','出行','Se déplacer'],
 ['Life in the city','街での暮らし','La vida en la ciudad','A vida na cidade','城市生活','La vie en ville'],
 ['Working together','一緒に働く','Trabajar en equipo','Trabalhar em equipe','协作','Travailler ensemble'],
 ['Food & daily life','食と日常','Comida y vida cotidiana','Alimentação e cotidiano','饮食与日常生活','Alimentation et quotidien'],
 ['Shopping & choices','買い物と選択','Compras y decisiones','Compras e escolhas','购物与选择','Achats et choix'],
 ['Ideas & understanding','考えと理解','Ideas y comprensión','Ideias e compreensão','思考与理解','Idées et compréhension'],
 ['Japanese in context','場面で学ぶ日本語','Japonés en contexto','Japonês em contexto','情境日语','Le japonais en contexte'],
 ['The world around us','私たちの周りの世界','El mundo que nos rodea','O mundo ao nosso redor','我们周围的世界','Le monde qui nous entoure'],
 ['Home & routines','家庭と日課','Hogar y rutinas','Casa e rotinas','家庭与日常','La maison et les habitudes'],
 ['Notice','表現に注目','Observa','Observe','观察表达','Observez'],
 ['Understand','意味を確認','Comprende','Entenda','理解含义','Comprenez'],
 ['Use it','使ってみよう','Ponlo en práctica','Pratique','试着运用','Mettez en pratique'],
 ['Shape → sound','文字と音','Letra → sonido','Letra → som','字形 → 发音','Signe → son'],
 ['Word → phrase','単語からフレーズへ','Palabra → frase','Palavra → frase','单词 → 短语','Mot → expression'],
 ['Meaning → use','意味と使い方','Significado → uso','Significado → uso','含义 → 用法','Sens → emploi'],
 ['Notice the form','形に注目','Observa la forma','Observe a forma','观察形式','Observez la forme'],
 ['Connect the meaning','意味を確認','Comprende el significado','Entenda o significado','理解含义','Comprenez le sens'],
 ['Apply the rule','使い方を確認','Comprueba el uso','Confira o uso','了解用法','Vérifiez l’emploi'],
 ['Listen & compare','聞き比べる','Escucha y compara','Ouça e compare','听音并比较','Écoutez et comparez'],
 ['Show more','さらに表示','Mostrar más','Mostrar mais','显示更多','Afficher plus'],
 ['Illustrated learning scene · Continuum','学習用イラスト・Continuum','Escena de aprendizaje ilustrada · Continuum','Cena de aprendizagem ilustrada · Continuum','学习场景插画 · Continuum','Scène d’apprentissage illustrée · Continuum']
];
export const lessonClarityCopy=Object.fromEntries(['ja','es','pt','zh','fr'].map((locale,i)=>[locale,Object.fromEntries(rows.map(([source,...values])=>[source,values[i]]))]));

const listeningJapanese=[
 '面接は火曜日の10時です。木曜日や2時ではありません。',
 '準備するのは、チームで働いた経験の例を一つです。契約書やプレゼン資料ではありません。',
 '自己紹介の後に、仕事の具体的な場面について話します。この時点で採用が決まるわけではありません。',
 'フロントは夜10時に閉まります。それより遅く着く場合は、鍵のボックスの案内が必要です。',
 '遅く到着する宿泊客は、暗証番号を使って鍵のボックスから鍵を受け取ります。',
 'ホテルは正しい暗証番号を送るため、予約番号を知らせるよう求めています。',
 '故障しているのはファスナーです。色やサイズの問題ではありません。',
 '返金にはレシートが必要です。会員カードについては述べられていません。',
 '交換用の商品は金曜日に入荷予定です。今は在庫がありません。',
 '数値が届くのは木曜日の朝なので、水曜日には報告書を完成できません。',
 '変更後の締め切りは金曜日の午後です。木曜日の朝は、数値が届く時刻です。',
 '変更を説明するため、今日マヤが顧客へ連絡します。',
 '台所の配管から水が漏れています。暖房や玄関の不具合ではありません。',
 '修理担当者が訪問できるのは、火曜日の2時から4時の間です。',
 '流し台の下の戸棚を空にしておきます。部品を買う必要はありません。',
 '無駄足にならないよう、移動する前に確認してほしいと伝えています。',
 '元の予定が無理なら、移動する前に別の案に合意する必要があります。',
 '変更はできますが、新しい予定が確認されるまでは元の予定が有効です。',
 '回答したのは少数の人だけです。多数派の希望や、結果の原因までは判断できません。',
 '今は取り決めを続け、さらに意見を集めてから見直すことを勧めています。',
 '限られた意見だけで、誰にとっても同じようにうまくいくとは言えません。'
];
const listeningSources=[...Object.values(focusedListeningFeedback).flat(),...Object.values(focusedReasonFeedback)];
if(listeningSources.length!==listeningJapanese.length)throw Error('Missing listening feedback translation');
for(let i=0;i<listeningSources.length;i++)lessonClarityCopy.ja[listeningSources[i]]=listeningJapanese[i];

Object.assign(lessonClarityCopy.ja,{
 [expandedListeningFeedback.interview[0]]:'面接は火曜日の午後2時です。火曜日の10時や木曜日の2時ではありません。',
 [expandedListeningFeedback.travel[2]]:'遅い到着時刻の案内を受け取るため、予約番号を送ります。新たな支払いは不要です。',
 [expandedReasonFeedback.confirmation]:'取り決めの受け取り方に違いが出ないよう、書面での確認を求めています。',
 [expandedReasonFeedback.availability]:'スタッフと部屋の空き状況が条件です。支払いだけで実施が保証されるわけではありません。',
 [expandedReasonFeedback.delay]:'スタッフや部屋に空きがなければ、翌週まで待つ必要があります。'
});
