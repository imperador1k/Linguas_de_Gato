# Draft: request to the Tono Laboratory about redistributing CEFR-J levels

**Status: draft for the owner. Not sent.** Stage 9 (docs/DICTIONARY.md §17) found no written permission to redistribute the CEFR-J Wordlist's levels inside another product. The published terms allow research and commercial use with a citation, and modified lists with a citation, but say nothing about redistribution. Only an answer from the copyright holder can settle this. Until one is received and recorded in the source register, `cefr-j-1.6` stays `approved_internal`.

Before sending, the owner fills in the bracketed parts and checks every statement about the app. The words in brackets are placeholders, not facts. No contact address for the wordlist is published on the download page; the CEFR-J site's contact page (https://www.cefr-j.org/contact.html) is the likely channel.

---

**Subject:** Permission to redistribute CEFR-J Wordlist 1.6 levels in a free language-learning web app

Dear Professor Tono and the Tono Laboratory,

I am [name], and I am building Línguas de Gato, a [personal, free, non-commercial — owner to confirm] web application for learning English. It includes an English–Portuguese dictionary built from the English Wiktionary (CC BY-SA 4.0). I would like to show the CEFR-J level of each word in that dictionary.

The terms on https://www.cefr-j.org/download.html allow research and commercial use of the CEFR-J Wordlist with a proper citation, and allow modified wordlists that cite it. They do not mention redistribution, so I would like to ask before publishing anything.

**What would be distributed:**
- A separate data file (`cefr.json`), served as a static file to every visitor's browser and cached there for offline use.
- For each dictionary entry that matches a CEFR-J row by headword and part of speech: the CEFR-J level (A1–B2), the version (1.6) and the row's headword and part of speech.
- No thematic categories (CoreInventory, Threshold).
- Today this is about 960 rows. A later, larger dictionary could include most of the list's 7,801 items. Anyone could read the file, so it would in effect republish part of the list in a modified, re-keyed form.
- The file would carry the citation you ask for: "The CEFR-J Wordlist Version 1.6. Compiled by Yukio Tono, Tokyo University of Foreign Studies. Retrieved from https://www.cefr-j.org/download.html on 07/12/26."
- The file would also carry a note that it is not under the dictionary's CC BY-SA licence.

**My questions:**
1. May the levels be redistributed in this way, in a separate file with the citation above?
2. Does the permission extend to the words added to the list after the comparison with the English Vocabulary Profile? The README sheet mentions them. Or should I treat those rows differently?
3. Is there a particular attribution wording you would like, or a mark to show that the data were modified (matched to dictionary entries)?
4. Would the answer change if the app later became [paid / supported by ads — owner to decide whether to ask]?

I will record your answer, with its date, in the project's source register. Thank you for publishing the CEFR-J Wordlist; it is very useful to learners.

Kind regards,
[name]
[contact]

---

**After an answer (owner):**
- **Permission granted for this use:** record the answer as evidence in `tools/vocabulary-data/sources/manifest.json` (`licence.evidence`, `licence.redistribution: true`, `decision` with the date), then change `status` to `approved`.
  - Only then does a build with CEFR-J become a release build.
  - Keep `cefr.json` separate from the CC BY-SA files.
  - Add the permission's conditions to `terms`.
- **Permission refused, or no answer:** CEFR-J stays `approved_internal`. The public dictionary ships without A1–B2 levels (§17).
