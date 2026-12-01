const locales = ['ja', 'es', 'pt', 'zh', 'fr', 'ko', 'id', 'ru', 'ar'];
const rows = [
 ['Listen and write.', '聞こえたものを書こう。', 'Escucha y escribe.', 'Ouça e escreva.', '听一听，写下来。', 'Écoutez et écrivez.', '듣고 쓰세요.', 'Dengarkan dan tulis.', 'Послушайте и напишите.', 'استمع واكتب.'],
 ['Change the word or phrase.', '言い方を変えてみよう。', 'Cambia la palabra o expresión.', 'Mude a palavra ou expressão.', '换一种说法。', 'Changez le mot ou l’expression.', '단어나 표현을 바꿔 보세요.', 'Ubah kata atau ungkapannya.', 'Измените слово или выражение.', 'غيّر الكلمة أو العبارة.'],
 ['Complete the sentence.', '空欄を埋めよう。', 'Completa la frase.', 'Complete a frase.', '补全句子。', 'Complétez la phrase.', '빈칸을 채우세요.', 'Lengkapi kalimatnya.', 'Заполните пропуск.', 'أكمل الجملة.'],
 ['Put the words in order.', '単語を並べて文を作ろう。', 'Ordena las palabras.', 'Coloque as palavras em ordem.', '排列词语，组成句子。', 'Remettez les mots dans l’ordre.', '단어를 순서대로 배열하세요.', 'Susun kata-katanya.', 'Расставьте слова по порядку.', 'رتّب الكلمات.'],
 ['Choose the meaning.', '意味を選ぼう。', 'Elige el significado.', 'Escolha o significado.', '选择意思。', 'Choisissez le sens.', '뜻을 고르세요.', 'Pilih artinya.', 'Выберите значение.', 'اختر المعنى.'],
 ['Listen and choose.', '聞こえたものを選ぼう。', 'Escucha y elige.', 'Ouça e escolha.', '听一听，选一选。', 'Écoutez et choisissez.', '듣고 고르세요.', 'Dengarkan dan pilih.', 'Послушайте и выберите.', 'استمع واختر.'],
 ['Choose a reply.', '返事を選ぼう。', 'Elige una respuesta.', 'Escolha uma resposta.', '选择回复。', 'Choisissez une réponse.', '대답을 고르세요.', 'Pilih balasannya.', 'Выберите ответ.', 'اختر الردّ.'],
 ['Choose the correct sentence.', '正しい文を選ぼう。', 'Elige la frase correcta.', 'Escolha a frase correta.', '选择正确的句子。', 'Choisissez la phrase correcte.', '올바른 문장을 고르세요.', 'Pilih kalimat yang benar.', 'Выберите правильное предложение.', 'اختر الجملة الصحيحة.']
];
export const plainLessonCopy = Object.fromEntries(rows.map(([text, ...values]) => [text, Object.fromEntries(locales.map((locale, index) => [locale, values[index]]))]));
