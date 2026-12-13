// Explanations for the authored recordings, kept separate from assessment keys.
export const focusedListeningFeedback={
 interview:[
  'The interview is on Tuesday at ten. Thursday and two o’clock are not the appointment.',
  'The applicant should prepare one example of teamwork, not a contract or a presentation.',
  'After the introduction, they will discuss a practical situation. No job offer is made yet.'
 ],
 travel:[
  'Reception closes at ten at night. Guests arriving later need the key-box instructions.',
  'Late guests collect their key from a key box using a code.',
  'The hotel asks for the booking number so it can send the correct access code.'
 ],
 shopping:[
  'The customer reports a broken zip, not a problem with the colour or size.',
  'A receipt is needed for a refund. A membership card is not mentioned.',
  'Replacement stock is expected on Friday. It is not available now.'
 ],
 work:[
  'The figures arrive on Thursday morning, so the report cannot be finished on Wednesday.',
  'The revised deadline is Friday afternoon. Thursday morning is when the figures arrive.',
  'Maya will contact the client today to explain the change.'
 ],
 living:[
  'A kitchen pipe is leaking. The heating and front door are not the reported problem.',
  'The technician can visit on Tuesday between two and four.',
  'The tenant should clear the cupboard under the sink. The tenant does not need to buy parts.'
 ]
};
export const focusedReasonFeedback={
 confirmation:'The speaker wants confirmation before travelling to avoid making an unnecessary journey.',
 alternative:'If the original arrangement is unavailable, another option must be agreed before anyone travels.',
 flexibility:'A change is possible, but the original arrangement remains in place until a new one is confirmed.',
 sample:'Only a few people have replied. Their views do not establish what the majority wants or what caused the outcome.',
 review:'The speaker recommends keeping the arrangement for now and reviewing it after collecting more feedback.',
 overclaim:'Saying the arrangement works equally well for everyone goes beyond the limited feedback.'
};
export const expandedListeningFeedback={
 ...focusedListeningFeedback,
 interview:[
  'The interview is on Tuesday at two in the afternoon. Tuesday at ten and Thursday at two are different times.',
  focusedListeningFeedback.interview[1],focusedListeningFeedback.interview[2]
 ],
 travel:[focusedListeningFeedback.travel[0],focusedListeningFeedback.travel[1],
  'The guest must send the booking number to receive the late-arrival instructions. No new payment is required.']
};
export const expandedReasonFeedback={
 confirmation:'Written confirmation helps everyone understand the arrangement in the same way.',
 availability:'The arrangement depends on staff and room availability. It is not guaranteed just because a payment was made.',
 delay:'If staff or a room are unavailable, the arrangement must wait until the following week.',
 sample:focusedReasonFeedback.sample,
 review:focusedReasonFeedback.review,
 overclaim:focusedReasonFeedback.overclaim
};
