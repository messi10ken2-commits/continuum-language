# Lesson wording review

Reviewed on 14 December 2026.

## Coverage

The published catalog sweep covers 1,834 regular and historical lessons, 100 exclusive courses, 855 Practice tasks, and 40 current assessment forms across ten learning languages. It traverses 42,743 distinct questions within their course or task and 20,301 Light activities. Repeated seeded instances are counted once within their parent. The explanation and localization inventory contains 52,248 distinct strings after the instruction changes.

## Findings and changes

- Wrong-answer feedback in Practice concatenated a React answer component into a string. This could display [object Object] instead of the answer. The answer now remains a rendered component, with its explanation beside it.
- Six repeated instruction families carried unnecessary wording such as “Complete this part of the lesson's comparison” and “Recall the expression taught in this lesson.” The shared presenter now separates a concise direction from the complete original task body. Constraints such as the starting word remain visible.
- Gap-fill tasks lacked a consistent explicit response format. The presenter now says to enter only the missing word or phrase. It adds no such instruction to tasks asking for a whole sentence or word ordering.
- Core focused-listening scenarios used the same replay instruction for unrelated questions. Twenty-six explanations now identify the relevant appointment, condition, detail, or limit of the evidence. The explanations are shared by the corresponding level variants and have reviewed Japanese copy.
- Interview production tasks at B1–C1 inherited generic preference, alternatives and fallback requirements. Their requirements now address the role, a likely concern, and evidence for the applicant’s contribution. Their model extensions also use work experience, learning tools and team contributions. Existing travel and repair tasks retain the relevant arrangement requirements.
- Some review explanations combined several grammar topics into one long paragraph. Long explanations now break at sentence boundaries after translation, retaining every character, including examples and diacritics.

## Review method and limits

The sweep checks the complete exported catalog for missing prompts, duplicate answer choices, invalid choice keys, incomplete Light activities, and missing registered translation sources. Editorial review examined the repeated instruction families, core focused-listening recordings and options, exclusive-course question patterns, long explanations, and candidates for excessive length or specialist terminology. C1 content retains appropriate advanced distinctions.

A zero-issue sweep records those specific checks. It does not certify that every possible answer is equally natural, that every regional usage is exhaustive, or that every translation has received independent native-speaker review. The automated question count is not a count of individually proofread sentences.

## Verification

Regression coverage checks task-body preservation, unchanged grading data, gap response hints, intact paragraph text, registered focused feedback, and readable wrong-answer components. Existing lesson-clarity and focused-level tests verify compatibility with saved lessons and level variants. The revised display copy also passes the additional four-language offline catalog checks. Seventy-two matching synthesized recordings were rebuilt for the changed prompts and models, checked by hash and complete MP3 decoding, and verified through the provider-independent audio endpoints. These recordings are bundled on the server and retain private access controls; the phone still needs a connection to fetch them. Full release checks and iOS bundle verification are performed before publication.

The accompanying coverage JSON contains counts and issue locations only. It contains no learner information, paid transcripts, models, or answer keys.
