// The C1 passages keep their original language. Questions ask directly about
// people, actions and stated limits. Each row keeps the canonical answer index.
const rows = text => text.trim().split('\n').map(line => line.split('|'));
const packs = {
 'heat:reading': rows(`
What did the temperature readings show?|The tested surface was cooler.|Every journey across the city was cooler.|Other cooling methods were unnecessary.
Why does the reviewer want more comparisons?|To check what caused the temperature difference.|To assume all sites had the same weather.|To reject every earlier reading.
Who might a pedestrian count overlook?|People who wait in one hot place for a long time.|Only people who walk through busy shops.|Everyone whose waiting time was measured.
How should the shade options be compared?|Include how shade and maintenance change over time.|Compare only the shade on opening day.|Assume all options cost the same to maintain.
How should the report label its claims?|Separate measurements, residents’ accounts and explanations.|Label every preference as a sensor reading.|Publish each resident’s daily route.
What does the article recommend?|Test a small pilot and report benefits and problems.|Install it city-wide after one better average.|Wait until every possible result is known.
`),
 'heat:listening': rows(`
Has the project shown that whole journeys are cooler?|No, that benefit has not been shown yet.|Yes, one surface reading proves it.|Yes, stating the goal proves it.
What will happen to the original comparison?|It will be kept, with its limits explained.|It will count the same regardless of conditions.|It will be deleted because new sites were added.
What does the clinic-stop structure still need?|Permission to install it.|Proof that this is the busiest stop.|Another access consultation instead of permission.
What if sensors and residents give different results?|Investigate and report the difference.|Replace all sensor readings with comments.|Reject every resident’s account.
What is still missing from the funding plan?|Who will pay for maintenance and do it.|All the installation funding.|A way to photograph the opening.
What does the reviewer warn against?|Choosing a success measure after seeing the results.|Publishing the measures before testing.|Changing a plan after reviewing mixed results.
`),
 'heat:checkpoint': rows(`
What would show whether people experience less heat?|Measure actual journeys and waiting conditions.|Take more installation photographs.|Count more pedestrians without timing their exposure.
Why add comparison points?|To check other possible explanations.|To prove all sites have identical conditions.|To show that every earlier reading was false.
Which statement says more than the budget promises?|Maintenance is fully funded.|Installation and removal are funded.|Ongoing care needs an agreed plan.
A resident supports the clinic site. Is permission settled?|No, the structure still needs permission.|Yes, the resident’s support grants permission.|Yes, all access needs are identical.
The average improves, but one route gets worse. What should be reported?|Both the average and the worse route.|Only the average.|That every improvement is false.
Why agree on stopping rules before starting?|To avoid judging only by favourable results.|To guarantee every result improves.|To avoid recording unexpected problems.
`),
 'archives:reading': rows(`
Does an easier search mean everyone’s history is covered equally?|No, some histories may still be missing.|Yes, digitising fills every gap.|Yes, donations form a complete record.
Why keep older catalogue versions?|So researchers can trace changes.|So changes can be made silently.|To prove the first transcription was correct.
What should a note about an old term explain?|Where it came from and how it differs from today’s wording.|That the archive still endorses every old term.|That the original document was replaced.
Which statement goes beyond the access policy?|Owning a letter permits publishing all its private details.|An item can have a description without a public image.|Online publication can need a separate review.
Why check searches that found nothing?|They may reveal gaps or search problems.|They prove the material never existed.|They show every popular image was used for research.
What does the proposal recommend?|Improve access and document choices and responsibilities.|Treat every description as a complete historical fact.|Leave all review to people who download files.
`),
 'archives:listening': rows(`
What should users know about the pilot collection?|It includes a selected part of the archive.|It includes every neighbourhood document.|It proves unlisted groups did nothing historically.
Has every transcribed line been checked?|No, only key fields have been reviewed.|Yes, a checked title guarantees every line.|No, the original images were discarded.
What happens when someone submits a correction?|It goes through a recorded review.|It replaces the public entry automatically.|It must settle every disagreement immediately.
An image is not public yet. What should users avoid assuming?|That nobody can preserve or consult the document.|That publication may need a separate review.|That a limited description can still be available.
What can ranking only by downloads do?|Keep already visible collections at the top.|Reveal every missing community’s needs.|Stop popular documents being reused.
What if the review team cannot keep up?|Pause expansion and keep access to reviewed material.|Close all collections permanently.|Ignore the waiting list.
`),
 'archives:checkpoint': rows(`
What is the difference between search access and coverage?|Searchable records may still leave out some histories.|Searchable records are automatically complete.|Two search buttons always show unrelated collections.
Which promise would the curator refuse to make?|Every line is correct because the title was checked.|An approved image can help users check a reading.|Unchecked text should carry a notice.
Why keep a note beside an old term?|To explain its source and distinguish it from current wording.|To endorse the old term as today’s preferred label.|To prevent anyone questioning the description.
What does the correction deadline fail to guarantee?|That every disagreement will be settled by then.|That corrections can enter a review process.|That accepted changes can have a date and explanation.
What could high download totals miss?|Repeated failed searches by overlooked communities.|The existence of an approved image.|A published account of the pilot’s selection.
How should the archive expand?|At a pace that allows review and traceable corrections.|Publish every image before reviewing it.|Treat any pause as proof all past decisions were wrong.
`),
 'research:reading': rows(`
What do the attendance figures show?|Shuttle users attended more, but the cause is uncertain.|The shuttle caused better attendance for everyone.|Earlier attendance no longer matters.
What do the operating records tell the panel?|How reliably the shuttle ran.|Why every non-user chose not to register.|That more passengers prove an attendance effect.
Which conclusion does the article reject?|An uncertain effect means the shuttle has no benefit.|Stopping the service could burden some learners.|Funding decisions can include practical needs.
How should evaluation plans be compared?|Check what each can answer and what problems it creates.|Assume earlier records remove every uncertainty.|Assume one allocation rule suits every situation.
Why consider paying more per week?|A shorter contract allows an earlier change of plan.|A discount proves everyone agrees on the evaluation.|A higher weekly price always lowers the yearly cost.
What does the article recommend?|Continue temporarily and assess the effect carefully.|Sign for a year because the cause is proven.|Stop because uncertainty removes every practical need.
`),
 'research:listening': rows(`
What is the panel questioning?|Whether the shuttle caused the attendance difference.|Whether any passenger records exist.|Whether travel access could matter to anyone.
What must be checked in older attendance records?|Whether attendance was defined in the same way.|Whether every old record must be discarded.|Whether all old definitions were automatically identical.
Is the three-month extension confirmed?|No, contract and accessible transport details remain open.|Yes, a full-year contract has been signed.|Yes, transport access is guaranteed.
Who would the allocation idea apply to?|Possible extra new applicants, subject to review.|All current users, who would lose their places.|Anyone, regardless of their service rights.
What records does the chair want agreed in advance?|Relevant conditions that could affect the result.|Extra excuses added only after a bad result.|Attendance figures with no record of shuttle operation.
How should the panel explain its decision publicly?|Give its reasons, limits and future review criteria.|Promise that funding removes all uncertainty.|Promise expansion whatever the results show.
`),
 'research:checkpoint': rows(`
What could help explain who registered for the shuttle?|Earlier attendance and people’s reasons for registering.|The number of publicity photos.|An assumption that all non-users travelled alike.
Does changing the headline mean the records were fake?|No, the concern is about what the figures prove.|Yes, the panel found fabricated records.|Yes, attendance differences cannot be reported at all.
Why consider a temporary extension?|Stopping may cause problems even while the effect is uncertain.|Practical need proves the shuttle caused the difference.|Funding proves everyone would otherwise miss every class.
What would a guaranteed-extension announcement leave out?|The contract term and accessible transport are still unconfirmed.|The proposed term is shorter than one year.|Another review is planned before a further commitment.
How should the contract options be compared?|Compare weekly cost, total commitment and flexibility.|Compare publicity alone.|Compare weekly price without considering duration.
How can the panel avoid inventing excuses afterwards?|Agree relevant records and decision rules before seeing results.|Add explanations only when results are unfavourable.|Promise that context can never affect the interpretation.
`),
 'heritage:reading': rows(`
What do the groups agree on, despite other disagreements?|The building needs repair.|Every group opposes informal gatherings.|Repair settles who will run every activity.
Why might a large number of access hours still be a problem?|The available times may not suit the intended users.|Residents can always attend on weekday mornings.|More hours automatically give residents control.
How does the historian suggest presenting the hall’s past?|Include different periods and explain disagreements.|Show only one period as authentic.|Treat disagreement as proof the hall has no history.
What should the consultation record make clear?|What people were asked and what they actually approved.|That attendance means approval of all future terms.|That all objections were removed.
Why clarify the committee’s powers?|A seat alone does not show which decisions it can influence.|An advisory committee can never offer useful knowledge.|Every seat grants control of every budget.
What does the recommendation connect to restoration?|A clear plan for running the hall, access and review.|Only the number of tickets sold.|A rule that every event must recreate one past period.
`),
 'heritage:listening': rows(`
What has been approved so far?|A conditional funding offer and further design work.|All funding and a final operating agreement.|A ban on design work until every event is booked.
What remains undecided about evening access?|The days and the fees.|Whether any evening slots were proposed.|Whether a total number alone guarantees useful access.
How will different memories be presented?|Identify their sources, compare records and show uncertainty.|Merge them and remove every disagreement.|Exclude all memories as useless.
What power would the committee currently have?|Advice on programmes and access to an annual report.|Full control of the foundation’s budget.|Final authority over every contract.
Is the reduced-fee scheme fully agreed?|No, allocation and accessible applications still need agreement.|Yes, every group has unlimited free access.|Yes, applicants must explain private circumstances publicly.
What can attendance figures alone fail to show?|Whether access, representation and maintenance meet the aims.|Whether any visits were counted.|Whether a busy hall can offer any real opportunities.
`),
 'heritage:checkpoint': rows(`
Does agreement on repairs settle the hall’s future use?|No, use, access and decision-making still need agreement.|Yes, every future use has been agreed.|Yes, further discussion is unnecessary.
What limits the evening-access promise?|The exact days and fees remain undecided.|Everyone can use any evening free of charge.|No evening slots were ever proposed.
Why record the consultation questions?|To show exactly what people were asked to agree to.|To turn every suggestion into approval of later contracts.|To remove participants’ right to object later.
What is the committee’s proposed role?|Give programme advice and receive an access report.|Control every financial decision.|Receive no information and offer no advice.
What could a success claim based on attendance overlook?|People unable to book and activities that lost space.|How recorded visits were counted.|That some real use of the hall took place.
What should happen next?|Agree operating, access and review terms, and state open conditions.|Treat conditional funding as settling every concern.|Explain access conditions only after groups make fixed plans.
`)
};

export function plainImmersionQuestion(lesson, question, index) {
 const rows = packs[lesson.immersive?.key + ':' + lesson.immersive?.stage];
 const canonicalIndex = /-q(\d+)$/.exec(question.id || '');
 const row = rows?.[canonicalIndex ? Number(canonicalIndex[1]) - 1 : index];
 if (!row) return question;
 const [prompt, correct, ...wrong] = row;
 let nextWrong = 0;
 return {...question, prompt, promptTranslations: undefined,
  options: question.options.map((_, i) => i === question.answer ? correct : wrong[nextWrong++])};
}
